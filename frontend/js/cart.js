// Shared cart (saved in the browser, so it stays after refresh)
const FREE_ABOVE = 1999;   // is amount ke upar delivery free
const DELIVERY_FEE = 99;
const WELCOME_PERCENT = 20; // naye user ko pehle order par discount (%)
const rupee = n => '₹' + n.toLocaleString('en-IN');
function cartLines() {
  return getCart().map(i => ({ ...i, p: products.find(p => p.id === i.id) })).filter(i => i.p);
}
function cartTotals(lines) {
  const subtotal = lines.reduce((n, i) => n + i.p.price * i.qty, 0);
  const percent = typeof welcomePercent === 'function' ? welcomePercent() : 0;
  const discount = Math.round(subtotal * percent / 100);
  const delivery = !lines.length || subtotal >= FREE_ABOVE ? 0 : DELIVERY_FEE;
  return { subtotal, percent, discount, delivery, total: subtotal - discount + delivery };
}
function clearCart() { saveCart([]); }
function getCart() {
  try { return JSON.parse(localStorage.getItem('ryvon_cart')) || []; } catch { return []; }
}
function saveCart(cart) {
  localStorage.setItem('ryvon_cart', JSON.stringify(cart));
  updateCartCount();
}
const sameLine = (i, id, size, colour) => i.id === id && i.size === size && (i.colour || '') === (colour || '');
function addToCart(id, size, qty = 1, colour = '') {
  const cart = getCart();
  const line = cart.find(i => sameLine(i, id, size, colour));
  line ? (line.qty += qty) : cart.push({ id, size, colour, qty });
  saveCart(cart);
}
function setQty(id, size, qty, colour = '') {
  const cart = getCart();
  const line = cart.find(i => sameLine(i, id, size, colour));
  if (!line) return;
  line.qty = Math.max(1, Math.min(10, qty));
  saveCart(cart);
}
function removeItem(id, size, colour = '') {
  saveCart(getCart().filter(i => !sameLine(i, id, size, colour)));
}
function updateCartCount() {
  const el = document.getElementById('cartCount');
  if (el) el.textContent = getCart().reduce((n, i) => n + i.qty, 0);
}
updateCartCount();