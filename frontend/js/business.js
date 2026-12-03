// ===== Business details: policy pages (Privacy, Terms, Shipping, Returns, Contact) inhi se bharte hain =====
// Kuch badalna ho (phone, email, returns ke din, delivery charge) to SIRF yahan badlo.
const BUSINESS = {
  name: "RYVON Men's Collection",
  brand: 'RYVON',
  email: 'sanskrutikadam86@gmail.com',
  phone: '8104591780',                 // 10 digit, bina +91 ke
  phoneDisplay: '+91 81045 91780',
  address: '',                         // Poora address likho (zaroori: Razorpay aur e-commerce rules maangte hain). Khaali ho to page par nahi dikhta.
  gstin: '',                           // GST number, agar registered ho
  grievanceOfficer: '',                // Shikayat sunne wale vyakti ka naam (e-commerce rules ke hisaab se zaroori)
  returnDays: 7,
  deliveryDays: '3 to 6 working days',
  dispatchDays: '1 to 2 working days',
  freeDeliveryAbove: 1999,             // cart.js aur backend ke number se same rakho
  deliveryFee: 99,                     // cart.js aur backend ke number se same rakho
  replyTime: '1 to 2 working days',
  lastUpdated: '26 November 2026'
};

(function fill() {
  const fmt = (k, v) => (typeof v === 'number' && /Above|Fee/.test(k) ? '₹' + v.toLocaleString('en-IN') : String(v));
  document.querySelectorAll('[data-biz]').forEach(el => {
    const v = BUSINESS[el.dataset.biz];
    if (v !== undefined && v !== '') el.textContent = fmt(el.dataset.biz, v);
  });
  document.querySelectorAll('[data-biz-link]').forEach(a => {
    const k = a.dataset.bizLink;
    a.href = k === 'email' ? `mailto:${BUSINESS.email}` : `tel:+91${BUSINESS.phone}`;
  });
  document.querySelectorAll('[data-biz-show]').forEach(el => { el.hidden = !BUSINESS[el.dataset.bizShow]; });
})();