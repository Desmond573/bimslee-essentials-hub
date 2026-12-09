/* Demo Paystack page.
   Replace the simulatePayment() function with a real Paystack transaction when ready. */
(function () {
  'use strict';

  const CART_KEY = 'bimslee-cart';
  const CHECKOUT_KEY = 'bimslee-checkout';
  const $ = (selector) => document.querySelector(selector);
  const naira = (amount) => `₦${Number(amount || 0).toLocaleString('en-NG')}`;

  let checkout = null;
  try { checkout = JSON.parse(sessionStorage.getItem(CHECKOUT_KEY) || 'null'); } catch (_) { checkout = null; }

  if (!checkout || !Array.isArray(checkout.items) || !checkout.items.length) {
    $('#payBody').innerHTML = '<h1>No pending checkout</h1><p>Add products to your bag and complete the delivery form first.</p><a class="btn btn-dark" href="checkout.html">Go to checkout</a>';
    return;
  }

  const amount = checkout.items.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 1), 0);
  $('#payAmount').textContent = naira(amount);
  $('#payContext').textContent = `Paying for ${checkout.items.reduce((n, i) => n + (Number(i.qty) || 1), 0)} item(s) · ${checkout.customer.email}`;
  $('#payButton').textContent = `Pay ${naira(amount)}`;

  /* Simulated payment — swap for Paystack popup / redirect here. */
  async function simulatePayment() {
    const response = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customer: checkout.customer, items: checkout.items })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'We could not place your order. Please try again.');
    return data.order;
  }

  $('#payForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = $('#payButton');
    const error = $('#payError');
    error.hidden = true;
    button.disabled = true;
    button.textContent = 'Processing…';
    try {
      await new Promise((resolve) => setTimeout(resolve, 900));
      const order = await simulatePayment();
      localStorage.removeItem(CART_KEY);
      sessionStorage.removeItem(CHECKOUT_KEY);
      $('#orderId').textContent = order.id;
      $('#orderEmail').textContent = order.customer.email;
      $('#trackLink').href = `track.html?id=${encodeURIComponent(order.id)}&email=${encodeURIComponent(order.customer.email)}`;
      $('#payBody').hidden = true;
      $('#paySuccess').hidden = false;
    } catch (err) {
      error.hidden = false;
      error.textContent = err.message || 'Payment could not be completed.';
      button.disabled = false;
      button.textContent = `Pay ${naira(amount)}`;
    }
  });
})();
