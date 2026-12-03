const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const root = document.getElementById('successRoot');
const id = new URLSearchParams(location.search).get('id') || '';

function notFound(msg) {
  root.innerHTML = `<div class="empty-cart"><h2>We could not find this order</h2>
    <p>${msg || 'If you just placed an order, check your email for the confirmation.'}</p>
    <a class="btn" href="shop.html">Continue shopping</a></div>`;
}

(async () => {
  let order = null;
  try {
    const r = await fetch('/api/orders/' + encodeURIComponent(id), { credentials: 'same-origin' });
    if (r.ok) order = (await r.json()).order;
    else if (r.status === 401) return notFound('Please log in to see your order. You can also find it under My orders.');
  } catch (e) { return notFound('Cannot reach the server.'); }
  if (!order) return notFound();

  const a = order.address;
  root.innerHTML = `
  <div class="done">
    <div class="tick" aria-hidden="true">&#10003;</div>
    <h1>Thank you, ${esc(order.customer.name.split(' ')[0])}</h1>
    <p>Your order <strong>${esc(order.id)}</strong> has been placed. We have emailed the details to ${esc(order.customer.email)}.</p>
    <div class="done-card">
      <h2>Items</h2>
      ${order.items.map(i => `<div class="row"><span>${esc(i.name)} · Size ${esc(i.sizeLabel || i.size)}${i.colour ? ' · ' + esc(i.colour) : ''} × ${i.qty}</span><span>${rupee(i.price * i.qty)}</span></div>`).join('')}
      <div class="row"><span>Subtotal</span><span>${rupee(order.subtotal)}</span></div>
      ${order.discount ? `<div class="row disc"><span>Welcome offer (${order.percent}% off)</span><span>−${rupee(order.discount)}</span></div>` : ''}
      <div class="row"><span>Delivery</span><span>${order.delivery ? rupee(order.delivery) : 'Free'}</span></div>
      <div class="row total"><span>Total to pay on delivery</span><span>${rupee(order.total)}</span></div>
      <h2>Delivering to</h2>
      <p>${esc(order.customer.name)}<br>${esc(a.line1)}${a.line2 ? ', ' + esc(a.line2) : ''}<br>${esc(a.city)}, ${esc(a.state)} ${esc(a.pin)}<br>Mobile: ${esc(order.customer.phone)}</p>
      <h2>Payment</h2>
      <p>Cash on delivery</p>
      <h2>Estimated delivery</h2>
      <p>3 to 6 working days</p>
    </div>
    <div class="done-actions">
      <a class="btn" href="orders.html">View my orders</a>
      <a class="btn btn-line" href="shop.html">Continue shopping</a>
    </div>
  </div>`;
})();