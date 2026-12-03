const root = document.getElementById('wlRoot');

function render() {
  const items = getWish().map(id => products.find(p => p.id === id)).filter(Boolean);
  document.getElementById('wlCount').textContent = items.length ? `(${items.length})` : '';

  if (!items.length) {
    root.innerHTML = `<div class="wl-empty">
      <div class="big" aria-hidden="true">♡</div>
      <h2>Your wishlist is empty</h2>
      <p>Tap the heart on any product to save it here for later.</p>
      <a class="btn" href="shop.html">Browse the shop</a></div>`;
    return;
  }

  root.innerHTML = `<div class="prod-grid">${items.map(p => `
    <article class="prod" data-pid="${p.id}">
      <a href="product.html?id=${p.id}">
        <div class="prod-img" style="background-image:url('${productImg(p)}'),url('images/${p.cat}.jpg')">${isSoldOut(p) ? '<span class="badge out">Sold out</span>' : ''}</div>
        <h3>${p.name}</h3>
        <p>₹${p.price.toLocaleString('en-IN')}</p>
      </a>
      ${wishBtn(p.id)}
      <div class="prod-actions">
        ${isSoldOut(p)
          ? `<button class="btn" type="button" disabled>Sold out</button>`
          : p.colours && p.colours.length > 1
          ? `<a class="btn" href="product.html?id=${p.id}">Choose options</a>`
          : `<button class="btn choose" type="button">Choose size</button>
        <div class="size-pick">${p.sizes.map(s => `<button type="button" data-size="${s}" ${stockOf(p, p.colours && p.colours[0] ? p.colours[0].name : '', s) === 0 ? 'disabled' : ''}>${sizeLabel(p, s)}</button>`).join('')}</div>`}
      </div>
    </article>`).join('')}</div>`;
}

root.addEventListener('click', e => {
  const box = e.target.closest('.prod-actions');
  if (!box) return;
  if (e.target.matches('.choose')) {
    e.target.hidden = true;
    box.querySelector('.size-pick').classList.add('open');
  } else if (e.target.matches('[data-size]')) {
    { const pid = Number(e.target.closest('.prod').dataset.pid), pr = products.find(x => x.id === pid);
    addToCart(pid, e.target.dataset.size, 1, pr && pr.colours && pr.colours.length === 1 ? pr.colours[0].name : ''); }
    box.querySelector('.size-pick').classList.remove('open');
    const btn = box.querySelector('.choose');
    btn.hidden = false;
    btn.textContent = 'Added to cart';
    setTimeout(() => (btn.textContent = 'Choose size'), 1500);
  }
});

// heart dabane par card hat jaata hai
document.addEventListener('wish:changed', render);


render();