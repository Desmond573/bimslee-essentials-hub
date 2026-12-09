/* ============================================================
   Bimslee Essentials Hub — publish-ready Node server
   Zero dependencies: uses only Node's built-in modules.
   Run: node server.js   (or: npm start)
   ============================================================ */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'bimslee2026';
const SESSION_SECRET = process.env.ADMIN_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_MS = 12 * 60 * 60 * 1000;
const COOKIE_NAME = 'bimslee_admin';
const MAX_BODY = 8 * 1024 * 1024;

const DATA_DIR = path.join(ROOT, 'data');
const PRODUCT_FILE = path.join(DATA_DIR, 'products.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const SUBMISSIONS_FILE = path.join(DATA_DIR, 'submissions.json');
const ORDER_FILE = path.join(DATA_DIR, 'orders.json');
const UPLOAD_DIR = path.join(ROOT, 'assets', 'products');

const DEFAULT_SETTINGS = {
  storeName: 'BIMSLEE',
  tagline: 'ESSENTIALS HUB',
  announcement: '100% authentic bottles ✦ Nationwide delivery ✦ Sprays & perfume oils ✦ Fair, honest prices',
  email: 'hello@bimsleeessentials.com',
  whatsapp: '+234 800 000 0000'
};

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
if (!fs.existsSync(PRODUCT_FILE)) writeJSON(PRODUCT_FILE, []);
if (!fs.existsSync(SETTINGS_FILE)) writeJSON(SETTINGS_FILE, DEFAULT_SETTINGS);
if (!fs.existsSync(SUBMISSIONS_FILE)) writeJSON(SUBMISSIONS_FILE, []);
if (!fs.existsSync(ORDER_FILE)) writeJSON(ORDER_FILE, []);

/* Live update channel: every connected page is told when data changes */
const liveClients = new Set();
function broadcast(type) {
  const payload = `event: update\ndata: ${JSON.stringify({ type, at: Date.now() })}\n\n`;
  for (const client of liveClients) {
    try { client.write(payload); } catch (_) { liveClients.delete(client); }
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8'
};

/* ---------------- Helpers ---------------- */
function writeJSON(file, data) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}
function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (_) { return fallback; }
}
function sendJSON(res, status, data, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(data));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) { reject(new Error('Payload too large')); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); }
      catch (_) { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}
function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}
function makeToken() {
  const expires = Date.now() + SESSION_MS;
  const payload = String(expires);
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
  return `${payload}.${sig}`;
}
function isAuthed(req) {
  const raw = req.headers.cookie || '';
  const match = raw.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE_NAME}=`));
  if (!match) return false;
  const token = decodeURIComponent(match.slice(COOKIE_NAME.length + 1));
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
  return safeEqual(sig, expected) && Number(payload) > Date.now();
}
function cookieHeader(token) {
  return `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${Math.floor(SESSION_MS / 1000)}`;
}
function isValidEmail(value) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim()); }
function cleanString(value, max = 500) { return String(value == null ? '' : value).trim().slice(0, max); }
function nextId(items) { return items.reduce((max, item) => Math.max(max, Number(item.id) || 0), -1) + 1; }

/* ---------------- Static files ---------------- */
function serveStatic(req, res, pathname) {
  let route = pathname;
  if (route === '/' || route === '') route = '/index.html';
  if (route === '/admin' || route === '/admin/') route = '/admin/index.html';
  if (route.endsWith('/')) route += 'index.html';

  const filePath = path.resolve(ROOT, `.${route}`);
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    res.writeHead(403); return res.end('Forbidden');
  }
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    const ext = path.extname(filePath).toLowerCase();
    const immutable = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg', '.ico', '.woff2'].includes(ext);
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': immutable ? 'public, max-age=86400' : 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(filePath).pipe(res);
  });
}

/* ---------------- API ---------------- */
async function handleApi(req, res, pathname, url) {
  const method = req.method;
  const products = () => readJSON(PRODUCT_FILE, []);
  const settings = () => readJSON(SETTINGS_FILE, DEFAULT_SETTINGS);
  const submissions = () => readJSON(SUBMISSIONS_FILE, []);
  const orders = () => readJSON(ORDER_FILE, []);

  // Public: customer order tracking
  if (pathname === '/api/track' && method === 'GET') {
    const id = cleanString(url.searchParams.get('id'), 60).toUpperCase();
    const email = cleanString(url.searchParams.get('email'), 160).toLowerCase();
    if (!id || !email) return sendJSON(res, 400, { error: 'Enter your order ID and the email used at checkout.' });
    const order = orders().find((o) => String(o.id).toUpperCase() === id && String(o.customer?.email || '').toLowerCase() === email);
    if (!order) return sendJSON(res, 404, { error: 'No order found with that ID and email. Please check both and try again.' });
    return sendJSON(res, 200, { order: {
      id: order.id,
      status: order.status,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      customerName: order.customer?.name || '',
      items: (order.items || []).map((i) => ({ name: i.name, qty: i.qty, price: i.price, image: i.image })),
      subtotal: order.subtotal,
      total: order.total
    } });
  }

  // Public: live update channel (Server-Sent Events)
  if (pathname === '/api/events' && method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    });
    res.write('retry: 2000\n\n');
    liveClients.add(res);
    req.on('close', () => liveClients.delete(res));
    return;
  }

  // Public: catalogue
  if (pathname === '/api/products' && method === 'GET') {
    return sendJSON(res, 200, { products: products().filter((p) => p.active !== false) });
  }
  if (pathname === '/api/site' && method === 'GET') {
    const s = settings();
    return sendJSON(res, 200, { settings: {
      storeName: s.storeName, tagline: s.tagline, announcement: s.announcement,
      email: s.email, whatsapp: s.whatsapp
    } });
  }
  if (pathname === '/api/newsletter' && method === 'POST') {
    const body = await readBody(req);
    const email = cleanString(body.email, 200);
    if (!isValidEmail(email)) return sendJSON(res, 400, { error: 'Enter a valid email address.' });
    const list = submissions();
    list.unshift({ id: `n_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`, type: 'newsletter', email, createdAt: new Date().toISOString() });
    writeJSON(SUBMISSIONS_FILE, list.slice(0, 2000));
    broadcast('submissions');
    return sendJSON(res, 200, { ok: true });
  }

  // Public: place an order (called by the demo payment page)
  if (pathname === '/api/orders' && method === 'POST') {
    const b = await readBody(req);
    const source = b.customer || {};
    const customer = {
      name: cleanString(source.name, 120),
      email: cleanString(source.email, 160),
      phone: cleanString(source.phone, 40),
      address: cleanString(source.address, 300),
      city: cleanString(source.city, 100),
      state: cleanString(source.state, 100),
      postal: cleanString(source.postal, 20),
      note: cleanString(source.note, 300)
    };
    if (!customer.name || !isValidEmail(customer.email) || !customer.phone || !customer.address || !customer.city) {
      return sendJSON(res, 400, { error: 'Complete your name, email, phone, address and city.' });
    }
    const catalogue = products();
    const rawItems = Array.isArray(b.items) ? b.items.slice(0, 50) : [];
    const items = rawItems.map((item) => {
      const p = catalogue.find((x) => Number(x.id) === Number(item.id));
      if (!p || p.active === false) return null;
      const qty = Math.min(Math.max(Number(item.qty) || 1, 1), 50);
      return { id: p.id, name: p.name, price: p.price, qty, image: p.image };
    }).filter(Boolean);
    if (!items.length) return sendJSON(res, 400, { error: 'Your bag is empty or contains unavailable items.' });

    const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
    const order = {
      id: `BM-${Date.now().toString(36).toUpperCase()}`,
      customer,
      items,
      subtotal,
      delivery: 0,
      total: subtotal,
      status: 'paid-demo',
      payment: 'Paystack Demo',
      createdAt: new Date().toISOString()
    };
    const list = orders();
    list.unshift(order);
    writeJSON(ORDER_FILE, list.slice(0, 2000));
    broadcast('orders');
    return sendJSON(res, 201, { order });
  }

  // Admin: login / logout
  if (pathname === '/api/admin/login' && method === 'POST') {
    const body = await readBody(req);
    if (!safeEqual(body.password || '', ADMIN_PASSWORD)) return sendJSON(res, 401, { error: 'Incorrect password.' });
    return sendJSON(res, 200, { ok: true }, { 'Set-Cookie': cookieHeader(makeToken()) });
  }
  if (pathname === '/api/admin/logout' && method === 'POST') {
    return sendJSON(res, 200, { ok: true }, { 'Set-Cookie': `${COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0` });
  }

  // Everything below requires an admin session
  if (pathname.startsWith('/api/admin/') && !isAuthed(req)) {
    return sendJSON(res, 401, { error: 'Please sign in.' });
  }

  if (pathname === '/api/admin/state' && method === 'GET') {
    return sendJSON(res, 200, { products: products(), submissions: submissions(), settings: settings(), orders: orders() });
  }

  if (pathname === '/api/admin/products' && method === 'POST') {
    const b = await readBody(req);
    if (!cleanString(b.name) || !cleanString(b.category)) return sendJSON(res, 400, { error: 'Name and category are required.' });
    const list = products();
    const product = {
      id: nextId(list),
      name: cleanString(b.name, 160),
      category: cleanString(b.category, 40),
      family: cleanString(b.family || 'fresh', 40),
      price: Number(b.price) || 0,
      size: cleanString(b.size, 80),
      notes: cleanString(b.notes, 200),
      tag: cleanString(b.tag, 60),
      image: cleanString(b.image, 300) || 'assets/products/placeholder.jpg',
      description: cleanString(b.description, 800),
      featured: Boolean(b.featured),
      active: b.active !== false
    };
    list.push(product);
    writeJSON(PRODUCT_FILE, list);
    broadcast('products');
    return sendJSON(res, 201, { product });
  }

  const productMatch = pathname.match(/^\/api\/admin\/products\/(\d+)$/);
  if (productMatch) {
    const id = Number(productMatch[1]);
    const list = products();
    const index = list.findIndex((p) => Number(p.id) === id);
    if (index === -1) return sendJSON(res, 404, { error: 'Product not found.' });
    if (method === 'PUT') {
      const b = await readBody(req);
      const fields = ['name', 'category', 'family', 'size', 'notes', 'tag', 'image', 'description'];
      fields.forEach((f) => { if (b[f] !== undefined) list[index][f] = cleanString(b[f], f === 'description' ? 800 : 300); });
      if (b.price !== undefined) list[index].price = Number(b.price) || 0;
      if (b.featured !== undefined) list[index].featured = Boolean(b.featured);
      if (b.active !== undefined) list[index].active = Boolean(b.active);
      writeJSON(PRODUCT_FILE, list);
      broadcast('products');
      return sendJSON(res, 200, { product: list[index] });
    }
    if (method === 'DELETE') {
      list.splice(index, 1);
      writeJSON(PRODUCT_FILE, list);
      broadcast('products');
      return sendJSON(res, 200, { ok: true });
    }
  }

  if (pathname === '/api/admin/upload' && method === 'POST') {
    const b = await readBody(req);
    const data = String(b.data || '');
    const match = data.match(/^data:image\/(jpeg|jpg|png|webp|gif);base64,(.+)$/i);
    if (!match) return sendJSON(res, 400, { error: 'Choose a JPG, PNG, WebP or GIF image.' });
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 3 * 1024 * 1024) return sendJSON(res, 413, { error: 'Image must be under 3 MB.' });
    const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
    const safe = cleanString(b.name || 'product', 60).replace(/[^a-z0-9._-]/gi, '-').replace(/\.[^.]+$/, '') || 'product';
    const filename = `${Date.now()}-${safe}.${ext}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);
    broadcast('products');
    return sendJSON(res, 201, { path: `assets/products/${filename}` });
  }

  if (pathname === '/api/admin/settings' && method === 'PUT') {
    const b = await readBody(req);
    const current = settings();
    ['storeName', 'tagline', 'announcement', 'email', 'whatsapp'].forEach((key) => {
      if (b[key] !== undefined) current[key] = cleanString(b[key], key === 'announcement' ? 300 : 120);
    });
    writeJSON(SETTINGS_FILE, current);
    broadcast('settings');
    return sendJSON(res, 200, { settings: current });
  }

  const orderMatch = pathname.match(/^\/api\/admin\/orders\/([^/]+)$/);
  if (orderMatch) {
    const id = orderMatch[1];
    const list = orders();
    const index = list.findIndex((o) => o.id === id);
    if (index === -1) return sendJSON(res, 404, { error: 'Order not found.' });
    if (method === 'PUT') {
      const b = await readBody(req);
      const allowed = ['paid-demo', 'processing', 'shipped', 'delivered', 'cancelled'];
      if (b.status !== undefined && allowed.includes(b.status)) list[index].status = b.status;
      if (b.note !== undefined) list[index].note = cleanString(b.note, 500);
      list[index].updatedAt = new Date().toISOString();
      writeJSON(ORDER_FILE, list);
      broadcast('orders');
      return sendJSON(res, 200, { order: list[index] });
    }
    if (method === 'DELETE') {
      list.splice(index, 1);
      writeJSON(ORDER_FILE, list);
      broadcast('orders');
      return sendJSON(res, 200, { ok: true });
    }
  }

  const submissionMatch = pathname.match(/^\/api\/admin\/submissions\/([^/]+)$/);
  if (submissionMatch && method === 'DELETE') {
    const list = submissions().filter((s) => s.id !== submissionMatch[1]);
    writeJSON(SUBMISSIONS_FILE, list);
    broadcast('submissions');
    return sendJSON(res, 200, { ok: true });
  }

  return sendJSON(res, 404, { error: 'Not found.' });
}

/* ---------------- Start ---------------- */
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(url.pathname);
    if (pathname.startsWith('/api/')) return await handleApi(req, res, pathname, url);
    return serveStatic(req, res, pathname);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) sendJSON(res, 500, { error: 'Server error.' });
    else res.end();
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\nPort ${PORT} is already in use.`);
    console.error('Either the app is already running (open http://localhost:' + PORT + '),');
    console.error('or another program is using it. Stop that process, or start on another port:');
    console.error('  PORT=3001 npm start        (bash / hosting)');
    console.error('  $env:PORT=3001; npm start  (PowerShell)\n');
    process.exit(1);
  }
  throw err;
});

server.listen(PORT, () => {
  console.log(`Bimslee Essentials Hub running at http://localhost:${PORT}`);
  console.log(`Admin: http://localhost:${PORT}/admin`);
  if (!process.env.ADMIN_PASSWORD) console.warn('Warning: using default admin password. Set ADMIN_PASSWORD in production.');
  if (!process.env.ADMIN_SECRET) console.warn('Warning: ADMIN_SECRET not set — sessions reset on restart.');
});
