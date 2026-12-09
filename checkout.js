/* Checkout: collect delivery details and hand the bag to the payment page */
(function () {
  'use strict';

  const CART_KEY = 'bimslee-cart';
  const CHECKOUT_KEY = 'bimslee-checkout';
  const $ = (selector) => document.querySelector(selector);
  const naira = (amount) => `₦${Number(amount || 0).toLocaleString('en-NG')}`;
  const escapeHTML = (value) => String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  let products = [];
  let cart = [];

  async function loadProducts() {
    try {
      const res = await fetch('/api/products', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.products)) products = data.products;
      }
    } catch (_) { /* opened as a file */ }
    if (!products.length) {
      try {
        const res = await fetch('data/products.json');
        if (res.ok) products = await res.json();
      } catch (_) { /* no catalogue available */ }
    }
  }

  function renderSummary() {
    const container = $('#summaryItems');
    let subtotal = 0;
    if (!cart.length) {
      container.innerHTML = '<p>Your bag is empty. <a href="index.html#collection">Shop fragrances →</a></p>';
    } else {
      container.innerHTML = cart.map((item) => {
        const product = products.find((p) => Number(p.id) === Number(item.id));
        if (!product) return '';
        const qty = Math.max(Number(item.qty) || 1, 1);
        subtotal += product.price * qty;
        return `<div class="summary-item">
          <img src="${escapeHTML(product.image)}" alt="" />
          <div class="summary-item__info"><strong>${escapeHTML(product.name)}</strong><small>Qty ${qty} · ${escapeHTML(product.size || '')}</small></div>
          <span class="summary-item__price">${naira(product.price * qty)}</span>
        </div>`;
      }).join('');
    }
    $('#summarySubtotal').textContent = naira(subtotal);
    $('#summaryTotal').textContent = naira(subtotal);
    return subtotal;
  }

  $('#checkoutForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const error = $('#checkoutError');
    const customer = {
      name: $('#cName').value.trim(),
      email: $('#cEmail').value.trim(),
      phone: $('#cPhone').value.trim(),
      address: $('#cAddress').value.trim(),
      city: $('#cCity').value.trim(),
      state: $('#cState').value.trim(),
      postal: $('#cPostal').value.trim(),
      note: $('#cNote').value.trim()
    };
    if (!customer.name || !customer.phone || !customer.address || !customer.city || !customer.state) {
      error.hidden = false;
      error.textContent = 'Please complete your name, phone, address, city and state.';
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) {
      error.hidden = false;
      error.textContent = 'Please enter a valid email address.';
      return;
    }
    if (!cart.length) {
      error.hidden = false;
      error.textContent = 'Your bag is empty. Add a fragrance before checking out.';
      return;
    }
    error.hidden = true;
    const items = cart.map((item) => {
      const product = products.find((p) => Number(p.id) === Number(item.id));
      return {
        id: item.id,
        qty: Math.max(Number(item.qty) || 1, 1),
        price: product ? product.price : 0,
        name: product ? product.name : '',
        image: product ? product.image : ''
      };
    });
    sessionStorage.setItem(CHECKOUT_KEY, JSON.stringify({ customer, items }));
    window.location.href = 'payment.html';
  });

  (async () => {
    try { cart = JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch (_) { cart = []; }
    if (!Array.isArray(cart)) cart = [];
    await loadProducts();
    renderSummary();
  })();
})();
