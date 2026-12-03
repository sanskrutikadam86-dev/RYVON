const state = {
  cats: new Set(),
  styles: new Set(),
  q: '',
  price: 'all',
  sizes: new Set(),
  sort: 'new'
};

// Homepage se aaya category (shop.html?cat=shirts)
const params = new URLSearchParams(location.search);
const startCat = params.get('cat');
const startStyle = params.get('style');
state.q = (params.get('q') || '').trim().toLowerCase();
if (startCat && categories[startCat]) state.cats.add(startCat);
if (startStyle) {
  const owner = Object.keys(styles).find(c => styles[c].includes(startStyle));
  if (owner) { state.cats.add(owner); state.styles.add(startStyle); }
}

// Build filter controls
document.getElementById('fCat').innerHTML = Object.entries(categories).map(([id, name]) =>
  `<label><input type="checkbox" value="${id}" ${state.cats.has(id) ? 'checked' : ''}> ${name}</label>`).join('');
document.getElementById('fSize').innerHTML = ALL_SIZES.map(s =>
  `<label><input type="checkbox" value="${s}"><span>${s}</span></label>`).join('');

// Style filter (category chunne par uske styles dikhte hain)
const styleSet = document.getElementById('styleSet');
const fStyle = document.getElementById('fStyle');
function buildStyles() {
  const cats = [...state.cats];
  // jo styles ab kisi chuni hui category ke nahi hain unhe hata do
  [...state.styles].forEach(st => { if (!cats.some(c => styles[c].includes(st))) state.styles.delete(st); });
  styleSet.hidden = cats.length === 0;
  fStyle.innerHTML = cats.map(c => `
    ${cats.length > 1 ? `<p class="style-group">${categories[c]}</p>` : ''}
    ${styles[c].map(st => `<label><input type="checkbox" value="${st}" ${state.styles.has(st) ? 'checked' : ''}> ${st}</label>`).join('')}`).join('');
}
buildStyles();

const grid = document.getElementById('shopGrid');
const emptyEl = document.getElementById('empty');

function render() {
  let list = products.filter(p => {
    if (state.cats.size && !state.cats.has(p.cat)) return false;
    if (state.styles.size && !state.styles.has(p.style)) return false;
    if (state.q) {
      const hay = `${p.name} ${p.style || ''} ${categories[p.cat]} ${p.fabric || ''} ${p.desc || ''}`.toLowerCase();
      if (!state.q.split(/\s+/).every(w => hay.includes(w))) return false;
    }
    if (state.price !== 'all') {
      const [min, max] = state.price.split('-').map(Number);
      if (p.price < min || p.price > max) return false;
    }
    if (state.sizes.size && !p.sizes.some(s => state.sizes.has(s))) return false;
    return true;
  });

  if (state.sort === 'low') list.sort((a, b) => a.price - b.price);
  if (state.sort === 'high') list.sort((a, b) => b.price - a.price);
  if (state.sort === 'new') list.sort((a, b) => b.id - a.id);

  // Title
  const names = [...state.cats].map(c => categories[c]);
  document.getElementById('shopTitle').textContent = state.q ? `Results for “${(params.get('q') || '').trim()}”` : state.styles.size === 1 ? [...state.styles][0] : names.length === 1 ? names[0] : 'All products';
  document.getElementById('shopCount').textContent = `${list.length} ${list.length === 1 ? 'product' : 'products'}`;

  grid.innerHTML = list.map(p => `
    <article class="prod">
      <a href="product.html?id=${p.id}">
        <div class="prod-img" style="background-image:url('${productImg(p)}'),url('images/${p.cat}.jpg')">${isSoldOut(p) ? '<span class="badge out">Sold out</span>' : ''}</div>
        <h3>${p.name}</h3>
        <p>₹${p.price.toLocaleString('en-IN')}</p>
      </a>
      ${wishBtn(p.id)}
      <a class="btn" href="product.html?id=${p.id}">Choose size</a>
    </article>`).join('');
  emptyEl.hidden = list.length > 0;
}

// Filter events
document.getElementById('fCat').addEventListener('change', e => {
  e.target.checked ? state.cats.add(e.target.value) : state.cats.delete(e.target.value);
  buildStyles();
  render();
});
fStyle.addEventListener('change', e => {
  e.target.checked ? state.styles.add(e.target.value) : state.styles.delete(e.target.value);
  render();
});
document.getElementById('fSize').addEventListener('change', e => {
  e.target.checked ? state.sizes.add(e.target.value) : state.sizes.delete(e.target.value);
  render();
});
document.querySelectorAll('input[name="price"]').forEach(r =>
  r.addEventListener('change', e => { state.price = e.target.value; render(); }));
document.getElementById('sort').addEventListener('change', e => { state.sort = e.target.value; render(); });

document.getElementById('clearBtn').addEventListener('click', () => {
  state.cats.clear(); state.styles.clear(); state.sizes.clear(); state.price = 'all';
  document.querySelectorAll('.filters input[type=checkbox]').forEach(i => i.checked = false);
  document.querySelector('input[name="price"][value="all"]').checked = true;
  state.q = '';
  const hq = document.getElementById('hdQ'); if (hq) hq.value = '';
  const hc = document.getElementById('hdCat'); if (hc) hc.value = '';
  history.replaceState(null, '', 'shop.html');
  buildStyles();
  render();
});


// Filters (mobile)
document.getElementById('filterToggle').addEventListener('click', () =>
  document.getElementById('filters').classList.toggle('open'));

render();