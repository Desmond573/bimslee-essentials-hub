/* ============================================================
   Bimslee Essentials Hub — interactions
   ============================================================ */
(function () {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  /* ---------------- Built-in catalogue (fallback when opened as a file) ---------------- */
  const DEFAULT_PRODUCTS = [
    { id: 0, name: 'Riggs Of London Sceptre', price: 54999, category: 'riggs', family: 'fresh', size: '100 ML · EAU DE PARFUM', notes: 'Bergamot · Amber · Musk', image: 'assets/products/riggs-sceptre.jpg', description: 'From the polished Of London line — a confident, warm eau de parfum with an elegant presentation. One of our most requested Riggs scents.' },
    { id: 1, name: 'Riggs Of London Ethos', price: 64999, category: 'riggs', family: 'woody', size: '100 ML · EAU DE PARFUM', notes: 'Woody · Aromatic · Amber', image: 'assets/products/riggs-ethos.jpg', description: 'A richer, more grown-up Riggs with a woody-aromatic character and an amber warmth that lasts through the day.' },
    { id: 2, name: 'Riggs Hero EDP', price: 7999, category: 'riggs', family: 'fresh', size: '30 ML · EAU DE PARFUM', notes: 'Bergamot · Apple · Patchouli', image: 'assets/products/riggs-chief-30ml.jpg', description: 'The everyday favourite. Bright bergamot and apple over patchouli — big, wearable scent at a price that makes sense.' },
    { id: 3, name: 'Riggs Ace Body Spray', price: 7999, category: 'sprays', family: 'fresh', size: '250 ML · BODY SPRAY', notes: 'Fresh · Musky · Clean', image: 'assets/products/riggs-ace.jpg', description: 'Light, clean and easy to wear every day. A generous 250ml body spray for a quick fresh-up that won\'t break the bank.' },
    { id: 4, name: 'Lattafa Yara Moi EDP', price: 29000, category: 'designer', family: 'warm', size: '100 ML · EAU DE PARFUM', notes: 'Vanilla · Jasmine · Amber', image: 'assets/products/yara-moi.webp', description: 'Creamy vanilla and caramel softened with jasmine and amber. Sweet, cosy and consistently one of our most requested designer scents.' },
    { id: 5, name: 'Armaf Club de Nuit Untold', price: 62500, category: 'designer', family: 'warm', size: '105 ML · EAU DE PARFUM', notes: 'Saffron · Ambergris · Cedar', image: 'assets/products/club-de-nuit-untold.jpg', description: 'Saffron and jasmine over ambergris, amberwood and cedar — a warm, statement-making scent for evenings and occasions.' },
    { id: 6, name: 'Naseem Burhan Oil', price: 5500, category: 'oils', family: 'woody', size: '24 ML · PERFUME OIL', notes: 'Oud · Amber · Musk', image: 'assets/products/naseem-burhan.jpg', description: 'A highly concentrated roll-on perfume oil with a warm oud, amber and musk profile. Small bottle, serious staying power.' },
    { id: 7, name: 'Naseem Tayiba Oil', price: 5500, category: 'oils', family: 'floral', size: '24 ML · PERFUME OIL', notes: 'Floral · Musk · Soft Sweet', image: 'assets/products/naseem-tayiba.jpg', description: 'A soft, clean floral roll-on oil with a gentle musk dry-down. Perfect for work, school or layering under a spray.' },
    { id: 8, name: 'Munjul Ispahan Oil', price: 49000, category: 'oils', family: 'floral', size: '30 ML · PERFUME OIL', notes: 'Rose · Raspberry · Lychee', image: 'assets/products/munjul-ispahan.png', description: 'A fruity-floral perfume oil: raspberry and lychee over Turkish rose and soft musk. Lovely on its own or layered.' }
  ];

  const naira = (amount) => `₦${Number(amount).toLocaleString('en-NG')}`;
  const escapeHTML = (value) => String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  let products = DEFAULT_PRODUCTS.slice();

  /* ---------------- DOM refs ---------------- */
  const header = $('#siteHeader');
  const menuToggle = $('#menuToggle');
  const mobileNav = $('#mobileNav');
  const productGrid = $('#productGrid');
  let cards = [];
  const noResults = $('#noResults');

  function renderProductCards() {
    if (!products.length) {
      productGrid.innerHTML = '<p class="no-results">No fragrances in the catalogue yet. Please check back soon.</p>';
      cards = [];
      noResults.hidden = true;
      return;
    }
    productGrid.innerHTML = products.map((p, i) => `
      <article class="product-card" data-category="${escapeHTML(p.category)}" data-name="${escapeHTML(p.name)}" data-notes="${escapeHTML(p.notes || '')}" style="--delay:${(i % 3) * 60}ms">
        <div class="product-card__media">
          ${p.tag ? `<span class="product-card__tag">${escapeHTML(p.tag)}</span>` : ''}
          <button class="quick-view" data-quickview="${p.id}" aria-label="Quick view ${escapeHTML(p.name)}">Quick view</button>
          <img src="${escapeHTML(p.image)}" alt="${escapeHTML(p.name)}" loading="lazy" />
        </div>
        <div class="product-card__info">
          <div class="product-card__head"><h3>${escapeHTML(p.name)}</h3><span class="price">${naira(p.price)}</span></div>
          <p class="product-card__notes">${escapeHTML(p.size || '')} · ${escapeHTML(p.notes || '')}</p>
          <button class="add-btn" data-add="${p.id}">Add to bag <span>+</span></button>
        </div>
      </article>`).join('');
    cards = $$('.product-card', productGrid);
    noResults.hidden = true;
  }

  async function loadCatalogue() {
    try {
      const res = await fetch('/api/products', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (!Array.isArray(data.products)) return;
      products = data.products;
      renderProductCards();
      applyFeatured();
      applyFilters();
    } catch (_) { /* opened directly as a file — keep built-in catalogue */ }
  }

  async function loadSiteSettings() {
    try {
      const res = await fetch('/api/site', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const s = data.settings || {};
      if (s.storeName) {
        $$('.brand__name').forEach((el) => { el.textContent = s.storeName; });
        document.title = `${s.storeName} — Authentic Perfumes & Perfume Oils in Nigeria`;
      }
      if (s.tagline) $$('.brand__sub').forEach((el) => { el.textContent = s.tagline; });
      if (s.announcement) {
        const track = $('.ticker__track');
        if (track) track.innerHTML = `<span>${escapeHTML(s.announcement)}</span><b>✦</b>`.repeat(2);
      }
      if (s.email) {
        const link = $('#footerEmail');
        if (link) { link.textContent = s.email; link.href = `mailto:${s.email}`; }
      }
      if (s.whatsapp) {
        const link = $('#footerWhatsapp');
        if (link) {
          link.textContent = s.whatsapp;
          link.href = `https://wa.me/${String(s.whatsapp).replace(/[^0-9]/g, '')}`;
        }
      }
    } catch (_) { /* offline preview */ }
  }

  const featuredCategories = { riggs: 'Riggs London', designer: 'Designer', sprays: 'Body Spray', oils: 'Perfume Oil' };

  function applyFeatured() {
    const live = products.filter((p) => p.active !== false);
    const p = live.find((item) => item.featured) || live[0];
    if (!p) return;

    const words = String(p.name).trim().split(/\s+/);
    const firstWord = words.shift() || '';
    const rest = words.join(' ');
    const title = $('#signatureTitle');
    if (title) title.innerHTML = `${escapeHTML(firstWord)} <em>${escapeHTML(rest)}</em>`;
    const text = $('#signatureText');
    if (text) text.textContent = p.description || '';

    [['#signatureProductImage', p.name], ['#heroProductImage', p.name]].forEach(([selector, alt]) => {
      const img = $(selector);
      if (img) { img.src = p.image; img.alt = alt; }
    });

    const label = $('#heroNoteLabel');
    if (label) label.textContent = `${featuredCategories[p.category] || p.category || 'Fragrance'} · ${String(p.size || 'EDP').split(' · ')[0]}`;
    const heroNotes = $('#heroNotes');
    if (heroNotes) heroNotes.textContent = p.notes || '';

    const notes = String(p.notes || '').split('·').map((n) => n.trim()).filter(Boolean);
    const setNote = (selector, value) => { const el = $(selector); if (el) el.textContent = value || '—'; };
    setNote('#noteTop', notes[0]);
    setNote('#noteHeart', notes[1] || notes[0]);
    setNote('#noteBase', notes[2] || notes[1]);

    const size = $('#signatureSize'); if (size) size.textContent = p.size || '';
    const price = $('#signaturePrice'); if (price) price.textContent = naira(p.price);
    const add = $('#signatureAdd'); if (add) add.dataset.add = String(p.id);
  }

  function connectLive() {
    if (typeof EventSource === 'undefined' || !/^https?:$/.test(location.protocol)) return;
    try {
      const source = new EventSource('/api/events');
      source.addEventListener('update', (event) => {
        let data = {};
        try { data = JSON.parse(event.data); } catch (_) { return; }
        if (data.type === 'products') loadCatalogue();
        if (data.type === 'settings') loadSiteSettings();
      });
    } catch (_) { /* preview without a server */ }
  }

  const searchOverlay = $('#searchOverlay');
  const searchInput = $('#searchInput');

  const cartDrawer = $('#cartDrawer');
  const cartBackdrop = $('#drawerBackdrop');
  const cartItems = $('#cartItems');
  const cartFoot = $('#cartFoot');
  const cartCount = $('#cartCount');

  const quickModal = $('#quickModal');
  const quickBackdrop = $('#quickBackdrop');
  const quickImage = $('#quickImage');

  const finderModal = $('#finderModal');
  const finderBackdrop = $('#finderBackdrop');
  const finderStepContent = $('#finderStepContent');
  const finderFooter = $('#finderFooter');
  const finderNext = $('#finderNext');
  const finderBack = $('#finderBack');
  const finderProgress = $('#finderProgress');

  const toast = $('#toast');
  const backToTop = $('#backToTop');

  /* ---------------- Body scroll lock ---------------- */
  function syncBodyLock() {
    const open = [searchOverlay, cartDrawer, quickModal, finderModal].some((el) => !el.hidden);
    document.body.classList.toggle('is-locked', open);
  }
  function openEl(el) { el.hidden = false; syncBodyLock(); }
  function closeEl(el) { el.hidden = true; syncBodyLock(); }

  /* ---------------- Header & mobile nav ---------------- */
  function onScroll() {
    header.classList.toggle('is-scrolled', window.scrollY > 24);
    backToTop.hidden = window.scrollY < 650;
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  menuToggle.addEventListener('click', () => {
    const isOpen = mobileNav.classList.toggle('is-open');
    menuToggle.classList.toggle('is-open', isOpen);
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    menuToggle.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
  });
  $$('a', mobileNav).forEach((link) => link.addEventListener('click', () => {
    mobileNav.classList.remove('is-open');
    menuToggle.classList.remove('is-open');
    menuToggle.setAttribute('aria-expanded', 'false');
  }));

  backToTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  /* ---------------- Scroll reveal ---------------- */
  const revealEls = $$('[data-reveal]');
  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach((el) => revealObserver.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  /* ---------------- Toast ---------------- */
  let toastTimer;
  function showToast(message) {
    toast.textContent = message;
    toast.hidden = false;
    requestAnimationFrame(() => toast.classList.add('is-visible'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('is-visible');
      setTimeout(() => { toast.hidden = true; }, 300);
    }, 2800);
  }

  /* ---------------- Filtering & search ---------------- */
  const state = { filter: 'all', search: '' };

  function applyFilters() {
    let visible = 0;
    const term = state.search.trim().toLowerCase();
    cards.forEach((card) => {
      const matchesCategory = state.filter === 'all' || card.dataset.category === state.filter;
      const haystack = `${card.dataset.name} ${card.dataset.notes}`.toLowerCase();
      const matchesSearch = !term || haystack.includes(term);
      const show = matchesCategory && matchesSearch;
      card.classList.toggle('is-hidden', !show);
      if (show) visible++;
    });
    noResults.hidden = visible !== 0;
  }

  $$('.filter').forEach((btn) => btn.addEventListener('click', () => {
    $$('.filter').forEach((b) => {
      b.classList.remove('is-active');
      b.setAttribute('aria-selected', 'false');
    });
    btn.classList.add('is-active');
    btn.setAttribute('aria-selected', 'true');
    state.filter = btn.dataset.filter;
    state.search = '';
    searchInput.value = '';
    applyFilters();
  }));

  $('#searchBtn').addEventListener('click', () => {
    openEl(searchOverlay);
    setTimeout(() => searchInput.focus(), 60);
  });
  $('#searchClose').addEventListener('click', () => closeEl(searchOverlay));
  searchOverlay.addEventListener('click', (e) => { if (e.target === searchOverlay) closeEl(searchOverlay); });
  $('#searchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    state.search = searchInput.value;
    state.filter = 'all';
    $$('.filter').forEach((b) => {
      const active = b.dataset.filter === 'all';
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });
    applyFilters();
    closeEl(searchOverlay);
    $('#collection').scrollIntoView({ behavior: 'smooth' });
    const count = cards.filter((c) => !c.classList.contains('is-hidden')).length;
    showToast(count ? `${count} fragrance${count > 1 ? 's' : ''} found` : 'No fragrances found');
  });

  /* ---------------- Cart ---------------- */
  let cart = [];
  try {
    const stored = JSON.parse(localStorage.getItem('bimslee-cart') || '[]');
    if (Array.isArray(stored)) cart = stored.filter((i) => products.some((p) => p.id === i.id) && Number(i.qty) > 0);
  } catch (_) { cart = []; }

  function saveCart() {
    try { localStorage.setItem('bimslee-cart', JSON.stringify(cart)); } catch (_) { /* storage unavailable */ }
  }
  function cartTotalQty() { return cart.reduce((n, i) => n + i.qty, 0); }
  function cartTotalPrice() { return cart.reduce((n, i) => {
    const product = products.find((p) => p.id === i.id);
    return n + (product ? product.price * i.qty : 0);
  }, 0); }

  function renderCart() {
    const stillAvailable = cart.filter((item) => products.some((p) => p.id === item.id));
    if (stillAvailable.length !== cart.length) { cart = stillAvailable; saveCart(); }
    const totalQty = cartTotalQty();
    cartCount.textContent = String(totalQty);
    $('#drawerCount').textContent = `(${totalQty})`;
    if (!cart.length) {
      cartItems.innerHTML = `
        <div class="cart-empty">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>
          <h3>Your bag is empty</h3>
          <p>Good things are waiting in the collection.</p>
          <a href="#collection" class="text-link" id="emptyShopLink">Explore scents →</a>
        </div>`;
      cartFoot.hidden = true;
      $('#emptyShopLink').addEventListener('click', closeDrawer);
      return;
    }
    cartFoot.hidden = false;
    $('#cartTotal').textContent = naira(cartTotalPrice());
    $('#drawerCount').textContent = `(${cartTotalQty()})`;
    cartItems.innerHTML = cart.map((item) => {
      const p = products.find((x) => x.id === item.id);
      return `
        <div class="cart-item">
          <div class="cart-item__thumb">
            <img src="${p.image}" alt="${p.name}" />
          </div>
          <div class="cart-item__info">
            <div class="cart-item__top"><span class="cart-item__name">${p.name}</span><span class="cart-item__price">${naira(p.price * item.qty)}</span></div>
            <span class="cart-item__notes">${p.size} · ${p.notes}</span>
            <div class="cart-item__bottom">
              <div class="qty"><button data-qty="dec" data-id="${p.id}" aria-label="Decrease quantity">−</button><span>${item.qty}</span><button data-qty="inc" data-id="${p.id}" aria-label="Increase quantity">+</button></div>
              <button class="remove-item" data-remove="${p.id}">Remove</button>
            </div>
          </div>
        </div>`;
    }).join('');
  }

  function addToCart(id) {
    const existing = cart.find((i) => i.id === id);
    if (existing) existing.qty += 1;
    else cart.push({ id, qty: 1 });
    saveCart();
    renderCart();
    const p = products.find((x) => x.id === id);
    showToast(`${p.name} added to your bag`);
  }

  function openDrawer() { renderCart(); openEl(cartDrawer); openEl(cartBackdrop); }
  function closeDrawer() { closeEl(cartDrawer); closeEl(cartBackdrop); }

  $('#cartBtn').addEventListener('click', openDrawer);
  $('#cartClose').addEventListener('click', closeDrawer);
  cartBackdrop.addEventListener('click', closeDrawer);

  cartItems.addEventListener('click', (e) => {
    const removeBtn = e.target.closest('[data-remove]');
    if (removeBtn) {
      cart = cart.filter((i) => i.id !== Number(removeBtn.dataset.remove));
      saveCart(); renderCart();
      showToast('Removed from your bag');
      return;
    }
    const qtyBtn = e.target.closest('[data-qty]');
    if (qtyBtn) {
      const item = cart.find((i) => i.id === Number(qtyBtn.dataset.id));
      if (!item) return;
      item.qty += qtyBtn.dataset.qty === 'inc' ? 1 : -1;
      if (item.qty < 1) cart = cart.filter((i) => i !== item);
      saveCart(); renderCart();
    }
  });
  $('#checkoutBtn').addEventListener('click', () => {
    closeDrawer();
    window.location.href = 'checkout.html';
  });

  document.addEventListener('click', (e) => {
    const addBtn = e.target.closest('[data-add]');
    if (!addBtn) return;
    addToCart(Number(addBtn.dataset.add));
    if (addBtn.id === 'quickAdd') closeQuickView();
  });

  /* ---------------- Quick view ---------------- */
  const categoryNames = { riggs: 'Riggs London', designer: 'Designer Fragrance', sprays: 'Body Spray', oils: 'Perfume Oil' };

  function openQuickView(id) {
    const p = products.find((x) => x.id === id);
    if (!p) return;
    $('#quickTitle').textContent = p.name;
    $('#quickCategory').textContent = categoryNames[p.category] || p.category;
    $('#quickNotes').textContent = p.notes;
    $('#quickDescription').textContent = p.description;
    $('#quickSize').textContent = p.size;
    $('#quickPrice').textContent = naira(p.price);
    quickImage.src = p.image;
    quickImage.alt = p.name;
    $('#quickAdd').dataset.add = String(p.id);
    openEl(quickBackdrop); openEl(quickModal);
  }
  function closeQuickView() { closeEl(quickModal); closeEl(quickBackdrop); }

  productGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-quickview]');
    if (btn) openQuickView(Number(btn.dataset.quickview));
  });
  $('#quickClose').addEventListener('click', closeQuickView);
  quickBackdrop.addEventListener('click', closeQuickView);

  /* ---------------- Scent finder ---------------- */
  const finderSteps = [
    {
      question: 'How do you want to <em>feel</em>?',
      options: [
        { label: 'Calm & grounded', cat: 'woody' },
        { label: 'Bright & energised', cat: 'fresh' },
        { label: 'Soft & romantic', cat: 'floral' },
        { label: 'Warm & sensual', cat: 'warm' }
      ]
    },
    {
      question: 'Picture your <em>place</em>.',
      options: [
        { label: 'A sunlit garden', cat: 'floral' },
        { label: 'The ocean at dawn', cat: 'fresh' },
        { label: 'An old library', cat: 'woody' },
        { label: 'A candlelit room', cat: 'warm' }
      ]
    },
    {
      question: 'Which note draws you <em>in</em>?',
      options: [
        { label: 'Petals & blossoms', cat: 'floral' },
        { label: 'Citrus & sea air', cat: 'fresh' },
        { label: 'Wood & spice', cat: 'woody' },
        { label: 'Vanilla & amber', cat: 'warm' }
      ]
    }
  ];

  let finderIndex = 0;
  let finderAnswers = [];
  let finderSelected = null;

  function renderFinder() {
    finderProgress.innerHTML = finderSteps.map((_, i) => `<span class="${i <= finderIndex ? 'is-active' : ''}"></span>`).join('');
    finderSelected = finderAnswers[finderIndex] ?? null;
    finderFooter.hidden = false;
    finderBack.hidden = finderIndex === 0;
    finderNext.disabled = finderSelected === null;
    finderNext.textContent = finderIndex === finderSteps.length - 1 ? 'Reveal my scent' : 'Continue';

    const step = finderSteps[finderIndex];
    finderStepContent.innerHTML = `
      <p class="eyebrow" style="justify-content:center">Question ${finderIndex + 1} of ${finderSteps.length}</p>
      <h2 class="finder-question" id="finderTitle">${step.question}</h2>
      <div class="finder-options">
        ${step.options.map((o, i) => `<button class="finder-option ${finderSelected === i ? 'is-selected' : ''}" data-option="${i}">${o.label}</button>`).join('')}
      </div>`;
  }

  function renderFinderResult() {
    const scores = { floral: 0, fresh: 0, woody: 0, warm: 0 };
    finderAnswers.forEach((idx, stepIdx) => {
      const cat = finderSteps[stepIdx].options[idx].cat;
      scores[cat] += 1;
    });
    const winner = Object.keys(scores).reduce((a, b) => (scores[b] > scores[a] ? b : a));
    const match = products.find((p) => p.family === winner) || products[0];

    finderProgress.innerHTML = finderSteps.map(() => '<span class="is-active"></span>').join('');
    finderFooter.hidden = true;
    finderStepContent.innerHTML = `
      <div class="finder-result">
        <p class="eyebrow" style="justify-content:center">Your match</p>
        <img class="finder-result__image" src="${match.image}" alt="${match.name}" />
        <h2 id="finderTitle">${match.name}</h2>
        <p>${match.notes} · ${naira(match.price)}</p>
        <p style="margin-top:14px">${match.description}</p>
        <button class="btn btn-dark" id="viewMatch" data-category="${match.category}" style="margin-top:26px">View this scent
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M14 6l6 6-6 6"/></svg>
        </button>
      </div>`;

    $('#viewMatch').addEventListener('click', (e) => {
      const cat = e.currentTarget.dataset.category;
      closeFinder();
      const btn = $$('.filter').find((b) => b.dataset.filter === cat);
      if (btn) btn.click();
      $('#collection').scrollIntoView({ behavior: 'smooth' });
    });
  }

  function openFinder() {
    finderIndex = 0;
    finderAnswers = [];
    renderFinder();
    openEl(finderBackdrop); openEl(finderModal);
  }
  function closeFinder() { closeEl(finderModal); closeEl(finderBackdrop); }

  $('#finderBtn').addEventListener('click', openFinder);
  $('#finderClose').addEventListener('click', closeFinder);
  finderBackdrop.addEventListener('click', closeFinder);

  finderStepContent.addEventListener('click', (e) => {
    const option = e.target.closest('[data-option]');
    if (!option) return;
    finderSelected = Number(option.dataset.option);
    finderAnswers[finderIndex] = finderSelected;
    $$('.finder-option', finderStepContent).forEach((b) => b.classList.toggle('is-selected', Number(b.dataset.option) === finderSelected));
    finderNext.disabled = false;
  });

  finderBack.addEventListener('click', () => {
    if (finderIndex > 0) { finderIndex -= 1; renderFinder(); }
  });
  finderNext.addEventListener('click', () => {
    if (finderSelected === null) return;
    if (finderIndex === finderSteps.length - 1) renderFinderResult();
    else { finderIndex += 1; renderFinder(); }
  });

  /* ---------------- Testimonials ---------------- */
  const slides = $$('.testimonial');
  const dots = $('#sliderDots');
  let activeSlide = 0;
  let sliderTimer;

  slides.forEach((_, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('aria-label', `Show review ${i + 1}`);
    dot.addEventListener('click', () => { showSlide(i); restartSlider(); });
    dots.appendChild(dot);
  });

  function showSlide(index) {
    activeSlide = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      const active = i === activeSlide;
      slide.classList.toggle('is-active', active);
      slide.hidden = !active;
    });
    $$('button', dots).forEach((dot, i) => dot.classList.toggle('is-active', i === activeSlide));
  }
  function restartSlider() {
    clearInterval(sliderTimer);
    sliderTimer = setInterval(() => showSlide(activeSlide + 1), 6500);
  }
  $('#testPrev').addEventListener('click', () => { showSlide(activeSlide - 1); restartSlider(); });
  $('#testNext').addEventListener('click', () => { showSlide(activeSlide + 1); restartSlider(); });
  $('#testimonialSlider').addEventListener('mouseenter', () => clearInterval(sliderTimer));
  $('#testimonialSlider').addEventListener('mouseleave', restartSlider);
  showSlide(0);
  restartSlider();

  /* ---------------- Newsletter ---------------- */
  $('#newsletterForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#emailInput').value.trim();
    const msg = $('#formMsg');
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    msg.classList.toggle('is-error', !valid);
    if (!valid) {
      msg.textContent = 'Please enter a valid email address.';
      return;
    }
    msg.classList.remove('is-error');
    msg.textContent = 'Thank you — welcome to the Scent List. Your 10% code is on its way.';
    $('#emailInput').value = '';
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        msg.classList.add('is-error');
        msg.textContent = data.error || 'We could not save your email right now. Please try again.';
      }
    } catch (_) { /* offline preview still shows the confirmation */ }
  });

  /* ---------------- Escape key ---------------- */
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!finderModal.hidden) closeFinder();
    else if (!quickModal.hidden) closeQuickView();
    else if (!searchOverlay.hidden) closeEl(searchOverlay);
    else if (!cartDrawer.hidden) closeDrawer();
    else if (mobileNav.classList.contains('is-open')) menuToggle.click();
  });

  /* ---------------- Footer year & catalogue ---------------- */
  $('#year').textContent = String(new Date().getFullYear());
  renderProductCards();
  applyFeatured();
  renderCart();
  loadCatalogue();
  loadSiteSettings();
  connectLive();
})();
