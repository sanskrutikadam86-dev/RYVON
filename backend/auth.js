'use strict';
// Customer login: email par OTP bhejo -> OTP daalo -> login (naya ho to account bhi ban jaata hai).
const crypto = require('node:crypto');

function createAuth({ store, config, json, readJson, mailer }) {
  const secret = config.sessionSecret;
  const OTP_TTL = (Number(config.otpTtlSeconds) || 300) * 1000;        // OTP kitni der chalega (5 minute)
  const RESEND_GAP = (Number(config.otpResendSeconds) || 30) * 1000;    // dobara bhejne se pehle ruko (30 sec)
  const MAX_SENDS_PER_HOUR = 5;                                         // ek email par ghante mein max OTP
  const MAX_TRIES = 5;                                                  // galat OTP ke max try
  const SESSION_DAYS = 30;

  const otps = new Map();     // email -> { hash, exp, tries, sentAt, sends: [] }
  const ipHits = new Map();   // ip -> [timestamps]

  setInterval(() => {                                                   // purani entries saaf karo
    const now = Date.now();
    for (const [k, v] of otps) if (v.exp < now && now - v.sentAt > 3600e3) otps.delete(k);
    for (const [k, v] of ipHits) if (!v.some(t => now - t < 3600e3)) ipHits.delete(k);
  }, 10 * 60 * 1000).unref();

  /* ---------- helpers ---------- */
  const normEmail = e => String(e || '').trim().toLowerCase();
  const validEmail = e => e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
  const hashOtp = (email, code) => crypto.createHash('sha256').update(`${secret}|${email}|${code}`).digest();
  const publicUser = u => ({ email: u.email, name: u.name, welcomeOffer: !!u.welcomeOffer });
  const cleanName = n => String(n == null ? '' : n).replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim();

  function clientIp(req) {
    if (config.trustProxy && req.headers['x-forwarded-for']) return String(req.headers['x-forwarded-for']).split(',')[0].trim();
    return req.socket.remoteAddress || 'x';
  }
  function ipLimited(ip) {
    const now = Date.now();
    const list = (ipHits.get(ip) || []).filter(t => now - t < 3600e3);
    list.push(now); ipHits.set(ip, list);
    return list.length > 20;                                            // ek IP se ghante mein 20 se zyada request nahi
  }

  // Login cookie: signed token (server restart ke baad bhi chalta hai)
  const sign = payload => {
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    return body + '.' + crypto.createHmac('sha256', secret).update(body).digest('base64url');
  };
  function readToken(token) {
    const [body, sig] = String(token || '').split('.');
    if (!body || !sig) return null;
    const want = crypto.createHmac('sha256', secret).update(body).digest('base64url');
    if (sig.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
    try { const p = JSON.parse(Buffer.from(body, 'base64url').toString()); return p.exp > Date.now() ? p : null; } catch (e) { return null; }
  }
  const getCookie = (req, name) => {
    const m = (req.headers.cookie || '').split(';').map(c => c.trim()).find(c => c.startsWith(name + '='));
    return m ? m.slice(name.length + 1) : '';
  };
  const cookieHeader = (req, value, maxAge) =>
    `ryvon_user=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`;

  async function userFromReq(req) {
    const t = readToken(getCookie(req, 'ryvon_user'));
    return t ? await store.getUser(t.email) : null;
  }

  function emailBody(code) {
    const mins = Math.round(OTP_TTL / 60000);
    return {
      subject: `Your RYVON login code: ${code}`,
      text: `Your RYVON login code is ${code}\n\nIt is valid for ${mins} minutes. Do not share it with anyone.\nIf you did not ask for this code, you can ignore this email.\n\n- RYVON`,
      html: `<div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px;color:#15181d">
        <h2 style="letter-spacing:.08em;margin:0 0 16px">RYVON</h2>
        <p>Your login code is</p>
        <p style="font-size:34px;font-weight:700;letter-spacing:.3em;margin:8px 0 16px">${code}</p>
        <p style="color:#555">It is valid for ${mins} minutes. Do not share it with anyone.<br>If you did not ask for this code, you can ignore this email.</p></div>`
    };
  }

  /* ---------- routes ---------- */
  async function handle(req, res, p) {
    const m = req.method;

    if (p === '/api/auth/me' && m === 'GET') {
      const u = await userFromReq(req);
      return u ? json(res, 200, { user: publicUser(u) }) : json(res, 401, { error: 'Not logged in.' });
    }
    if (m !== 'POST') return json(res, 404, { error: 'Not found.' });
    if (req.headers['x-ryvon'] !== '1') return json(res, 403, { error: 'Blocked.' });   // dusri site se POST roko

    if (p === '/api/auth/logout') {
      return json(res, 200, { ok: true }, { 'Set-Cookie': cookieHeader(req, '', 0) });
    }

    if (p === '/api/auth/use-offer') {
      const u = await userFromReq(req);
      if (!u) return json(res, 401, { error: 'Please log in.' });
      const upd = await store.updateUser(u.email, { welcomeOffer: false });
      return json(res, 200, { user: publicUser(upd || u) });
    }

    if (p === '/api/auth/request-otp') {
      if (ipLimited(clientIp(req))) return json(res, 429, { error: 'Too many requests. Please try again later.' });
      const email = normEmail((await readJson(req)).email);
      if (!validEmail(email)) return json(res, 400, { error: 'Enter a valid email address.' });

      const now = Date.now(), rec = otps.get(email);
      if (rec && now - rec.sentAt < RESEND_GAP) {
        const wait = Math.ceil((RESEND_GAP - (now - rec.sentAt)) / 1000);
        return json(res, 429, { error: `A code was just sent. You can ask for a new one in ${wait} seconds.`, retryAfter: wait, cooldown: true });
      }
      const sends = (rec ? rec.sends : []).filter(t => now - t < 3600e3);
      if (sends.length >= MAX_SENDS_PER_HOUR) return json(res, 429, { error: 'Too many codes requested for this email. Please try again in an hour.' });

      const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
      otps.set(email, { hash: hashOtp(email, code), exp: now + OTP_TTL, tries: 0, sentAt: now, sends: [...sends, now] });
      try { await mailer.send({ to: email, ...emailBody(code) }); }
      catch (e) {
        console.error('Email nahi bhej paaye:', e.message);
        otps.delete(email);
        return json(res, 502, { error: 'We could not send the email right now. Please try again in a moment.' });
      }
      // Jawab har email ke liye ek jaisa hai (pata nahi chalta ki account pehle se hai ya nahi)
      return json(res, 200, { ok: true, resend: Math.round(RESEND_GAP / 1000), dev: !!mailer.dev });
    }

    if (p === '/api/auth/verify-otp') {
      if (ipLimited(clientIp(req))) return json(res, 429, { error: 'Too many requests. Please try again later.' });
      const body = await readJson(req);
      const email = normEmail(body.email), code = String(body.otp || '').replace(/\s/g, '');
      const rec = otps.get(email);
      if (!rec || rec.exp < Date.now()) { otps.delete(email); return json(res, 400, { error: 'This code has expired. Please ask for a new one.', expired: true }); }
      if (rec.tries >= MAX_TRIES) { otps.delete(email); return json(res, 429, { error: 'Too many wrong tries. Please ask for a new code.', expired: true }); }
      if (!/^\d{6}$/.test(code) || !crypto.timingSafeEqual(hashOtp(email, code), rec.hash)) {
        rec.tries++;
        const left = MAX_TRIES - rec.tries;
        if (left <= 0) { otps.delete(email); return json(res, 429, { error: 'Too many wrong tries. Please ask for a new code.', expired: true }); }
        return json(res, 400, { error: `That code is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.` });
      }

      let user = await store.getUser(email), isNew = false;
      if (!user) {
        const name = cleanName(body.name);
        if (!body.name) return json(res, 200, { ok: true, needName: true });          // code sahi hai, bas naam chahiye (code abhi bhi valid rehta hai)
        if (name.length < 2 || name.length > 30) return json(res, 400, { error: 'Enter your name (2 to 30 characters).' });
        user = await store.createUser({ email, name, welcomeOffer: true, createdAt: Date.now() });
        if (!user) user = await store.getUser(email);                                  // do tab ek saath khule to
        isNew = true;
      }
      otps.delete(email);                                                              // OTP sirf ek baar chalta hai
      const token = sign({ email, exp: Date.now() + SESSION_DAYS * 864e5 });
      return json(res, 200, { user: publicUser(user), isNew }, { 'Set-Cookie': cookieHeader(req, token, SESSION_DAYS * 86400) });
    }

    return json(res, 404, { error: 'Not found.' });
  }

  return { handle, userFromReq };
}
module.exports = { createAuth };