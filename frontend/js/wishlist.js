// Shared wishlist (browser mein save hoti hai, refresh ke baad bhi rehti hai)
function getWish() {
  let ids = [];
  try { ids = JSON.parse(localStorage.getItem('ryvon_wishlist')) || []; } catch (e) {}
  // jo products ab store mein nahi hain (admin ne hata diye) unhe ginti mein mat lo
  return ids.filter(id => typeof products === 'undefined' || products.some(p => p.id === id));
}
function isWished(id) { return getWish().includes(id); }
function toggleWish(id) {
  const ids = getWish();
  const i = ids.indexOf(id);
  i >= 0 ? ids.splice(i, 1) : ids.unshift(id);   // naya sabse upar
  try { localStorage.setItem('ryvon_wishlist', JSON.stringify(ids)); } catch (e) {}
  syncWish();
  document.dispatchEvent(new CustomEvent('wish:changed', { detail: { id } }));
}
function wishBtn(id) {
  const on = isWished(id);
  return `<button type="button" class="wish-btn" data-wish="${id}" aria-pressed="${on}" aria-label="Save to wishlist">${on ? '♥' : '♡'}</button>`;
}

// header link + saare heart buttons ko sahi halat mein rakho
const wishLink = document.getElementById('wishLink') || [...document.querySelectorAll('.actions a')].find(a => a.textContent.trim().startsWith('Wishlist'));
const wishBadge = !!wishLink && wishLink.classList.contains('hd-item');   // naya header: sirf number ka badge
if (wishLink && !wishBadge) {
  wishLink.id = 'wishLink';
  wishLink.href = 'wishlist.html';
  wishLink.innerHTML = '<span class="w-full">Wishlist</span><span class="w-heart" aria-hidden="true">♡</span><span class="w-count"></span>';
}
function syncWish() {
  const ids = getWish();
  if (wishLink) {
    if (wishBadge) {
      wishLink.querySelector('.w-count').textContent = ids.length ? String(ids.length) : '';
    } else {
      wishLink.querySelector('.w-count').textContent = ids.length ? ` (${ids.length})` : '';
      wishLink.querySelector('.w-heart').textContent = ids.length ? '♥' : '♡';
    }
    wishLink.setAttribute('aria-label', `Wishlist, ${ids.length} saved`);
  }
  document.querySelectorAll('[data-wish]').forEach(b => {
    const on = ids.includes(Number(b.dataset.wish));
    b.setAttribute('aria-pressed', on);
    b.textContent = on ? '♥' : '♡';
  });
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-wish]');
  if (!b) return;
  e.preventDefault();
  toggleWish(Number(b.dataset.wish));
  b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
});
addEventListener('storage', e => { if (e.key === 'ryvon_wishlist') { syncWish(); document.dispatchEvent(new CustomEvent('wish:changed')); } });
syncWish();