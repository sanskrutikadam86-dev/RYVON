'use strict';
// Orders: server khud price aur discount nikaalta hai, customer ke bheje hue numbers par bharosa nahi karta.
const crypto = require('node:crypto');

const STATES = ['Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal','Andaman and Nicobar Islands','Chandigarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Jammu and Kashmir','Ladakh','Lakshadweep','Puducherry'];
const STATUSES = ['placed', 'packed', 'shipped', 'delivered', 'cancelled'];
const FINAL = ['delivered', 'cancelled'];

function createOrders({ store, config, json, readJson, mailer, auth, sizeLabelFn }) {
  const FREE_ABOVE = Number(config.freeDeliveryAbove) || 1999;   // frontend ke cart.js ke FREE_ABOVE se same rakho
  const FEE = Number(config.deliveryFee) || 99;                  // frontend ke DELIVERY_FEE se same
  const PCT = Number(config.welcomePercent) || 20;               // frontend ke WELCOME_PERCENT se same
  const perUser = new Map();                                     // email -> [timestamps]  (ghante mein 10 order tak)

  const strip = s => String(s == null ? '' : s).replace(/[<>"`\\]/g, '').replace(/\s+/g, ' ').trim();
  const rupee = n => '₹' + Number(n).toLocaleString('en-IN');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- order banana ---------- */
  async function buildItems(rawItems) {
    if (!Array.isArray(rawItems) || !rawItems.length) return { error: 'Your cart is empty.' };
    if (rawItems.length > 20) return { error: 'Too many items in the cart.' };
    const all = await store.list();
    const byId = new Map(all.map(p => [p.id, p]));
    const merged = new Map(), sizeLabel = sizeLabelFn();
    for (const r of rawItems) {
      const id = Number(r && r.id), qty = Number(r && r.qty), size = String((r && r.size) || ''), colour = String((r && r.colour) || '');
      const p = byId.get(id);
      if (!p) return { error: 'A product in your cart is no longer available. Please review your cart.' };
      if (!Number.isInteger(qty) || qty < 1 || qty > 10) return { error: `${p.name}: quantity must be between 1 and 10.` };
      if (!(p.sizes || []).includes(size)) return { error: `${p.name}: size ${size || '(none)'} is not available.` };
      const colours = p.colours || [];
      let image = (p.images && p.images[0]) || '';
      let colourName = '';
      if (colours.length) {
        const c = colours.find(x => x.name === colour);
        if (!c) return { error: `${p.name}: please choose a colour.` };
        colourName = c.name;
        if (c.images && c.images[0]) image = c.images[0];
      }
      const key = `${id}|${size}|${colourName}`;
      const line = merged.get(key);
      if (line) { line.qty += qty; if (line.qty > 10) return { error: `${p.name}: you can order up to 10 of one item.` }; }
      else {
        const v = p.variants ? (p.variants.find(x => x.colour === colourName && x.size === size) || { qty: 0 }) : null;   // v null = stock track nahi hota
        merged.set(key, { id, name: p.name, size, sizeLabel: sizeLabel(p, size), colour: colourName, qty, price: p.price, image, track: !!v, have: v ? v.qty : 0 });
      }
    }
    for (const l of merged.values()) {
      if (l.track && l.qty > l.have) {
        const what = `${l.name} (${l.sizeLabel}${l.colour ? ', ' + l.colour : ''})`;
        return { error: l.have <= 0 ? `${what} is sold out. Please remove it from your cart.` : `Only ${l.have} of ${what} left. Please reduce the quantity.`, stock: true };
      }
    }
    return { items: [...merged.values()] };
  }

  function validateDetails(b) {
    const name = strip(b.customer && b.customer.name), phone = String((b.customer && b.customer.phone) || '').replace(/[\s-]/g, '');
    const a = b.address || {};
    const address = { line1: strip(a.line1), line2: strip(a.line2), city: strip(a.city), pin: String(a.pin || '').trim(), state: String(a.state || '') };
    if (name.length < 2 || name.length > 60) return { error: 'Enter your full name.' };
    if (!/^[6-9]\d{9}$/.test(phone)) return { error: 'Enter a valid 10-digit mobile number.' };
    if (address.line1.length < 5 || address.line1.length > 120) return { error: 'Enter your house number and street.' };
    if (address.line2.length > 120) return { error: 'Landmark is too long.' };
    if (address.city.length < 2 || address.city.length > 50) return { error: 'Enter your city.' };
    if (!/^[1-9]\d{5}$/.test(address.pin)) return { error: 'Enter a valid 6-digit PIN code.' };
    if (!STATES.includes(address.state)) return { error: 'Select your state.' };
    return { customer: { name, phone }, address };
  }

  async function createOrder(req, res) {
    const user = await auth.userFromReq(req);
    if (!user) return json(res, 401, { error: 'Please log in to place your order.', login: true });

    const now = Date.now();
    const hits = (perUser.get(user.email) || []).filter(t => now - t < 3600e3);
    if (hits.length >= 10) return json(res, 429, { error: 'Too many orders in a short time. Please try again later.' });

    const body = await readJson(req);
    const d = validateDetails(body);
    if (d.error) return json(res, 400, { error: d.error });
    if (body.payment !== 'cod') return json(res, 400, { error: 'Only cash on delivery is available right now.' });
    const b = await buildItems(body.items);
    if (b.error) return json(res, b.stock ? 409 : 400, { error: b.error, stock: !!b.stock });

    // Pehle stock rokte hain (offer use karne se pehle, taaki "sold out" hone par offer na jaaye)
    const reserve = b.items.filter(i => i.track).map(i => ({ id: i.id, colour: i.colour, size: i.size, qty: i.qty }));
    if (reserve.length) {
      const rs = await store.reserveStock(reserve);
      if (!rs.ok) return json(res, 409, { error: 'Sorry, one of the items in your cart just sold out. Please review your cart.', stock: true });
    }
    const items = b.items.map(({ track, have, ...rest }) => rest);
    let order;
    try {
      const subtotal = items.reduce((n, i) => n + i.price * i.qty, 0);
      let percent = 0, discount = 0;
      if (user.welcomeOffer && await store.consumeWelcomeOffer(user.email)) {     // offer ek baar hi lagta hai
        percent = PCT; discount = Math.round(subtotal * PCT / 100);
      }
      const delivery = subtotal >= FREE_ABOVE ? 0 : FEE;
      const number = await store.nextOrderNo();
      order = {
        id: 'RYV-' + number, number, userEmail: user.email,
        items, subtotal, percent, discount, delivery, total: subtotal - discount + delivery,
        customer: { ...d.customer, email: user.email }, address: d.address,
        payment: 'cod', status: 'placed', history: [{ status: 'placed', at: now }], createdAt: now
      };
      await store.createOrder(order);
    } catch (e) {
      if (reserve.length) await store.releaseStock(reserve);                       // order na bane to stock wapas
      throw e;
    }
    perUser.set(user.email, [...hits, now]);

    mailer.send({ to: user.email, ...confirmationEmail(order) })
      .catch(e => console.error('Order email nahi gaya:', e.message));          // email fail ho to bhi order ban chuka hai
    return json(res, 201, { order });
  }

  /* ---------- emails ---------- */
  function lines(order) { return order.items.map(i => `${i.name} (${i.sizeLabel || i.size}${i.colour ? ', ' + i.colour : ''}) x ${i.qty}  ${rupee(i.price * i.qty)}`); }
  function confirmationEmail(o) {
    const a = o.address;
    const text = `Thank you for your order, ${o.customer.name}!\n\nOrder number: ${o.id}\n\n${lines(o).join('\n')}\n\nSubtotal: ${rupee(o.subtotal)}${o.discount ? `\nWelcome offer (${o.percent}% off): -${rupee(o.discount)}` : ''}\nDelivery: ${o.delivery ? rupee(o.delivery) : 'Free'}\nTotal to pay on delivery: ${rupee(o.total)}\n\nDelivering to:\n${o.customer.name}, ${a.line1}${a.line2 ? ', ' + a.line2 : ''}\n${a.city}, ${a.state} ${a.pin}\nMobile: ${o.customer.phone}\n\nEstimated delivery: 3 to 6 working days.\n\n- RYVON`;
    const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#15181d">
      <h2 style="letter-spacing:.08em;margin:0 0 12px">RYVON</h2>
      <p>Thank you for your order, ${esc(o.customer.name)}!</p>
      <p><strong>Order ${esc(o.id)}</strong></p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">${o.items.map(i => `<tr><td style="padding:6px 0">${esc(i.name)}<br><span style="color:#666">${esc(i.sizeLabel || i.size)}${i.colour ? ' · ' + esc(i.colour) : ''} × ${i.qty}</span></td><td style="text-align:right">${rupee(i.price * i.qty)}</td></tr>`).join('')}
      <tr><td style="padding-top:10px;border-top:1px solid #ddd">Subtotal</td><td style="text-align:right;border-top:1px solid #ddd;padding-top:10px">${rupee(o.subtotal)}</td></tr>
      ${o.discount ? `<tr><td>Welcome offer (${o.percent}% off)</td><td style="text-align:right">-${rupee(o.discount)}</td></tr>` : ''}
      <tr><td>Delivery</td><td style="text-align:right">${o.delivery ? rupee(o.delivery) : 'Free'}</td></tr>
      <tr><td style="font-weight:bold;padding-top:6px">Total (pay on delivery)</td><td style="text-align:right;font-weight:bold;padding-top:6px">${rupee(o.total)}</td></tr></table>
      <p style="color:#555">Delivering to ${esc(o.customer.name)}, ${esc(a.line1)}${a.line2 ? ', ' + esc(a.line2) : ''}, ${esc(a.city)}, ${esc(a.state)} ${esc(a.pin)}<br>Estimated delivery: 3 to 6 working days.</p></div>`;
    return { subject: `Your RYVON order ${o.id} is confirmed`, text, html };
  }
  function statusEmail(o, note) {
    const msg = { shipped: 'has been shipped', delivered: 'has been delivered', cancelled: 'has been cancelled' }[o.status];
    if (!msg) return null;
    const extra = note ? `\n\nNote from RYVON: ${note}` : '';
    const text = `Hi ${o.customer.name},\n\nYour order ${o.id} ${msg}.${extra}\n\n${lines(o).join('\n')}\n\n- RYVON`;
    return { subject: `Your RYVON order ${o.id} ${msg}`, text, html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#15181d"><h2 style="letter-spacing:.08em">RYVON</h2><p>Hi ${esc(o.customer.name)},</p><p>Your order <strong>${esc(o.id)}</strong> ${msg}.</p>${note ? `<p>Note from RYVON: ${esc(note)}</p>` : ''}<p style="color:#555">${lines(o).map(esc).join('<br>')}</p></div>` };
  }

  /* ---------- customer routes ---------- */
  async function handle(req, res, p) {
    const m = req.method;
    if (m === 'POST' && p === '/api/orders') {
      if (req.headers['x-ryvon'] !== '1') return json(res, 403, { error: 'Blocked.' });
      return await createOrder(req, res);
    }
    const user = await auth.userFromReq(req);
    if (!user) return json(res, 401, { error: 'Please log in.', login: true });
    if (m === 'GET' && p === '/api/orders') return json(res, 200, { orders: await store.listOrders({ email: user.email }) });
    const mm = p.match(/^\/api\/orders\/(RYV-\d+)$/);
    if (m === 'GET' && mm) {
      const o = await store.getOrder(mm[1]);
      return o && o.userEmail === user.email ? json(res, 200, { order: o }) : json(res, 404, { error: 'Order not found.' });
    }
    return json(res, 404, { error: 'Not found.' });
  }

  /* ---------- admin routes (login ki jaanch server.js pehle kar chuka hota hai) ---------- */
  async function handleAdmin(req, res, p, url) {
    const m = req.method;
    if (m === 'GET' && p === '/api/admin/orders') {
      const status = url.searchParams.get('status');
      return json(res, 200, { orders: await store.listOrders({ status: STATUSES.includes(status) ? status : undefined }) });
    }
    const mm = p.match(/^\/api\/admin\/orders\/(RYV-\d+)\/status$/);
    if (m === 'PUT' && mm) {
      const body = await readJson(req);
      const o = await store.getOrder(mm[1]);
      if (!o) return json(res, 404, { error: 'Order not found.' });
      if (!STATUSES.includes(body.status)) return json(res, 400, { error: 'Unknown status.' });
      if (FINAL.includes(o.status)) return json(res, 400, { error: `This order is already ${o.status} and cannot be changed.` });
      if (body.status === o.status) return json(res, 400, { error: `The order is already ${o.status}.` });
      const note = strip(body.note).slice(0, 200);
      const history = [...(o.history || []), { status: body.status, at: Date.now(), ...(note ? { note } : {}) }];
      const upd = await store.updateOrder(o.id, { status: body.status, history });
      if (body.status === 'cancelled') {
        await store.releaseStock(upd.items.map(i => ({ id: i.id, colour: i.colour || '', size: i.size, qty: i.qty })));   // stock wapas
        if (o.discount > 0) await store.updateUser(o.userEmail, { welcomeOffer: true });                               // offer wapas
      }
      const mail = statusEmail(upd, note);
      if (mail) mailer.send({ to: o.userEmail, ...mail }).catch(e => console.error('Status email nahi gaya:', e.message));
      return json(res, 200, { order: upd });
    }
    return json(res, 404, { error: 'Not found.' });
  }

  return { handle, handleAdmin };
}
module.exports = { createOrders, STATUSES };