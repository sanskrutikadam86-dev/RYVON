// Checkout: order ab server par banta hai. Server khud price, discount aur total nikaalta hai.
const STATES = ['Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal','Andaman and Nicobar Islands','Chandigarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Jammu and Kashmir','Ladakh','Lakshadweep','Puducherry'];
const body = document.getElementById('checkoutBody');
const lines = cartLines();

function field(id, label, opts = {}) {
  const { type = 'text', auto = '', full = false, hint = '', mode = '', optional = false } = opts;
  return `<div class="field ${full ? 'full' : ''}">
    <label for="${id}">${label}${optional ? ' <small>(optional)</small>' : ''}</label>
    <input id="${id}" name="${id}" type="${type}" autocomplete="${auto}" ${mode ? `inputmode="${mode}"` : ''} ${hint ? `placeholder="${hint}"` : ''} aria-describedby="${id}-err">
    <span class="err" id="${id}-err"></span></div>`;
}

function summaryInner() {
  const ls = cartLines(), t = cartTotals(ls);
  return `
        <h2>Your order</h2>
        <div class="mini-list">
          ${ls.map(i => {
            const first = colourImg(i.p, i.colour) || (i.p.images ? i.p.images[0] : `images/p${i.p.id}-1.jpg`);
            return `<div class="mini">
              <div class="mini-img" style="background-image:url('${first}'),url('images/${i.p.cat}.jpg')"></div>
              <div><h3>${i.p.name}</h3><p>Size ${sizeLabel(i.p, i.size)}${i.colour ? ` · ${i.colour}` : ''} · Qty ${i.qty}</p></div>
              <div class="mini-price">${rupee(i.p.price * i.qty)}</div></div>`;
          }).join('')}
        </div>
        <div class="row"><span>Subtotal</span><span>${rupee(t.subtotal)}</span></div>
        ${t.discount ? `<div class="row disc"><span>Welcome offer (${t.percent}% off)</span><span>−${rupee(t.discount)}</span></div>` : ''}
        <div class="row"><span>Delivery</span><span>${t.delivery ? rupee(t.delivery) : 'Free'}</span></div>
        <div class="row total"><span>Total</span><span>${rupee(t.total)}</span></div>
        <button class="btn" type="submit" id="placeBtn">Place order</button>
        <p class="note">By placing your order you agree to our <a href="terms.html">Terms</a>. Easy 7-day <a href="returns.html">returns</a>.</p>`;
}

function needLogin() {
  body.innerHTML = `<div class="empty-cart"><h2>Log in to place your order</h2>
    <p>We will email you a 6-digit code. New here? Your account is created automatically and your ${WELCOME_PERCENT}% first-order discount is applied.</p>
    <button class="btn" type="button" data-open-auth="login">Log in with email OTP</button></div>`;
}

if (!lines.length) {
  body.innerHTML = `<div class="empty-cart"><h2>Your cart is empty</h2>
    <p>Add something to your cart before checking out.</p>
    <a class="btn" href="shop.html">Continue shopping</a></div>`;
} else if (!getUser()) {
  needLogin();
  document.addEventListener('auth:changed', () => { if (getUser()) location.reload(); });   // login ke baad form dikhao (cart bana rehta hai)
} else {
  body.innerHTML = `
  <form id="coForm" novalidate>
    <div class="co-layout">
      <div>
        <div class="err-summary" id="errSummary" role="alert"></div>

        <section class="co-section">
          <h2><b>1</b> Contact</h2>
          <div class="fields">
            ${field('name', 'Full name', { auto: 'name', full: true })}
            ${field('phone', 'Mobile number', { type: 'tel', auto: 'tel-national', mode: 'numeric', hint: '10-digit number' })}
            ${field('email', 'Email (order updates come here)', { type: 'email', auto: 'email' })}
          </div>
        </section>

        <section class="co-section">
          <h2><b>2</b> Delivery address</h2>
          <div class="fields">
            ${field('address1', 'House no., building, street', { auto: 'address-line1', full: true })}
            ${field('address2', 'Landmark or area', { auto: 'address-line2', full: true, optional: true })}
            ${field('city', 'City', { auto: 'address-level2' })}
            ${field('pin', 'PIN code', { auto: 'postal-code', mode: 'numeric', hint: '6 digits' })}
            <div class="field full">
              <label for="state">State</label>
              <select id="state" name="state" autocomplete="address-level1" aria-describedby="state-err">
                <option value="">Select state</option>
                ${STATES.map(s => `<option>${s}</option>`).join('')}
              </select>
              <span class="err" id="state-err"></span>
            </div>
          </div>
        </section>

        <section class="co-section">
          <h2><b>3</b> Payment</h2>
          <div class="pay" role="radiogroup" aria-label="Payment method">
            <label><input type="radio" name="pay" value="cod" checked>
              <div><strong>Cash on delivery</strong><span>Pay when your order arrives.</span></div></label>
            <label class="pay-off"><input type="radio" name="pay" value="online" disabled>
              <div><strong>UPI, card or net banking</strong><span>Coming soon.</span></div></label>
          </div>
        </section>
      </div>

      <aside class="summary" id="coSummary" aria-label="Order summary">${summaryInner()}</aside>
    </div>
  </form>`;

  const form = document.getElementById('coForm');
  const $ = id => document.getElementById(id);
  const me = getUser();
  $('email').value = me.email; $('email').readOnly = true;           // order updates login wale email par jaate hain
  try { const savedPin = localStorage.getItem('ryvon_pin'); if (savedPin) $('pin').value = savedPin; } catch (e) {}
  document.addEventListener('auth:changed', () => { $('coSummary').innerHTML = summaryInner(); });

  const rules = {
    name:     v => v.trim().length >= 2 || 'Enter your full name.',
    phone:    v => /^[6-9]\d{9}$/.test(v.replace(/[\s-]/g, '')) || 'Enter a valid 10-digit mobile number.',
    address1: v => v.trim().length >= 5 || 'Enter your house number and street.',
    city:     v => v.trim().length >= 2 || 'Enter your city.',
    pin:      v => /^[1-9]\d{5}$/.test(v.trim()) || 'Enter a valid 6-digit PIN code.',
    state:    v => !!v || 'Select your state.'
  };
  function check(id) {
    const el = $(id), res = rules[id](el.value), ok = res === true;
    el.setAttribute('aria-invalid', ok ? 'false' : 'true');
    $(id + '-err').textContent = ok ? '' : res;
    return ok;
  }
  Object.keys(rules).forEach(id => {
    $(id).addEventListener('blur', () => check(id));
    $(id).addEventListener('input', () => { if ($(id).getAttribute('aria-invalid') === 'true') check(id); });
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const summary = $('errSummary');
    const bad = Object.keys(rules).filter(id => !check(id));
    if (bad.length) {
      summary.textContent = `Please fix ${bad.length} ${bad.length === 1 ? 'field' : 'fields'} below to place your order.`;
      $(bad[0]).focus();
      return;
    }
    summary.textContent = '';
    const btn = $('placeBtn'); btn.disabled = true; btn.textContent = 'Placing order...';
    const reset = msg => { summary.textContent = msg; btn.disabled = false; btn.textContent = 'Place order'; summary.scrollIntoView({ behavior: 'smooth', block: 'center' }); };

    const payload = {
      items: getCart().map(i => ({ id: i.id, size: i.size, colour: i.colour || '', qty: i.qty })),
      customer: { name: $('name').value.trim(), phone: $('phone').value.trim() },
      address: { line1: $('address1').value.trim(), line2: $('address2').value.trim(), city: $('city').value.trim(), pin: $('pin').value.trim(), state: $('state').value },
      payment: form.pay.value
    };
    let res, data = {};
    try {
      res = await fetch('/api/orders', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Ryvon': '1' }, body: JSON.stringify(payload) });
      data = await res.json().catch(() => ({}));
    } catch (err) { return reset('Cannot reach the server. Start the backend (node server.js) and open the site at http://localhost:3000'); }

    if (res.status === 401) { setUserCache(null); authChanged(); needLogin(); return; }           // login ki meyaad khatam
    if (res.status === 404 || res.status === 405) return reset('The server is running an old version without orders. Replace the backend files and restart it with: node server.js');
    if (!res.ok) return reset(data.error || 'We could not place your order. Please try again.');

    clearCart();                       // order ban gaya
    await syncUser();                  // offer use ho gaya, naya halat le aao
    location.href = `order-success.html?id=${encodeURIComponent(data.order.id)}`;
  });
}