const root = document.getElementById('cartRoot');

function render() {
  const lines = getCart()
    .map(i => ({ ...i, p: products.find(p => p.id === i.id) }))
    .filter(i => i.p);

  if (!lines.length) {
    root.innerHTML = `<div class="empty-cart">
      <h2>Your cart is empty</h2>
      <p>Add something you like and it will show up here.</p>
      <a class="btn" href="shop.html">Continue shopping</a></div>`;
    return;
  }

  const { subtotal, percent, discount, delivery, total } = cartTotals(lines);
  const blocked = lines.some(i => { const a = stockOf(i.p, i.colour, i.size); return a !== null && i.qty > a; });
  const left = FREE_ABOVE - subtotal;
  const pct = Math.min(100, Math.round(subtotal / FREE_ABOVE * 100));

  root.innerHTML = `
  <div class="cart-layout">
    <div>
      <div class="free-bar">
        ${left > 0 ? `Add <strong>${rupee(left)}</strong> more to get free delivery` : 'You have unlocked <strong>free delivery</strong>'}
        <div class="track-line"><i style="width:${pct}%"></i></div>
      </div>
      ${lines.map(i => {
        const first = colourImg(i.p, i.colour) || (i.p.images ? i.p.images[0] : `images/p${i.p.id}-1.jpg`);
        const avail = stockOf(i.p, i.colour, i.size);                         // null = ginti nahi hoti
        const problem = avail !== null && i.qty > avail;
        return `
        <article class="line" data-id="${i.id}" data-size="${i.size}" data-colour="${i.colour || ''}">
          <a href="product.html?id=${i.p.id}" class="line-img" aria-label="${i.p.name}" style="background-image:url('${first}'),url('images/${i.p.cat}.jpg')"></a>
          <div class="line-info">
            <h2><a href="product.html?id=${i.p.id}">${i.p.name}</a></h2>
            <p class="line-meta">Size ${sizeLabel(i.p, i.size)}${i.colour ? ` · Colour ${i.colour}` : ''} · ${rupee(i.p.price)}</p>
            ${problem ? `<p class="line-warn" role="alert">${avail <= 0 ? 'This item is sold out. Please remove it to continue.' : `Only ${avail} left. Please reduce the quantity.`}</p>` : ''}
            <div class="line-controls">
              <div class="qty">
                <button type="button" data-act="minus" aria-label="Decrease quantity">−</button>
                <span aria-label="Quantity">${i.qty}</span>
                <button type="button" data-act="plus" aria-label="Increase quantity" ${avail !== null && i.qty >= avail ? 'disabled' : ''}>+</button>
              </div>
              <button type="button" class="remove" data-act="remove">Remove</button>
            </div>
          </div>
          <div class="line-total">${rupee(i.p.price * i.qty)}</div>
        </article>`;
      }).join('')}
    </div>

    <aside class="summary" aria-label="Order summary">
      <h2>Order summary</h2>
      <div class="row"><span>Subtotal</span><span>${rupee(subtotal)}</span></div>
      ${discount ? `<div class="row disc"><span>Welcome offer (${percent}% off)</span><span>−${rupee(discount)}</span></div>` : ''}
      <div class="row"><span>Delivery</span><span>${delivery ? rupee(delivery) : 'Free'}</span></div>
      <div class="row total"><span>Total</span><span>${rupee(total)}</span></div>
      ${!getUser() ? `<p class="signup-nudge"><button type="button" class="auth-link" data-open-auth="signup">Sign up</button> and get ${WELCOME_PERCENT}% off your first order.</p>` : ''}
      ${blocked ? '<p class="stock-warn" role="alert">Some items are not available in the quantity you chose. Fix them to continue.</p>' : ''}
      <a class="btn${blocked ? ' disabled' : ''}" href="${blocked ? '#' : 'checkout.html'}" ${blocked ? 'aria-disabled="true"' : ''}>Proceed to checkout</a>
      <p class="note">Taxes included. Easy 7-day <a href="returns.html">returns</a>. <a href="shipping.html">Shipping info</a></p>
    </aside>
  </div>`;
}

root.addEventListener('click', e => {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const row = btn.closest('.line');
  const id = Number(row.dataset.id), size = row.dataset.size, colour = row.dataset.colour || '';
  const line = getCart().find(i => i.id === id && i.size === size && (i.colour || '') === colour);
  if (btn.dataset.act === 'plus') setQty(id, size, line.qty + 1, colour);
  if (btn.dataset.act === 'minus') setQty(id, size, line.qty - 1, colour);
  if (btn.dataset.act === 'remove') removeItem(id, size, colour);
  render();
});


document.addEventListener('auth:changed', render);
render();