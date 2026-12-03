// ===== Promo popup settings: season badalne par sirf yahan badlo =====
const POPUP = {
  enabled: true,                 // false karo to popup band
  delayMs: 1500,                 // site khulne ke kitne time baad dikhe
  // Dobara kab dikhe:
  //   'session' = har baar jab site naye se khule (tab/browser band karke dobara kholne par)
  //   'always'  = har page load aur refresh par
  //   1         = band karne ke 1 din baad (koi bhi number likh sakti ho)
  showAgain: 'session',
  badge: 'Winter Collection 2026',
  title: 'Layer up for the cold',
  text: 'Hoodies, bombers, puffers and cardigans are here. Stay warm in style.',
  button: 'Shop winter wear',
  link: 'shop.html?cat=winter',
  image: 'images/winter.jpg'
};
// Test ke liye: index.html?popup likho to hamesha dikhega

(function () {
  if (!POPUP.enabled) return;
  const KEY = 'ryvon_popup_closed';
  const force = location.search.includes('popup');

  try {
    if (!force && POPUP.showAgain !== 'always') {
      if (POPUP.showAgain === 'session') {
        if (sessionStorage.getItem(KEY)) return;
      } else {
        const last = Number(localStorage.getItem(KEY));
        if (last && Date.now() - last < Number(POPUP.showAgain) * 864e5) return;
      }
    }
  } catch (e) {}

  const wrap = document.createElement('div');
  wrap.className = 'promo-pop';
  wrap.innerHTML = `
    <div class="promo-box" role="dialog" aria-modal="true" aria-labelledby="promoTitle">
      <button type="button" class="promo-close" aria-label="Close offer">&times;</button>
      <div class="promo-img" style="background-image:url('${POPUP.image}')"></div>
      <div class="promo-body">
        <p class="promo-badge">${POPUP.badge}</p>
        <h2 id="promoTitle">${POPUP.title}</h2>
        <p class="promo-text">${POPUP.text}</p>
        <a class="btn" href="${POPUP.link}">${POPUP.button}</a>
        <button type="button" class="promo-later">Maybe later</button>
      </div>
    </div>`;

  let opener = null;

  function open() {
    opener = document.activeElement;
    document.body.appendChild(wrap);
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => wrap.classList.add('show'));
    wrap.querySelector('.promo-close').focus();
  }

  function close() {
    wrap.classList.remove('show');
    document.body.style.overflow = '';
    try {
      sessionStorage.setItem(KEY, '1');
      localStorage.setItem(KEY, String(Date.now()));
    } catch (e) {}
    setTimeout(() => wrap.remove(), 300);
    if (opener && opener.focus) opener.focus();
    document.removeEventListener('keydown', onKey);
    document.dispatchEvent(new CustomEvent('promo:closed'));
  }

  function onKey(e) {
    if (e.key === 'Escape') return close();
    if (e.key !== 'Tab') return;
    const items = [...wrap.querySelectorAll('button, a[href]')];
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  wrap.addEventListener('click', e => {
    if (e.target === wrap || e.target.closest('.promo-close, .promo-later')) close();
  });
  document.addEventListener('keydown', onKey);

  setTimeout(open, force ? 300 : POPUP.delayMs);
})();