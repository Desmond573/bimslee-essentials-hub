/* ============================================================
   Bimslee admin dashboard — talks to /api/admin/*
   ============================================================ */
(function () {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const esc = (value) => String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const naira = (amount) => `₦${Number(amount || 0).toLocaleString('en-NG')}`;
  const rootPath = (src) => !src ? '' : (src.startsWith('/') ? src : `/${src}`);

  const categoryLabels = { riggs: 'Riggs London', designer: 'Designer', sprays: 'Body Sprays', oils: 'Perfume Oils' };
  const pageTitles = { products: 'Products', signups: 'Sign-ups', orders: 'Orders', settings: 'Settings' };
  const state = { products: [], submissions: [], orders: [], settings: {} };

  async function api(path, options = {}) {
    const res = await fetch(path, {
      credentials: 'same-origin',
      method: options.method || 'GET',
      headers: options.body ? { 'Content-Type': 'application/json' } : {},
      body: options.body
    });
    let data = {};
    try { data = await res.json(); } catch (_) { /* empty response */ }
    if (!res.ok) {
      const error = new Error(data.error || 'Request failed. Please try again.');
      error.status = res.status;
      throw error;
    }
    return data;
  }

  let flashTimer;
  function flash(text, isError = false) {
    const el = $('#globalMsg');
    el.hidden = false;
    el.textContent = text;
    el.classList.toggle('is-error', isError);
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => { el.hidden = true; }, 4500);
  }

  function showLogin() {
    $('#appView').hidden = true;
    $('#loginView').hidden = false;
  }
  function showApp() {
    $('#loginView').hidden = true;
    $('#appView').hidden = false;
  }

  async function refresh() {
    const data = await api('/api/admin/state');
    state.products = data.products || [];
    state.submissions = data.submissions || [];
    state.orders = data.orders || [];
    state.settings = data.settings || {};
    renderProducts();
    renderSignups();
    renderOrders();
    renderSettings();
  }

  /* ---------------- Products ---------------- */
  function renderProducts() {
    const body = $('#productRows');
    if (!state.products.length) {
      body.innerHTML = '<tr class="empty-row"><td colspan="5">No products yet — add your first one.</td></tr>';
    } else {
      body.innerHTML = state.products.map((p) => `
        <tr>
          <td><div class="cell-product"><img src="${esc(rootPath(p.image))}" alt="" /><div><strong>${esc(p.name)}</strong><small>${esc(p.notes || '')}</small></div></div></td>
          <td>${esc(categoryLabels[p.category] || p.category || '—')}</td>
          <td>${esc(naira(p.price))}</td>
          <td><span class="status ${p.active === false ? 'status--off' : 'status--on'}">${p.active === false ? 'Hidden' : 'Live'}</span>${p.featured ? ' <span title="Featured">★</span>' : ''}</td>
          <td class="right"><div class="row-actions">
            <button type="button" data-edit="${esc(p.id)}">Edit</button>
            <button type="button" class="danger" data-delete="${esc(p.id)}">Delete</button>
          </div></td>
        </tr>`).join('');
    }
    $('#navProductCount').textContent = String(state.products.length);
  }

  function updatePreview() {
    const img = $('#pPreview');
    const src = $('#pImage').value.trim();
    if (src) { img.src = rootPath(src); img.hidden = false; }
    else { img.src = ''; img.hidden = true; }
  }

  function openEditor(product) {
    $('#editorTitle').textContent = product ? 'Edit product' : 'Add product';
    $('#pId').value = product ? product.id : '';
    $('#pName').value = product ? product.name : '';
    $('#pCategory').value = product && product.category ? product.category : 'riggs';
    $('#pFamily').value = product && product.family ? product.family : 'fresh';
    $('#pPrice').value = product ? product.price : '';
    $('#pSize').value = product ? product.size || '' : '';
    $('#pNotes').value = product ? product.notes || '' : '';
    $('#pTag').value = product ? product.tag || '' : '';
    $('#pImage').value = product ? product.image || '' : '';
    $('#pDescription').value = product ? product.description || '' : '';
    $('#pFeatured').checked = Boolean(product && product.featured);
    $('#pActive').checked = !product || product.active !== false;
    $('#pUpload').value = '';
    updatePreview();
    $('#editorBackdrop').hidden = false;
    $('#editor').hidden = false;
    setTimeout(() => $('#pName').focus(), 50);
  }
  function closeEditor() {
    $('#editor').hidden = true;
    $('#editorBackdrop').hidden = true;
  }

  $('#productRows').addEventListener('click', async (e) => {
    const edit = e.target.closest('[data-edit]');
    if (edit) {
      const product = state.products.find((p) => String(p.id) === edit.dataset.edit);
      if (product) openEditor(product);
      return;
    }
    const del = e.target.closest('[data-delete]');
    if (del) {
      const id = del.dataset.delete;
      const product = state.products.find((p) => String(p.id) === id);
      if (!product || !confirm(`Delete "${product.name}" from the catalogue?`)) return;
      try {
        await api(`/api/admin/products/${id}`, { method: 'DELETE' });
        await refresh();
        flash('Product deleted.');
      } catch (err) { flash(err.message, true); }
    }
  });

  $('#addProductBtn').addEventListener('click', () => openEditor(null));
  $('#editorClose').addEventListener('click', closeEditor);
  $('#editorCancel').addEventListener('click', closeEditor);
  $('#editorBackdrop').addEventListener('click', closeEditor);
  $('#pImage').addEventListener('input', updatePreview);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!$('#orderDetail').hidden) closeOrderDetail();
    else if (!$('#editor').hidden) closeEditor();
  });

  $('#pUpload').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) { flash('Image must be under 3 MB.', true); return; }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const result = await api('/api/admin/upload', {
          method: 'POST',
          body: JSON.stringify({ name: file.name, data: reader.result })
        });
        $('#pImage').value = result.path;
        updatePreview();
        flash('Image uploaded — remember to save the product.');
      } catch (err) { flash(err.message, true); }
    };
    reader.readAsDataURL(file);
  });

  $('#productForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      name: $('#pName').value.trim(),
      category: $('#pCategory').value,
      family: $('#pFamily').value,
      price: Number($('#pPrice').value) || 0,
      size: $('#pSize').value.trim(),
      notes: $('#pNotes').value.trim(),
      tag: $('#pTag').value.trim(),
      image: $('#pImage').value.trim(),
      description: $('#pDescription').value.trim(),
      featured: $('#pFeatured').checked,
      active: $('#pActive').checked
    };
    if (!payload.name) { flash('A product name is required.', true); return; }
    const id = $('#pId').value;
    try {
      if (id) await api(`/api/admin/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      else await api('/api/admin/products', { method: 'POST', body: JSON.stringify(payload) });
      closeEditor();
      await refresh();
      flash('Product saved.');
    } catch (err) { flash(err.message, true); }
  });

  /* ---------------- Sign-ups ---------------- */
  function renderSignups() {
    const body = $('#signupRows');
    if (!state.submissions.length) {
      body.innerHTML = '<tr class="empty-row"><td colspan="4">No sign-ups yet.</td></tr>';
    } else {
      body.innerHTML = state.submissions.map((s) => `
        <tr>
          <td>${esc(s.email)}</td>
          <td>${esc(s.type === 'newsletter' ? 'Newsletter' : s.type || '—')}</td>
          <td>${esc(new Date(s.createdAt).toLocaleString())}</td>
          <td class="right"><div class="row-actions"><button type="button" class="danger" data-remove-sub="${esc(s.id)}">Delete</button></div></td>
        </tr>`).join('');
    }
    $('#navSignupCount').textContent = String(state.submissions.length);
  }

  $('#signupRows').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-remove-sub]');
    if (!btn || !confirm('Delete this sign-up?')) return;
    try {
      await api(`/api/admin/submissions/${encodeURIComponent(btn.dataset.removeSub)}`, { method: 'DELETE' });
      await refresh();
      flash('Sign-up deleted.');
    } catch (err) { flash(err.message, true); }
  });
  $('#refreshSignups').addEventListener('click', async () => {
    try { await refresh(); flash('Sign-ups refreshed.'); }
    catch (err) { flash(err.message, true); }
  });

  /* ---------------- Orders ---------------- */
  const orderStatuses = ['paid-demo', 'processing', 'shipped', 'delivered', 'cancelled'];
  const statusLabels = { 'paid-demo': 'Paid (Demo)', processing: 'Processing', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };

  function renderOrders() {
    const body = $('#orderRows');
    if (!state.orders.length) {
      body.innerHTML = '<tr class="empty-row"><td colspan="7">No orders yet — they appear here after a demo payment.</td></tr>';
    } else {
      body.innerHTML = state.orders.map((order) => `
        <tr>
          <td><strong>${esc(order.id)}</strong><br /><small>${esc(order.payment || 'Demo')}</small></td>
          <td>${esc(order.customer?.name || '—')}<br /><small>${esc(order.customer?.email || '')}</small></td>
          <td>${esc((order.items || []).reduce((n, i) => n + (Number(i.qty) || 0), 0))} item(s)</td>
          <td>${esc(naira(order.total))}</td>
          <td><span class="status status--${esc(order.status || 'paid-demo')}">${esc(statusLabels[order.status] || order.status || '—')}</span></td>
          <td>${esc(new Date(order.createdAt).toLocaleDateString())}</td>
          <td class="right"><div class="row-actions">
            <button type="button" data-order="${esc(order.id)}">View</button>
            <button type="button" class="danger" data-order-delete="${esc(order.id)}">Delete</button>
          </div></td>
        </tr>`).join('');
    }
    $('#navOrderCount').textContent = String(state.orders.length);
  }

  function openOrderDetail(order) {
    $('#orderDetailTitle').textContent = `Order ${order.id}`;
    const customer = order.customer || {};
    const items = order.items || [];
    $('#orderDetailBody').innerHTML = `
      <div class="order-detail-block">
        <h3>Customer</h3>
        <p><strong>${esc(customer.name)}</strong></p>
        <p>${esc(customer.email)} · ${esc(customer.phone)}</p>
        <p>${esc(customer.address)}${customer.city ? `, ${esc(customer.city)}` : ''}${customer.state ? `, ${esc(customer.state)}` : ''}${customer.postal ? ` ${esc(customer.postal)}` : ''}</p>
        ${customer.note ? `<p><em>Note:</em> ${esc(customer.note)}</p>` : ''}
      </div>
      <div class="order-detail-block">
        <h3>Items</h3>
        ${items.map((item) => `<div class="order-item"><img src="${esc(rootPath(item.image))}" alt="" /><span>${esc(item.name)}<br /><small>Qty ${esc(item.qty)}</small></span><strong>${esc(naira(item.price * item.qty))}</strong></div>`).join('')}
        <div class="total-line"><span>Total</span><strong>${esc(naira(order.total))}</strong></div>
      </div>
      <div class="order-detail-block">
        <h3>Order status</h3>
        <div class="order-status-form">
          <select id="orderStatusSelect">${orderStatuses.map((s) => `<option value="${s}" ${s === order.status ? 'selected' : ''}>${statusLabels[s]}</option>`).join('')}</select>
          <button type="button" class="btn btn-dark btn--sm" id="orderSaveStatus">Save status</button>
          <button type="button" class="text-btn" id="orderDelete">Delete order</button>
        </div>
      </div>`;

    $('#orderStatusSelect').value = order.status || 'paid-demo';
    $('#orderSaveStatus').addEventListener('click', async () => {
      try {
        await api(`/api/admin/orders/${encodeURIComponent(order.id)}`, {
          method: 'PUT',
          body: JSON.stringify({ status: $('#orderStatusSelect').value })
        });
        await liveRefresh();
        closeOrderDetail();
        flash('Order status updated.');
      } catch (err) { flash(err.message, true); }
    });
    $('#orderDelete').addEventListener('click', async () => {
      if (!confirm(`Delete order ${order.id}?`)) return;
      try {
        await api(`/api/admin/orders/${encodeURIComponent(order.id)}`, { method: 'DELETE' });
        await liveRefresh();
        closeOrderDetail();
        flash('Order deleted.');
      } catch (err) { flash(err.message, true); }
    });
    $('#orderDetail').hidden = false;
    $('#orderBackdrop').hidden = false;
  }
  function closeOrderDetail() {
    $('#orderDetail').hidden = true;
    $('#orderBackdrop').hidden = true;
  }

  $('#orderRows').addEventListener('click', async (e) => {
    const view = e.target.closest('[data-order]');
    if (view) {
      const order = state.orders.find((o) => o.id === view.dataset.order);
      if (order) openOrderDetail(order);
      return;
    }
    const del = e.target.closest('[data-order-delete]');
    if (!del || !confirm('Delete this order?')) return;
    try {
      await api(`/api/admin/orders/${encodeURIComponent(del.dataset.orderDelete)}`, { method: 'DELETE' });
      await liveRefresh();
      flash('Order deleted.');
    } catch (err) { flash(err.message, true); }
  });
  $('#orderClose').addEventListener('click', closeOrderDetail);
  $('#orderBackdrop').addEventListener('click', closeOrderDetail);

  /* ---------------- Settings ---------------- */
  function renderSettings() {
    const s = state.settings || {};
    $('#setStoreName').value = s.storeName || '';
    $('#setTagline').value = s.tagline || '';
    $('#setAnnouncement').value = s.announcement || '';
    $('#setEmail').value = s.email || '';
    $('#setWhatsapp').value = s.whatsapp || '';
  }
  $('#settingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      storeName: $('#setStoreName').value.trim(),
      tagline: $('#setTagline').value.trim(),
      announcement: $('#setAnnouncement').value.trim(),
      email: $('#setEmail').value.trim(),
      whatsapp: $('#setWhatsapp').value.trim()
    };
    try {
      const result = await api('/api/admin/settings', { method: 'PUT', body: JSON.stringify(payload) });
      state.settings = result.settings;
      flash('Settings saved.');
    } catch (err) { flash(err.message, true); }
  });

  /* ---------------- Navigation & auth ---------------- */
  function switchTab(tab) {
    $$('.nav-item').forEach((btn) => btn.classList.toggle('is-active', btn.dataset.tab === tab));
    $$('.panel').forEach((panel) => {
      const active = panel.id === `panel-${tab}`;
      panel.hidden = !active;
      panel.classList.toggle('is-active', active);
    });
    $('#pageTitle').textContent = pageTitles[tab] || tab;
    $('#addProductBtn').hidden = tab !== 'products';
  }
  $$('.nav-item').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('#loginMsg');
    msg.classList.remove('is-error');
    msg.textContent = 'Signing in…';
    try {
      await api('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ password: $('#adminPassword').value })
      });
      $('#adminPassword').value = '';
      await refresh();
      showApp();
    } catch (err) {
      msg.classList.add('is-error');
      msg.textContent = err.message;
    }
  });

  $('#logoutBtn').addEventListener('click', async () => {
    try { await api('/api/admin/logout', { method: 'POST' }); } catch (_) { /* ignore */ }
    showLogin();
  });

  /* ---------------- Live connection ---------------- */
  async function liveRefresh() {
    const data = await api('/api/admin/state');
    state.products = data.products || [];
    state.submissions = data.submissions || [];
    state.orders = data.orders || [];
    renderProducts();
    renderSignups();
    renderOrders();
  }
  function connectLive() {
    if (typeof EventSource === 'undefined') return;
    try {
      const source = new EventSource('/api/events');
      const status = $('#liveStatus');
      source.onopen = () => { status.textContent = '● Live'; status.classList.add('is-live'); };
      source.onerror = () => { status.textContent = '● Reconnecting…'; status.classList.remove('is-live'); };
      source.addEventListener('update', async (event) => {
        let data = {};
        try { data = JSON.parse(event.data); } catch (_) { return; }
        if (!['products', 'submissions', 'orders'].includes(data.type)) return;
        if ($('#appView').hidden) return;
        try { await liveRefresh(); } catch (_) { /* signed out */ }
      });
    } catch (_) { /* no live channel available */ }
  }

  /* ---------------- Start ---------------- */
  (async () => {
    try {
      await refresh();
      showApp();
    } catch (err) {
      showLogin();
      if (err.status !== 401) {
        const msg = $('#loginMsg');
        msg.classList.add('is-error');
        msg.textContent = 'Could not reach the server. Make sure you are running node server.js.';
      }
    }
    connectLive();
  })();
})();
