// Shared header (Amazon jaisa): logo, delivery location, search, account, wishlist, cart + category bar.
// Ye index, shop, product, cart aur wishlist pages par apne aap lag jaata hai.
(function () {
  const head = document.getElementById('siteHead');
  if (!head) return;
  const cats = Object.keys(categories);
  const enc = encodeURIComponent;
  const params = new URLSearchParams(location.search);
  const onShop = /shop\.html$/.test(location.pathname);
  const svg = (inner, w = 22) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  const ICON = {
    search: svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>'),
    pin: svg('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>', 20),
    cart: svg('<path d="M3 4h2.5l2.2 10.5h9.6L19.5 7H6.2"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>', 26),
    heart: svg('<path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/>', 26),
    menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>')
  };

  head.innerHTML = `
  <div class="hd-top">
    <button type="button" class="hd-menu-m" data-open-drawer aria-label="Open menu">${ICON.menu}</button>
    <a href="index.html" class="hd-logo" aria-label="RYVON home">RYVON</a>
    <button type="button" class="hd-loc" id="hdLoc">
      <span class="hd-ico">${ICON.pin}</span>
      <span><span class="hd-small" id="hdLocTop">Delivering to India</span><strong>Update location</strong></span>
    </button>
    <form class="hd-search" id="hdSearch" role="search" autocomplete="off">
      <label class="sr" for="hdCat">Search in</label>
      <select id="hdCat"><option value="">All</option>${cats.map(id => `<option value="${id}">${categories[id]}</option>`).join('')}</select>
      <div class="hd-q">
        <label class="sr" for="hdQ">Search RYVON</label>
        <input id="hdQ" type="search" placeholder="Search RYVON" role="combobox" aria-expanded="false" aria-controls="hdSuggest" aria-autocomplete="list">
        <ul id="hdSuggest" role="listbox" hidden></ul>
      </div>
      <button type="submit" aria-label="Search">${ICON.search}</button>
    </form>
    <a href="#" class="hd-item hd-acc" id="authLink"><span class="hd-small hd-acc-top">Hello, sign in</span><strong>Account</strong></a>
    <a href="wishlist.html" class="hd-item hd-wish" id="wishLink"><span class="hd-badge-wrap">${ICON.heart}<span class="hd-badge w-count"></span></span><strong>Wishlist</strong></a>
    <a href="cart.html" class="hd-item hd-cart" id="cartLink"><span class="hd-badge-wrap">${ICON.cart}<span class="hd-badge" id="cartCount">0</span></span><strong>Cart</strong></a>
  </div>
  <nav class="hd-bar" aria-label="Categories">
    <button type="button" class="hd-all" data-open-drawer>${ICON.menu}<span>All</span></button>
    ${cats.map(id => `<a href="shop.html?cat=${id}" ${onShop && params.get('cat') === id ? 'aria-current="page"' : ''}>${categories[id]}</a>`).join('')}
    <a class="hd-promo" id="hdPromo" href="shop.html?cat=winter"></a>
  </nav>

  <dialog class="drawer" id="drawer" aria-label="Menu">
    <div class="drawer-in">
      <div class="drawer-head">
        <button type="button" class="drawer-user" id="drUser">Hello, sign in</button>
        <button type="button" class="drawer-x" data-close aria-label="Close menu">&times;</button>
      </div>
      <div class="drawer-body">
        <h2>Shop by category</h2>
        ${cats.map(id => `<details><summary>${categories[id]}</summary><ul>
          <li><a href="shop.html?cat=${id}">All ${categories[id]}</a></li>
          ${styles[id].map(s => `<li><a href="shop.html?cat=${id}&amp;style=${enc(s)}">${s}</a></li>`).join('')}
        </ul></details>`).join('')}
        <h2>Your account</h2>
        <ul class="drawer-links">
          <li><a href="orders.html">My orders</a></li>
          <li><a href="wishlist.html">Wishlist</a></li>
          <li><a href="cart.html">Cart</a></li>
          <li><button type="button" id="drLoc">Update delivery location</button></li>
        </ul>
      </div>
    </div>
  </dialog>

  <dialog class="hd-modal" id="locDlg" aria-labelledby="locTitle">
    <form method="dialog" id="locForm" novalidate>
      <h2 id="locTitle">Choose your delivery location</h2>
      <p class="muted">Enter your PIN code to see delivery details. Free delivery above ₹1,999.</p>
      <label for="locPin">PIN code</label>
      <input id="locPin" inputmode="numeric" maxlength="6" autocomplete="postal-code" placeholder="6-digit PIN code" aria-describedby="locErr">
      <p class="hd-err" id="locErr" role="alert"></p>
      <div class="hd-modal-actions">
        <button type="button" class="hd-btn-line" id="locClear">Clear</button>
        <button type="button" class="hd-btn-line" data-close>Cancel</button>
        <button type="submit" class="hd-btn">Apply</button>
      </div>
    </form>
  </dialog>`;

  const $ = id => document.getElementById(id);

  /* ---------- drawer ("All" menu) ---------- */
  const drawer = $('drawer');
  document.querySelectorAll('[data-open-drawer]').forEach(b => b.addEventListener('click', () => drawer.showModal()));
  drawer.addEventListener('click', e => {
    if (e.target === drawer || e.target.closest('[data-close]') || e.target.closest('a')) drawer.close();
  });
  $('drUser').addEventListener('click', () => { drawer.close(); if (typeof openAuth === 'function') openAuth(getUser() ? 'account' : 'login'); });
  $('drLoc').addEventListener('click', () => { drawer.close(); openLoc(); });

  /* ---------- delivery location (PIN) ---------- */
  const PIN_KEY = 'ryvon_pin';
  const getPin = () => { try { return localStorage.getItem(PIN_KEY) || ''; } catch (e) { return ''; } };
  function paintLoc() { const p = getPin(); $('hdLocTop').textContent = p ? `Delivering to ${p}` : 'Delivering to India'; }
  const locDlg = $('locDlg');
  function openLoc() { $('locPin').value = getPin(); $('locErr').textContent = ''; locDlg.showModal(); $('locPin').focus(); }
  $('hdLoc').addEventListener('click', openLoc);
  locDlg.addEventListener('click', e => { if (e.target === locDlg || e.target.closest('[data-close]')) locDlg.close(); });
  $('locClear').addEventListener('click', () => { try { localStorage.removeItem(PIN_KEY); } catch (e) {} paintLoc(); document.dispatchEvent(new CustomEvent('pin:changed')); locDlg.close(); });
  $('locForm').addEventListener('submit', e => {
    e.preventDefault();
    const v = $('locPin').value.trim();
    if (!/^[1-9]\d{5}$/.test(v)) { $('locErr').textContent = 'Enter a valid 6-digit PIN code.'; $('locPin').setAttribute('aria-invalid', 'true'); $('locPin').focus(); return; }
    try { localStorage.setItem(PIN_KEY, v); } catch (err) {}
    paintLoc(); document.dispatchEvent(new CustomEvent('pin:changed')); locDlg.close();
  });
  paintLoc();

  /* ---------- search with suggestions ---------- */
  const form = $('hdSearch'), input = $('hdQ'), sel = $('hdCat'), list = $('hdSuggest');
  if (onShop) { input.value = params.get('q') || ''; if (params.get('cat')) sel.value = params.get('cat'); }

  let index = null, active = -1, shown = [];
  function buildIndex() {
    const out = [];
    cats.forEach(id => {
      out.push({ t: 'Category', label: categories[id], cat: id, url: `shop.html?cat=${id}` });
      styles[id].forEach(s => out.push({ t: 'Style', label: s, sub: categories[id], cat: id, url: `shop.html?cat=${id}&amp;style=${enc(s)}` }));
    });
    products.forEach(p => out.push({ t: 'Product', label: p.name, sub: '₹' + p.price.toLocaleString('en-IN'), cat: p.cat, url: `product.html?id=${p.id}` }));
    return out;
  }
  function suggest() {
    const q = input.value.trim().toLowerCase();
    if (!q) return hide();
    index = index || buildIndex();
    const words = q.split(/\s+/);
    shown = index
      .filter(x => (!sel.value || x.cat === sel.value) && words.every(w => x.label.toLowerCase().includes(w)))
      .sort((a, b) => (a.label.toLowerCase().startsWith(q) ? 0 : 1) - (b.label.toLowerCase().startsWith(q) ? 0 : 1))
      .slice(0, 8);
    if (!shown.length) return hide();
    active = -1;
    list.innerHTML = shown.map((x, i) => `<li role="option" id="sg${i}" aria-selected="false"><a href="${x.url}"><span>${x.label}${x.sub ? ` <span class="sg-sub">in ${x.sub}</span>` : ''}</span><span class="sg-type">${x.t}</span></a></li>`).join('');
    list.hidden = false; input.setAttribute('aria-expanded', 'true');
  }
  function hide() { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1; }
  function mark(i) {
    list.querySelectorAll('[role=option]').forEach((li, n) => li.setAttribute('aria-selected', n === i));
    active = i;
    if (i >= 0) input.setAttribute('aria-activedescendant', 'sg' + i); else input.removeAttribute('aria-activedescendant');
  }
  input.addEventListener('input', suggest);
  sel.addEventListener('change', () => { if (input.value.trim()) suggest(); });
  input.addEventListener('keydown', e => {
    if (list.hidden) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); mark((active + 1) % shown.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); mark((active - 1 + shown.length) % shown.length); }
    else if (e.key === 'Escape') hide();
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); location.href = list.children[active].querySelector('a').getAttribute('href').replace(/&amp;/g, '&'); }
  });
  document.addEventListener('click', e => { if (!form.contains(e.target)) hide(); });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const q = input.value.trim(), c = sel.value;
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (c) p.set('cat', c);
    location.href = 'shop.html' + (p.toString() ? '?' + p : '');
  });

  /* ---------- baaki cheezein jo dusri scripts ke baad ready hoti hain ---------- */
  function paintPromo() {
    const u = typeof getUser === 'function' ? getUser() : null;
    const pct = typeof WELCOME_PERCENT !== 'undefined' ? WELCOME_PERCENT : 20;
    const offer = !u || u.welcomeOffer ? ` · ${pct}% off your first order` : '';
    $('hdPromo').innerHTML = `❄ <strong>Winter collection is live</strong>${offer} &rsaquo;`;
    $('drUser').textContent = u ? `Hello, ${u.username}` : 'Hello, sign in';
  }
  document.addEventListener('DOMContentLoaded', paintPromo);
  document.addEventListener('auth:changed', paintPromo);
})();