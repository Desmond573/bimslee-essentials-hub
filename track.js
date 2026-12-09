/* Customer order tracking — live status updates from /api/events */
(function () {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const naira = (amount) => `₦${Number(amount || 0).toLocaleString('en-NG')}`;
  const escapeHTML = (value) => String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const stages = ['paid-demo', 'processing', 'shipped', 'delivered'];
  const stageLabels = {
    'paid-demo': 'Payment received',
    processing: 'Processing',
    shipped: 'Shipped',
    delivered: 'Delivered',
    cancelled: 'Cancelled'
  };

  let lastQuery = null;

  async function lookup(id, email, showErrors = true) {
    const error = $('#trackError');
    try {
      const res = await fetch(`/api/track?id=${encodeURIComponent(id)}&email=${encodeURIComponent(email)}`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (showErrors) {
          error.hidden = false;
          error.textContent = data.error || 'We could not find that order.';
          $('#trackResult').hidden = true;
        }
        return;
      }
      error.hidden = true;
      render(data.order);
    } catch (_) {
      if (showErrors) {
        error.hidden = false;
        error.textContent = 'Could not reach the server. Start the app with npm start and try again.';
      }
    }
  }

  function render(order) {
    if (!order) return;
    $('#trackResult').hidden = false;
    $('#resultId').textContent = order.id;
    $('#resultStatus').textContent = stageLabels[order.status] || order.status || 'Order placed';
    $('#resultBadge').textContent = stageLabels[order.status] || order.status || 'Order placed';
    $('#resultTotal').textContent = naira(order.total);

    const current = stages.indexOf(order.status);
    $('#resultTimeline').innerHTML = stages.map((stage, i) => `
      <div class="timeline__step ${order.status === 'cancelled' ? '' : (i <= current ? 'is-done' : '')}">${stageLabels[stage]}</div>
    `).join('');

    const items = order.items || [];
    $('#resultItems').innerHTML = items.map((item) => `
      <div class="track-item">
        <img src="${escapeHTML(item.image || '')}" alt="" />
        <span>${escapeHTML(item.name)}<br /><small>Qty ${escapeHTML(item.qty)} · ${naira(item.price * item.qty)}</small></span>
      </div>`).join('');
  }

  $('#trackForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = $('#trackId').value.trim().toUpperCase();
    const email = $('#trackEmail').value.trim();
    if (!id || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      const error = $('#trackError');
      error.hidden = false;
      error.textContent = 'Enter your order number and a valid email address.';
      return;
    }
    lastQuery = { id, email };
    lookup(id, email, true);
  });

  (async () => {
    const params = new URLSearchParams(location.search);
    const id = (params.get('id') || '').toUpperCase();
    const email = params.get('email') || '';
    if (id && email) {
      $('#trackId').value = id;
      $('#trackEmail').value = email;
      lastQuery = { id, email };
      lookup(id, email, true);
    }

    if (typeof EventSource === 'undefined' || !/^https?:$/.test(location.protocol)) return;
    try {
      const source = new EventSource('/api/events');
      source.addEventListener('update', (event) => {
        let data = {};
        try { data = JSON.parse(event.data); } catch (_) { return; }
        if (data.type === 'orders' && lastQuery) lookup(lastQuery.id, lastQuery.email, false);
      });
    } catch (_) { /* no live channel */ }
  })();
})();
