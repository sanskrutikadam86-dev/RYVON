// Trending rail: admin mein "Show on homepage" wale pehle, phir baaki
const featured = products.filter(p => p.featured);
const starter = [1, 3, 5, 7].map(id => products.find(p => p.id === id)).filter(Boolean);
const baseItems = featured.length ? featured : starter;
const railItems = [...baseItems, ...products.filter(p => !baseItems.includes(p))].slice(0, 8);
const newestId = Math.max(0, ...products.map(p => p.id));

const lineup = document.getElementById('lineup');
lineup.innerHTML = railItems.map((p, i) => {
  const first = p.images && p.images[0] ? p.images[0] : (i < 4 ? `images/p${i + 1}.jpg` : `images/${p.cat}.jpg`);
  const alt = p.images && p.images[1] ? `<span class="alt" style="background-image:url('${p.images[1]}')"></span>` : '';
  const badge = isSoldOut(p) ? '<span class="badge out">Sold out</span>' : p.id >= newestId - 2 ? '<span class="badge">New</span>' : '';
  return `
  <article class="prod" data-pid="${p.id}">
    <a href="product.html?id=${p.id}">
      <div class="prod-img" style="background-image:url('${first}'),url('images/${p.cat}.jpg')">${alt}${badge}</div>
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
  </article>`;
}).join('');

// ----- Trending rail: apne aap scroll hota hai (hover ya touch par ruk jaata hai) -----
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const railLoop = !reduceMotion && lineup.scrollWidth > lineup.clientWidth * 1.15 && railItems.length > 3;
if (railLoop) {
  // seamless loop ke liye cards ki copy (sirf dikhane ke liye, keyboard se nahi chunti)
  [...lineup.children].forEach(n => {
    const c = n.cloneNode(true);
    c.setAttribute('aria-hidden', 'true');
    c.querySelectorAll('a, button').forEach(x => (x.tabIndex = -1));
    lineup.appendChild(c);
  });
}
const loopWidth = () => railLoop ? lineup.children[railItems.length].offsetLeft - lineup.children[0].offsetLeft : 0;

function railStep(dir) {
  const card = lineup.querySelector('.prod');
  const step = (card ? card.offsetWidth + 20 : 300) * 2;
  const lw = loopWidth();
  if (lw && dir < 0 && lineup.scrollLeft < step) lineup.scrollLeft += lw;   // peeche jaane ke liye jagah banao
  lineup.scrollBy({ left: dir * step, behavior: reduceMotion ? 'auto' : 'smooth' });
  holdRail(3000);
}
document.getElementById('railPrev').onclick = () => railStep(-1);
document.getElementById('railNext').onclick = () => railStep(1);

let railPausedUntil = 0, railHover = false, railPos = 0, railLast = 0;
function holdRail(ms) { railPausedUntil = Date.now() + ms; }
lineup.addEventListener('mouseenter', () => (railHover = true));
lineup.addEventListener('mouseleave', () => (railHover = false));
lineup.addEventListener('focusin', () => (railHover = true));
lineup.addEventListener('focusout', () => (railHover = false));
lineup.addEventListener('pointerdown', () => holdRail(2500));
lineup.addEventListener('wheel', () => holdRail(2000), { passive: true });

function railTick(t) {
  const dt = Math.min(64, t - railLast) / 1000; railLast = t;
  const lw = loopWidth();
  if (lw && !reduceMotion && !railHover && Date.now() > railPausedUntil && !document.hidden) {
    if (Math.abs(lineup.scrollLeft - railPos) > 2) railPos = lineup.scrollLeft;   // user ne khud scroll kiya
    railPos += 45 * dt;                                                           // speed: 45px har second
    if (railPos >= lw) railPos -= lw;
    lineup.scrollLeft = railPos;
  } else {
    railPos = lineup.scrollLeft;
  }
  requestAnimationFrame(railTick);
}
if (railLoop && !reduceMotion) requestAnimationFrame(t => { railLast = t; railTick(t); });

// Collections (bento): har tile mein uske asli styles
document.getElementById('bento').innerHTML = Object.keys(categories).map(id => `
  <article class="cat reveal">
    <span class="bg" style="background-image:url('images/${id}.jpg')"></span>
    <div class="cat-info">
      <h3><a class="cat-link" href="shop.html?cat=${id}">${categories[id]}</a></h3>
      <p class="cat-count">${styles[id].length} styles</p>
      <ul class="cat-styles">${styles[id].map(st => `<li><a href="shop.html?cat=${id}&amp;style=${encodeURIComponent(st)}">${st}</a></li>`).join('')}</ul>
    </div>
  </article>`).join('');

// Cart count + choose size
lineup.addEventListener('click', e => {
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

// Scroll reveal
const io = new IntersectionObserver(entries => {
  entries.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  });
}, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach((el, i) => {
  el.style.transitionDelay = (i % 4) * 80 + 'ms';
  io.observe(el);
});



// Hero category carousel (PNG model cutouts: images/hero/<category>.png)
(function () {
  const ids = Object.keys(categories);
  const hero = document.getElementById('hero');
  const stage = document.getElementById('heroStage');
  const track = document.getElementById('heroTrack');
  const countEl = document.getElementById('heroCount');
  const nameEl = document.getElementById('heroName');
  const bar = document.getElementById('heroBar');
  const cta = document.getElementById('heroCta');

  track.innerHTML = ids.map(id => {
    const prices = products.filter(p => p.cat === id).map(p => p.price);
    const tag = prices.length ? `<span class="tag">From ₹${Math.min(...prices).toLocaleString('en-IN')}</span>` : '';
    return `<a class="slide" href="shop.html?cat=${id}" aria-label="${categories[id]}">
      <img src="images/hero/${id}.png" alt="" draggable="false">
      ${tag}
    </a>`;
  }).join('');

  const slides = [...track.children];
  // Agar PNG nahi mili to category ki normal photo dikha do
  slides.forEach((s, i) => {
    const img = s.querySelector('img');
    img.addEventListener('error', () => { img.src = `images/${ids[i]}.jpg`; s.classList.add('is-photo'); }, { once: true });
  });

  let idx = 0, timer = null, dragged = false;
  const pad = n => String(n).padStart(2, '0');

  function layout(animate = true) {
    const s = slides[idx];
    const x = stage.clientWidth / 2 - (s.offsetLeft + s.offsetWidth / 2);
    if (!animate) track.style.transition = 'none';
    track.style.transform = `translateX(${x}px)`;
    if (!animate) { track.offsetHeight; track.style.transition = ''; }
  }

  function go(n, animate = true) {
    idx = (n + slides.length) % slides.length;
    slides.forEach((s, i) => {
      const d = Math.min(Math.abs(i - idx), slides.length - Math.abs(i - idx));
      s.classList.toggle('is-active', i === idx);
      s.classList.toggle('is-near', d === 1);
    });
    countEl.textContent = `${pad(idx + 1)} / ${pad(slides.length)}`;
    nameEl.textContent = categories[ids[idx]];
    bar.style.width = ((idx + 1) / slides.length * 100) + '%';
    cta.textContent = `Shop ${categories[ids[idx]]}`;
    cta.href = `shop.html?cat=${ids[idx]}`;
    layout(animate);
  }

  function play() {
    stop();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    timer = setInterval(() => go(idx + 1), 4500);
  }
  function stop() { clearInterval(timer); }

  document.getElementById('heroPrev').onclick = () => { go(idx - 1); play(); };
  document.getElementById('heroNext').onclick = () => { go(idx + 1); play(); };

  // Side wali par click = beech mein lao, beech wali par click = shop page
  track.addEventListener('click', e => {
    const s = e.target.closest('.slide');
    const i = slides.indexOf(s);
    if (dragged) { e.preventDefault(); return; }
    if (s && i !== idx) { e.preventDefault(); go(i); play(); }
  });

  // Swipe / drag
  let startX = 0, down = false;
  stage.addEventListener('pointerdown', e => { down = true; dragged = false; startX = e.clientX; });
  window.addEventListener('pointerup', e => {
    if (!down) return; down = false;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 50) { dragged = true; go(idx + (dx < 0 ? 1 : -1)); play(); setTimeout(() => (dragged = false), 50); }
  });
  stage.addEventListener('dragstart', e => e.preventDefault());

  // Trackpad sideways scroll
  let wheelLock = false;
  stage.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 20) {
      e.preventDefault();
      if (wheelLock) return;
      wheelLock = true; setTimeout(() => (wheelLock = false), 700);
      go(idx + (e.deltaX > 0 ? 1 : -1)); play();
    }
  }, { passive: false });

  // Keyboard
  hero.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { go(idx + 1); play(); }
    if (e.key === 'ArrowLeft') { go(idx - 1); play(); }
  });

  hero.addEventListener('mouseenter', stop);
  hero.addEventListener('mouseleave', play);
  hero.addEventListener('focusin', stop);
  hero.addEventListener('focusout', play);
  addEventListener('resize', () => layout(false));
  addEventListener('load', () => layout(false));

  go(0, false);
  play();
})();


/* ========== Extra homepage life ========== */

// Scroll progress bar
(function () {
  const bar = document.getElementById('scrollProgress');
  function set() {
    const h = document.documentElement;
    bar.style.width = (h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight) * 100) + '%';
  }
  addEventListener('scroll', set, { passive: true }); set();
})();

// Scrolling ticker
(function () {
  const items = ['New season', 'Free delivery above ₹1,999', '7-day easy returns', `${WELCOME_PERCENT}% off your first order`, 'Shirts to sherwanis'];
  const group = items.map(t => `<span>${t}</span><i>✦</i>`).join('');
  document.getElementById('marq').innerHTML = group + group + group + group;   // 2 baar copy, seamless loop ke liye
})();

// Shop by occasion (cards jo hover par khulte hain)
(function () {
  const occasions = [
    { name: 'Work', line: 'Sharp shirts, trousers and blazers', img: 'suits', link: 'shop.html?cat=suits' },
    { name: 'Festive', line: 'Kurtas, sherwanis and Nehru jackets', img: 'ethnic', link: 'shop.html?cat=ethnic' },
    { name: 'Street', line: 'Oversized tees, cargos and hoodies', img: 'tshirts', link: 'shop.html?cat=tshirts' },
    { name: 'Gym', line: 'Training tees, shorts and track pants', img: 'active', link: 'shop.html?cat=active' },
    { name: 'Winter', line: 'Bombers, puffers and sweaters', img: 'winter', link: 'shop.html?cat=winter' }
  ];
  const row = document.getElementById('vibes');
  row.innerHTML = occasions.map((o, i) => `
    <a class="vibe" href="${o.link}">
      <span class="bg" style="background-image:url('images/${o.img}.jpg')"></span>
      <span class="vibe-no">0${i + 1}</span>
      <div class="vibe-info"><h3>${o.name}</h3><p>${o.line}</p><span class="vibe-go">Shop now →</span></div>
    </a>`).join('');
  const cards = [...row.children];
  const open = c => cards.forEach(x => x.classList.toggle('open', x === c));
  open(cards[0]);
  cards.forEach(c => { c.addEventListener('mouseenter', () => open(c)); c.addEventListener('focus', () => open(c)); });
})();

// Join section (signup offer)
(function () {
  const box = document.getElementById('join');
  function render() {
    const u = getUser();
    box.innerHTML = u
      ? `<div><h2>You are in, ${u.username}.</h2><p>${u.welcomeOffer ? `Your ${WELCOME_PERCENT}% welcome offer is applied automatically on your first order.` : 'Thanks for being part of RYVON.'}</p></div>
         <a class="btn btn-light" href="shop.html">Start shopping</a>`
      : `<div><h2>Join RYVON.<br>Get ${WELCOME_PERCENT}% off.</h2><p>Create a free account and your first order is ${WELCOME_PERCENT}% off. No code needed.</p></div>
         <button type="button" class="btn btn-light" data-open-auth="signup">Create account</button>`;
  }
  render();
  document.addEventListener('auth:changed', render);
})();

// Footer shop links
document.getElementById('footCats').innerHTML = Object.keys(categories)
  .map(id => `<li><a href="shop.html?cat=${id}">${categories[id]}</a></li>`).join('');