const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let items = [];
let editingId = null;
let photos = [];           // paths of photos in the form
let colours = [];          // [{ name, hex, images: [], uploading }] colours in the form
let colourTarget = 0;
let ck = 0;                // colour ke liye andar ki id (naam badalne par bhi stock saath rahe)
let stockMap = {};         // { colourId | 'none': { size: qty } }
let stockDirty = new Set(); // jo cells admin ne badle (sirf wahi server ko jaate hain)
let stockTracked = false;  // kya is product ka stock pehle se track hota tha
let opener = null;

/* ---------- api ---------- */
async function api(method, url, body, raw) {
  const opt = { method, credentials: 'same-origin', headers: { 'X-Admin': '1' } };
  if (raw) { opt.headers['Content-Type'] = raw.type; opt.body = raw; }
  else if (body) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  let res;
  try { res = await fetch(url, opt); } catch (e) { throw new Error('Cannot reach the server. Is it running?'); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && url !== '/api/admin/login') { showLogin(); throw new Error('Please log in again.'); }
  if (!res.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}

function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2400);
}

/* ---------- login ---------- */
function showLogin() { $('appView').hidden = true; $('loginView').hidden = false; $('pw').focus(); }
async function showApp() { $('loginView').hidden = true; $('appView').hidden = false; await load(); refreshNewCount(); }

$('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  $('loginErr').textContent = '';
  try { await api('POST', '/api/admin/login', { password: $('pw').value }); $('pw').value = ''; await showApp(); }
  catch (err) { $('loginErr').textContent = err.message; }
});
$('logoutBtn').addEventListener('click', async () => { try { await api('POST', '/api/admin/logout'); } catch (e) {} showLogin(); });

/* ---------- list ---------- */
const fcat = $('fcat');
fcat.innerHTML = '<option value="">All categories</option>' + Object.entries(categories).map(([id, n]) => `<option value="${id}">${esc(n)}</option>`).join('');

async function load() {
  try { items = await api('GET', '/api/admin/products'); renderRows(); }
  catch (e) { toast(e.message); }
}
function stockCell(p) {
  if (!p.variants) return '<span class="muted small">Not tracked</span>';
  const total = p.variants.reduce((n, v) => n + v.qty, 0);
  if (total === 0) return '<span class="st st-cancelled">Out of stock</span>';
  const low = p.variants.some(v => v.qty > 0 && v.qty <= 3);
  return `${total} pcs${low ? ' <span class="st st-packed">Low</span>' : ''}`;
}
function renderRows() {
  const q = $('q').value.trim().toLowerCase(), c = fcat.value;
  const list = items.filter(p => (!c || p.cat === c) && (!q || (p.name + ' ' + p.style).toLowerCase().includes(q)))
    .sort((a, b) => b.id - a.id);
  $('countLabel').textContent = `(${items.length})`;
  $('noRows').hidden = list.length > 0;
  $('rows').innerHTML = list.map(p => `
    <tr>
      <td><span class="thumb" style="background-image:url('/${esc(productImg(p))}'),url('/images/${esc(p.cat)}.jpg')"></span></td>
      <td><span class="name">${esc(p.name)}</span>${p.featured ? '<span class="star">Homepage</span>' : ''}</td>
      <td>${esc(categories[p.cat] || p.cat)}<br><span class="muted small">${esc(p.style || '')}</span></td>
      <td>₹${Number(p.price).toLocaleString('en-IN')}</td>
      <td>${esc((p.sizes || []).join(', '))}<div class="dots">${(p.colours || []).map(c => `<span class="dot" title="${esc(c.name)}" style="background:${esc(c.hex)}"></span>`).join('')}</div></td>
      <td>${stockCell(p)}</td>
      <td class="acts"><button type="button" data-edit="${p.id}">Edit</button><button type="button" class="del" data-del="${p.id}">Delete</button></td>
    </tr>`).join('');
}
$('q').addEventListener('input', renderRows);
fcat.addEventListener('change', renderRows);
$('rows').addEventListener('click', async e => {
  const ed = e.target.closest('[data-edit]'), del = e.target.closest('[data-del]');
  if (ed) openForm(items.find(p => p.id === Number(ed.dataset.edit)), ed);
  if (del) {
    const p = items.find(x => x.id === Number(del.dataset.del));
    if (!confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    try { await api('DELETE', '/api/admin/products/' + p.id); toast('Product deleted'); await load(); } catch (err) { toast(err.message); }
  }
});

/* ---------- form ---------- */
$('f-cat').innerHTML = '<option value="">Select category</option>' + Object.entries(categories).map(([id, n]) => `<option value="${id}">${esc(n)}</option>`).join('');
$('f-sizes').innerHTML = ALL_SIZES.map(s => `<label><input type="checkbox" value="${s}"><span>${s}</span></label>`).join('');

function fillStyles(cat, selected) {
  $('f-style').innerHTML = '<option value="">Select style</option>' + (styles[cat] || []).map(s => `<option ${s === selected ? 'selected' : ''}>${esc(s)}</option>`).join('');
}
$('f-cat').addEventListener('change', () => fillStyles($('f-cat').value, ''));

function openForm(p, trigger) {
  opener = trigger || document.activeElement;
  editingId = p ? p.id : null;
  $('formTitle').textContent = p ? 'Edit product' : 'Add product';
  $('f-name').value = p ? p.name : '';
  $('f-cat').value = p ? p.cat : '';
  fillStyles(p ? p.cat : '', p ? p.style : '');
  $('f-price').value = p ? p.price : '';
  $('f-fabric').value = p ? p.fabric || '' : '';
  $('f-desc').value = p ? p.desc || '' : '';
  $('f-featured').checked = !!(p && p.featured);
  document.querySelectorAll('#f-sizes input').forEach(i => (i.checked = !!(p && p.sizes.includes(i.value))));
  photos = p ? [...(p.images || [])] : [];
  renderPhotos();
  colours = p && p.colours ? p.colours.map(c => ({ _k: ++ck, name: c.name, hex: c.hex, images: [...(c.images || [])], uploading: 0 })) : [];
  stockMap = {}; stockDirty = new Set(); stockTracked = !!(p && p.variants);
  if (p && p.variants) {
    (colours.length ? colours : [{ _k: 'none', name: '' }]).forEach(c => {
      stockMap[c._k] = {};
      p.variants.filter(v => v.colour === c.name).forEach(v => { stockMap[c._k][v.size] = v.qty; });
    });
  }
  $('stockHint').textContent = !p ? 'Enter how many pieces you have of each size. 0 means sold out, so customers cannot order it.'
    : p.variants ? 'Change a number to update stock. Orders reduce it automatically, and cancelling an order adds it back.'
    : 'Stock was not tracked for this product before (customers could order any amount). Enter your stock and save to start tracking.';
  renderColours();
  $('formErr').textContent = '';
  document.querySelectorAll('.adm-form [aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
  $('formView').hidden = false;
  document.body.style.overflow = 'hidden';
  $('f-name').focus();
}
function closeForm() {
  $('formView').hidden = true; document.body.style.overflow = '';
  if (opener && opener.focus) opener.focus();
}
$('addBtn').addEventListener('click', e => openForm(null, e.currentTarget));
$('closeForm').addEventListener('click', closeForm);
$('cancelForm').addEventListener('click', closeForm);
$('formView').addEventListener('click', e => { if (e.target === $('formView')) closeForm(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('formView').hidden) closeForm(); });

/* ---------- photos ---------- */
function renderPhotos(loadingCount = 0) {
  $('photos').innerHTML = photos.map((src, i) => `
    <li>
      <div class="ph" style="background-image:url('/${esc(src)}')"></div>
      ${i === 0 ? '<span class="main-tag">Main</span>' : ''}
      <div class="pbtns">
        <button type="button" data-move="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move photo ${i + 1} earlier">←</button>
        <button type="button" data-move="${i}" data-dir="1" ${i === photos.length - 1 ? 'disabled' : ''} aria-label="Move photo ${i + 1} later">→</button>
        <button type="button" data-rm="${i}" aria-label="Remove photo ${i + 1}">✕</button>
      </div>
    </li>`).join('') + Array.from({ length: loadingCount }, () => '<li><div class="loading">Uploading...</div></li>').join('');
}
$('photos').addEventListener('click', e => {
  const mv = e.target.closest('[data-move]'), rm = e.target.closest('[data-rm]');
  if (mv) { const i = +mv.dataset.move, j = i + +mv.dataset.dir; [photos[i], photos[j]] = [photos[j], photos[i]]; renderPhotos(); }
  if (rm) { photos.splice(+rm.dataset.rm, 1); renderPhotos(); }
});

async function shrink(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error(`${file.name}: please use a JPG, PNG or WebP photo.`);
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  return new Promise(res => c.toBlob(res, type, 0.86));
}
async function addFiles(fileList) {
  const files = [...fileList];
  const room = 8 - photos.length;
  if (files.length > room) { $('formErr').textContent = `You can add up to 8 photos. Only the first ${room} will be uploaded.`; files.length = Math.max(0, room); }
  else $('formErr').textContent = '';
  if (!files.length) return;
  renderPhotos(files.length);
  for (const f of files) {
    try { const blob = await shrink(f); const r = await api('POST', '/api/admin/upload', null, blob); photos.push(r.path); }
    catch (err) { $('formErr').textContent = err.message; }
    renderPhotos(files.length - 1 - files.indexOf(f));
  }
  renderPhotos();
}
$('f-files').addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
const drop = $('drop');
['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', e => addFiles(e.dataTransfer.files));

/* ---------- colours ---------- */
function renderColours() {
  $('colourRows').innerHTML = colours.map((c, i) => `
    <div class="crow" data-i="${i}">
      <div class="crow-top">
        <input type="color" value="${esc(c.hex)}" data-f="hex" aria-label="Shade for colour ${i + 1}">
        <input type="text" value="${esc(c.name)}" maxlength="30" placeholder="Colour name, e.g. Navy" data-f="name" aria-label="Name of colour ${i + 1}">
        <button type="button" class="link-btn" data-rmc="${i}">Remove</button>
      </div>
      <div class="crow-photos">
        <ul class="cphotos">${c.images.map((src, j) => `<li><span class="cph" style="background-image:url('/${esc(src)}')"></span><button type="button" data-cprm="${i}:${j}" aria-label="Remove photo ${j + 1} of this colour">✕</button></li>`).join('')}${c.uploading ? '<li class="cload">Uploading...</li>' : ''}</ul>
        <button type="button" class="btn btn-line small-btn" data-cup="${i}">${c.images.length ? 'Add more photos' : 'Add photos for this colour'}</button>
      </div>
    </div>`).join('');
  $('addColour').hidden = colours.length >= 8;
  renderStock();
}
$('addColour').addEventListener('click', () => { colours.push({ _k: ++ck, name: '', hex: '#1b1d21', images: [], uploading: 0 }); renderColours(); $('colourRows').querySelector('.crow:last-child [data-f="name"]').focus(); });
$('colourRows').addEventListener('input', e => {            // typing par dobara draw nahi karte (cursor na hile)
  const f = e.target.dataset.f; if (!f) return;
  const c = colours[Number(e.target.closest('.crow').dataset.i)];
  c[f] = e.target.value;
  if (f === 'name') { selectedSizes().forEach(s => stockDirty.add(`${c._k}|${s}`)); renderStock(); }   // naam badla to stock naye naam se dobara bhejo
});
$('colourRows').addEventListener('click', e => {
  const rm = e.target.closest('[data-rmc]'), up = e.target.closest('[data-cup]'), pr = e.target.closest('[data-cprm]');
  if (rm) { colours.splice(Number(rm.dataset.rmc), 1); renderColours(); }
  if (up) { colourTarget = Number(up.dataset.cup); $('f-colour-files').click(); }
  if (pr) { const [i, j] = pr.dataset.cprm.split(':').map(Number); colours[i].images.splice(j, 1); renderColours(); }
});
$('f-colour-files').addEventListener('change', async e => {
  const c = colours[colourTarget]; const files = [...e.target.files]; e.target.value = '';
  if (!c || !files.length) return;
  const room = 8 - c.images.length;
  if (files.length > room) { $('formErr').textContent = `A colour can have up to 8 photos. Only the first ${room} will be uploaded.`; files.length = Math.max(0, room); } else $('formErr').textContent = '';
  c.uploading = files.length; renderColours();
  for (const f of files) {
    try { const blob = await shrink(f); const r = await api('POST', '/api/admin/upload', null, blob); c.images.push(r.path); }
    catch (err) { $('formErr').textContent = err.message; }
    c.uploading--; renderColours();
  }
});

/* ---------- stock ---------- */
const selectedSizes = () => [...document.querySelectorAll('#f-sizes input:checked')].map(i => i.value);
const stockRows = () => colours.length ? colours.map(c => ({ key: String(c._k), name: c.name.trim(), label: c.name.trim() || '(unnamed colour)' })) : [{ key: 'none', name: '', label: 'All' }];
function renderStock() {
  const sizes = selectedSizes(), stub = { cat: $('f-cat').value, style: $('f-style').value };
  if (!sizes.length) { $('stockWrap').innerHTML = '<p class="muted small">Select the sizes first. Then you can enter stock for each.</p>'; return; }
  $('stockWrap').innerHTML = `<div class="stock-scroll"><table class="stock-table">
    <thead><tr><th scope="col">${colours.length ? 'Colour' : ''}</th>${sizes.map(s => `<th scope="col">${esc(stub.cat ? sizeLabel(stub, s) : s)}</th>`).join('')}</tr></thead>
    <tbody>${stockRows().map(r => `<tr><th scope="row">${esc(r.label)}</th>${sizes.map(s =>
      `<td><input type="number" min="0" max="99999" step="1" inputmode="numeric" value="${(stockMap[r.key] || {})[s] ?? 0}" data-sk="${r.key}" data-ss="${s}" aria-label="Stock for ${esc(r.label)}, size ${s}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
$('stockWrap').addEventListener('input', e => {
  const k = e.target.dataset.sk, s = e.target.dataset.ss; if (k === undefined) return;
  (stockMap[k] = stockMap[k] || {})[s] = e.target.value;
  stockDirty.add(`${k}|${s}`);
});
['f-sizes', 'f-cat', 'f-style'].forEach(id => $(id).addEventListener('change', renderStock));
function buildVariants() {
  const sendAll = !editingId || !stockTracked;       // naya ya pehle track na hone wala: sab cells bhejo. Warna sirf badle hue.
  return stockRows().flatMap(r => selectedSizes()
    .filter(s => sendAll || stockDirty.has(`${r.key}|${s}`))
    .map(s => ({ colour: r.name, size: s, qty: Math.max(0, Math.floor(Number((stockMap[r.key] || {})[s]) || 0)) })));
}

/* ---------- save ---------- */
$('pForm').addEventListener('submit', async e => {
  e.preventDefault();
  const body = {
    name: $('f-name').value, cat: $('f-cat').value, style: $('f-style').value, price: $('f-price').value,
    fabric: $('f-fabric').value, desc: $('f-desc').value, featured: $('f-featured').checked,
    sizes: [...document.querySelectorAll('#f-sizes input:checked')].map(i => i.value), images: photos,
    colours: colours.map(c => ({ name: c.name.trim(), hex: c.hex, images: c.images })),
    variants: buildVariants()
  };
  const checks = [['f-name', body.name.trim().length >= 2, 'Enter the product name.'], ['f-cat', body.cat, 'Choose a category.'],
    ['f-style', body.style, 'Choose a style.'], ['f-price', Number(body.price) >= 1, 'Enter the price in rupees.'],
    ['f-sizes', body.sizes.length > 0, 'Select at least one size.'],
    ['colourRows', body.colours.every(c => c.name), 'Give every colour a name, or remove the empty one.'],
    ['stockWrap', ![...document.querySelectorAll('#stockWrap input')].some(i => !/^\d+$/.test(i.value.trim())), 'Stock must be whole numbers (0 or more).']];
  document.querySelectorAll('.adm-form [aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
  const bad = checks.find(c => !c[1]);
  if (bad) { $('formErr').textContent = bad[2]; const el = $(bad[0]); if (el.tagName !== 'DIV') el.setAttribute('aria-invalid', 'true'); (el.focus ? el : el.querySelector('input')).focus(); return; }
  $('formErr').textContent = '';
  $('saveBtn').disabled = true; $('saveBtn').textContent = 'Saving...';
  try {
    await (editingId ? api('PUT', '/api/admin/products/' + editingId, body) : api('POST', '/api/admin/products', body));
    closeForm(); toast(editingId ? 'Product updated' : 'Product added'); await load();
  } catch (err) { $('formErr').textContent = err.message; }
  $('saveBtn').disabled = false; $('saveBtn').textContent = 'Save product';
});

/* ---------- orders ---------- */
let orders = [];
const inr = n => '₹' + Number(n).toLocaleString('en-IN');
const when = t => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const NEXT = { placed: ['packed', 'shipped', 'delivered', 'cancelled'], packed: ['shipped', 'delivered', 'cancelled'], shipped: ['delivered', 'cancelled'] };
const LABEL = { placed: 'Placed', packed: 'Packed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };

function setTab(t) {
  $('productsView').hidden = t !== 'products'; $('ordersView').hidden = t !== 'orders';
  $('tabProducts').setAttribute('aria-pressed', t === 'products'); $('tabOrders').setAttribute('aria-pressed', t === 'orders');
  if (t === 'orders') loadOrders();
}
$('tabProducts').addEventListener('click', () => setTab('products'));
$('tabOrders').addEventListener('click', () => setTab('orders'));

async function refreshNewCount() {
  try { const r = await api('GET', '/api/admin/orders?status=placed'); const n = r.orders.length; $('newOrders').hidden = !n; $('newOrders').textContent = n; } catch (e) {}
}
setInterval(() => { if (!$('appView').hidden) refreshNewCount(); }, 60000);

async function loadOrders() {
  const st = $('ordStatus').value;
  try { orders = (await api('GET', '/api/admin/orders' + (st ? `?status=${st}` : ''))).orders; renderOrders(); }
  catch (e) { toast(e.message); }
  refreshNewCount();
}
function renderOrders() {
  $('ordCount').textContent = `(${orders.length})`;
  $('noOrders').hidden = orders.length > 0;
  $('ordRows').innerHTML = orders.map(o => `
    <tr>
      <td><strong>${esc(o.id)}</strong></td>
      <td class="small">${when(o.createdAt)}</td>
      <td>${esc(o.customer.name)}<br><span class="muted small">${esc(o.customer.phone)}</span></td>
      <td>${o.items.reduce((n, i) => n + i.qty, 0)}</td>
      <td>${inr(o.total)}</td>
      <td><span class="st st-${o.status}">${LABEL[o.status]}</span></td>
      <td class="acts"><button type="button" data-open-order="${esc(o.id)}">View</button></td>
    </tr>`).join('');
}
$('ordStatus').addEventListener('change', loadOrders);
$('ordRefresh').addEventListener('click', loadOrders);
$('ordRows').addEventListener('click', e => {
  const b = e.target.closest('[data-open-order]'); if (!b) return;
  openOrder(orders.find(o => o.id === b.dataset.openOrder), b);
});

let orderOpener = null;
function openOrder(o, trigger) {
  orderOpener = trigger; const a = o.address;
  $('orderTitle').textContent = `Order ${o.id}`;
  const next = NEXT[o.status] || [];
  $('orderBody').innerHTML = `
    <div class="od-top"><span class="st st-${o.status}">${LABEL[o.status]}</span><span class="muted">${when(o.createdAt)}</span></div>
    <div class="od-cols">
      <div><h3>Customer</h3><p>${esc(o.customer.name)}<br>${esc(o.customer.phone)}<br>${esc(o.customer.email)}</p></div>
      <div><h3>Delivery address</h3><p>${esc(a.line1)}${a.line2 ? ', ' + esc(a.line2) : ''}<br>${esc(a.city)}, ${esc(a.state)} ${esc(a.pin)}</p></div>
    </div>
    <h3>Items</h3>
    <ul class="od-items">${o.items.map(i => `
      <li><span class="thumb" style="background-image:url('/${esc(i.image || '')}')"></span>
        <div><strong>${esc(i.name)}</strong><div class="muted small">Size ${esc(i.sizeLabel || i.size)}${i.colour ? ' · ' + esc(i.colour) : ''} · Qty ${i.qty}</div></div>
        <span>${inr(i.price * i.qty)}</span></li>`).join('')}</ul>
    <div class="od-sum">
      <div><span>Subtotal</span><span>${inr(o.subtotal)}</span></div>
      ${o.discount ? `<div><span>Welcome offer (${o.percent}% off)</span><span>−${inr(o.discount)}</span></div>` : ''}
      <div><span>Delivery</span><span>${o.delivery ? inr(o.delivery) : 'Free'}</span></div>
      <div class="tot"><span>Collect on delivery (COD)</span><span>${inr(o.total)}</span></div>
    </div>
    <h3>History</h3>
    <ul class="od-hist">${(o.history || []).map(h => `<li><strong>${LABEL[h.status] || esc(h.status)}</strong> <span class="muted small">${when(h.at)}${h.note ? ' · ' + esc(h.note) : ''}</span></li>`).join('')}</ul>
    ${next.length ? `
    <form class="od-update" id="ordUpdate">
      <h3>Update status</h3>
      <div class="od-update-row">
        <select id="ordNewStatus" aria-label="New status">${next.map(s => `<option value="${s}">${LABEL[s]}</option>`).join('')}</select>
        <input id="ordNote" maxlength="200" placeholder="Note for the customer (optional), e.g. courier and tracking number" aria-label="Note">
        <button class="btn" type="submit" id="ordSave">Update</button>
      </div>
      <p class="muted small">The customer gets an email when you mark an order Shipped, Delivered or Cancelled. Cancelling gives back a used welcome offer.</p>
      <p class="err" id="ordErr" role="alert"></p>
    </form>` : `<p class="muted">This order is ${o.status}. It can no longer be changed.</p>`}`;
  $('orderView').hidden = false; document.body.style.overflow = 'hidden';
  const f = $('ordUpdate');
  if (f) f.addEventListener('submit', async e => {
    e.preventDefault();
    const st = $('ordNewStatus').value;
    if (st === 'cancelled' && !confirm(`Cancel order ${o.id}?`)) return;
    $('ordSave').disabled = true; $('ordErr').textContent = '';
    try { await api('PUT', `/api/admin/orders/${o.id}/status`, { status: st, note: $('ordNote').value }); closeOrder(); toast('Order updated'); await loadOrders(); }
    catch (err) { $('ordErr').textContent = err.message; $('ordSave').disabled = false; }
  });
}
function closeOrder() { $('orderView').hidden = true; document.body.style.overflow = ''; if (orderOpener && orderOpener.focus) orderOpener.focus(); }
$('closeOrder').addEventListener('click', closeOrder);
$('orderView').addEventListener('click', e => { if (e.target === $('orderView')) closeOrder(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('orderView').hidden) closeOrder(); });

/* ---------- start ---------- */
(async () => {
  try { await api('GET', '/api/admin/me'); await showApp(); } catch (e) { showLogin(); }
})();