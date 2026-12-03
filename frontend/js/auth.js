// ===== Login / Signup: email par OTP =====
// Customer email daalta hai -> server 6-digit OTP email karta hai -> OTP daalte hi login.
// Naya customer ho to naam poochkar account bhi ban jaata hai. Password ki zaroorat nahi.
const AUTH = {
  image: 'images/login.jpg',        // popup ki side wali photo
  fallbackImage: 'images/shirts.jpg',
  offerDelayMs: 3000                // homepage par signup offer kitne time baad dikhe
};

/* ---------- user (display ke liye browser mein copy, asli login server ke cookie se hota hai) ---------- */
const USER_KEY = 'ryvon_user';
try { localStorage.removeItem('ryvon_users'); localStorage.removeItem('ryvon_session'); } catch (e) {}   // purane browser-wale accounts
function getUser() { try { return JSON.parse(localStorage.getItem(USER_KEY)) || null; } catch (e) { return null; } }
function setUserCache(u) { try { u ? localStorage.setItem(USER_KEY, JSON.stringify(u)) : localStorage.removeItem(USER_KEY); } catch (e) {} }
const toUser = s => s ? { email: s.email, username: s.name, welcomeOffer: !!s.welcomeOffer } : null;
function welcomePercent() { const u = getUser(); return u && u.welcomeOffer ? WELCOME_PERCENT : 0; }

async function apiAuth(path, body) {
  const res = await fetch('/api/auth/' + path, {
    method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-Ryvon': '1' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  let data = {}; try { data = await res.json(); } catch (e) {}
  return { ok: res.ok, status: res.status, data };
}
async function useWelcomeOffer() {     // pehla order hone ke baad: server par offer "use ho gaya" mark karo
  try { const r = await apiAuth('use-offer', {}); if (r.ok) { setUserCache(toUser(r.data.user)); authChanged(); } } catch (e) {}
}
function authChanged() {
  refreshHeader();
  document.dispatchEvent(new CustomEvent('auth:changed'));
}
// Server se poochho ki login hai ya nahi (page khulte hi, aur order ke baad)
async function syncUser() {
  try {
    const r = await apiAuth('me');
    const u = r.ok ? toUser(r.data.user) : null;
    const before = JSON.stringify(getUser());
    setUserCache(u);
    if (JSON.stringify(u) !== before) authChanged();
  } catch (e) { /* server band hai: jo hai wahi rehne do */ }
}
syncUser();

/* ---------- header link ---------- */
let authLink = document.getElementById('authLink');
if (!authLink) {
  const actionsBar = document.querySelector('.actions');
  authLink = document.createElement('a');
  authLink.href = '#'; authLink.id = 'authLink';
  if (actionsBar) actionsBar.insertBefore(authLink, document.getElementById('cartLink'));
}
function refreshHeader() {
  const u = getUser();
  const top = authLink.querySelector('.hd-acc-top');
  if (top) top.textContent = u ? `Hello, ${u.username}` : 'Hello, sign in';
  else authLink.textContent = u ? `Hi, ${u.username}` : 'Login';
  authLink.setAttribute('aria-label', u ? 'Your account' : 'Log in or sign up');
}
authLink.addEventListener('click', e => { e.preventDefault(); openAuth(getUser() ? 'account' : 'login'); });
document.addEventListener('click', e => {
  const t = e.target.closest('[data-open-auth]');
  if (t) { e.preventDefault(); openAuth(t.dataset.openAuth); }
});
refreshHeader();

/* ---------- popup ---------- */
let pop = null, opener = null, step = 'email', pendingEmail = '', resendTimer = null;
const NET_ERR = 'Cannot reach the server. Start the backend (node server.js) and open the site at http://localhost:3000';
const OLD_SERVER = 'The server is running an old version without OTP login. Replace the backend files (server.js, store.js, auth.js, mailer.js), stop the server with Ctrl+C and start it again with: node server.js';

function build() {
  pop = document.createElement('div');
  pop.className = 'auth-pop';
  pop.innerHTML = `
  <div class="auth-box" role="dialog" aria-modal="true" aria-labelledby="authTitle">
    <button type="button" class="auth-close" aria-label="Close">&times;</button>
    <div class="auth-side" style="background-image:url('${AUTH.image}'),url('${AUTH.fallbackImage}')">
      <div class="auth-side-text">
        <p class="auth-badge" id="sideBadge"></p>
        <h2 id="authTitle"></h2>
        <p id="sideText"></p>
      </div>
    </div>
    <div class="auth-main">

      <form class="auth-panel" id="emailForm" novalidate data-panel="email">
        <h3 class="auth-h">Log in or sign up</h3>
        <div class="af"><label for="ae-email">Email</label>
          <input id="ae-email" type="email" autocomplete="email" inputmode="email" aria-describedby="ae-err">
          <span class="ae" id="ae-err" role="alert"></span></div>
        <button class="btn auth-submit" type="submit" id="sendBtn">Send OTP</button>
        <p class="auth-note">We will email you a 6-digit code. No password needed.<br>New here? Your account is created automatically.<br>By continuing you agree to our <a href="terms.html">Terms</a> and <a href="privacy.html">Privacy Policy</a>.</p>
      </form>

      <form class="auth-panel" id="otpForm" novalidate data-panel="otp" hidden>
        <h3 class="auth-h">Enter your code</h3>
        <p class="otp-lead">We sent a 6-digit code to <strong id="otpTo"></strong></p>
        <div class="af"><label for="ao-code">One-time code</label>
          <input id="ao-code" class="otp-input" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" aria-describedby="ao-err"></div>
        <div class="af" id="nameWrap" hidden><label for="ao-name">Your name</label>
          <input id="ao-name" autocomplete="given-name" maxlength="30" placeholder="What should we call you?" aria-describedby="ao-err"></div>
        <span class="ae" id="ao-err" role="alert"></span>
        <p class="auth-note dev-note" id="devNote" hidden>Email is not set up on the server yet, so the code is printed in the server terminal.</p>
        <button class="btn auth-submit" type="submit" id="verifyBtn">Verify and continue</button>
        <div class="otp-actions">
          <button type="button" class="auth-link" id="resendBtn" disabled>Resend code</button>
          <button type="button" class="auth-link" id="changeEmail">Change email</button>
        </div>
      </form>

      <div class="auth-panel auth-done" data-panel="done" hidden>
        <div class="auth-tick" aria-hidden="true">&#10003;</div>
        <h3 id="doneTitle"></h3>
        <p id="doneText"></p>
        <button type="button" class="btn" data-close>Start shopping</button>
      </div>

      <div class="auth-panel auth-done" data-panel="account" hidden>
        <h3 id="accName"></h3>
        <p id="accEmail"></p>
        <p class="auth-offer" id="accOffer"></p>
        <a class="btn" href="orders.html">My orders</a>
        <button type="button" class="btn btn-line" id="logoutBtn">Log out</button>
      </div>
    </div>
  </div>`;

  pop.addEventListener('click', e => {
    if (e.target === pop || e.target.closest('.auth-close, [data-close]')) closeAuth();
  });
  pop.querySelector('#emailForm').addEventListener('submit', onSendOtp);
  pop.querySelector('#otpForm').addEventListener('submit', onVerify);
  pop.querySelector('#resendBtn').addEventListener('click', () => sendOtp(pendingEmail, true));
  pop.querySelector('#changeEmail').addEventListener('click', () => { clearInterval(resendTimer); show('email'); pop.querySelector('#ae-email').focus(); });
  pop.querySelector('#ao-code').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); });
  pop.querySelector('#logoutBtn').addEventListener('click', async () => {
    try { await apiAuth('logout', {}); } catch (e) {}
    setUserCache(null); authChanged(); closeAuth();
  });
}

function show(v) {
  step = v;
  const u = getUser();
  const side = {
    email:   ['New customer offer', `${WELCOME_PERCENT}% off your first order`, 'Log in or sign up with your email. New here? Your discount is applied automatically.'],
    otp:     ['Check your email', 'Enter the code', 'Codes are valid for 5 minutes. Do not share it with anyone.'],
    done:    ['You are in', 'Welcome to RYVON', 'Happy shopping.'],
    account: ['Your account', u ? `Hi, ${u.username}` : 'Hi', 'Good to see you again.']
  }[v];
  pop.querySelector('#sideBadge').textContent = side[0];
  pop.querySelector('#authTitle').textContent = side[1];
  pop.querySelector('#sideText').textContent = side[2];
  pop.querySelectorAll('[data-panel]').forEach(p => (p.hidden = p.dataset.panel !== v));
  if (v === 'account' && u) {
    pop.querySelector('#accName').textContent = u.username;
    pop.querySelector('#accEmail').textContent = u.email;
    pop.querySelector('#accOffer').textContent = u.welcomeOffer
      ? `Your ${WELCOME_PERCENT}% welcome offer is ready. It is applied automatically on your first order.` : '';
  }
}

const maskEmail = e => { const [l, d] = e.split('@'); return `${l.slice(0, 2)}${'*'.repeat(Math.max(2, l.length - 2))}@${d}`; };
const setErr = (id, msg) => { pop.querySelector('#' + id).textContent = msg || ''; };

function startResend(secs) {
  const btn = pop.querySelector('#resendBtn');
  clearInterval(resendTimer);
  let left = secs;
  const tick = () => {
    if (left <= 0) { clearInterval(resendTimer); btn.disabled = false; btn.textContent = 'Resend code'; return; }
    btn.disabled = true; btn.textContent = `Resend code in ${left}s`; left--;
  };
  tick(); resendTimer = setInterval(tick, 1000);
}

function goToOtp(email, dev, resendSecs, note) {
  pendingEmail = email;
  pop.querySelector('#otpTo').textContent = maskEmail(email);
  pop.querySelector('#devNote').hidden = !dev;
  pop.querySelector('#nameWrap').hidden = true;
  pop.querySelector('#ao-code').value = ''; pop.querySelector('#ao-name').value = '';
  setErr('ao-err', note || '');
  show('otp'); startResend(resendSecs || 30);
  pop.querySelector('#ao-code').focus();
}

async function sendOtp(email, isResend) {
  const btn = pop.querySelector(isResend ? '#resendBtn' : '#sendBtn');
  const label = btn.textContent;
  btn.disabled = true; if (!isResend) btn.textContent = 'Sending...';
  try {
    const r = await apiAuth('request-otp', { email });
    if (r.ok) { goToOtp(email, r.data.dev, r.data.resend); if (isResend) setErr('ao-err', ''); }
    else if (r.data.cooldown) goToOtp(email, false, r.data.retryAfter, 'A code was just sent. Please check your email (and spam folder).');
    else {
      const msg = r.status === 404 || r.status === 405 ? OLD_SERVER : (r.data.error || 'Could not send the code.');
      setErr(isResend ? 'ao-err' : 'ae-err', msg);
    }
  } catch (e) { setErr(isResend ? 'ao-err' : 'ae-err', NET_ERR); }
  if (!isResend) { btn.disabled = false; btn.textContent = label; }
}

function onSendOtp(e) {
  e.preventDefault();
  const email = pop.querySelector('#ae-email').value.trim().toLowerCase();
  const input = pop.querySelector('#ae-email');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { input.setAttribute('aria-invalid', 'true'); setErr('ae-err', 'Enter a valid email address.'); input.focus(); return; }
  input.removeAttribute('aria-invalid'); setErr('ae-err', '');
  sendOtp(email, false);
}

async function onVerify(e) {
  e.preventDefault();
  const code = pop.querySelector('#ao-code').value, nameWrap = pop.querySelector('#nameWrap');
  const name = pop.querySelector('#ao-name').value.trim();
  if (!/^\d{6}$/.test(code)) { setErr('ao-err', 'Enter the 6-digit code from your email.'); pop.querySelector('#ao-code').focus(); return; }
  if (!nameWrap.hidden && name.length < 2) { setErr('ao-err', 'Enter your name to finish creating your account.'); pop.querySelector('#ao-name').focus(); return; }
  const btn = pop.querySelector('#verifyBtn'); btn.disabled = true; btn.textContent = 'Checking...';
  try {
    const r = await apiAuth('verify-otp', { email: pendingEmail, otp: code, name: nameWrap.hidden ? undefined : name });
    if (r.ok && r.data.needName) {
      nameWrap.hidden = false; setErr('ao-err', 'Code accepted. Tell us your name to finish creating your account.');
      pop.querySelector('#ao-name').focus();
    } else if (r.ok && r.data.user) {
      clearInterval(resendTimer);
      setUserCache(toUser(r.data.user)); authChanged();
      if (r.data.isNew) {
        pop.querySelector('#doneTitle').textContent = `Welcome, ${r.data.user.name}!`;
        pop.querySelector('#doneText').textContent = `Your ${WELCOME_PERCENT}% discount is saved to your account. It is applied automatically on your first order.`;
        show('done'); pop.querySelector('[data-close]').focus();
      } else closeAuth();
    } else {
      setErr('ao-err', r.status === 404 || r.status === 405 ? OLD_SERVER : (r.data.error || 'Could not verify the code.'));
      if (r.data.expired) { pop.querySelector('#ao-code').value = ''; }
      else pop.querySelector('#ao-code').select();
    }
  } catch (err) { setErr('ao-err', NET_ERR); }
  btn.disabled = false; btn.textContent = 'Verify and continue';
}

function onKey(e) {
  if (e.key === 'Escape') return closeAuth();
  if (e.key !== 'Tab') return;
  const items = [...pop.querySelectorAll('button:not([disabled]), input, a[href]')].filter(el => el.offsetParent !== null);
  const first = items[0], last = items[items.length - 1];
  if (!first) return;
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

function openAuth(v = 'login') {
  if (!pop) build();
  if (!pop.isConnected) {
    opener = document.activeElement;
    document.body.appendChild(pop);
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(() => pop.classList.add('show'));
  }
  if (v === 'account' && getUser()) show('account');
  else if (step === 'otp' && pendingEmail && v !== 'account') show('otp');
  else show('email');
  const first = pop.querySelector('[data-panel]:not([hidden]) input, [data-panel]:not([hidden]) button');
  if (first) first.focus();
}

function closeAuth() {
  if (!pop || !pop.isConnected) return;
  pop.classList.remove('show');
  document.body.style.overflow = '';
  document.removeEventListener('keydown', onKey);
  setTimeout(() => pop.remove(), 300);
  if (opener && opener.focus) opener.focus();
}

/* ---------- automatic signup offer on the homepage ---------- */
if (document.body.hasAttribute('data-auth-offer') && !getUser()) {
  const KEY = 'ryvon_offer_seen';
  const force = location.search.includes('offer');
  if (force || !sessionStorage.getItem(KEY)) {
    setTimeout(() => {
      const go = () => { if (getUser()) return; sessionStorage.setItem(KEY, '1'); openAuth('signup'); };
      if (document.querySelector('.promo-pop.show')) {
        document.addEventListener('promo:closed', () => setTimeout(go, 500), { once: true });
      } else go();
    }, force ? 500 : AUTH.offerDelayMs);
  }
}