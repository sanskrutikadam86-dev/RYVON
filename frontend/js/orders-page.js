const root = document.getElementById('odRoot');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STEPS = [['placed', 'Placed'], ['packed', 'Packed'], ['shipped', 'Shipped'], ['delivered', 'Delivered']];
const fmt = t => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const fmtDay = t => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

function needLogin() {
  root.innerHTML = `<div class="empty-cart"><h2>Log in to see your orders</h2>
    <p>We will email you a 6-digit code. No password needed.</p>
    <button class="btn" type="button" data-open-auth="login">Log in with email OTP</button></div>`;
}
function empty() {
  root.innerHTML = `<div class="empty-cart"><h2>No orders yet</h2><p>When you place an order, it will show up here.</p><a class="btn" href="shop.html">Start shopping</a></div>`;
}

function notice(o) {      // admin ka note (jaise courier aur tracking number) ek line mein
  const n = (o.history || []).filter(h => h.note && h.status !== 'cancelled').pop();
  return n ? `<p class="od-notice"><strong>Update from RYVON:</strong> ${esc(n.note)}</p>` : '';
}
function timeline(o) {
  if (o.status === 'cancelled') {
    const c = (o.history || []).find(h => h.status === 'cancelled');
    return `<p class="od-cancel">This order was cancelled${c ? ' on ' + fmt(c.at) : ''}.${c && c.note ? ' ' + esc(c.note) : ''}</p>`;
  }
  const cur = STEPS.findIndex(s => s[0] === o.status);
  return `<ol class="od-steps">${STEPS.map(([key, label], i) => {
    const h = (o.history || []).find(x => x.status === key);
    return `<li class="${i <= cur ? 'done' : ''}${i === cur ? ' now' : ''}"><span class="od-dot" aria-hidden="true"></span>
      <span class="od-lbl">${label}</span><span class="od-when">${h ? fmtDay(h.at) : ''}</span></li>`;
  }).join('')}</ol>${notice(o)}`;
}

function card(o) {
  const a = o.address;
  return `
  <article class="od-card">
    <div class="od-head">
      <div><strong>${esc(o.id)}</strong><span class="muted"> · ${fmt(o.createdAt)}</span></div>
      <div class="od-right"><span class="od-badge st-${o.status}">${o.status}</span><strong>${rupee(o.total)}</strong></div>
    </div>
    ${timeline(o)}
    <ul class="od-items">${o.items.map(i => {
      const p = products.find(x => x.id === i.id);
      const bg = `${i.image ? `url('${esc(i.image)}'),` : ''}${p ? `url('images/${p.cat}.jpg')` : 'none'}`;
      return `<li><span class="od-img" style="background-image:${bg}"></span>
        <div><a href="product.html?id=${i.id}">${esc(i.name)}</a><div class="muted small">Size ${esc(i.sizeLabel || i.size)}${i.colour ? ' · ' + esc(i.colour) : ''} · Qty ${i.qty}</div></div>
        <span>${rupee(i.price * i.qty)}</span></li>`;
    }).join('')}</ul>
    <details class="od-more"><summary>Order details</summary>
      <div class="od-grid">
        <div><h3>Delivering to</h3><p>${esc(o.customer.name)}<br>${esc(a.line1)}${a.line2 ? ', ' + esc(a.line2) : ''}<br>${esc(a.city)}, ${esc(a.state)} ${esc(a.pin)}<br>Mobile: ${esc(o.customer.phone)}</p></div>
        <div><h3>Payment</h3><p>Cash on delivery</p>
          <div class="row"><span>Subtotal</span><span>${rupee(o.subtotal)}</span></div>
          ${o.discount ? `<div class="row disc"><span>Welcome offer (${o.percent}% off)</span><span>−${rupee(o.discount)}</span></div>` : ''}
          <div class="row"><span>Delivery</span><span>${o.delivery ? rupee(o.delivery) : 'Free'}</span></div>
          <div class="row total"><span>Total</span><span>${rupee(o.total)}</span></div></div>
      </div>
    </details>
  </article>`;
}

async function load() {
  if (!getUser()) { needLogin(); return; }
  let r;
  try { r = await fetch('/api/orders', { credentials: 'same-origin' }); }
  catch (e) { root.innerHTML = '<p class="muted">Cannot reach the server. Start the backend (node server.js) and open the site at http://localhost:3000</p>'; return; }
  if (r.status === 401) { setUserCache(null); authChanged(); needLogin(); return; }
  if (!r.ok) { root.innerHTML = '<p class="muted">We could not load your orders. Please try again.</p>'; return; }
  const { orders } = await r.json();
  if (!orders.length) return empty();
  root.innerHTML = orders.map(card).join('');
}

document.addEventListener('auth:changed', load);
load();