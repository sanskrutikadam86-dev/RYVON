const params = new URLSearchParams(location.search);
const p = products.find(x => x.id === Number(params.get('id')));
const root = document.getElementById('pdp');

if (!p) {
  root.innerHTML = `<p class="crumbs">Product not found. <a href="shop.html"><u>Go back to the shop</u></a></p>`;
  document.querySelector('.more').hidden = true;
} else {
  document.title = `${p.name} | RYVON`;
  // Photos: colour ki apni photos ho to wo, warna product ki photos (p.images), warna p<id>-1.jpg se p<id>-4.jpg
  const baseImgs = p.images && p.images.length ? p.images : [1, 2, 3, 4].map(n => `images/p${p.id}-${n}.jpg`);
  const cols = p.colours || [];
  let colour = cols.find(c => !colourSoldOut(p, c.name)) || cols[0] || null;     // pehla colour jo bika nahi
  const galleryFor = c => (c && c.images && c.images.length ? c.images : baseImgs);
  const fallback = `images/${p.cat}.jpg`;
  const bg = src => `url('${src}'), url('${fallback}')`;
  const chart = SIZE_CHARTS[chartKey(p)];

  root.innerHTML = `
    <p class="crumbs"><a href="index.html">Home</a> / <a href="shop.html?cat=${p.cat}">${categories[p.cat]}</a> / ${p.name}</p>
    <div class="gallery">
      <div class="thumbs" id="thumbs"></div>
      <div class="main-img" id="mainImg"></div>
    </div>
    <div class="info">
      <h1>${p.name}</h1>
      <div><div class="price">₹${p.price.toLocaleString('en-IN')}</div><div class="tax">Inclusive of all taxes</div></div>
      <p class="desc">${p.desc}</p>
      ${cols.length ? `
      <div>
        <div class="opt-head"><span>Colour: <strong id="colourName">${colour.name}</strong></span></div>
        <div class="swatches" id="swatches" role="group" aria-label="Colour">${cols.map((c, i) =>
          `<button type="button" class="swatch${colourSoldOut(p, c.name) ? ' sw-out' : ''}" data-i="${i}" aria-pressed="${c === colour}" aria-label="${c.name}${colourSoldOut(p, c.name) ? ', sold out' : ''}" title="${c.name}${colourSoldOut(p, c.name) ? ' (sold out)' : ''}" style="--sw:${c.hex}"></button>`).join('')}</div>
      </div>` : ''}
      <div>
        <div class="size-head"><span>Select size</span><button type="button" id="chartBtn">Size chart</button></div>
        <div class="size-opts" id="sizeOpts">${ALL_SIZES.map(s =>
          `<button type="button" data-size="${s}" aria-pressed="false" ${p.sizes.includes(s) ? '' : 'disabled'}>${sizeLabel(p, s)}</button>`).join('')}</div>
        ${chart.showStandard ? '<p class="size-hint">The number in brackets is the waist size in inches.</p>' : ''}
        <p class="stock-note" id="stockNote" role="status"></p>
        <div class="size-err" id="sizeErr" role="alert"></div>
      </div>
      <div class="buy-row">
        <div class="qty"><button type="button" id="minus" aria-label="Decrease quantity">−</button><span id="qty">1</span><button type="button" id="plus" aria-label="Increase quantity">+</button></div>
        <button class="btn" id="addBtn" type="button">Add to cart</button>
        <button class="wish" id="wish" type="button" aria-pressed="false" aria-label="Add to wishlist">♡</button>
      </div>
      <div class="acc">
        <details open><summary>Details</summary><ul><li>Fabric: ${p.fabric}</li><li>Category: ${categories[p.cat]}</li><li>Machine wash cold, do not bleach</li></ul></details>
        <details><summary>Delivery and returns</summary><p>Free delivery on orders above ₹1,999. Delivered in 3 to 6 working days. Easy 7-day returns if the size does not fit.</p></details>
      </div>
    </div>`;

  // Gallery (colour badalne par photos badal jaati hain)
  const main = document.getElementById('mainImg');
  const thumbsEl = document.getElementById('thumbs');
  function renderGallery(list) {
    thumbsEl.innerHTML = list.map((s, i) =>
      `<button type="button" aria-label="Photo ${i + 1}" aria-current="${i === 0}" data-src="${s}" style="background-image:${bg(s)}"></button>`).join('');
    main.style.backgroundImage = bg(list[0]);
  }
  thumbsEl.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    main.style.backgroundImage = bg(b.dataset.src);
    thumbsEl.querySelectorAll('button').forEach(t => t.setAttribute('aria-current', t === b));
  });
  renderGallery(galleryFor(colour));

  // Colour
  const swatches = document.getElementById('swatches');
  if (swatches) swatches.addEventListener('click', e => {
    const b = e.target.closest('.swatch'); if (!b) return;
    colour = cols[Number(b.dataset.i)];
    swatches.querySelectorAll('.swatch').forEach(x => x.setAttribute('aria-pressed', x === b));
    document.getElementById('colourName').textContent = colour.name;
    renderGallery(galleryFor(colour));
    refreshStock();
  });

  // Size chart (popup)
  const chartDlg = document.createElement('dialog');
  chartDlg.className = 'chart-dlg';
  chartDlg.setAttribute('aria-labelledby', 'chartTitle');
  document.body.appendChild(chartDlg);
  let unit = 'in';
  const toCm = txt => txt.replace(/\d+(\.\d+)?/g, n => String(Math.round(parseFloat(n) * 2.54)));
  function drawChart() {
    const head = ['Brand size', ...chart.cols.map((h, i) => (unit === 'cm' && chart.measure.includes(i) ? h.replace('(in)', '(cm)') : h))];
    chartDlg.innerHTML = `
      <div class="chart-head"><h2 id="chartTitle">Size Chart</h2><button type="button" class="chart-x" data-close aria-label="Close size chart">&times;</button></div>
      <div class="chart-body">
        <div class="chart-top">
          <div><strong>${chart.title}</strong><div class="chart-sub">${chart.sub}</div></div>
          <div class="unit-toggle" role="group" aria-label="Units">
            <button type="button" data-unit="in" aria-pressed="${unit === 'in'}">Inches</button>
            <button type="button" data-unit="cm" aria-pressed="${unit === 'cm'}">cm</button>
          </div>
        </div>
        <div class="chart-scroll"><table class="chart-table">
          <thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>
          <tbody>${ALL_SIZES.filter(s => chart.rows[s]).map(s => `
            <tr class="${s === size ? 'sel' : ''}"><th scope="row">${s}</th>${chart.rows[s].map((v, i) =>
              `<td>${unit === 'cm' && chart.measure.includes(i) ? toCm(v) : v}</td>`).join('')}</tr>`).join('')}
          </tbody></table></div>
        <ul class="chart-tips">${chart.tips.map(t => `<li>${t}</li>`).join('')}</ul>
        <p class="chart-note">These are body measurements. They can differ by up to 1 inch.</p>
      </div>`;
  }
  chartDlg.addEventListener('click', e => {
    if (e.target === chartDlg || e.target.closest('[data-close]')) return chartDlg.close();
    const u = e.target.closest('[data-unit]');
    if (u) { unit = u.dataset.unit; drawChart(); chartDlg.querySelector(`[data-unit="${unit}"]`).focus(); }
  });
  document.getElementById('chartBtn').addEventListener('click', () => { drawChart(); chartDlg.showModal(); });

  // Size
  let size = null;
  const err = document.getElementById('sizeErr');
  document.getElementById('sizeOpts').addEventListener('click', e => {
    const b = e.target.closest('button[data-size]'); if (!b || b.disabled) return;
    size = b.dataset.size; err.textContent = '';
    document.querySelectorAll('#sizeOpts button').forEach(x => x.setAttribute('aria-pressed', x === b));
    refreshStock();
  });

  // Quantity
  let qty = 1;
  const qtyEl = document.getElementById('qty');
  document.getElementById('minus').onclick = () => { qty = Math.max(1, qty - 1); qtyEl.textContent = qty; };
  const qtyCap = () => { const a = size ? availFor(size) : null; return a === null ? 10 : Math.min(10, Math.max(a, 1)); };
  document.getElementById('plus').onclick = () => { qty = Math.min(qtyCap(), qty + 1); qtyEl.textContent = qty; };

  // Stock: kaun sa size bika hua hai, "Only 3 left", add button
  const cname = () => (colour ? colour.name : '');
  const availFor = s => stockOf(p, cname(), s);          // null = ginti nahi hoti
  function refreshStock() {
    document.querySelectorAll('#sizeOpts button').forEach(b => {
      const s = b.dataset.size, offered = p.sizes.includes(s), out = offered && availFor(s) === 0;
      b.classList.toggle('soldout', out);
      b.disabled = !offered || out;
      b.title = out ? 'Sold out' : '';
    });
    if (size && availFor(size) === 0) { size = null; document.querySelectorAll('#sizeOpts button').forEach(x => x.setAttribute('aria-pressed', 'false')); }
    const a = size ? availFor(size) : null;
    const dead = isSoldOut(p), colourOut = colour ? colourSoldOut(p, colour.name) : dead;
    const note = document.getElementById('stockNote');
    const low = a !== null && a > 0 && a <= 5;
    note.textContent = dead ? 'This product is sold out.' : colourOut ? `${colour.name} is sold out. Try another colour.` : low ? `Only ${a} left` : '';
    note.className = 'stock-note' + (dead || colourOut ? ' out' : low ? ' low' : '');
    const add = document.getElementById('addBtn');
    add.disabled = dead || colourOut; add.textContent = dead ? 'Sold out' : 'Add to cart';
    if (qty > qtyCap()) { qty = qtyCap(); qtyEl.textContent = qty; }
  }
  refreshStock();

  // Add to cart
  const toast = document.createElement('div');
  toast.className = 'toast'; toast.setAttribute('role', 'status');
  document.body.appendChild(toast);
  document.getElementById('addBtn').onclick = () => {
    if (!size) { err.textContent = 'Select a size to add this to your cart.'; return; }
    const a = availFor(size);
    if (a !== null) {
      const have = getCart().filter(i => i.id === p.id && i.size === size && (i.colour || '') === cname()).reduce((n, i) => n + i.qty, 0);
      if (have + qty > a) { err.textContent = a - have <= 0 ? `You already have all ${a} available in your cart.` : `Only ${a - have} more available (you have ${have} in your cart).`; return; }
    }
    addToCart(p.id, size, qty, colour ? colour.name : '');
    toast.textContent = `${p.name} (${sizeLabel(p, size)}${colour ? ', ' + colour.name : ''}) added to cart`;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2200);
  };

  // Wishlist
  const wish = document.getElementById('wish');
  function paintWish() {
    const on = isWished(p.id);
    wish.setAttribute('aria-pressed', on);
    wish.textContent = on ? '♥' : '♡';
    wish.style.color = on ? '#c0262d' : '';
  }
  paintWish();
  wish.onclick = () => toggleWish(p.id);
  document.addEventListener('wish:changed', paintWish);

  // Related
  const related = products.filter(x => x.cat === p.cat && x.id !== p.id)
    .concat(products.filter(x => x.cat !== p.cat && x.id !== p.id)).slice(0, 4);
  document.getElementById('moreGrid').innerHTML = related.map(r => `
    <article class="prod"><a href="product.html?id=${r.id}">
      <div class="prod-img" style="background-image:url('${productImg(r)}'),url('images/${r.cat}.jpg')"></div>
      <h3>${r.name}</h3><p>₹${r.price.toLocaleString('en-IN')}</p></a>${wishBtn(r.id)}</article>`).join('');
}