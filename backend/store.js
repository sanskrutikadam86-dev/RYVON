'use strict';
// Products ka database. Do tareeke: MongoDB (agar mongoUri diya ho), nahi to JSON file.
// Dono ka interface ek jaisa hai, isliye server.js ko farak nahi padta.
const fs = require('node:fs');
const path = require('node:path');

/* ---------------- JSON file (MongoDB na ho tab) ---------------- */
function jsonStore(dataDir, seed) {
  const file = path.join(dataDir, 'db.json');
  function write(db) {
    fs.mkdirSync(dataDir, { recursive: true });
    if (fs.existsSync(file)) fs.copyFileSync(file, file + '.bak');
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, file);
  }
  function read() {
    try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
    catch (e) {
      const items = seed();
      const db = { products: items, nextId: Math.max(0, ...items.map(p => p.id)) + 1 };
      write(db);
      return db;
    }
  }
  return {
    kind: 'JSON file (backend/data/db.json)',
    async init() { read(); },
    async list() { return read().products; },
    async create(p) {
      const db = read();
      const product = { id: db.nextId++, ...p };
      db.products.push(product); write(db);
      return product;
    },
    async replace(id, p) {
      const db = read();
      const i = db.products.findIndex(x => x.id === id);
      if (i < 0) return null;
      const old = db.products[i];
      db.products[i] = { id, ...p }; write(db);
      return { product: db.products[i], old };
    },
    async remove(id) {
      const db = read();
      const i = db.products.findIndex(x => x.id === id);
      if (i < 0) return null;
      const [gone] = db.products.splice(i, 1); write(db);
      return gone;
    },
    async usedImages() { return new Set(read().products.flatMap(p => [...(p.images || []), ...(p.colours || []).flatMap(c => c.images || [])])); },
    // customers
    async getUser(email) { return (read().users || []).find(u => u.email === email) || null; },
    async createUser(u) {
      const db = read(); db.users = db.users || [];
      if (db.users.some(x => x.email === u.email)) return null;
      db.users.push(u); write(db); return u;
    },
    async updateUser(email, patch) {
      const db = read(); const u = (db.users || []).find(x => x.email === email);
      if (!u) return null;
      Object.assign(u, patch); write(db); return u;
    },
    // stock (har colour x size ke liye)
    async reserveStock(items) {
      const db = read();
      const find = it => { const p = db.products.find(x => x.id === it.id); return p && p.variants ? p.variants.find(v => v.colour === it.colour && v.size === it.size) || { qty: 0 } : null; };
      for (const it of items) { const v = find(it); if (v && v.qty < it.qty) return { ok: false, item: it }; }   // pehle sab check
      for (const it of items) { const v = find(it); if (v) v.qty -= it.qty; }
      write(db); return { ok: true };
    },
    async releaseStock(items) {
      const db = read();
      for (const it of items) {
        const p = db.products.find(x => x.id === it.id);
        const v = p && p.variants && p.variants.find(x => x.colour === it.colour && x.size === it.size);
        if (v) v.qty += it.qty;
      }
      write(db);
    },
    // orders
    async nextOrderNo() { const db = read(); const n = db.nextOrderNo || 10001; db.nextOrderNo = n + 1; write(db); return n; },
    async createOrder(o) { const db = read(); db.orders = db.orders || []; db.orders.push(o); write(db); return o; },
    async listOrders({ email, status } = {}) {
      return (read().orders || []).filter(o => (!email || o.userEmail === email) && (!status || o.status === status)).sort((a, b) => b.createdAt - a.createdAt);
    },
    async getOrder(id) { return (read().orders || []).find(o => o.id === id) || null; },
    async updateOrder(id, patch) {
      const db = read(); const o = (db.orders || []).find(x => x.id === id);
      if (!o) return null;
      Object.assign(o, patch); write(db); return o;
    },
    async consumeWelcomeOffer(email) {        // sirf ek baar true deta hai (offer ek hi order par lage)
      const db = read(); const u = (db.users || []).find(x => x.email === email);
      if (!u || !u.welcomeOffer) return false;
      u.welcomeOffer = false; write(db); return true;
    },
    async close() {}
  };
}

/* ---------------- MongoDB ---------------- */
function mongoStore(uri, dbName, seed) {
  let client, col, counters, users, orders;
  const clean = d => { if (!d) return d; const { _id, ...rest } = d; return rest; };   // Mongo ka andar wala _id bahar mat bhejo
  const docOf = r => (r && r.value !== undefined ? r.value : r);                        // alag driver versions ke liye

  async function nextId() {
    const r = await counters.findOneAndUpdate({ _id: 'products' }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' });
    return docOf(r).seq;
  }

  return {
    kind: `MongoDB (database "${dbName}")`,
    async init() {
      let MongoClient;
      try { ({ MongoClient } = require('mongodb')); }
      catch (e) { throw new Error('MongoDB ka driver install nahi hai. backend folder mein terminal kholke ye chalao:  npm install'); }

      client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
      await client.connect();
      const db = client.db(dbName);
      await db.command({ ping: 1 });
      col = db.collection('products');
      counters = db.collection('counters');
      users = db.collection('users');
      await users.createIndex({ email: 1 }, { unique: true });
      orders = db.collection('orders');
      await orders.createIndex({ id: 1 }, { unique: true });
      await orders.createIndex({ userEmail: 1, createdAt: -1 });
      await orders.createIndex({ status: 1, createdAt: -1 });
      await col.createIndex({ id: 1 }, { unique: true });
      await col.createIndex({ cat: 1, style: 1 });

      // Pehli baar: purane products (db.json ya sample) MongoDB mein le aao
      if ((await col.countDocuments({})) === 0) {
        const items = seed();
        if (items.length) {
          await col.insertMany(items.map(p => ({ ...p })));
          console.log(`MongoDB mein ${items.length} products daale gaye (pehli baar).`);
        }
      }
      // id ginti hamesha sabse bade id se aage rahe
      const top = await col.find({}, { projection: { id: 1, _id: 0 } }).sort({ id: -1 }).limit(1).toArray();
      await counters.updateOne({ _id: 'products' }, { $max: { seq: top[0] ? top[0].id : 0 } }, { upsert: true });
    },
    async list() { return (await col.find({}, { projection: { _id: 0 } }).sort({ id: 1 }).toArray()); },
    async create(p) {
      const product = { id: await nextId(), ...p };
      await col.insertOne({ ...product });
      return product;
    },
    async replace(id, p) {
      const old = await col.findOne({ id }, { projection: { _id: 0 } });
      if (!old) return null;
      const product = { id, ...p };
      await col.replaceOne({ id }, product);
      return { product, old: clean(old) };
    },
    async remove(id) {
      const gone = await col.findOne({ id }, { projection: { _id: 0 } });
      if (!gone) return null;
      await col.deleteOne({ id });
      return clean(gone);
    },
    async usedImages() { return new Set([...(await col.distinct('images')), ...(await col.distinct('colours.images'))]); },
    // customers
    async getUser(email) { return await users.findOne({ email }, { projection: { _id: 0 } }); },
    async createUser(u) {
      try { await users.insertOne({ ...u }); return u; }
      catch (e) { if (e && e.code === 11000) return null; throw e; }
    },
    async updateUser(email, patch) {
      await users.updateOne({ email }, { $set: patch });
      return await users.findOne({ email }, { projection: { _id: 0 } });
    },
    // stock: har combination par sharti (conditional) ghataav, taaki do log ek saath aakhri piece na le sakein
    async reserveStock(items) {
      const done = [];
      for (const it of items) {
        const r = await col.updateOne(
          { id: it.id, variants: { $elemMatch: { colour: it.colour, size: it.size, qty: { $gte: it.qty } } } },
          { $inc: { 'variants.$.qty': -it.qty } });
        if (r.modifiedCount !== 1) {
          const tracked = await col.findOne({ id: it.id, variants: { $exists: true } }, { projection: { id: 1, _id: 0 } });
          if (!tracked) { done.push(null); continue; }                           // is product ka stock track nahi hota
          for (const d of done) if (d) await this.releaseStock([d]);               // pehle ghataaye hue wapas
          return { ok: false, item: it };
        }
        done.push(it);
      }
      return { ok: true };
    },
    async releaseStock(items) {
      for (const it of items) {
        await col.updateOne({ id: it.id, variants: { $elemMatch: { colour: it.colour, size: it.size } } }, { $inc: { 'variants.$.qty': it.qty } });
      }
    },
    // orders
    async nextOrderNo() {
      const r = await counters.findOneAndUpdate({ _id: 'orders' }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' });
      return 10000 + docOf(r).seq;
    },
    async createOrder(o) { await orders.insertOne({ ...o }); return o; },
    async listOrders({ email, status } = {}) {
      const q = {}; if (email) q.userEmail = email; if (status) q.status = status;
      return await orders.find(q, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray();
    },
    async getOrder(id) { return await orders.findOne({ id }, { projection: { _id: 0 } }); },
    async updateOrder(id, patch) {
      await orders.updateOne({ id }, { $set: patch });
      return await orders.findOne({ id }, { projection: { _id: 0 } });
    },
    async consumeWelcomeOffer(email) {
      const r = await users.updateOne({ email, welcomeOffer: true }, { $set: { welcomeOffer: false } });
      return r.modifiedCount === 1;
    },
    async close() { if (client) await client.close(); }
  };
}

function createStore(opts) {
  return opts.mongoUri
    ? mongoStore(opts.mongoUri, opts.mongoDb || 'ryvon', opts.seed)
    : jsonStore(opts.dataDir, opts.seed);
}
module.exports = { createStore };