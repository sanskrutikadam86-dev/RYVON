'use strict';
// RYVON backend: products + photo uploads + admin login.
// Database: MongoDB (mongoUri dene par) ya JSON file. Chalane ke liye:  node server.js
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const dns = require('node:dns');
const { createStore } = require('./store');
const { createMailer } = require('./mailer');
const { createAuth } = require('./auth');
const { createOrders } = require('./orders');

const ROOT = __dirname;
const CONFIG_FILE = path.join(ROOT, 'config.json');
const DATA_DIR = path.join(ROOT, 'data');

/* ---------------- config ---------------- */
let config = { port: 3000, host: '127.0.0.1', adminPassword: '', sessionSecret: '', mongoUri: '', mongoPassword: '', mongoDb: 'ryvon' };
try { config = { ...config, ...JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')) }; } catch (e) {}
if (!config.adminPassword || config.adminPassword === 'change-me') {
  config.adminPassword = crypto.randomBytes(7).toString('base64url');
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
  console.log('\nPehli baar chala: admin password ban gaya. config.json mein bhi likha hai.');
}

if (!config.sessionSecret) {                       // customer login cookie ko sign karne ki chaabi (apne aap ban jaati hai)
  config.sessionSecret = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
}
if (process.env.ADMIN_PASSWORD) config.adminPassword = process.env.ADMIN_PASSWORD;
if (process.env.SESSION_SECRET) config.sessionSecret = process.env.SESSION_SECRET;
if (process.env.MONGODB_URI) config.mongoUri = process.env.MONGODB_URI;   // password config file mein na rakhna ho to ye use karo
if (process.env.MONGODB_DB) config.mongoDb = process.env.MONGODB_DB;

// Connection string ki aam galtiyan pakdo
if (config.mongoUri) {
  // Aasaan tareeka: link jaisa Atlas ne diya waisa rakho (<db_password> ke saath) aur password alag "mongoPassword" mein likho.
  // Special character (@ : / # jaise) apne aap sahi tarah se handle ho jaate hain.
  if (config.mongoPassword && config.mongoUri.includes('<db_password>')) {
    config.mongoUri = config.mongoUri.replace('<db_password>', encodeURIComponent(config.mongoPassword));
  }
  if (config.mongoUri.includes('<db_password>')) {
    console.error('\nconfig.json mein link ke andar abhi "<db_password>" likha hai. Use apne asli password se badlo (< > hata ke),\nya "mongoPassword": "tumhara-password" alag line mein likho.\n');
    process.exit(1);
  }
  if (/:<[^>@]*>@/.test(config.mongoUri)) {
    console.error('\nconfig.json ke link mein password ke aas paas < > bache hue hain. Unhe hata do.\n');
    process.exit(1);
  }
}

// Atlas ka "mongodb+srv://" link DNS se address dhundta hai. Kuch computers/internet providers par ye fail hota hai
// (error: querySrv ECONNREFUSED). Isliye Google/Cloudflare DNS use karte hain. Band karna ho to config.json mein "dnsServers": []
if (config.mongoUri && config.mongoUri.startsWith('mongodb+srv://')) {
  const servers = Array.isArray(config.dnsServers) ? config.dnsServers : ['8.8.8.8', '1.1.1.1'];
  if (servers.length) { try { dns.setServers(servers); } catch (e) { console.error('DNS servers set nahi hue:', e.message); } }
}

/* ---------------- frontend folder ---------------- */
const candidates = [config.frontendDir, '../frontend', '../ryvon'].filter(Boolean).map(d => path.resolve(ROOT, d));
const FRONT = candidates.find(d => fs.existsSync(path.join(d, 'index.html')));
if (!FRONT) { console.error('Frontend folder nahi mila (index.html wala). config.json mein "frontendDir" likho.'); process.exit(1); }
const UPLOAD_DIR = path.join(FRONT, 'images', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

/* ---------------- catalog (categories, styles, sizes) ---------------- */
function loadCatalog() {
  const src = fs.readFileSync(path.join(FRONT, 'js', 'products.js'), 'utf8');
  return vm.runInNewContext(src + '\n;JSON.stringify({categories,styles,ALL_SIZES,products})', {});
}
const catalog = () => JSON.parse(loadCatalog());
function sizeLabelFn() {            // site ke products.js wali sizeLabel (jaise "S (30)") server par bhi
  const src = fs.readFileSync(path.join(FRONT, 'js', 'products.js'), 'utf8');
  return vm.runInNewContext(src + '\n;sizeLabel', {});
}

/* ---------------- database ---------------- */
// Pehli baar database khaali ho to ye products daale jaate hain:
// pehle backend/data/db.json ke (admin se jode hue) products, nahi to frontend ke sample products.
function seedProducts() {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'db.json'), 'utf8'));
    if (Array.isArray(j.products) && j.products.length) return j.products;
  } catch (e) {}
  return catalog().products;
}
const mailer = createMailer(config);
const store = createStore({ mongoUri: config.mongoUri, mongoDb: config.mongoDb, dataDir: DATA_DIR, seed: seedProducts });

/* ---------------- helpers ---------------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.woff2': 'font/woff2' };

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(body);
}
function json(res, status, obj, headers = {}) {
  send(res, status, JSON.stringify(obj), { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
}
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0, tooBig = false;
    req.on('data', c => { size += c.length; if (size > limit) tooBig = true; else chunks.push(c); });
    req.on('end', () => tooBig ? reject(Object.assign(new Error('File is too large.'), { status: 413 })) : resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function readJson(req) {
  const buf = await readBody(req, 200 * 1024);
  try { return JSON.parse(buf.toString('utf8') || '{}'); } catch (e) { throw Object.assign(new Error('Bad data.'), { status: 400 }); }
}

/* ---------------- admin login ---------------- */
const sessions = new Map();   // token -> expiry
const attempts = new Map();   // ip -> [timestamps]
const sha = s => crypto.createHash('sha256').update(String(s)).digest();
function getCookie(req, name) {
  const m = (req.headers.cookie || '').split(';').map(c => c.trim()).find(c => c.startsWith(name + '='));
  return m ? m.slice(name.length + 1) : '';
}
function isAuthed(req) {
  const exp = sessions.get(getCookie(req, 'ryvon_admin'));
  return !!exp && exp > Date.now();
}
function tooManyAttempts(ip) {
  const now = Date.now();
  const list = (attempts.get(ip) || []).filter(t => now - t < 10 * 60 * 1000);
  attempts.set(ip, list);
  return list.length >= 5;
}

/* ---------------- product validation ---------------- */
function validImage(im) {
  return typeof im === 'string' && /^images\/[A-Za-z0-9._\/-]+$/.test(im) && !im.includes('..') && fs.existsSync(path.join(FRONT, im));
}
// Product ki saari photos (main + har colour ki)
const imagesOf = p => [...(p.images || []), ...(p.colours || []).flatMap(c => c.images || [])];
function mergeVariants(p, existing, edits) {
  if (!existing && !(edits && edits.length)) return undefined;           // is product ka stock track nahi hota
  const names = p.colours.length ? p.colours.map(c => c.name) : [''];
  const old = new Map((existing || []).map(v => [`${v.colour}|${v.size}`, v.qty]));
  const set = new Map((edits || []).map(v => [`${v.colour}|${v.size}`, v.qty]));
  return names.flatMap(cn => p.sizes.map(sz => {
    const k = `${cn}|${sz}`;
    return { colour: cn, size: sz, qty: set.has(k) ? set.get(k) : (old.has(k) ? old.get(k) : 0) };
  }));
}
// Customers ko stock ki poori ginti nahi dikhate (10 se zyada ho to "10")
const publicProduct = p => p.variants ? { ...p, variants: p.variants.map(v => ({ colour: v.colour, size: v.size, qty: Math.min(v.qty, 10) })) } : p;
const strip = s => String(s == null ? '' : s).replace(/[<>"`\\]/g, '').replace(/\s+/g, ' ').trim();
function clean(b, cat) {
  const name = strip(b.name), fabric = strip(b.fabric), desc = strip(b.desc);
  if (name.length < 2 || name.length > 80) return { error: 'Name must be 2 to 80 characters.' };
  if (!cat.categories[b.cat]) return { error: 'Choose a category.' };
  if (!cat.styles[b.cat].includes(b.style)) return { error: 'Choose a style from this category.' };
  const price = Number(b.price);
  if (!Number.isInteger(price) || price < 1 || price > 1000000) return { error: 'Price must be a whole number in rupees.' };
  const sizes = cat.ALL_SIZES.filter(s => Array.isArray(b.sizes) && b.sizes.includes(s));
  if (!sizes.length) return { error: 'Select at least one size.' };
  if (fabric.length > 60) return { error: 'Fabric is too long (60 characters max).' };
  if (desc.length > 500) return { error: 'Description is too long (500 characters max).' };
  const images = Array.isArray(b.images) ? b.images : [];
  if (images.length > 8) return { error: 'You can add up to 8 photos.' };
  if (!images.every(validImage)) return { error: 'One of the photos is missing. Please upload it again.' };

  const rawColours = Array.isArray(b.colours) ? b.colours : [];
  if (rawColours.length > 8) return { error: 'You can add up to 8 colours.' };
  const colours = [], seen = new Set();
  for (const c of rawColours) {
    const cname = strip(c && c.name), hex = String((c && c.hex) || '').trim();
    if (cname.length < 1 || cname.length > 30) return { error: 'Each colour needs a name (up to 30 characters).' };
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return { error: `Pick a colour shade for "${cname}".` };
    if (seen.has(cname.toLowerCase())) return { error: `The colour "${cname}" is added twice.` };
    seen.add(cname.toLowerCase());
    const cimgs = Array.isArray(c.images) ? c.images : [];
    if (cimgs.length > 8) return { error: `"${cname}" can have up to 8 photos.` };
    if (!cimgs.every(validImage)) return { error: `A photo of "${cname}" is missing. Please upload it again.` };
    colours.push({ name: cname, hex: hex.toLowerCase(), images: cimgs });
  }
  // Stock: sirf wahi cells set hote hain jo bheje gaye, baaki jaise hain waise rehte hain (orders se ghate hue number mit na jaayein)
  let stockEdits = null;
  if (b.variants !== undefined) {
    if (!Array.isArray(b.variants) || b.variants.length > 400) return { error: 'Stock data is not valid.' };
    stockEdits = [];
    const names = colours.length ? colours.map(c => c.name) : [''];
    for (const v of b.variants) {
      const cn = strip(v && v.colour), sz = String((v && v.size) || ''), q = Number(v && v.qty);
      if (!names.includes(cn) || !sizes.includes(sz)) continue;           // jo combination ab hai hi nahi
      if (!Number.isInteger(q) || q < 0 || q > 99999) return { error: 'Stock must be a whole number (0 or more).' };
      stockEdits.push({ colour: cn, size: sz, qty: q });
    }
  }
  return { product: { name, cat: b.cat, style: b.style, price, sizes, colours, fabric, desc, images, featured: !!b.featured }, stockEdits };
}
async function removeUnused(paths) {
  const used = await store.usedImages();
  for (const p of paths) {
    if (p.startsWith('images/uploads/') && !used.has(p)) fs.unlink(path.join(FRONT, p), () => {});
  }
}

/* ---------------- image upload ---------------- */
function detectImage(buf) {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 12 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length > 12 && buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'webp';
  return null;
}

/* ---------------- API ---------------- */
const auth = createAuth({ store, config, json: (...a) => json(...a), readJson: (...a) => readJson(...a), mailer });
const orders = createOrders({ store, config, json: (...a) => json(...a), readJson: (...a) => readJson(...a), mailer, auth, sizeLabelFn });
async function api(req, res, p) {
  const m = req.method;
  if (p.startsWith('/api/auth/')) return await auth.handle(req, res, p);
  if (p === '/api/orders' || p.startsWith('/api/orders/')) return await orders.handle(req, res, p);
  if (p === '/api/health' && m === 'GET') return json(res, 200, { ok: true, database: store.kind });
  if (p === '/api/products' && m === 'GET') return json(res, 200, (await store.list()).map(publicProduct));

  if (p === '/api/admin/login' && m === 'POST') {
    const ip = req.socket.remoteAddress || 'x';
    if (tooManyAttempts(ip)) return json(res, 429, { error: 'Too many tries. Please wait 10 minutes.' });
    const body = await readJson(req);
    if (!crypto.timingSafeEqual(sha(body.password), sha(config.adminPassword))) {
      attempts.get(ip).push(Date.now());
      return json(res, 401, { error: 'Wrong password.' });
    }
    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, Date.now() + 12 * 3600 * 1000);
    const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
    return json(res, 200, { ok: true }, { 'Set-Cookie': `ryvon_admin=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200${secure}` });
  }

  if (!p.startsWith('/api/admin/')) return json(res, 404, { error: 'Not found.' });
  const authed = isAuthed(req);
  if (p === '/api/admin/me' && m === 'GET') return json(res, authed ? 200 : 401, { ok: authed });
  if (!authed) return json(res, 401, { error: 'Please log in.' });
  if (m !== 'GET' && req.headers['x-admin'] !== '1') return json(res, 403, { error: 'Blocked.' });

  if (p.startsWith('/api/admin/orders')) return await orders.handleAdmin(req, res, p, new URL(req.url, 'http://localhost'));

  if (p === '/api/admin/logout' && m === 'POST') {
    sessions.delete(getCookie(req, 'ryvon_admin'));
    return json(res, 200, { ok: true }, { 'Set-Cookie': 'ryvon_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
  }
  if (p === '/api/admin/products' && m === 'GET') return json(res, 200, await store.list());

  if (p === '/api/admin/products' && m === 'POST') {
    const r = clean(await readJson(req), catalog());
    if (r.error) return json(res, 400, { error: r.error });
    const variants = mergeVariants(r.product, undefined, r.stockEdits);
    return json(res, 201, await store.create(variants ? { ...r.product, variants } : r.product));
  }

  const mm = p.match(/^\/api\/admin\/products\/(\d+)$/);
  if (mm) {
    const id = Number(mm[1]);
    if (m === 'PUT') {
      const r = clean(await readJson(req), catalog());
      if (r.error) return json(res, 400, { error: r.error });
      const current = (await store.list()).find(x => x.id === id);
      if (!current) return json(res, 404, { error: 'Product not found.' });
      const variants = mergeVariants(r.product, current.variants, r.stockEdits);
      const out = await store.replace(id, variants ? { ...r.product, variants } : r.product);
      if (!out) return json(res, 404, { error: 'Product not found.' });
      const keep = imagesOf(r.product);
      await removeUnused(imagesOf(out.old).filter(x => !keep.includes(x)));
      return json(res, 200, out.product);
    }
    if (m === 'DELETE') {
      const gone = await store.remove(id);
      if (!gone) return json(res, 404, { error: 'Product not found.' });
      await removeUnused(imagesOf(gone));
      return json(res, 200, { ok: true });
    }
  }

  if (p === '/api/admin/upload' && m === 'POST') {
    const buf = await readBody(req, 8 * 1024 * 1024);
    const ext = detectImage(buf);
    if (!ext) return json(res, 400, { error: 'Only JPG, PNG or WebP photos are allowed.' });
    const name = crypto.randomBytes(8).toString('hex') + '.' + ext;
    fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
    return json(res, 201, { path: 'images/uploads/' + name });
  }
  return json(res, 404, { error: 'Not found.' });
}

/* ---------------- website files ---------------- */
async function serveProductsJs(res) {
  const file = path.join(FRONT, 'js', 'products.js');
  let src = fs.readFileSync(file, 'utf8');
  const a = src.indexOf('// PRODUCTS-START'), b = src.indexOf('// PRODUCTS-END');
  if (a >= 0 && b > a) {
    const list = JSON.stringify((await store.list()).map(publicProduct), null, 1);
    src = src.slice(0, a) + '// PRODUCTS-START\nconst products = ' + list + ';\n' + src.slice(b);
  }
  send(res, 200, src, { 'Content-Type': MIME['.js'], 'Cache-Control': 'no-store' });
}
function serveStatic(req, res, p) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Not allowed.' });
  if (p === '/admin') return send(res, 301, '', { Location: '/admin/' });
  if (p.split('/').some(s => s.startsWith('.'))) return send(res, 404, 'Not found');
  let file = path.normalize(path.join(FRONT, p));
  if (file !== FRONT && !file.startsWith(FRONT + path.sep)) return send(res, 403, 'Forbidden');
  fs.stat(file, (err, st) => {
    if (!err && st.isDirectory()) { file = path.join(file, 'index.html'); }
    fs.stat(file, (e2, st2) => {
      if (e2 || !st2.isFile()) return send(res, 404, 'Page not found');
      const ext = path.extname(file).toLowerCase();
      const cache = file.startsWith(UPLOAD_DIR) ? 'public, max-age=86400' : 'no-cache';
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Content-Length': st2.size, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(file).pipe(res);
    });
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const p = decodeURIComponent(url.pathname);
    if (p.startsWith('/api/')) return await api(req, res, p);
    if (p === '/js/products.js') return await serveProductsJs(res);
    return serveStatic(req, res, p);
  } catch (e) {
    if (e instanceof URIError) return send(res, 400, 'Bad request');
    if (e.status) return json(res, e.status, { error: e.message });
    console.error(e);
    json(res, 500, { error: 'Something went wrong on the server.' });
  }
});

(async () => {
  try { await store.init(); }
  catch (e) {
    console.error('\nDatabase se jud nahi paaye:\n  ' + e.message);
    if (config.mongoUri) {
      const m = e.message || '';
      if (/querySrv|ENOTFOUND|EAI_AGAIN|ECONNREFUSED/i.test(m)) {
        console.error('\nYe internet/DNS ka masla hai (password ya IP ka nahi). Ye karke dekho:\n  1. Mobile hotspot se computer connect karke dobara chalao (isse pata chalta hai ki wifi/provider ki wajah se hai)\n  2. Windows mein DNS badlo: Settings > Network > Wi-Fi > DNS server > Manual > 8.8.8.8 aur 1.1.1.1\n  3. Atlas se "standard connection string" lo: Connect > Drivers > Node.js version "2.2.12 or later" chuno, wo link mongodb:// se shuru hota hai\n');
      } else if (/auth|bad auth|credentials/i.test(m)) {
        console.error('\nUsername ya password galat hai. Check karo:\n  1. Link mein <db_password> ki jagah asli password likha hai (< > hata ke)\n  2. Password mein sirf letters/numbers hain. Special character (@ : /) ho to Atlas > Database Access mein password badal do\n');
      } else if (/timed out|ReplicaSetNoPrimary|Server selection/i.test(m)) {
        console.error('\nAtlas tak pahunch nahi paaye. Atlas mein Network Access kholo aur "Add Current IP Address" dabao (ya development ke liye 0.0.0.0/0 allow karo).\n');
      } else {
        console.error('\nConnection string aur internet check karo.\n');
      }
    }
    process.exit(1);
  }
  const port = Number(process.env.PORT || config.port || 3000);
const host = '0.0.0.0';

server.listen(port, host, () => {
    console.log(`\nRYVON server chal gaya:  http://localhost:${config.port}`);
    console.log(`Admin panel:             http://localhost:${config.port}/admin/`);
    console.log(`Admin password:          ${config.adminPassword}`);
    console.log(`Database:                ${store.kind}`);
    console.log(`Email (OTP):             ${mailer.kind}`);
    console.log(`Website files:           ${FRONT}\n`);
  });
})();
process.on('SIGINT', async () => { await store.close(); process.exit(0); });