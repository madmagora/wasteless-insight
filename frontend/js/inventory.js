'use strict';

(function hydrateHomeScreen() {
  const API_BASE = window.location.origin;
  let currentDetailProduct = null;
  const fallbackName = 'Carmen';
  let name = fallbackName;

  try {
    const rawUser = localStorage.getItem('currentUser');
    if (rawUser) {
      const user = JSON.parse(rawUser);
      if (user && typeof user.first_name === 'string' && user.first_name.trim()) {
        name = user.first_name.trim();
      }
    } else {
      window.location.href = 'login.html';
      return;
    }
  } catch (_) {
    window.location.href = 'login.html';
    return;
  }

  const desktopTitle = document.getElementById('welcomeDesktop');

  // cargar usuario en sidebar
  (function populateSidebarUser() {
    const sidebarAvatar = document.getElementById('sidebarAvatar');
    const sidebarUserName = document.getElementById('sidebarUserName');
    const sidebarLogout = document.getElementById('sidebarLogout');
    try {
      const u = JSON.parse(localStorage.getItem('currentUser') || 'null');
      if (u) {
        const fullName = [u.first_name, u.last_name].filter(Boolean).join(' ').trim() || 'Usuario';
        const initial = (u.first_name || 'U').charAt(0).toUpperCase();
        if (sidebarAvatar) sidebarAvatar.textContent = initial;
        if (sidebarUserName) sidebarUserName.textContent = fullName;
      }
    } catch (_) {}
    if (sidebarLogout) {
      sidebarLogout.addEventListener('click', function (e) {
        e.preventDefault();
        localStorage.removeItem('currentUser');
        window.location.href = 'login.html';
      });
    }
  })();

  function syncMobileBottomNavAvatar() {
    const user = (() => {
      try {
        return JSON.parse(localStorage.getItem('currentUser') || 'null');
      } catch (_) {
        return null;
      }
    })();

    const avatarIcons = document.querySelectorAll('.mobile-bottom-nav a[href="configuracion.html"] .mob-nav-icon');
    avatarIcons.forEach(icon => {
      if (!icon) return;

      const photo = String(user && user.profile_photo || '').trim();
      if (photo) {
        icon.classList.add('has-photo');
        icon.style.backgroundImage = `url('${photo}')`;
        icon.setAttribute('aria-label', 'Foto de perfil');
      } else {
        icon.classList.remove('has-photo');
        icon.style.backgroundImage = '';
        icon.removeAttribute('aria-label');
      }
    });
  }

  window.syncMobileBottomNavAvatar = syncMobileBottomNavAvatar;
  syncMobileBottomNavAvatar();

  const mobileTitle = document.getElementById('welcomeMobile');
  const todayDesktop = document.getElementById('todayInfoDesktop');
  const todayMobile = document.getElementById('todayInfoMobile');
  const homeDesktop = document.querySelector('.home-desktop');
  const menuToggle = document.getElementById('menuToggle');

  const now = new Date();
  const todayText = now.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const keepDesktopTitle = desktopTitle && desktopTitle.hasAttribute('data-static-title');
  const keepMobileTitle = mobileTitle && mobileTitle.hasAttribute('data-static-title');

  if (desktopTitle && !keepDesktopTitle) desktopTitle.textContent = `Buenos dias, ${name}`;
  if (mobileTitle && !keepMobileTitle) mobileTitle.textContent = `Buenos dias, ${name}`;

  if (todayDesktop) {
    const prefix = todayDesktop.getAttribute('data-prefix') || '';
    todayDesktop.textContent = `${prefix}${todayText}`;
  }

  if (todayMobile) {
    const prefix = todayMobile.getAttribute('data-prefix') || '';
    todayMobile.textContent = `${prefix}${todayText}`;
  }

  if (homeDesktop && menuToggle) {
    menuToggle.addEventListener('click', () => {
      const collapsed = homeDesktop.classList.toggle('sidebar-collapsed');
      menuToggle.setAttribute('aria-expanded', String(!collapsed));
    });
  }

  function esc(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function normalizeProductImage(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    if (raw.startsWith('data:image/')) return raw;

    try {
      const parsed = new URL(raw, window.location.origin);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.href;
      if (parsed.protocol === 'data:' && raw.startsWith('data:image/')) return raw;
    } catch (_) {}

    return '';
  }

  function getProductImage(product) {
    return normalizeProductImage(product && product.image_url);
  }

  function productThumbMarkup(product, className) {
    const src = getProductImage(product);
    const safeClass = className || 'item-thumb';
    const altText = `Imagen de ${product && product.name ? product.name : 'producto'}`;
    if (src) {
      return `<img src="${esc(src)}" alt="${esc(altText)}" class="${safeClass}" loading="lazy" />`;
    }
    return `<span class="${safeClass} is-placeholder" aria-hidden="true">📦</span>`;
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        reject(new Error('Selecciona una imagen válida.'));
        return;
      }

      const imageUrl = URL.createObjectURL(file);
      const image = new Image();

      image.onload = () => {
        let { width, height } = image;
        if (!width || !height) {
          URL.revokeObjectURL(imageUrl);
          reject(new Error('No se pudo procesar la imagen.'));
          return;
        }

        const ratio = Math.min(1280 / width, 1280 / height, 1);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(imageUrl);
          reject(new Error('No se pudo preparar la imagen.'));
          return;
        }

        ctx.drawImage(image, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        URL.revokeObjectURL(imageUrl);
        resolve(dataUrl);
      };

      image.onerror = () => {
        URL.revokeObjectURL(imageUrl);
        reject(new Error('No se pudo leer la imagen seleccionada.'));
      };

      image.src = imageUrl;
    });
  }

  function getCurrentUserId() {
    try {
      const rawUser = localStorage.getItem('currentUser');
      if (rawUser) {
        const user = JSON.parse(rawUser);
        return user.id;
      }
    } catch (_) {}
    return null;
  }

  function getCurrentActorName() {
    try {
      const rawUser = localStorage.getItem('currentUser');
      if (!rawUser) return 'Administrador';
      const user = JSON.parse(rawUser);
      const fullName = [user.first_name, user.last_name].filter(Boolean).join(' ').trim();
      return fullName || user.business_name || user.email || 'Administrador';
    } catch (_) {
      return 'Administrador';
    }
  }

  function formatTraceText(product) {
    const actor = String(product && product.created_by_name || '').trim() || 'Administrador';
    const dateSource = product && product.created_at ? product.created_at : null;
    if (!dateSource) return `Registrado por ${actor}`;
    const date = new Date(dateSource);
    if (Number.isNaN(date.getTime())) return `Registrado por ${actor}`;
    const day = date.toLocaleDateString('es-ES');
    return `Registrado ${day} por ${actor}`;
  }

  function getTodayIsoKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getDismissedNotificationKeys() {
    try {
      const raw = localStorage.getItem(`home_notif_dismissed_${getTodayIsoKey()}`);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveDismissedNotificationKeys(keys) {
    try {
      localStorage.setItem(`home_notif_dismissed_${getTodayIsoKey()}`, JSON.stringify(keys));
    } catch (_) {}
  }

  function renderRecentNotifications(containerId, notifications) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (!notifications || !notifications.length) {
      container.hidden = true;
      container.innerHTML = '';
      return;
    }

    const dismissed = new Set(getDismissedNotificationKeys());
    const visible = notifications.filter(item => !dismissed.has(item.key));

    if (!visible.length) {
      container.hidden = true;
      container.innerHTML = '';
      return;
    }

    container.hidden = false;
    container.innerHTML = visible.map(item => `
      <article class="home-notification" data-key="${esc(item.key)}">
        <span>${esc(item.text)}</span>
        <button type="button" class="home-notification-close" data-dismiss-key="${esc(item.key)}" aria-label="Cerrar notificacion">✕</button>
      </article>
    `).join('');

    container.querySelectorAll('[data-dismiss-key]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-dismiss-key') || '';
        const current = getDismissedNotificationKeys();
        if (!current.includes(key)) {
          current.push(key);
          saveDismissedNotificationKeys(current);
        }
        const card = btn.closest('.home-notification');
        if (card) card.remove();
        if (!container.querySelector('.home-notification')) {
          container.hidden = true;
        }
      });
    });
  }

  function ensureConfirmModal() {
    let modal = document.getElementById('confirmModal');
    if (modal) return modal;

    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
      <div class="cfg-modal confirm-modal" id="confirmModal" hidden role="dialog" aria-modal="true" aria-labelledby="confirmModalTitle">
        <div class="cfg-modal-box confirm-modal-box">
          <div class="confirm-modal-icon" id="confirmModalIcon" aria-hidden="true">!</div>
          <h3 class="confirm-modal-title" id="confirmModalTitle">¿Confirmar acción?</h3>
          <p class="confirm-modal-message" id="confirmModalMessage"></p>
          <div class="cfg-modal-actions confirm-modal-actions">
            <button type="button" class="cfg-modal-cancel" id="confirmModalCancel">Cancelar</button>
            <button type="button" class="cfg-modal-save confirm-modal-confirm" id="confirmModalConfirm">Confirmar</button>
          </div>
        </div>
      </div>
    `;

    modal = wrapper.firstElementChild;
    if (!modal) return null;
    document.body.appendChild(modal);
    return modal;
  }

  function showConfirm({ title = '¿Confirmar acción?', message = '', confirmLabel = 'Confirmar', confirmClass = '' }) {
    return new Promise(resolve => {
      const modal = ensureConfirmModal();
      if (!modal) { resolve(false); return; }

      const iconEl    = document.getElementById('confirmModalIcon');
      const titleEl   = document.getElementById('confirmModalTitle');
      const msgEl     = document.getElementById('confirmModalMessage');
      const confirmBtn = document.getElementById('confirmModalConfirm');
      const cancelBtn  = document.getElementById('confirmModalCancel');

      if (!titleEl || !msgEl || !confirmBtn || !cancelBtn) {
        resolve(false);
        return;
      }

      if (iconEl) {
        iconEl.textContent = confirmClass === 'danger' ? '!' : (confirmClass === 'sold' ? '+' : '?');
      }
      if (titleEl)   titleEl.textContent = title;
      if (msgEl)     msgEl.textContent   = message;
      confirmBtn.textContent  = confirmLabel;
      confirmBtn.className    = 'cfg-modal-save confirm-modal-confirm' + (confirmClass ? ` ${confirmClass}` : '');

      modal.hidden = false;

      const onBackdropClick = evt => {
        if (evt.target === modal) cleanup(false);
      };

      const onEscape = evt => {
        if (evt.key === 'Escape') cleanup(false);
      };

      const cleanup = result => {
        modal.hidden        = true;
        confirmBtn.onclick  = null;
        cancelBtn.onclick   = null;
        modal.removeEventListener('click', onBackdropClick);
        document.removeEventListener('keydown', onEscape);
        resolve(result);
      };

      confirmBtn.onclick = () => cleanup(true);
      cancelBtn.onclick  = () => cleanup(false);
      modal.addEventListener('click', onBackdropClick);
      document.addEventListener('keydown', onEscape);
    });
  }

  function formatDays(days) {
    if (days < 0) return `caducado hace ${Math.abs(days)} dias`;
    if (days === 0) return 'hoy';
    if (days === 1) return '1 dia';
    return `${days} dias`;
  }

  function renderList(listId, items, isDesktopInventory) {
    const container = document.getElementById(listId);
    if (!container) return;

    if (items.length === 0) {
      const emptyText = isDesktopInventory ? 'Inventario vacio' : 'No hay productos en alerta';
      const emptySub = isDesktopInventory ? 'Anade productos para empezar' : 'Todo bajo control: no hay productos en alerta.';
      container.innerHTML = `
        <article class="home-list-item">
          <div>
            <p class="item-title">${emptyText}</p>
            <p class="item-sub">${emptySub}</p>
          </div>
          <p>0</p>
          <p class="item-days">-</p>
        </article>
      `;
      return;
    }

    container.innerHTML = items.map(product => `
      <article class="home-list-item" data-id="${product.id}" style="cursor:pointer">
        <div class="item-main">
          ${productThumbMarkup(product, 'item-thumb')}
          <div>
          <p class="item-title">${esc(product.name || 'Producto')}</p>
          <p class="item-sub">${esc(product.category || 'Sin categoria')}</p>
          <p class="item-sub">${esc(formatTraceText(product))}</p>
          </div>
        </div>
        <p>${Number(product.quantity || 0)}${isDesktopInventory ? '' : ' unidades'}</p>
        <p class="item-days" style="color:${colorByDays(Number(product.days_remaining || 0))}">${formatDays(Number(product.days_remaining || 0))}</p>
      </article>
    `).join('');

    container.querySelectorAll('.home-list-item').forEach((row, index) => {
      const days = Number(items[index]?.days_remaining || 0);
      row.style.borderLeftColor = colorByDays(days);
      const product = items[index];
      if (product && product.id) {
        row.addEventListener('click', () => {
          if (document.getElementById('prodQuickModal')) {
            openProductQuickModal(product);
          } else {
            window.location.href = `producto.html?id=${encodeURIComponent(product.id)}`;
          }
        });
      }
    });
  }

  function renderOfferList(listId, items) {
    const container = document.getElementById(listId);
    if (!container) return;

    if (!items.length) {
      container.innerHTML = `
        <article class="home-list-item offer-item">
          <div>
            <p class="item-title">Sin productos en oferta</p>
            <p class="item-sub">Marca un producto para verlo aqui</p>
          </div>
          <p class="item-offer">-</p>
          <p class="item-days">-</p>
        </article>
      `;
      return;
    }

    container.innerHTML = items.map(product => {
      const days = Number(product.days_remaining || 0);
      return `
        <article class="home-list-item offer-item" data-id="${product.id}" style="cursor:pointer">
          <div class="item-main">
            ${productThumbMarkup(product, 'item-thumb')}
            <div>
            <p class="item-title">${esc(product.name || 'Producto')}</p>
            <p class="item-sub">${esc(product.category || 'Sin categoria')} · ${Number(product.quantity || 0)} uds</p>
            <p class="item-sub">${esc(formatTraceText(product))}</p>
            </div>
          </div>
          <p class="item-offer" title="${esc(product.current_offer || '')}">${esc(product.current_offer || '-')}</p>
          <p class="item-days" style="color:${colorByDays(days)}">${formatDays(days)}</p>
        </article>
      `;
    }).join('');

    container.querySelectorAll('.home-list-item').forEach((row, index) => {
      const product = items[index];
      if (!product || !product.id) return;
      row.style.borderLeftColor = colorByDays(Number(product.days_remaining || 0));
      row.addEventListener('click', () => {
        if (document.getElementById('prodQuickModal')) {
          openProductQuickModal(product);
        } else {
          window.location.href = `producto.html?id=${encodeURIComponent(product.id)}`;
        }
      });
    });
  }

  function setAlertsTab(mode) {
    const selected = mode === 'history' ? 'history' : 'active';
    document.querySelectorAll('[data-alert-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-alert-tab') === selected);
    });
    document.querySelectorAll('[data-alert-panel]').forEach(panel => {
      panel.hidden = panel.getAttribute('data-alert-panel') !== selected;
    });
  }

  function bindAlertsTabs() {
    const tabs = document.querySelectorAll('[data-alert-tab]');
    if (!tabs.length) return;

    tabs.forEach(btn => {
      if (btn.dataset.bound === 'true') return;
      btn.dataset.bound = 'true';
      btn.addEventListener('click', () => {
        setAlertsTab(btn.getAttribute('data-alert-tab') || 'active');
      });
    });

    setAlertsTab('active');
  }

  function getFilteredAlertHistory() {
    if (alertsState.historyFilter === 'sold') {
      return alertsState.historyItems.filter(item => String(item.resolution_status || '').toLowerCase() === 'sold');
    }
    if (alertsState.historyFilter === 'retired') {
      return alertsState.historyItems.filter(item => String(item.resolution_status || '').toLowerCase() === 'retired');
    }
    return [...alertsState.historyItems];
  }

  function applyAlertsHistoryFilter(mode) {
    const selected = ['all', 'retired', 'sold'].includes(mode) ? mode : 'all';
    alertsState.historyFilter = selected;

    document.querySelectorAll('[data-history-filter]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-history-filter') === selected);
    });

    const filtered = getFilteredAlertHistory();
    renderAlertsHistory('alertsHistoryDesktop', filtered);
    renderAlertsHistory('alertsHistoryMobile', filtered);

    const setCount = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(value);
    };
    setCount('alertsHistoryCountDesktop', filtered.length);
    setCount('alertsHistoryCountMobile', filtered.length);
  }

  function bindAlertsHistoryFilters() {
    const controls = document.querySelectorAll('[data-history-filter]');
    if (!controls.length) return;

    controls.forEach(btn => {
      if (btn.dataset.bound === 'true') return;
      btn.dataset.bound = 'true';
      btn.addEventListener('click', () => {
        applyAlertsHistoryFilter(btn.getAttribute('data-history-filter') || 'all');
      });
    });

    applyAlertsHistoryFilter(alertsState.historyFilter);
  }

  function renderAlertsHistory(listId, items) {
    const container = document.getElementById(listId);
    if (!container) return;

    if (!items.length) {
      container.innerHTML = `
        <article class="home-list-item">
          <div>
            <p class="item-title">Sin movimientos en historial</p>
            <p class="item-sub">Aun no hay productos cerrados</p>
          </div>
          <p>0</p>
          <p class="item-days">-</p>
        </article>
      `;
      return;
    }

    container.innerHTML = items.map(product => {
      const action = String(product.resolution_status || '').toLowerCase() === 'sold' ? 'Vendido' : 'Retirado';
      const qty = Number(product.resolved_quantity || product.quantity || 0);
      const actionColor = action === 'Vendido' ? '#2f7f52' : '#c64b43';
      const when = product.resolved_at
        ? new Date(product.resolved_at).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' })
        : formatDateEs(product.expiry_date);

      return `
        <article class="home-list-item" data-id="${product.id}" style="cursor:pointer">
          <div class="item-main">
            ${productThumbMarkup(product, 'item-thumb')}
            <div>
            <p class="item-title">${esc(product.name || 'Producto')}</p>
            <p class="item-sub">${esc(product.category || 'Sin categoria')} · ${when}</p>
            <p class="item-sub">${esc(formatTraceText(product))}</p>
            </div>
          </div>
          <p>${qty} uds</p>
          <p class="item-days" style="color:${actionColor}">${action}</p>
        </article>
      `;
    }).join('');

    container.querySelectorAll('.home-list-item').forEach((row, index) => {
      const item = items[index];
      if (!item) return;
      row.style.borderLeftColor = String(item.resolution_status || '').toLowerCase() === 'sold' ? '#2f7f52' : '#c64b43';
      row.addEventListener('click', () => {
        if (item.id) window.location.href = `producto.html?id=${encodeURIComponent(item.id)}`;
      });
    });
  }

  function renderAlertsPage(activeProducts, retiredProducts, soldProducts) {
    const urgent = [...activeProducts]
      .filter(p => Number(p.days_remaining || 0) <= 1)
      .sort((a, b) => Number(a.days_remaining || 0) - Number(b.days_remaining || 0));

    const upcoming = [...activeProducts]
      .filter(p => Number(p.days_remaining || 0) >= 2 && Number(p.days_remaining || 0) <= 3)
      .sort((a, b) => Number(a.days_remaining || 0) - Number(b.days_remaining || 0));

    const warning = [...activeProducts]
      .filter(p => Number(p.days_remaining || 0) >= 4 && Number(p.days_remaining || 0) <= 7)
      .sort((a, b) => Number(a.days_remaining || 0) - Number(b.days_remaining || 0));

    alertsState.historyItems = [...retiredProducts, ...soldProducts]
      .sort((a, b) => new Date(b.resolved_at || 0).getTime() - new Date(a.resolved_at || 0).getTime())
      .slice(0, 25);

    renderList('alertsUrgentDesktop', urgent, false);
    renderList('alertsUpcomingDesktop', upcoming, false);
    renderList('alertsWarningDesktop', warning, false);
    renderList('alertsUrgentMobile', urgent, false);
    renderList('alertsUpcomingMobile', upcoming, false);
    renderList('alertsWarningMobile', warning, false);

    applyAlertsHistoryFilter(alertsState.historyFilter);

    const setCount = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(value);
    };
    setCount('alertsUrgentCountDesktop', urgent.length);
    setCount('alertsUpcomingCountDesktop', upcoming.length);
    setCount('alertsWarningCountDesktop', warning.length);
    setCount('alertsHistoryCountDesktop', getFilteredAlertHistory().length);
    setCount('alertsUrgentCountMobile', urgent.length);
    setCount('alertsUpcomingCountMobile', upcoming.length);
    setCount('alertsWarningCountMobile', warning.length);
    setCount('alertsHistoryCountMobile', getFilteredAlertHistory().length);
  }

  function openProductQuickModal(product) {
    const modal = document.getElementById('prodQuickModal');
    if (!modal) return;

    const days = Number(product.days_remaining || 0);
    const qty = Number(product.quantity || 0);
    const impact = productImpact(product);
    const co2 = impact.co2.toFixed(2);
    const water = impact.water;
    const eur = Math.round(impact.eur);

    const badge = document.getElementById('pqmBadge');
    if (badge) {
      if (days < 0) { badge.textContent = 'Caducado'; badge.className = 'pqm-badge'; }
      else if (days <= 1) { badge.textContent = 'Urgente'; badge.className = 'pqm-badge'; }
      else if (days <= 3) { badge.textContent = 'Próximo'; badge.className = 'pqm-badge proximo'; }
      else if (days <= 7) { badge.textContent = 'Aviso'; badge.className = 'pqm-badge warning'; }
      else { badge.textContent = 'Estable'; badge.className = 'pqm-badge ok'; }
    }

    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('pqmTitle', product.name || 'Producto');

    const modalImage = document.getElementById('pqmImage');
    if (modalImage) {
      const src = getProductImage(product);
      if (src) {
        modalImage.src = src;
        modalImage.style.display = 'block';
      } else {
        modalImage.removeAttribute('src');
        modalImage.style.display = 'none';
      }
    }

    const dateEl = document.getElementById('pqmDate');
    if (dateEl) {
      if (product.expiry_date) {
        const d = new Date(product.expiry_date);
        dateEl.textContent = d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
      } else { dateEl.textContent = '—'; }
    }

    const statusText = days < 0 ? 'Caducado' : (days === 0 ? 'Caduca hoy' : `${days} días`);
    set('pqmMeta', `${product.category || '—'} · ${qty} uds · ${statusText}`);
    set('pqmTrace', formatTraceText(product));
    set('pqmCo2', co2);
    set('pqmWater', String(water));
    set('pqmEur', `${eur}€`);

    modal.hidden = false;

    const bindOnce = (id, handler) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      const clone = btn.cloneNode(true);
      btn.parentNode.replaceChild(clone, btn);
      document.getElementById(id).addEventListener('click', handler);
    };

    bindOnce('pqmClose', () => { modal.hidden = true; });
    bindOnce('pqmBtnView', () => {
      modal.hidden = true;
      window.location.href = `producto.html?id=${encodeURIComponent(product.id)}`;
    });
    bindOnce('pqmBtnOffer', () => {
      modal.hidden = true;
      currentDetailProduct = product;
      openOffer();
    });
    bindOnce('pqmBtnRetired', async () => {
      modal.hidden = true;
      const ok = await showConfirm({ title: 'Marcar como retirado', message: `"${product.name}" se contabilizará como desperdicio.`, confirmLabel: 'Marcar retirado', confirmClass: 'danger' });
      if (!ok) return;
      try {
        const userId = getCurrentUserId();
        if (!userId) { alert('Usuario no identificado'); return; }
        await fetch(`${API_BASE}/products/${product.id}/resolve`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'retired', user_id: userId }) });
        await loadHomeData();
      } catch { alert('Error al actualizar.'); }
    });
    bindOnce('pqmBtnSold', async () => {
      modal.hidden = true;
      const ok = await showConfirm({ title: 'Marcar como vendido', message: `"${product.name}" se contabilizará como residuo evitado.`, confirmLabel: 'Marcar vendido', confirmClass: 'sold' });
      if (!ok) return;
      try {
        const userId = getCurrentUserId();
        if (!userId) { alert('Usuario no identificado'); return; }
        await fetch(`${API_BASE}/products/${product.id}/resolve`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'sold', user_id: userId }) });
        await loadHomeData();
      } catch { alert('Error al actualizar.'); }
    });

    modal.onclick = e => { if (e.target === modal) modal.hidden = true; };
  }

  function buildRecommendation(products, retiredProducts, soldProducts) {
    const activeProducts = products || [];
    const retired = retiredProducts || [];
    const sold = soldProducts || [];

    if (!activeProducts.length && !retired.length && !sold.length) {
      return 'No hay datos todavía. Empieza registrando productos para que el sistema te diga qué mover primero.';
    }

    const stockTotal = activeProducts.reduce((sum, p) => sum + Number(p.quantity || 0), 0);

    const retiredKg = retired.reduce(
      (sum, p) => sum + estimateKgFromProduct(p, Math.max(0, Number(p.resolved_quantity || p.quantity || 0))),
      0
    );

    const soldKg = sold.reduce(
      (sum, p) => sum + estimateKgFromProduct(p, Math.max(0, Number(p.resolved_quantity || p.quantity || 0))),
      0
    );

    const soldImpact = sold.reduce((acc, p) => {
      const qty = Math.max(0, Number(p.resolved_quantity || p.quantity || 0));
      const impact = productImpact({ ...p, quantity: qty });
      acc.eur += impact.eur;
      acc.co2 += impact.co2;
      return acc;
    }, { eur: 0, co2: 0 });

    const atRisk = activeProducts.filter(
      p => p.status === 'urgente' || p.status === 'proximo' || Number(p.days_remaining || 0) <= 2
    );
    const atRiskQty = atRisk.reduce((sum, p) => sum + Number(p.quantity || 0), 0);
    const riskRate = stockTotal > 0 ? Math.round((atRiskQty / stockTotal) * 100) : 0;

    const riskByCategory = {};
    atRisk.forEach(p => {
      const category = (p.category || 'Sin categoria').trim() || 'Sin categoria';
      if (category.toLowerCase() !== 'test') {
        riskByCategory[category] = (riskByCategory[category] || 0) + Number(p.quantity || 0);
      }
    });
    const topRiskCategory = Object.entries(riskByCategory).sort((a, b) => b[1] - a[1])[0] || ['Sin categoria', 0];

    const toDaysLabel = days => {
      const d = Number(days || 0);
      if (d < 0) return 'caducado';
      if (d === 0) return 'hoy';
      if (d === 1) return '1 dia';
      return `${d} dias`;
    };

    const topRiskProduct = atRisk
      .filter(p => ((p.category || 'Sin categoria').trim() || 'Sin categoria') === topRiskCategory[0])
      .sort((a, b) => Number(a.quantity || 0) - Number(b.quantity || 0))
      .pop();

    const wasteByCategory = {};
    retired.forEach(p => {
      const category = (p.category || 'Sin categoria').trim() || 'Sin categoria';
      if (category.toLowerCase() !== 'test') {
        wasteByCategory[category] = (wasteByCategory[category] || 0) + estimateKgFromProduct(p);
      }
    });
    const topWasteCategory = Object.entries(wasteByCategory).sort((a, b) => b[1] - a[1])[0] || ['Sin categoria', 0];

    const topWasteProduct = retired
      .filter(p => ((p.category || 'Sin categoria').trim() || 'Sin categoria') === topWasteCategory[0])
      .sort((a, b) => estimateKgFromProduct(a) - estimateKgFromProduct(b))
      .pop();

    const categoryReadable = name => {
      const n = String(name || '').toLowerCase();
      if (n.includes('frut')) return 'Fruta';
      if (n.includes('verd') || n.includes('hort') || n.includes('tuberc')) return 'Verdura';
      if (n.includes('lacte')) return 'Lacteos';
      if (n.includes('carn')) return 'Carne';
      if (n.includes('pesc')) return 'Pescado';
      return name;
    };

    const categoryForSentence = name => String(categoryReadable(name || 'producto')).toLowerCase();

    if (retiredKg > 0.1) {
      const share = Math.round((Number(topWasteCategory[1]) / retiredKg) * 100);
      const reduction = Math.max(10, Math.min(35, Math.round(share * 0.4)));
      const categoryText = categoryForSentence(topWasteCategory[0]);
      const productText = topWasteProduct?.name ? `, especialmente ${topWasteProduct.name}` : '';
      return `Se esta desperdiciando mucha ${categoryText}${productText}. Reduce el pedido de ${categoryText} un ${reduction}% y prioriza vender lo que caduca antes.`;
    }

    if (atRiskQty > 0) {
      const reduction = Math.max(8, Math.min(30, Math.round(riskRate * 0.35)));
      const categoryText = categoryForSentence(topRiskCategory[0]);
      const productText = topRiskProduct?.name ? `, especialmente ${topRiskProduct.name}` : '';
      const cadLabel = topRiskProduct ? ` (${toDaysLabel(topRiskProduct.days_remaining)})` : '';
      return `Hay mucho stock en riesgo en ${categoryText}${productText}${cadLabel}. Saca primero estos productos y baja la reposicion de ${categoryText} un ${reduction}% esta semana.`;
    }

    if (soldKg > 0.1) {
      return `Hoy no hay merma activa y se han recuperado ${soldKg.toFixed(1)} kg en ventas. Mantener rotacion diaria y prioridad para productos con 0-2 dias.`;
    }

    return 'Situacion estable. Revisa caducidades a diario y da salida primero a lo que tiene menos dias.';
  }

  function startOfDay(value) {
    const date = new Date(value);
    date.setHours(0, 0, 0, 0);
    return date;
  }

  function endOfDay(value) {
    const date = new Date(value);
    date.setHours(23, 59, 59, 999);
    return date;
  }

  function startOfWeek(value) {
    const date = startOfDay(value);
    const day = date.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    date.setDate(date.getDate() + diff);
    return date;
  }

  function startOfMonth(value) {
    const date = startOfDay(value);
    date.setDate(1);
    return date;
  }

  function startOfYear(value) {
    const date = startOfDay(value);
    date.setMonth(0, 1);
    return date;
  }

  function isoDateOnly(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toISOString().slice(0, 10);
  }

  function formatCompactNumber(value, suffix) {
    const num = Number(value || 0);
    const fixed = Math.abs(num) >= 10 ? num.toFixed(0) : num.toFixed(1);
    return `${fixed.replace('.0', '')} ${suffix}`;
  }

  function getISOWeekNumber(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(),0,1));
    return Math.ceil((((d - yearStart) / 86400000) + 1)/7);
  }

  function getResolvedQty(product) {
    return Math.max(0, Number(product.resolved_quantity || product.quantity || 0));
  }

  function getReportRange() {
    const now = new Date();

    if (reportState.mode === 'custom' && reportState.startDate && reportState.endDate) {
      const rawStart = startOfDay(reportState.startDate);
      const rawEnd = endOfDay(reportState.endDate);
      const start = rawStart <= rawEnd ? rawStart : startOfDay(reportState.endDate);
      const end = rawStart <= rawEnd ? rawEnd : endOfDay(reportState.startDate);
      return {
        start,
        end,
        label: `${formatDateEs(start)} - ${formatDateEs(end)}`
      };
    }

    if (reportState.mode === 'month') {
      return {
        start: startOfMonth(now),
        end: endOfDay(now),
        label: 'Este mes'
      };
    }

    if (reportState.mode === 'year') {
      return {
        start: startOfYear(now),
        end: endOfDay(now),
        label: 'Este año'
      };
    }

    return {
      start: startOfWeek(now),
      end: endOfDay(now),
      label: 'Esta semana'
    };
  }

  function isDateInRange(dateValue, range) {
    if (!dateValue) return false;
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return false;
    return date >= range.start && date <= range.end;
  }

  function getPreviousRange(range) {
    const duration = Math.max(1, range.end.getTime() - range.start.getTime());
    const end = new Date(range.start.getTime() - 1);
    const start = new Date(end.getTime() - duration);
    return { start, end, label: 'periodo anterior' };
  }

  function percentChange(currentValue, previousValue) {
    const current = Number(currentValue || 0);
    const previous = Number(previousValue || 0);
    if (previous <= 0) return current > 0 ? 100 : 0;
    return ((current - previous) / previous) * 100;
  }

  function renderKpiTrend(changeId, sparkId, current, previous, rangeLabel) {
    const changeEl = document.getElementById(changeId);
    const sparkEl = document.getElementById(sparkId);
    if (!changeEl || !sparkEl) return;

    const pct = percentChange(current, previous);
    const sign = pct >= 0 ? '+' : '';
    changeEl.textContent = `${sign}${pct.toFixed(0)}% ${rangeLabel}`;
    changeEl.style.color = pct >= 0 ? reportPalette.green : reportPalette.red;

    const width = Math.max(8, Math.min(100, Math.abs(pct)));
    sparkEl.style.width = `${width}%`;
    sparkEl.style.background = pct >= 0
      ? `linear-gradient(90deg, ${reportPalette.greenLight} 0%, ${reportPalette.green} 100%)`
      : `linear-gradient(90deg, #f0b3ad 0%, ${reportPalette.red} 100%)`;
  }

  function destroyReportChart(containerId) {
    const instance = reportChartInstances[containerId];
    if (instance && typeof instance.destroy === 'function') {
      instance.destroy();
    }
    reportChartInstances[containerId] = null;
  }

  function renderReportBarChart(containerId, items, compact, options = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.classList.toggle('report-chart-compact', !!compact);

    if (typeof ApexCharts === 'undefined') {
      destroyReportChart(containerId);
      container.innerHTML = '<div class="report-chart-empty">No se pudo cargar el grafico.</div>';
      return;
    }

    if (!items.length || items.every(item => Number(item.value || 0) <= 0)) {
      destroyReportChart(containerId);
      container.innerHTML = '<div class="report-chart-empty">No hay datos en el rango seleccionado.</div>';
      return;
    }

    const labels = items.map(item => item.label);
    const values = items.map(item => Number(item.value || 0));
    const categoryPalette = [
      reportPalette.green,
      reportPalette.greenLight,
      reportPalette.amber,
      reportPalette.red,
      reportPalette.green
    ];

    destroyReportChart(containerId);
    container.innerHTML = '';

    const isWeekly = !!compact;
    const chart = new ApexCharts(container, {
      chart: {
        type: isWeekly ? 'area' : 'bar',
        height: compact ? 250 : 270,
        toolbar: { show: false },
        animations: { enabled: true, easing: 'easeout', speed: 380 }
      },
      series: [{
        name: 'Merma',
        data: values
      }],
      colors: isWeekly ? [reportPalette.green] : categoryPalette,
      plotOptions: {
        bar: {
          distributed: !isWeekly,
          borderRadius: 7,
          columnWidth: compact ? '76%' : '82%'
        }
      },
      stroke: isWeekly
        ? { curve: 'smooth', width: 3, colors: [reportPalette.green] }
        : { width: 0 },
      fill: isWeekly
        ? {
            type: 'gradient',
            gradient: {
              shadeIntensity: 0.2,
              opacityFrom: 0.45,
              opacityTo: 0.06,
              stops: [0, 100]
            }
          }
        : { opacity: 1 },
      markers: isWeekly
        ? { size: 4, colors: [reportPalette.green], strokeWidth: 0 }
        : { size: 0 },
      dataLabels: {
        enabled: !isWeekly,
        formatter: (val) => `${Number(val || 0).toFixed(1)} kg`,
        style: { fontSize: '11px', fontWeight: 700, colors: ['#233025'] }
      },
      xaxis: {
        categories: labels,
        labels: {
          rotate: compact ? 0 : -22,
          trim: false,
          style: { colors: '#5b655d', fontSize: '11px' }
        },
        axisBorder: { show: false },
        axisTicks: { show: false }
      },
      yaxis: {
        min: 0,
        labels: {
          formatter: (val) => `${Number(val || 0).toFixed(0)} kg`,
          style: { colors: '#7a8270', fontSize: '11px' }
        }
      },
      grid: {
        borderColor: 'rgba(122,130,112,.18)',
        strokeDashArray: 3
      },
      legend: { show: false },
      tooltip: {
        custom: ({ dataPointIndex }) => {
          const label = labels[dataPointIndex] || '';
          const value = Number(values[dataPointIndex] || 0);
          if (isWeekly) {
            const prev = dataPointIndex > 0 ? Number(values[dataPointIndex - 1] || 0) : 0;
            const delta = percentChange(value, prev);
            const sign = delta >= 0 ? '+' : '';
            return `<div class="apex-tooltip"><strong>${esc(label)}</strong><br>${value.toFixed(1)} kg desperdiciados<br>${sign}${delta.toFixed(0)}% respecto semana pasada</div>`;
          }

          const comparisonByLabel = options.comparisonByLabel || {};
          const prev = Number(comparisonByLabel[label] || 0);
          const delta = percentChange(value, prev);
          const sign = delta >= 0 ? '+' : '';
          return `<div class="apex-tooltip"><strong>${esc(label)}</strong><br>${value.toFixed(1)} kg desperdiciados<br>${sign}${delta.toFixed(0)}% respecto semana pasada</div>`;
        }
      }
    });

    reportChartInstances[containerId] = chart;
    chart.render();
  }

  function renderReportOutcomeDonut(containerId, outcome) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (typeof ApexCharts === 'undefined') {
      destroyReportChart(containerId);
      container.innerHTML = '<div class="report-chart-empty">No se pudo cargar el grafico.</div>';
      return;
    }

    const values = [
      Number(outcome.waste || 0),
      Number(outcome.sold || 0)
    ];
    const total = values.reduce((sum, v) => sum + v, 0);
    if (total <= 0) {
      destroyReportChart(containerId);
      container.innerHTML = '<div class="report-chart-empty">No hay datos para estados.</div>';
      return;
    }

    destroyReportChart(containerId);
    container.innerHTML = '';

    const chart = new ApexCharts(container, {
      chart: {
        type: 'donut',
        height: 280,
        toolbar: { show: false }
      },
      labels: ['desperdiciado', 'vendido'],
      series: values,
      colors: [reportPalette.red, reportPalette.amber],
      legend: {
        position: 'bottom',
        fontSize: '12px'
      },
      dataLabels: {
        enabled: true,
        formatter: (val) => `${val.toFixed(0)}%`
      },
      stroke: {
        width: 1,
        colors: ['#ffffff']
      },
      tooltip: {
        y: {
          formatter: (val) => `${Number(val || 0).toFixed(1)} kg`
        }
      }
    });

    reportChartInstances[containerId] = chart;
    chart.render();
  }

  function renderReportTopList(containerId, items) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (!items.length) {
      container.innerHTML = '<div class="report-chart-empty">No hay datos disponibles en ese periodo.</div>';
      return;
    }

    container.innerHTML = items.map((item, index) => `
      <article class="report-top-item">
        <span class="report-top-rank">${index + 1}</span>
        <div>
          <div class="report-top-name">${esc(item.name)}</div>
          <div class="report-top-meta">${esc(item.category)}</div>
        </div>
        <span class="report-top-value">${item.kg.toFixed(1)} kg</span>
      </article>
    `).join('');
  }

  function updateReportFilterUi() {
    document.querySelectorAll('[data-report-filter]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-report-filter') === reportState.mode);
    });

    const showCustom = reportState.mode === 'custom';
    const customDesktop = document.getElementById('reportCustomRangeDesktop');
    const customMobile = document.getElementById('reportCustomRangeMobile');
    if (customDesktop) customDesktop.hidden = !showCustom;
    if (customMobile) customMobile.hidden = !showCustom;

    const startDesktop = document.getElementById('reportStartDateDesktop');
    const endDesktop = document.getElementById('reportEndDateDesktop');
    const startMobile = document.getElementById('reportStartDateMobile');
    const endMobile = document.getElementById('reportEndDateMobile');
    if (startDesktop) startDesktop.value = reportState.startDate;
    if (endDesktop) endDesktop.value = reportState.endDate;
    if (startMobile) startMobile.value = reportState.startDate;
    if (endMobile) endMobile.value = reportState.endDate;
    if (startDesktop) startDesktop.disabled = !showCustom;
    if (endDesktop) endDesktop.disabled = !showCustom;
    if (startMobile) startMobile.disabled = !showCustom;
    if (endMobile) endMobile.disabled = !showCustom;
  }

  function buildReportSummary(allProducts) {
    const summarizeByRange = (range) => {
      const resolvedInRange = allProducts.filter(product => {
        const resolution = String(product.resolution_status || 'active').toLowerCase();
        return resolution !== 'active' && isDateInRange(product.resolved_at, range);
      });

      const retired = resolvedInRange.filter(product => String(product.resolution_status || '').toLowerCase() === 'retired');
      const sold = resolvedInRange.filter(product => String(product.resolution_status || '').toLowerCase() === 'sold');
      const recoverable = allProducts.filter(product => {
        const resolution = String(product.resolution_status || 'active').toLowerCase();
        return resolution === 'active' && isDateInRange(product.expiry_date, range);
      });

      const wasteKg = retired.reduce((sum, product) => sum + estimateKgFromProduct(product, getResolvedQty(product)), 0);
      const soldKg = sold.reduce((sum, product) => sum + estimateKgFromProduct(product, getResolvedQty(product)), 0);
      const recoverableKg = recoverable.reduce((sum, product) => sum + estimateKgFromProduct(product, product.quantity), 0);
      const wasteCost = retired.reduce((sum, product) => sum + productImpact({ ...product, quantity: getResolvedQty(product) }).eur, 0);
      const wasteCo2 = retired.reduce((sum, product) => sum + productImpact({ ...product, quantity: getResolvedQty(product) }).co2, 0);
      const retiredCount = retired.length;

      const avoidedFromSold = sold.reduce((acc, product) => {
        const impact = productImpact({ ...product, quantity: getResolvedQty(product) });
        acc.co2 += impact.co2;
        acc.floor += impact.floor;
        acc.water += impact.water;
        acc.eur += impact.eur;
        return acc;
      }, { co2: 0, floor: 0, water: 0, eur: 0 });

      const avoidedFromRecoverable = recoverable.reduce((acc, product) => {
        const impact = productImpact({ ...product, quantity: Math.max(0, Number(product.quantity || 0)) });
        acc.co2 += impact.co2;
        acc.floor += impact.floor;
        acc.water += impact.water;
        acc.eur += impact.eur;
        return acc;
      }, { co2: 0, floor: 0, water: 0, eur: 0 });

      const avoided = {
        co2: avoidedFromSold.co2 + avoidedFromRecoverable.co2,
        floor: avoidedFromSold.floor + avoidedFromRecoverable.floor,
        water: avoidedFromSold.water + avoidedFromRecoverable.water,
        eur: avoidedFromSold.eur + avoidedFromRecoverable.eur
      };

      const categoryMap = {};
      retired.forEach(product => {
        const category = String(product.category || 'Sin categoria').trim() || 'Sin categoria';
        if (category.toLowerCase() !== 'test') {
          categoryMap[category] = (categoryMap[category] || 0) + estimateKgFromProduct(product, getResolvedQty(product));
        }
      });

      const topWaste = Object.values(retired.reduce((acc, product) => {
        const category = String(product.category || 'Sin categoria').trim() || 'Sin categoria';
        if (category.toLowerCase() === 'test') return acc;
        const key = `${String(product.name || 'Producto').trim()}__${category}`;
        if (!acc[key]) {
          acc[key] = {
            name: String(product.name || 'Producto').trim() || 'Producto',
            category: category,
            kg: 0,
            eur: 0
          };
        }
        const qty = getResolvedQty(product);
        acc[key].kg += estimateKgFromProduct(product, qty);
        acc[key].eur += productImpact({ ...product, quantity: qty }).eur;
        return acc;
      }, {}))
        .sort((a, b) => b.kg - a.kg)
        .slice(0, 5);

      return {
        retired,
        sold,
        wasteKg,
        wasteCost,
        wasteCo2,
        soldKg,
        recoverableKg,
        retiredCount,
        avoided,
        categoryMap,
        topWaste
      };
    };

    const range = getReportRange();
    const prevRange = getPreviousRange(range);
    const current = summarizeByRange(range);
    const previous = summarizeByRange(prevRange);

    const byCategory = Object.entries(current.categoryMap)
      .map(([label, value]) => ({ label, value, displayValue: `${value.toFixed(1)} kg` }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);

    const comparisonByCategory = {};
    byCategory.forEach(item => {
      comparisonByCategory[item.label] = Number(previous.categoryMap[item.label] || 0);
    });

    // evolucion por semanas (fijo: ultimas 13 semanas, independiente del filtrado)
    const weeklyFixedStart = new Date();
    weeklyFixedStart.setDate(weeklyFixedStart.getDate() - 91);
    const weeklyFixedRange = {
      start: startOfWeek(weeklyFixedStart),
      end: endOfDay(new Date())
    };
    const weekly = [];
    const retiredForWeekly = allProducts.filter(p => p.resolved_at && isDateInRange(p.resolved_at, weeklyFixedRange));
    let cursor = startOfWeek(weeklyFixedRange.start);
    while (cursor <= weeklyFixedRange.end) {
      const bucketStart = new Date(cursor);
      const weekEnd = endOfDay(new Date(bucketStart.getFullYear(), bucketStart.getMonth(), bucketStart.getDate() + 6));
      const bucketEnd = weekEnd < weeklyFixedRange.end ? weekEnd : weeklyFixedRange.end;
      const bucketValue = retiredForWeekly
        .filter(product => isDateInRange(product.resolved_at, { start: bucketStart, end: bucketEnd }))
        .reduce((sum, product) => sum + estimateKgFromProduct(product, getResolvedQty(product)), 0);

      weekly.push({
        label: `S${getISOWeekNumber(bucketStart)}`,
        value: bucketValue,
        displayValue: `${bucketValue.toFixed(1)} kg`
      });

      cursor = new Date(bucketStart.getFullYear(), bucketStart.getMonth(), bucketStart.getDate() + 7);
    }

    const weeklyTrimmed = weekly.slice(-5);

    return {
      range,
      prevRange,
      wasteKg: current.wasteKg,
      wasteCost: current.wasteCost,
      wasteCo2: current.wasteCo2,
      retiredCount: current.retiredCount,
      avoided: current.avoided,
      previous,
      byCategory,
      comparisonByCategory,
      weekly: weeklyTrimmed,
      topWaste: current.topWaste,
      outcome: {
        waste: current.wasteKg,
        sold: current.soldKg,
        recoverable: current.recoverableKg
      }
    };
  }

  function renderReportsPage(allProducts) {
    const desktopRoot = document.getElementById('reportWasteKgDesktop');
    const mobileRoot = document.getElementById('reportWasteKgMobile');
    if (!desktopRoot && !mobileRoot) return;

    reportState.cachedProducts = allProducts;
    updateReportFilterUi();

    const summary = buildReportSummary(allProducts);
    reportState.lastSummary = summary;

    const setText = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    };

    setText('reportWasteKgDesktop', formatCompactNumber(summary.wasteKg, 'kg'));
    setText('reportCostTotalDesktop', formatCompactNumber(summary.wasteCost, 'EUR'));
    setText('reportCo2Desktop', formatCompactNumber(summary.wasteCo2, 'kg'));
    setText('reportRetiredCountDesktop', String(summary.retiredCount));

    setText('reportWasteKgMobile', formatCompactNumber(summary.wasteKg, 'kg'));
    setText('reportCostTotalMobile', formatCompactNumber(summary.wasteCost, 'EUR'));
    setText('reportCo2Mobile', formatCompactNumber(summary.wasteCo2, 'kg'));
    setText('reportRetiredCountMobile', String(summary.retiredCount));

    setText('reportAvoidedCo2Desktop', formatCompactNumber(summary.avoided.co2, 'kg'));
    setText('reportAvoidedFloorDesktop', formatCompactNumber(summary.avoided.floor, 'm²'));
    setText('reportAvoidedWaterDesktop', formatCompactNumber(summary.avoided.water, 'L'));
    setText('reportAvoidedEurDesktop', formatCompactNumber(summary.avoided.eur, 'EUR'));

    setText('reportAvoidedCo2Mobile', formatCompactNumber(summary.avoided.co2, 'kg'));
    setText('reportAvoidedFloorMobile', formatCompactNumber(summary.avoided.floor, 'm²'));
    setText('reportAvoidedWaterMobile', formatCompactNumber(summary.avoided.water, 'L'));
    setText('reportAvoidedEurMobile', formatCompactNumber(summary.avoided.eur, 'EUR'));

    const trendLabel = reportState.mode === 'week'
      ? 'esta semana'
      : reportState.mode === 'month'
        ? 'este mes'
        : reportState.mode === 'year'
          ? 'este año'
        : 'vs periodo anterior';

    renderKpiTrend('reportWasteChangeDesktop', 'reportWasteSparkDesktop', summary.wasteKg, summary.previous.wasteKg, trendLabel);
    renderKpiTrend('reportCostChangeDesktop', 'reportCostSparkDesktop', summary.wasteCost, summary.previous.wasteCost, trendLabel);
    renderKpiTrend('reportCo2ChangeDesktop', 'reportCo2SparkDesktop', summary.wasteCo2, summary.previous.wasteCo2, trendLabel);
    renderKpiTrend('reportRetiredChangeDesktop', 'reportRetiredSparkDesktop', summary.retiredCount, summary.previous.retiredCount, trendLabel);

    renderKpiTrend('reportWasteChangeMobile', 'reportWasteSparkMobile', summary.wasteKg, summary.previous.wasteKg, trendLabel);
    renderKpiTrend('reportCostChangeMobile', 'reportCostSparkMobile', summary.wasteCost, summary.previous.wasteCost, trendLabel);
    renderKpiTrend('reportCo2ChangeMobile', 'reportCo2SparkMobile', summary.wasteCo2, summary.previous.wasteCo2, trendLabel);
    renderKpiTrend('reportRetiredChangeMobile', 'reportRetiredSparkMobile', summary.retiredCount, summary.previous.retiredCount, trendLabel);

    renderReportBarChart('reportCategoryChartDesktop', summary.byCategory, false, { comparisonByLabel: summary.comparisonByCategory });
    renderReportBarChart('reportCategoryChartMobile', summary.byCategory, false, { comparisonByLabel: summary.comparisonByCategory });
    renderReportBarChart('reportWeeklyChartDesktop', summary.weekly, true);
    renderReportBarChart('reportWeeklyChartMobile', summary.weekly, true);
    renderReportOutcomeDonut('reportOutcomeChartDesktop', summary.outcome);
    renderReportOutcomeDonut('reportOutcomeChartMobile', summary.outcome);
    renderReportTopList('reportTopWasteDesktop', summary.topWaste);
    renderReportTopList('reportTopWasteMobile', summary.topWaste);
  }

  function exportReportPdf() {
    const summary = reportState.lastSummary;
    if (!summary) {
      alert('No hay datos de informe para exportar todavía.');
      return;
    }

    if (!window.jspdf || !window.jspdf.jsPDF) {
      alert('No se pudo cargar la librería de PDF en este navegador.');
      return;
    }

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
    let y = 48;

    const addLine = (text, size, offset, color) => {
      pdf.setFont('helvetica', size >= 16 ? 'bold' : 'normal');
      pdf.setFontSize(size);
      if (color) pdf.setTextColor(color[0], color[1], color[2]);
      else pdf.setTextColor(20, 22, 20);
      pdf.text(String(text), 42, y + (offset || 0));
      y += (offset || 0) + size + 8;
    };

    addLine('Informe de WasteLess Insight', 20, 0, [24, 31, 27]);
    addLine(`Periodo: ${summary.range.label}`, 11, 0, [95, 102, 93]);
    y += 8;

    addLine(`Merma total: ${formatCompactNumber(summary.wasteKg, 'kg')}`, 12);
    addLine(`Coste total: ${formatCompactNumber(summary.wasteCost, 'EUR')}`, 12);
    addLine(`CO2 emitido: ${formatCompactNumber(summary.wasteCo2, 'kg')}`, 12);
    addLine(`Productos retirados: ${summary.retiredCount}`, 12);
    y += 6;

    addLine('Impacto evitado', 16, 0, [24, 31, 27]);
    addLine(`CO2: ${formatCompactNumber(summary.avoided.co2, 'kg')}`, 12);
    addLine(`Suelo: ${formatCompactNumber(summary.avoided.floor, 'm²')}`, 12);
    addLine(`Agua: ${formatCompactNumber(summary.avoided.water, 'L')}`, 12);
    addLine(`EUR: ${formatCompactNumber(summary.avoided.eur, 'EUR')}`, 12);
    y += 6;

    addLine('Merma por categoría', 16, 0, [24, 31, 27]);
    summary.byCategory.forEach(item => addLine(`${item.label}: ${item.value.toFixed(1)} kg`, 11));
    y += 6;

    addLine('Top 5 productos más desperdiciados', 16, 0, [24, 31, 27]);
    summary.topWaste.forEach((item, index) => addLine(`${index + 1}. ${item.name} (${item.category}) - ${item.kg.toFixed(1)} kg`, 11));

    pdf.save(`informe-wasteless-${isoDateOnly(new Date())}.pdf`);
  }

  function bindReportControls() {
    const desktopRoot = document.getElementById('reportWasteKgDesktop');
    const mobileRoot = document.getElementById('reportWasteKgMobile');
    if ((!desktopRoot && !mobileRoot) || reportState.initialized) return;
    reportState.initialized = true;
    updateReportFilterUi();

    document.querySelectorAll('[data-report-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        reportState.mode = btn.getAttribute('data-report-filter') || 'week';
        if (reportState.mode === 'custom' && (!reportState.startDate || !reportState.endDate)) {
          const now = new Date();
          reportState.startDate = isoDateOnly(startOfMonth(now));
          reportState.endDate = isoDateOnly(now);
        }
        renderReportsPage(reportState.cachedProducts);
      });
    });

    const syncAndRender = (field, value) => {
      reportState[field] = value;
      renderReportsPage(reportState.cachedProducts);
    };

    ['reportStartDateDesktop', 'reportStartDateMobile'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', () => syncAndRender('startDate', el.value));
    });
    ['reportEndDateDesktop', 'reportEndDateMobile'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', () => syncAndRender('endDate', el.value));
    });

    ['reportExportPdfDesktop', 'reportExportPdfMobile'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', exportReportPdf);
    });
  }

  function splitProductsByResolution(products) {
    const active = [];
    const retired = [];
    const sold = [];

    products.forEach(product => {
      const resolution = String(product.resolution_status || 'active').toLowerCase();
      if (resolution === 'retired') {
        retired.push(product);
      } else if (resolution === 'sold') {
        sold.push(product);
      } else {
        active.push(product);
      }
    });

    return { active, retired, sold };
  }

  function renderAlertBadge(alertCount) {
    const iconTargets = document.querySelectorAll('a[href="alertas.html"] .home-nav-icon, a[href="alertas.html"] .mob-nav-icon');
    if (!iconTargets.length) return;

    iconTargets.forEach(icon => {
      const existing = icon.querySelector('.nav-alert-badge');
      if (existing) existing.remove();

      if (alertCount > 0) {
        const badge = document.createElement('span');
        badge.className = 'nav-alert-badge';
        badge.textContent = alertCount > 99 ? '99+' : String(alertCount);
        badge.setAttribute('aria-label', `${alertCount} alertas activas`);
        icon.appendChild(badge);
      }
    });
  }

  const inventoryState = {
    products: [],
    filter: 'all',
    query: '',
    selectedCategory: ''
  };

  const summaryState = {
    selectedCategory: ''
  };

  const reportState = {
    mode: 'week',
    startDate: '',
    endDate: '',
    initialized: false,
    cachedProducts: [],
    lastSummary: null
  };

  const alertsState = {
    historyFilter: 'all',
    historyItems: []
  };

  const mobileRegisterState = {
    step: 1,
    barcode: '',
    name: '',
    category: '',
    expiryDate: '',
    quantity: 12,
    unit: 'ud',
    scannerActive: false,
    expiryCameraActive: false,
    scannerReady: false,
    lastDetectedCode: '',
    lastDetectedAt: 0,
    expiryAutoScanEnabled: false,
    ocrBusy: false
  };

  let barcodeDetectedHandler = null;
  let expiryVideoStream = null;
  let expiryOcrTimer = null;
  let bodyScrollLockY = 0;

  let summaryChartInstance = null;
  const reportChartInstances = {};
  const reportPalette = {
    green: '#22a06b',
    greenLight: '#8ecf9f',
    amber: '#d3a442',
    red: '#c64b43'
  };

  const CATEGORY_IMPACT_FACTORS = {
    lacteos:   { co2: 0.21, water: 62, eur: 0.45 },
    carnes:    { co2: 1.2,  water: 240, eur: 1.8 },
    pescado:   { co2: 0.8,  water: 150, eur: 1.4 },
    frutas:    { co2: 0.08, water: 38, eur: 0.32 },
    verduras:  { co2: 0.06, water: 28, eur: 0.27 },
    panaderia: { co2: 0.12, water: 24, eur: 0.35 },
    bebidas:   { co2: 0.1,  water: 21, eur: 0.38 },
    conservas: { co2: 0.17, water: 32, eur: 0.52 },
    congelados:{ co2: 0.3,  water: 54, eur: 0.65 },
    otros:     { co2: 0.15, water: 30, eur: 0.4 }
  };

  const CATEGORY_UNIT_KG = {
    lacteos: 0.125,
    carnes: 0.2,
    pescado: 0.18,
    frutas: 0.15,
    verduras: 0.12,
    panaderia: 0.07,
    bebidas: 0.33,
    conservas: 0.32,
    congelados: 0.25,
    otros: 0.15
  };

  function normalizeText(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function colorByDays(days) {
    if (days <= 1) return '#c64b43';
    if (days <= 3) return '#d9903d';
    if (days <= 7) return '#d4ab2b';
    return '#4f8d54';
  }

  function recommendationByDays(days) {
    if (days <= 1) return 'Descuento 40%';
    if (days <= 3) return 'Descuento 30%';
    return 'Revisar rotacion';
  }

  function formatDateEs(isoDate) {
    if (!isoDate) return '-';
    const d = new Date(isoDate);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('es-ES');
  }

  function getImpactFactors(category) {
    const key = normalizeText(category || '');
    if (key.includes('lacte')) return CATEGORY_IMPACT_FACTORS.lacteos;
    if (key.includes('carn')) return CATEGORY_IMPACT_FACTORS.carnes;
    if (key.includes('pesc')) return CATEGORY_IMPACT_FACTORS.pescado;
    if (key.includes('frut')) return CATEGORY_IMPACT_FACTORS.frutas;
    if (key.includes('verd') || key.includes('hort')) return CATEGORY_IMPACT_FACTORS.verduras;
    if (key.includes('pan') || key.includes('boll')) return CATEGORY_IMPACT_FACTORS.panaderia;
    if (key.includes('bebid')) return CATEGORY_IMPACT_FACTORS.bebidas;
    if (key.includes('conserv')) return CATEGORY_IMPACT_FACTORS.conservas;
    if (key.includes('congel')) return CATEGORY_IMPACT_FACTORS.congelados;
    return CATEGORY_IMPACT_FACTORS.otros;
  }

  function productImpact(productOrQuantity, explicitCategory) {
    const product = typeof productOrQuantity === 'object' && productOrQuantity !== null
      ? productOrQuantity
      : { quantity: productOrQuantity, category: explicitCategory };

    const q = Math.max(0, Number(product.quantity || 0));
    const factors = getImpactFactors(product.category);
    const co2 = q * factors.co2;
    const water = Math.round(q * factors.water);
    const eur = q * factors.eur;
    const km = co2 / 0.21;
    const showers = Math.round(water / 1.85);
    const floor = water / 283;
    return {
      co2: Number(co2.toFixed(2)),
      water,
      eur: Number(eur.toFixed(2)),
      km: Number(km.toFixed(1)),
      showers,
      floor: Number(floor.toFixed(1))
    };
  }

  async function autoResolveExpiredProducts(allProducts) {
    const expiredActive = allProducts.filter(p => {
      const resolution = String(p.resolution_status || 'active').toLowerCase();
      return resolution === 'active' && Number(p.days_remaining || 0) < 0;
    });

    if (!expiredActive.length) return 0;

    const userId = getCurrentUserId();
    if (!userId) return 0;

    const results = await Promise.allSettled(
      expiredActive.map(p =>
        fetch(`${API_BASE}/products/${p.id}/resolve`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'retired', user_id: userId })
        })
      )
    );

    return results.filter(r => r.status === 'fulfilled' && r.value && r.value.ok).length;
  }

  function getFilteredInventoryProducts() {
    const query = inventoryState.query.trim().toLowerCase();
    let data = [...inventoryState.products];

    if (inventoryState.filter === 'alert') {
      data = data.filter(p => p.status === 'urgente' || p.status === 'proximo' || Number(p.days_remaining || 0) < 0);
    }

    if (inventoryState.filter === 'category') {
      if (inventoryState.selectedCategory) {
        const selected = normalizeText(inventoryState.selectedCategory);
        data = data.filter(p => normalizeText(p.category) === selected);
      } else {
        data = data.sort((a, b) => String(a.category || '').localeCompare(String(b.category || ''), 'es'));
      }
    }

    if (inventoryState.filter === 'date') {
      data = data.sort((a, b) => Number(a.days_remaining || 0) - Number(b.days_remaining || 0));
    }

    if (query) {
      data = data.filter(p => {
        const name = String(p.name || '').toLowerCase();
        const category = String(p.category || '').toLowerCase();
        return name.includes(query) || category.includes(query);
      });
    }

    return data;
  }

  function setInventoryFilter(mode) {
    inventoryState.filter = mode;
    document.querySelectorAll('#invFiltersDesktop .filter, #invFiltersMobile .filter').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-filter') === mode);
    });

    const showCategory = mode === 'category';
    const desktopWrap = document.getElementById('invCategoryWrapDesktop');
    const mobileWrap = document.getElementById('invCategoryWrapMobile');
    if (desktopWrap) desktopWrap.hidden = !showCategory;
    if (mobileWrap) mobileWrap.hidden = !showCategory;

    if (!showCategory) {
      inventoryState.selectedCategory = '';
      const desktopSelect = document.getElementById('invCategoryDesktop');
      const mobileSelect = document.getElementById('invCategoryMobile');
      if (desktopSelect) desktopSelect.value = '';
      if (mobileSelect) mobileSelect.value = '';
    }

    renderInventoryPage();
  }

  function estimateKgFromProduct(product, qtyOverride) {
    const qty = Math.max(0, Number(qtyOverride != null ? qtyOverride : (product.resolved_quantity || product.quantity || 0)));
    const key = normalizeText(product.category || '');
    let kgPerUnit = CATEGORY_UNIT_KG.otros;
    if (key.includes('lacte')) kgPerUnit = CATEGORY_UNIT_KG.lacteos;
    else if (key.includes('carn')) kgPerUnit = CATEGORY_UNIT_KG.carnes;
    else if (key.includes('pesc')) kgPerUnit = CATEGORY_UNIT_KG.pescado;
    else if (key.includes('frut')) kgPerUnit = CATEGORY_UNIT_KG.frutas;
    else if (key.includes('verd') || key.includes('hort') || key.includes('tuberc')) kgPerUnit = CATEGORY_UNIT_KG.verduras;
    else if (key.includes('pan') || key.includes('boll')) kgPerUnit = CATEGORY_UNIT_KG.panaderia;
    else if (key.includes('bebid')) kgPerUnit = CATEGORY_UNIT_KG.bebidas;
    else if (key.includes('conserv')) kgPerUnit = CATEGORY_UNIT_KG.conservas;
    else if (key.includes('congel')) kgPerUnit = CATEGORY_UNIT_KG.congelados;
    return qty * kgPerUnit;
  }

  function renderSummaryTop(retiredProducts) {
    const summaryList = document.getElementById('summaryTopList');
    if (!summaryList) return;

    const byProduct = {};
    retiredProducts.forEach(p => {
      const name = String(p.name || 'Producto').trim() || 'Producto';
      byProduct[name] = (byProduct[name] || 0) + estimateKgFromProduct(p);
    });

    const top = Object.entries(byProduct)
      .map(([name, kg]) => ({ name, kg }))
      .sort((a, b) => b.kg - a.kg)
      .slice(0, 5);

    if (top.length === 0) {
      summaryList.innerHTML = '<li>Sin datos aún <span>0.0 kg</span></li>';
      return;
    }

    summaryList.innerHTML = top
      .map(item => `<li>${esc(item.name || 'Producto')} <span>${item.kg.toFixed(1)} kg</span></li>`)
      .join('');
  }

  function buildSummaryDataset(retiredProducts) {
    const byCategory = {};
    retiredProducts.forEach(p => {
      const category = String(p.category || 'Sin categoria').trim() || 'Sin categoria';
      if (category.toLowerCase() === 'test') return;
      if (!byCategory[category]) byCategory[category] = { category, kg: 0 };
      byCategory[category].kg += estimateKgFromProduct(p);
    });

    return Object.values(byCategory)
      .sort((a, b) => Number(b.kg || 0) - Number(a.kg || 0));
  }

  function toWholePercents(values) {
    const total = values.reduce((sum, v) => sum + Number(v || 0), 0);
    if (total <= 0) return values.map(() => 0);

    const raw = values.map(v => (Number(v || 0) / total) * 100);
    const base = raw.map(v => Math.floor(v));
    let remainder = 100 - base.reduce((sum, v) => sum + v, 0);

    const fractions = raw
      .map((v, idx) => ({ idx, frac: v - Math.floor(v) }))
      .sort((a, b) => b.frac - a.frac);

    for (let i = 0; i < fractions.length && remainder > 0; i += 1) {
      base[fractions[i].idx] += 1;
      remainder -= 1;
    }

    return base;
  }

  function renderSummaryChart(retiredProducts) {
    const container = document.getElementById('summaryChart');
    if (!container || typeof ApexCharts === 'undefined') return;

    const dataset = buildSummaryDataset(retiredProducts);
    const hint = document.getElementById('summaryChartHint');

    if (!dataset.length) {
      if (summaryChartInstance) {
        summaryChartInstance.destroy();
        summaryChartInstance = null;
      }
      container.innerHTML = '';
      if (hint) hint.textContent = 'Aún no hay merma registrada.';
      return;
    }

    const labels = dataset.map(d => d.category);
    const values = dataset.map(d => Number(d.kg || 0));
    const percents = toWholePercents(values);
    const colors = labels.map(label => {
      const active = !summaryState.selectedCategory || summaryState.selectedCategory === label;
      return active ? '#22a06b' : 'rgba(34,160,107,.25)';
    });

    if (summaryChartInstance) {
      summaryChartInstance.destroy();
      summaryChartInstance = null;
    }
    container.innerHTML = '';

    summaryChartInstance = new ApexCharts(container, {
      chart: {
        type: 'bar',
        height: 248,
        toolbar: { show: false },
        animations: { enabled: true, easing: 'easeout', speed: 360 },
        events: {
          dataPointMouseEnter: (_event, _chart, config) => {
            if (!hint) return;
            const i = config.dataPointIndex;
            if (i < 0) return;
            hint.textContent = `${labels[i]}: ${values[i].toFixed(1)} kg de merma (${percents[i] || 0}%)`;
          },
          dataPointMouseLeave: () => {
            if (!hint) return;
            hint.textContent = summaryState.selectedCategory
              ? `filtro activo: ${summaryState.selectedCategory}`
              : 'pasa el raton por una barra para ver el detalle.';
          },
          dataPointSelection: (_event, _chart, config) => {
            const i = config.dataPointIndex;
            if (i < 0) return;
            const category = labels[i];

            summaryState.selectedCategory = summaryState.selectedCategory === category ? '' : category;
            inventoryState.filter = summaryState.selectedCategory ? 'category' : 'all';
            inventoryState.selectedCategory = summaryState.selectedCategory;

            const desktopWrap = document.getElementById('invCategoryWrapDesktop');
            const mobileWrap = document.getElementById('invCategoryWrapMobile');
            const desktopSelect = document.getElementById('invCategoryDesktop');
            const mobileSelect = document.getElementById('invCategoryMobile');

            if (desktopWrap) desktopWrap.hidden = !summaryState.selectedCategory;
            if (mobileWrap) mobileWrap.hidden = !summaryState.selectedCategory;
            if (desktopSelect) desktopSelect.value = summaryState.selectedCategory;
            if (mobileSelect) mobileSelect.value = summaryState.selectedCategory;

            document.querySelectorAll('#invFiltersDesktop .filter, #invFiltersMobile .filter').forEach(btn => {
              const mode = btn.getAttribute('data-filter');
              btn.classList.toggle('active', summaryState.selectedCategory ? mode === 'category' : mode === 'all');
            });

            renderInventoryPage();
            renderSummaryChart(retiredProducts);
          }
        }
      },
      series: [{
        name: 'Merma',
        data: values
      }],
      colors,
      plotOptions: {
        bar: {
          distributed: true,
          borderRadius: 7,
          columnWidth: '78%'
        }
      },
      dataLabels: {
        enabled: true,
        formatter: (val) => `${Number(val || 0).toFixed(1)} kg`,
        style: { fontSize: '11px', fontWeight: 700, colors: ['#233025'] }
      },
      xaxis: {
        categories: labels,
        labels: {
          rotate: -22,
          trim: false,
          style: { colors: '#7a8270', fontSize: '11px' }
        },
        axisBorder: { show: false },
        axisTicks: { show: false }
      },
      yaxis: {
        min: 0,
        labels: {
          formatter: (val) => `${Number(val || 0).toFixed(0)} kg`,
          style: { colors: '#7a8270', fontSize: '11px' }
        }
      },
      grid: {
        borderColor: 'rgba(122,130,112,.18)',
        strokeDashArray: 3
      },
      legend: { show: false },
      tooltip: {
        y: {
          formatter: (_val, opts) => {
            const i = opts.dataPointIndex;
            return `${values[i].toFixed(1)} kg (${percents[i] || 0}%)`;
          }
        }
      }
    });

    summaryChartInstance.render();

    if (hint && !summaryState.selectedCategory) {
      hint.textContent = 'pasa el raton por una barra para ver el detalle.';
    }
  }

  function populateCategorySelectors(products) {
    const desktopSelect = document.getElementById('invCategoryDesktop');
    const mobileSelect = document.getElementById('invCategoryMobile');
    if (!desktopSelect && !mobileSelect) return;

    const unique = Array.from(
      new Set(products.map(p => String(p.category || '').trim()).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, 'es'));

    const options = ['<option value="">Todas las categorías</option>']
      .concat(unique.map(c => `<option value="${esc(c)}">${esc(c)}</option>`))
      .join('');

    if (desktopSelect) desktopSelect.innerHTML = options;
    if (mobileSelect) mobileSelect.innerHTML = options;

    if (inventoryState.selectedCategory && !unique.includes(inventoryState.selectedCategory)) {
      inventoryState.selectedCategory = '';
    }

    if (desktopSelect) desktopSelect.value = inventoryState.selectedCategory;
    if (mobileSelect) mobileSelect.value = inventoryState.selectedCategory;
  }

  function renderInventoryPage() {
    const desktopRows = document.getElementById('invRowsDesktop');
    const mobileRows = document.getElementById('invRowsMobile');
    const homePreview = document.getElementById('inventoryListDesktop');
    if (!desktopRows && !mobileRows && !homePreview) return;

    const rows = getFilteredInventoryProducts();

    if (homePreview && !desktopRows && !mobileRows) {
      renderList('inventoryListDesktop', rows.slice(0, 8), true);
      return;
    }

    const desktopHtml = rows.length
      ? rows.map(p => {
        const days = Number(p.days_remaining || 0);
        return `
          <article class="inv-row" data-id="${p.id}">
            <span class="inv-color" style="background:${colorByDays(days)}"></span>
            <div class="inv-product-main">
              ${productThumbMarkup(p, 'inv-thumb')}
              <div>
                <p class="inv-product-name">${esc(p.name || 'Producto')}</p>
                <p class="inv-product-cat">${esc(p.category || 'Sin categoria')}</p>
                <p class="inv-product-cat">${esc(formatTraceText(p))}</p>
              </div>
            </div>
            <p class="inv-stock">${Number(p.quantity || 0)}</p>
            <p class="inv-expiry" style="color:${colorByDays(days)}">${formatDays(days)}</p>
            ${days <= 7
              ? `<button type="button" class="inv-reco inv-reco-btn" data-action="offer" data-id="${p.id}">${esc(suggestOffers(p)[0])}</button>`
              : `<p class="inv-reco">${recommendationByDays(days)}</p>`
            }
            <div class="inv-actions">
              <button type="button" class="inv-btn" data-action="sold" data-id="${p.id}" data-name="${esc(p.name || '')}">Vendido</button>
              <button type="button" class="inv-btn" data-action="retired" data-id="${p.id}" data-name="${esc(p.name || '')}">Retirado</button>
              <button type="button" class="inv-icon-btn" data-action="edit" data-id="${p.id}" aria-label="Editar producto">✎</button>
              <button type="button" class="inv-icon-btn" data-action="delete" data-id="${p.id}" data-name="${esc(p.name || '')}" aria-label="Eliminar producto">🗑</button>
            </div>
          </article>
        `;
      }).join('')
      : `
        <article class="inv-row">
          <span class="inv-color"></span>
          <div><p class="inv-product-name">Sin resultados</p><p class="inv-product-cat">Ajusta filtros o búsqueda</p></div>
          <p class="inv-stock">0</p>
          <p class="inv-expiry">-</p>
          <p class="inv-reco">-</p>
          <div class="inv-actions"></div>
        </article>
      `;

    const mobileHtml = rows.length
      ? rows.map(p => {
        const days = Number(p.days_remaining || 0);
        return `
          <article class="inv-mobile-row" data-id="${p.id}">
            <span class="inv-color" style="background:${colorByDays(days)}"></span>
            <div class="inv-product-main">
              ${productThumbMarkup(p, 'inv-thumb')}
              <div>
                <p class="inv-product-name">${esc(p.name || 'Producto')}</p>
                <p class="inv-product-cat">${esc(p.category || 'Sin categoria')}</p>
                <p class="inv-product-cat">${esc(formatTraceText(p))}</p>
              </div>
            </div>
            <p class="inv-mobile-stock">${Number(p.quantity || 0)} unidades</p>
            <p class="inv-mobile-days" style="color:${colorByDays(days)}">${formatDays(days)}</p>
          </article>
        `;
      }).join('')
      : `
        <article class="inv-mobile-row">
          <span class="inv-color"></span>
          <div><p class="inv-product-name">Sin resultados</p><p class="inv-product-cat">Ajusta filtros o búsqueda</p></div>
          <p class="inv-mobile-stock">0 unidades</p>
          <p class="inv-mobile-days">-</p>
        </article>
      `;

    if (desktopRows) desktopRows.innerHTML = desktopHtml;
    if (mobileRows) mobileRows.innerHTML = mobileHtml;

    document.querySelectorAll('.inv-actions button[data-action], .inv-reco-btn[data-action]').forEach(btn => {
      btn.addEventListener('click', async e => {
        e.stopPropagation();
        const action = btn.getAttribute('data-action');
        const id = btn.getAttribute('data-id');
        const name = btn.getAttribute('data-name') || 'este producto';

        if (action === 'edit') {
          const product = inventoryState.products.find(p => Number(p.id) === Number(id));
          if (product) openEditModal(product, inventoryState.products, () => loadHomeData());
          return;
        }

        if (action === 'offer') {
          const product = inventoryState.products.find(p => Number(p.id) === Number(id));
          if (product) {
            currentDetailProduct = product;
            openOffer();
          }
          return;
        }

        if (action === 'delete') {
          const ok = await showConfirm({
            title: 'Eliminar producto',
            message: `¿Seguro que quieres eliminar "${name}"? Esta acción no se puede deshacer.`,
            confirmLabel: 'Sí, eliminar',
            confirmClass: 'danger'
          });
          if (!ok) return;
          try {
            const userId = getCurrentUserId();
            if (!userId) { alert('Usuario no identificado'); return; }
            const res = await fetch(`${API_BASE}/products/${id}?user_id=${userId}`, { method: 'DELETE' });
            if (!res.ok) throw new Error();
            await loadHomeData();
          } catch { alert('Error al eliminar producto.'); }
          return;
        }

        if (action === 'sold' || action === 'retired') {
          const label = action === 'sold' ? 'vendido' : 'retirado';
          const ok = await showConfirm({
            title: `Marcar como ${label}`,
            message: `"${name}" se contabilizará como ${action === 'sold' ? 'residuo evitado' : 'desperdicio'} en las métricas.`,
            confirmLabel: `Marcar ${label}`,
            confirmClass: action === 'sold' ? 'sold' : 'danger'
          });
          if (!ok) return;
          try {
            const userId = getCurrentUserId();
            if (!userId) { alert('Usuario no identificado'); return; }
            const res = await fetch(`${API_BASE}/products/${id}/resolve`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action, user_id: userId })
            });
            if (!res.ok) throw new Error();
            await loadHomeData();
          } catch { alert(`Error al marcar producto como ${label}.`); }
        }
      });
    });

    document.querySelectorAll('.inv-row[data-id], .inv-mobile-row[data-id]').forEach(row => {
      row.addEventListener('click', () => {
        const id = row.getAttribute('data-id');
        if (id) window.location.href = `producto.html?id=${encodeURIComponent(id)}`;
      });
    });

    bindOfferModal();
  }

  // ayudas del modal de oferta
  const offerStorageKey = id => `product_offer_${id}`;

  const loadSavedOffer = id => {
    try {
      const raw = localStorage.getItem(offerStorageKey(id));
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  };

  const saveOffer = (id, offerPayload) => {
    try {
      localStorage.setItem(offerStorageKey(id), JSON.stringify(offerPayload));
      return true;
    } catch (_) {
      return false;
    }
  };

  const suggestOffers = productItem => {
    const daysToExpire = Number(productItem.days_remaining || 0);
    const categoryKey = normalizeText(productItem.category || '');

    let suggestions;
    if (daysToExpire <= 1) suggestions = ['30% de descuento', '3x2', '2a unidad al 50%'];
    else if (daysToExpire <= 3) suggestions = ['20% de descuento', '3x2', '2a unidad al 40%'];
    else suggestions = ['3x2', '20% de descuento', '2a unidad al 30%'];

    if ((categoryKey.includes('frut') || categoryKey.includes('verd') || categoryKey.includes('hort')) && daysToExpire <= 2) {
      suggestions = ['30% de descuento', '2a unidad al 50%', '3x2'];
    }

    if ((categoryKey.includes('lacte') || categoryKey.includes('carn') || categoryKey.includes('pesc')) && daysToExpire <= 2) {
      suggestions = ['3x2', '30% de descuento', '2a unidad al 50%'];
    }

    return Array.from(new Set(suggestions)).slice(0, 3);
  };

  const renderOfferOptions = (options, selected) => {
    const wrap = document.getElementById('pdOfferOptions');
    const presetInput = document.getElementById('pdOfferPreset');
    if (!wrap || !presetInput) return;

    presetInput.value = selected || '';
    wrap.innerHTML = options.map(option => `
      <button type="button" class="pd-offer-option${selected === option ? ' active' : ''}" data-offer-value="${esc(option)}">${esc(option)}</button>
    `).join('');

    wrap.querySelectorAll('.pd-offer-option').forEach(btn => {
      btn.addEventListener('click', () => {
        const value = btn.getAttribute('data-offer-value') || '';
        presetInput.value = value;
        wrap.querySelectorAll('.pd-offer-option').forEach(b => b.classList.toggle('active', b === btn));
      });
    });
  };

  const openOffer = () => {
    if (!currentDetailProduct) return;
    const modal = document.getElementById('pdOfferModal');
    const info = document.getElementById('pdOfferSuggestionText');
    const customInput = document.getElementById('pdOfferCustom');
    if (!modal || !info || !customInput) return;

    const suggestions = suggestOffers(currentDetailProduct);
    const saved = loadSavedOffer(currentDetailProduct.id);
    const selectedPreset = suggestions.includes(saved?.preset) ? saved.preset : suggestions[0];

    info.textContent = `Se recomienda aplicar: ${selectedPreset}.`;
    customInput.value = saved?.custom || '';
    renderOfferOptions(suggestions, selectedPreset);
    modal.hidden = false;
  };

  const closeOffer = () => {
    const modal = document.getElementById('pdOfferModal');
    if (modal) modal.hidden = true;
  };

  function bindOfferModal() {
    document.querySelectorAll('[data-close-pd-offer]').forEach(btn => {
      btn.onclick = closeOffer;
    });

    const offerForm = document.getElementById('pdOfferForm');
    if (offerForm && !offerForm.dataset.bound) {
      offerForm.dataset.bound = 'true';
      offerForm.addEventListener('submit', evt => {
        evt.preventDefault();
        if (!currentDetailProduct) return;

        const presetValue = (document.getElementById('pdOfferPreset')?.value || '').trim();
        const customValue = (document.getElementById('pdOfferCustom')?.value || '').trim();
        const finalOffer = customValue || presetValue;
        if (!finalOffer) {
          alert('Selecciona una sugerencia o escribe una oferta personalizada.');
          return;
        }

        const payload = {
          product_id: currentDetailProduct.id,
          product_name: currentDetailProduct.name,
          preset: presetValue,
          custom: customValue,
          final_offer: finalOffer,
          created_at: new Date().toISOString()
        };

        const ok = saveOffer(currentDetailProduct.id, payload);
        closeOffer();
        if (!ok) {
          alert('No se pudo guardar la oferta en este navegador.');
          return;
        }

        loadHomeData().catch(() => {});

        alert(`Oferta guardada: ${finalOffer}`);
      });
    }
  }

  function openEditModal(product, allProducts, onSuccess) {
    const modal = document.getElementById('pdEditModal');
    const editName = document.getElementById('pdEditName');
    const editCategory = document.getElementById('pdEditCategory');
    const editQuantity = document.getElementById('pdEditQuantity');
    const editExpiry = document.getElementById('pdEditExpiry');
    if (!modal || !editName || !editCategory || !editQuantity || !editExpiry) return;

    const categoryValues = Array.from(new Set(allProducts.map(p => String(p.category || '').trim()).filter(Boolean)))
      .sort((a, b) => a.localeCompare(b, 'es'));
    editCategory.innerHTML = ['<option value="">Selecciona categoría</option>']
      .concat(categoryValues.map(c => `<option value="${esc(c)}">${esc(c)}</option>`))
      .join('');

    modal.hidden = false;

    const closeEdit = () => { modal.hidden = true; };

    const form = document.getElementById('pdEditForm');
    if (form) {
      const newForm = form.cloneNode(true);
      form.parentNode.replaceChild(newForm, form);

      // cargar el select y valores del formulario
      const newCategory = document.getElementById('pdEditCategory');
      newCategory.innerHTML = ['<option value="">Selecciona categoría</option>']
        .concat(categoryValues.map(c => `<option value="${esc(c)}">${esc(c)}</option>`))
        .join('');

      document.getElementById('pdEditName').value = product.name || '';
      newCategory.value = product.category || '';
      document.getElementById('pdEditQuantity').value = Number(product.quantity || 0);
      document.getElementById('pdEditExpiry').value = String(product.expiry_date || '').slice(0, 10);
      const editImageUrlInput = document.getElementById('pdEditImageUrl');
      if (editImageUrlInput) editImageUrlInput.value = String(product.image_url || '');

      document.querySelectorAll('[data-close-pd-edit]').forEach(btn => { btn.onclick = closeEdit; });

      newForm.addEventListener('submit', async evt => {
        evt.preventDefault();
        const payload = {
          name: document.getElementById('pdEditName').value.trim(),
          category: document.getElementById('pdEditCategory').value.trim(),
          quantity: parseInt(document.getElementById('pdEditQuantity').value, 10) || 0,
          expiry_date: document.getElementById('pdEditExpiry').value,
          image_url: normalizeProductImage(document.getElementById('pdEditImageUrl')?.value || '')
        };
        const fileInput = document.getElementById('pdEditImageFile');
        const imageFile = fileInput && fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;
        if (imageFile) {
          payload.image_url = await fileToDataUrl(imageFile);
        }
        if (!payload.name || !payload.category || !payload.expiry_date) {
          alert('Completa todos los campos obligatorios.');
          return;
        }
        try {
          const userId = getCurrentUserId();
          if (!userId) { alert('Usuario no identificado'); return; }
          const res = await fetch(`${API_BASE}/products/${product.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...payload, user_id: userId })
          });
          if (!res.ok) throw new Error('No se pudo guardar el producto.');
          closeEdit();
          if (typeof onSuccess === 'function') await onSuccess();
        } catch (err) {
          alert(err.message || 'Error al editar producto.');
        }
      });
    }
  }

  function renderCategoryTrend(product, products) {
    const desktopEl = document.getElementById('pdCategoryTrendDesktop');
    const mobileEl = document.getElementById('pdCategoryTrendMobile');
    if (!desktopEl && !mobileEl) return;

    const category = String(product.category || '').trim();
    if (!category) return;

    const sameCategory = products.filter(p => String(p.category || '').trim() === category);
    const atRisk = sameCategory.filter(p => Number(p.days_remaining || 0) <= 7);

    let msg = '';
    if (sameCategory.length > 0) {
      const pct = Math.round((atRisk.length / sameCategory.length) * 100);
      if (pct === 0) {
        msg = `Todos los productos de ${category} están en buen estado.`;
      } else if (pct <= 25) {
        msg = `El ${pct}% de los productos de ${category} están próximos a caducar. La categoría muestra una tendencia estable.`;
      } else if (pct <= 50) {
        msg = `El ${pct}% de los productos de ${category} presentan alertas activas. Considera ajustar las cantidades de pedido.`;
      } else {
        msg = `El ${pct}% de los productos de ${category} están en riesgo. Revisa la frecuencia de pedido o reduce el stock de esta categoría.`;
      }
    }

    if (desktopEl) desktopEl.textContent = msg;
    if (mobileEl) mobileEl.textContent = msg;
  }

  async function loadProductDetail() {
    const detailDesktopName = document.getElementById('detailProductNameDesktop');
    const detailMobileName = document.getElementById('detailProductNameMobile');
    if (!detailDesktopName && !detailMobileName) return;

    const params = new URLSearchParams(window.location.search);
    const productId = Number(params.get('id'));
    if (!productId) {
      if (detailDesktopName) detailDesktopName.textContent = 'Producto no encontrado';
      if (detailMobileName) detailMobileName.textContent = 'Producto no encontrado';
      return;
    }

    try {
      const userId = getCurrentUserId();
      if (!userId) { window.location.href = 'login.html'; return; }
      const response = await fetch(`${API_BASE}/products?user_id=${userId}`);
      if (!response.ok) throw new Error('No se pudieron cargar productos.');
      const products = await response.json();
      const product = products.find(p => Number(p.id) === productId);

      if (!product) {
        if (detailDesktopName) detailDesktopName.textContent = 'Producto no encontrado';
        if (detailMobileName) detailMobileName.textContent = 'Producto no encontrado';
        return;
      }

      currentDetailProduct = product;

      const impact = productImpact(product);

      const registeredBy = (() => {
        const actor = String(product.created_by_name || '').trim() || 'Administrador';
        if (!product.created_at) return actor;
        const d = new Date(product.created_at);
        if (Number.isNaN(d.getTime())) return actor;
        return `${actor} · ${d.toLocaleDateString('es-ES')}`;
      })();

      const set = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
      };

      set('detailProductNameDesktop', product.name || 'Producto');
      set('detailProductNameMobile', product.name || 'Producto');
      set('pdCategoryDesktop', product.category || '-');
      set('pdCategoryMobile', product.category || '-');
      set('pdQuantityDesktop', `${Number(product.quantity || 0)} unidades`);
      set('pdQuantityMobile', `${Number(product.quantity || 0)} unidades`);
      set('pdExpiryDesktop', formatDateEs(product.expiry_date));
      set('pdExpiryMobile', formatDateEs(product.expiry_date));
      const days = Number(product.days_remaining || 0);
      const expiryColor = colorByDays(days);
      const expiryElDesktop = document.getElementById('pdExpiryDesktop');
      const expiryElMobile = document.getElementById('pdExpiryMobile');
      if (expiryElDesktop) expiryElDesktop.style.color = expiryColor;
      if (expiryElMobile) expiryElMobile.style.color = expiryColor;
      set('pdRegisteredDesktop', registeredBy);
      set('pdRegisteredMobile', registeredBy);

      const pdDesktopImage = document.getElementById('pdImageDesktop');
      const pdMobileImage = document.getElementById('pdImageMobile');
      const productImage = getProductImage(product);
      [pdDesktopImage, pdMobileImage].forEach(imageEl => {
        if (!imageEl) return;
        if (productImage) {
          imageEl.src = productImage;
          imageEl.style.display = 'block';
        } else {
          imageEl.removeAttribute('src');
          imageEl.style.display = 'none';
        }
      });

      const warningDesktop = document.getElementById('pdExpiryWarningDesktop');
      const warningMobile = document.getElementById('pdExpiryWarningMobile');
      const warningDesktopText = warningDesktop ? warningDesktop.querySelector('.pd-warning-text') : null;
      const warningMobileText = warningMobile ? warningMobile.querySelector('.pd-warning-text') : null;
      const warningText = days === 0 ? 'Proximo a caducar (hoy)' : `Proximo a caducar (${days} dias)`;
      const shouldWarn = days >= 0 && days <= 7;
      if (warningDesktop) {
        warningDesktop.hidden = !shouldWarn;
        if (warningDesktopText) warningDesktopText.textContent = warningText;
      }
      if (warningMobile) {
        warningMobile.hidden = !shouldWarn;
        if (warningMobileText) warningMobileText.textContent = warningText;
      }

      set('pdCo2Desktop', String(impact.co2));
      set('pdWaterDesktop', String(impact.water));
      set('pdEurDesktop', String(impact.eur));
      set('pdKmDesktop', String(impact.km));
      set('pdShowersDesktop', String(impact.showers));
      set('pdFloorDesktop', String(impact.floor));

      set('pdCo2Mobile', String(impact.co2));
      set('pdWaterMobile', String(impact.water));
      set('pdEurMobile', String(impact.eur));
      set('pdEquivalentMobile', `Equivalente a ${impact.km} km en coche`);

      const alerts = products.filter(p => p.status === 'urgente' || p.status === 'proximo').length;
      renderAlertBadge(alerts);
      renderCategoryTrend(product, products);

      const openEdit = () => {
        if (!currentDetailProduct) return;
        openEditModal(currentDetailProduct, products, loadProductDetail);
      };

      const closeEdit = () => {
        const modal = document.getElementById('pdEditModal');
        if (modal) modal.hidden = true;
      };

      const onDelete = async () => {
        if (!currentDetailProduct) return;
        const ok = await showConfirm({
          title: 'Eliminar producto',
          message: `¿Seguro que quieres eliminar "${currentDetailProduct.name}"? Esta acción no se puede deshacer.`,
          confirmLabel: 'Sí, eliminar',
          confirmClass: 'danger'
        });
        if (!ok) return;
        try {
          const userId = getCurrentUserId();
          if (!userId) { alert('Usuario no identificado'); return; }
          const res = await fetch(`${API_BASE}/products/${currentDetailProduct.id}?user_id=${userId}`, { method: 'DELETE' });
          if (!res.ok) throw new Error('No se pudo eliminar el producto.');
          window.location.href = 'inventario.html';
        } catch (err) {
          alert(err.message || 'Error al eliminar producto.');
        }
      };

      const onRetired = async () => {
        if (!currentDetailProduct) return;
        const ok = await showConfirm({
          title: 'Marcar como retirado',
          message: `"${currentDetailProduct.name}" se contabilizará como desperdicio en las métricas.`,
          confirmLabel: 'Marcar retirado',
          confirmClass: 'danger'
        });
        if (!ok) return;
        try {
          const userId = getCurrentUserId();
          if (!userId) { alert('Usuario no identificado'); return; }
          const res = await fetch(`${API_BASE}/products/${currentDetailProduct.id}/resolve`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'retired', user_id: userId })
          });
          if (!res.ok) throw new Error('No se pudo marcar como retirado.');
          window.location.href = 'inventario.html';
        } catch (err) {
          alert(err.message || 'Error al actualizar producto.');
        }
      };

      const onSold = async () => {
        if (!currentDetailProduct) return;
        const ok = await showConfirm({
          title: 'Marcar como vendido',
          message: `"${currentDetailProduct.name}" se contabilizará como residuo evitado en las métricas.`,
          confirmLabel: 'Marcar vendido',
          confirmClass: 'sold'
        });
        if (!ok) return;
        try {
          const userId = getCurrentUserId();
          if (!userId) { alert('Usuario no identificado'); return; }
          const res = await fetch(`${API_BASE}/products/${currentDetailProduct.id}/resolve`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'sold', user_id: userId })
          });
          if (!res.ok) throw new Error('No se pudo marcar como vendido.');
          window.location.href = 'inventario.html';
        } catch (err) {
          alert(err.message || 'Error al actualizar producto.');
        }
      };

      bindOfferModal();

      document.querySelectorAll('[data-close-warning]').forEach(btn => {
        btn.onclick = () => {
          const scope = btn.getAttribute('data-close-warning');
          if (scope === 'desktop' && warningDesktop) warningDesktop.hidden = true;
          if (scope === 'mobile' && warningMobile) warningMobile.hidden = true;
        };
      });

      const pdEditDesktop = document.getElementById('pdEditDesktop');
      const pdEditMobile = document.getElementById('pdEditMobile');
      const pdDeleteDesktop = document.getElementById('pdDeleteDesktop');
      const pdDeleteMobile = document.getElementById('pdDeleteMobile');
      const pdRetiredDesktop = document.getElementById('pdRetiredDesktop');
      const pdRetiredMobile = document.getElementById('pdRetiredMobile');
      const pdSoldDesktop = document.getElementById('pdSoldDesktop');
      const pdSoldMobile = document.getElementById('pdSoldMobile');
      const pdOfferDesktop = document.getElementById('pdOfferDesktop');
      const pdOfferMobile = document.getElementById('pdOfferMobile');

      if (pdEditDesktop) pdEditDesktop.onclick = openEdit;
      if (pdEditMobile) pdEditMobile.onclick = openEdit;
      if (pdDeleteDesktop) pdDeleteDesktop.onclick = onDelete;
      if (pdDeleteMobile) pdDeleteMobile.onclick = onDelete;
      if (pdRetiredDesktop) pdRetiredDesktop.onclick = onRetired;
      if (pdRetiredMobile) pdRetiredMobile.onclick = onRetired;
      if (pdSoldDesktop) pdSoldDesktop.onclick = onSold;
      if (pdSoldMobile) pdSoldMobile.onclick = onSold;
      if (pdOfferDesktop) pdOfferDesktop.onclick = openOffer;
      if (pdOfferMobile) pdOfferMobile.onclick = openOffer;
    } catch (error) {
      console.error(error);
      if (detailDesktopName) detailDesktopName.textContent = 'Error al cargar producto';
      if (detailMobileName) detailMobileName.textContent = 'Error al cargar producto';
    }
  }

  function openInvAddModal() {
    const modal = document.getElementById('invAddModal');
    if (!modal) return;
    const form = document.getElementById('invAddForm');
    if (form) form.reset();
    modal.hidden = false;
    const first = modal.querySelector('input:not([type="hidden"])');
    if (first) setTimeout(() => first.focus(), 50);
  }

  function closeInvAddModal() {
    const modal = document.getElementById('invAddModal');
    if (modal) modal.hidden = true;
  }

  function isMobileLayout() {
    return window.matchMedia('(max-width: 900px)').matches;
  }

  function getInvWizardElements() {
    return {
      modal: document.getElementById('invMobileWizard'),
      back: document.getElementById('invwBack'),
      startScan: document.getElementById('invwStartScan'),
      stopScan: document.getElementById('invwStopScan'),
      status: document.getElementById('invwScanStatus'),
      barcodePhotoBtn: document.getElementById('invwBarcodePhotoBtn'),
      barcodePhotoInput: document.getElementById('invwBarcodePhoto'),
      nameInput: document.getElementById('invwName'),
      categoryInput: document.getElementById('invwCategory'),
      manualEntry: document.getElementById('invwManualEntry'),
      toStep2: document.getElementById('invwToStep2'),
      expiryInput: document.getElementById('invwExpiry'),
      expiryViewport: document.getElementById('invwExpiryViewport'),
      expiryStatus: document.getElementById('invwExpiryStatus'),
      startExpiryScan: document.getElementById('invwStartExpiryScan'),
      stopExpiryScan: document.getElementById('invwStopExpiryScan'),
      captureExpiryBtn: document.getElementById('invwCaptureExpiryBtn'),
      photoBtn: document.getElementById('invwPhotoBtn'),
      photoInput: document.getElementById('invwLabelPhoto'),
      qtyMinus: document.getElementById('invwQtyMinus'),
      qtyPlus: document.getElementById('invwQtyPlus'),
      qtyValue: document.getElementById('invwQtyValue'),
      unitTabs: document.getElementById('invwUnitTabs'),
      toStep3: document.getElementById('invwToStep3'),
      summaryName: document.getElementById('invwSummaryName'),
      summaryCategory: document.getElementById('invwSummaryCategory'),
      summaryQuantity: document.getElementById('invwSummaryQuantity'),
      summaryExpiry: document.getElementById('invwSummaryExpiry'),
      generateAlert: document.getElementById('invwGenerateAlert'),
      confirmSave: document.getElementById('invwConfirmSave'),
      editBack: document.getElementById('invwEditBack'),
      viewport: document.getElementById('invBarcodeViewport')
    };
  }

  function setInvWizardStatus(message) {
    const statusEl = document.getElementById('invwScanStatus');
    if (statusEl) statusEl.textContent = message;
  }

  function setInvExpiryStatus(message) {
    const statusEl = document.getElementById('invwExpiryStatus');
    if (statusEl) statusEl.textContent = message;
  }

  function lockBodyScroll() {
    bodyScrollLockY = window.scrollY || window.pageYOffset || 0;
    document.documentElement.classList.add('modal-open');
    document.body.classList.add('modal-open');
    document.body.style.top = `-${bodyScrollLockY}px`;
  }

  function unlockBodyScroll() {
    document.documentElement.classList.remove('modal-open');
    document.body.classList.remove('modal-open');
    document.body.style.top = '';
    window.scrollTo(0, bodyScrollLockY);
  }

  function stopExpiryOcrLoop() {
    if (expiryOcrTimer) {
      clearTimeout(expiryOcrTimer);
      expiryOcrTimer = null;
    }
  }

  function scheduleExpiryOcrLoop(delay = 1600) {
    stopExpiryOcrLoop();
    if (!mobileRegisterState.expiryAutoScanEnabled || !mobileRegisterState.expiryCameraActive) return;
    expiryOcrTimer = setTimeout(() => {
      scanExpiryFromVideoFrame();
    }, delay);
  }

  function buildExpiryCropCanvas(video) {
    const sourceWidth = video.videoWidth || 1280;
    const sourceHeight = video.videoHeight || 720;
    const cropWidth = Math.round(sourceWidth * 0.72);
    const cropHeight = Math.round(sourceHeight * 0.26);
    const cropX = Math.round((sourceWidth - cropWidth) / 2);
    const cropY = Math.round((sourceHeight - cropHeight) * 0.52);

    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 300;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(video, cropX, cropY, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  async function recognizeExpiryDate(source, options = {}) {
    const { silent = false } = options;
    if (!window.Tesseract) {
      if (!silent) {
        alert('OCR no disponible. Introduce la fecha manualmente.');
      }
      return '';
    }
    if (mobileRegisterState.ocrBusy) return '';

    const { expiryInput } = getInvWizardElements();
    mobileRegisterState.ocrBusy = true;

    try {
      const result = await window.Tesseract.recognize(source, 'eng+spa');
      const text = result?.data?.text || '';
      const detectedDate = extractExpiryDateFromText(text);

      if (!detectedDate) {
        if (silent) {
          setInvExpiryStatus('Buscando fecha... acércala un poco más o cambia el ángulo.');
        } else {
          setInvExpiryStatus('No se detectó una fecha válida. Prueba otra captura o introduce la fecha manualmente.');
          alert('No se detectó una fecha válida. Puedes introducirla manualmente.');
        }
        return '';
      }

      mobileRegisterState.expiryDate = detectedDate;
      if (expiryInput) expiryInput.value = detectedDate;
      setInvExpiryStatus(`Fecha detectada: ${formatDateEs(detectedDate)}`);
      renderInvWizardStep();
      return detectedDate;
    } catch (_) {
      if (silent) {
        setInvExpiryStatus('Leyendo en directo... mantén estable la fecha dentro del recuadro.');
      } else {
        setInvExpiryStatus('Error al leer la imagen. Puedes intentarlo de nuevo.');
        alert('Error al procesar la imagen. Introduce la fecha manualmente.');
      }
      return '';
    } finally {
      mobileRegisterState.ocrBusy = false;
    }
  }

  function normalizeInvCategory(rawCategory, productData) {
    const collected = [];
    const pushToken = value => {
      const token = String(value || '').trim();
      if (!token) return;
      const cleaned = token
        .replace(/^es:/i, '')
        .replace(/^en:/i, '')
        .replace(/_/g, ' ')
        .replace(/-/g, ' ')
        .trim();
      if (cleaned) collected.push(cleaned);
    };

    pushToken(rawCategory);

    const product = productData && typeof productData === 'object' ? productData : null;
    if (product) {
      if (Array.isArray(product.categories_tags)) {
        product.categories_tags.forEach(pushToken);
      }
      [product.categories_es, product.categories, product.category].forEach(value => {
        const parts = String(value || '').split(',');
        parts.forEach(pushToken);
      });
    }

    const normalized = Array.from(new Set(collected.map(normalizeText).filter(Boolean)));
    const hasAny = list => normalized.some(token => list.some(key => token.includes(key)));

    if (hasAny(['pan', 'bread', 'bakery', 'toast', 'tostad', 'biscot', 'biscuit', 'galleta', 'cereal'])) return 'Panaderia';
    if (hasAny(['lacte', 'dairy', 'milk', 'cheese', 'yogurt', 'mantequilla', 'butter'])) return 'Lacteos';
    if (hasAny(['fish', 'pesc', 'seafood', 'atun', 'salmon', 'marisco'])) return 'Pescado';
    if (hasAny(['meat', 'carn', 'ham', 'sausage', 'pollo', 'beef', 'pork', 'turkey'])) return 'Carnes';
    if (hasAny(['frut', 'fruit'])) return 'Frutas';
    if (hasAny(['verdur', 'vegetable', 'hortal', 'legume', 'ensalada'])) return 'Verduras';
    if (hasAny(['drink', 'beverage', 'bebid', 'juice', 'zumo', 'water', 'agua', 'refresco', 'soda'])) return 'Bebidas';
    if (hasAny(['conserv', 'canned', 'encurt', 'pickle'])) return 'Conservas';
    if (hasAny(['frozen', 'congel'])) return 'Congelados';

    const firstUseful = collected.find(value => {
      const token = normalizeText(value);
      return token && !token.includes('alimentos y bebidas de origen vegetal') && !token.includes('plant based foods and beverages');
    });
    if (firstUseful) return firstUseful.charAt(0).toUpperCase() + firstUseful.slice(1).toLowerCase();

    return 'Otros';
  }

  function isoDateFromParts(day, month, year) {
    const dd = Number(day);
    const mm = Number(month);
    let yyyy = Number(year);
    if (!dd || !mm || !yyyy) return '';
    if (yyyy < 100) yyyy += 2000;
    const parsed = new Date(yyyy, mm - 1, dd);
    if (Number.isNaN(parsed.getTime())) return '';
    if (parsed.getFullYear() !== yyyy || (parsed.getMonth() + 1) !== mm || parsed.getDate() !== dd) return '';
    return parsed.toISOString().slice(0, 10);
  }

  function isoDateFromMonthYear(month, year) {
    const mm = Number(month);
    let yyyy = Number(year);
    if (!mm || !yyyy) return '';
    if (yyyy < 100) yyyy += 2000;
    const parsed = new Date(yyyy, mm, 0);
    if (Number.isNaN(parsed.getTime())) return '';
    if (parsed.getFullYear() !== yyyy || (parsed.getMonth() + 1) !== mm) return '';
    return parsed.toISOString().slice(0, 10);
  }

  function getMonthNumberFromName(rawMonth) {
    const token = normalizeText(String(rawMonth || ''));
    if (!token) return 0;

    const monthMap = {
      ene: 1,
      enero: 1,
      jan: 1,
      january: 1,
      feb: 2,
      febrero: 2,
      february: 2,
      mar: 3,
      marzo: 3,
      march: 3,
      abr: 4,
      abril: 4,
      apr: 4,
      april: 4,
      may: 5,
      mayo: 5,
      jun: 6,
      junio: 6,
      june: 6,
      jul: 7,
      julio: 7,
      july: 7,
      ago: 8,
      agosto: 8,
      aug: 8,
      august: 8,
      sep: 9,
      sept: 9,
      septiembre: 9,
      september: 9,
      set: 9,
      oct: 10,
      octubre: 10,
      october: 10,
      nov: 11,
      noviembre: 11,
      november: 11,
      dic: 12,
      diciembre: 12,
      dec: 12,
      december: 12
    };

    return monthMap[token] || 0;
  }

  function extractExpiryDateFromText(text) {
    const source = String(text || '').replace(/\s+/g, ' ');
    const normalized = source
      .replace(/[|]/g, '/')
      .replace(/[Oo]/g, '0')
      .replace(/[Il]/g, '1');

    const ddmmyyyy = source.match(/(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/);
    if (ddmmyyyy) {
      const iso = isoDateFromParts(ddmmyyyy[1], ddmmyyyy[2], ddmmyyyy[3]);
      if (iso) return iso;
    }

    const yyyymmdd = source.match(/(\d{4})[\/.\-](\d{1,2})[\/.\-](\d{1,2})/);
    if (yyyymmdd) {
      const iso = isoDateFromParts(yyyymmdd[3], yyyymmdd[2], yyyymmdd[1]);
      if (iso) return iso;
    }

    const ddMonthYyyy = normalized.match(/(\d{1,2})\s+([A-Za-zÀ-ÿ]{3,12})\s+(\d{2,4})/i);
    if (ddMonthYyyy) {
      const month = getMonthNumberFromName(ddMonthYyyy[2]);
      const iso = isoDateFromParts(ddMonthYyyy[1], month, ddMonthYyyy[3]);
      if (iso) return iso;
    }

    const monthDdYyyy = normalized.match(/([A-Za-zÀ-ÿ]{3,12})\s+(\d{1,2})\s*,?\s*(\d{2,4})/i);
    if (monthDdYyyy) {
      const month = getMonthNumberFromName(monthDdYyyy[1]);
      const iso = isoDateFromParts(monthDdYyyy[2], month, monthDdYyyy[3]);
      if (iso) return iso;
    }

    const monthYearNumeric = normalized.match(/(?:cad|cons|exp|fec|fecha|best|bb|use)?\s*:?[ ]*(\d{1,2})[\/.\-](\d{2,4})/i);
    if (monthYearNumeric) {
      const iso = isoDateFromMonthYear(monthYearNumeric[1], monthYearNumeric[2]);
      if (iso) return iso;
    }

    const monthYearText = normalized.match(/([A-Za-zÀ-ÿ]{3,12})\s+(\d{2,4})/i);
    if (monthYearText) {
      const month = getMonthNumberFromName(monthYearText[1]);
      const iso = isoDateFromMonthYear(month, monthYearText[2]);
      if (iso) return iso;
    }

    return '';
  }

  async function fetchOpenFoodFactsProduct(barcode) {
    const code = String(barcode || '').trim();
    if (!code) return null;
    const response = await fetch(`https://world.openfoodfacts.org/api/v0/product/${encodeURIComponent(code)}.json`);
    if (!response.ok) throw new Error('No se pudo consultar Open Food Facts.');
    const data = await response.json();
    if (!data || data.status !== 1 || !data.product) return null;

    const product = data.product;
    const name = String(product.product_name_es || product.product_name || '').trim();
    let category = '';
    const categoriesText = String(product.categories || product.categories_es || '').trim();
    if (categoriesText) {
      category = categoriesText.split(',')[0].trim();
    }
    if (!category && Array.isArray(product.categories_tags) && product.categories_tags.length) {
      category = String(product.categories_tags[0]).trim();
    }
    return {
      name,
      category: normalizeInvCategory(category, product)
    };
  }

  function renderInvWizardStep() {
    const { modal, qtyValue, nameInput, categoryInput, expiryInput, summaryName, summaryCategory, summaryQuantity, summaryExpiry } = getInvWizardElements();
    if (!modal) return;

    document.querySelectorAll('[data-step-panel]').forEach(panel => {
      const panelStep = Number(panel.getAttribute('data-step-panel'));
      panel.hidden = panelStep !== mobileRegisterState.step;
    });

    document.querySelectorAll('[data-step-index]').forEach(stepEl => {
      const stepIndex = Number(stepEl.getAttribute('data-step-index'));
      stepEl.classList.toggle('active', stepIndex === mobileRegisterState.step);
      stepEl.classList.toggle('done', stepIndex < mobileRegisterState.step);
    });

    document.querySelectorAll('[data-step-dot]').forEach(dot => {
      const index = Number(dot.getAttribute('data-step-dot'));
      dot.textContent = index < mobileRegisterState.step ? '✓' : String(index);
    });

    if (nameInput) nameInput.value = mobileRegisterState.name;
    if (categoryInput) categoryInput.value = mobileRegisterState.category;
    if (expiryInput) expiryInput.value = mobileRegisterState.expiryDate;
    if (qtyValue) qtyValue.textContent = String(mobileRegisterState.quantity);

    document.querySelectorAll('#invwUnitTabs .invw-unit').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-unit') === mobileRegisterState.unit);
    });

    if (summaryName) summaryName.textContent = mobileRegisterState.name || '-';
    if (summaryCategory) summaryCategory.textContent = mobileRegisterState.category || '-';
    if (summaryQuantity) summaryQuantity.textContent = `${mobileRegisterState.quantity} ${mobileRegisterState.unit}`;
    if (summaryExpiry) summaryExpiry.textContent = mobileRegisterState.expiryDate ? formatDateEs(mobileRegisterState.expiryDate) : '-';
  }

  function stopBarcodeScanner() {
    const { viewport } = getInvWizardElements();
    if (!mobileRegisterState.scannerActive || !window.Quagga) {
      if (viewport) viewport.textContent = 'Apunta al código de barras';
      return;
    }
    try {
      if (barcodeDetectedHandler) {
        window.Quagga.offDetected(barcodeDetectedHandler);
      }
      window.Quagga.stop();
    } catch (_) {}
    mobileRegisterState.scannerActive = false;
    if (viewport) viewport.textContent = 'Apunta al código de barras';
    setInvWizardStatus('Cámara detenida.');
  }

  async function processDetectedBarcode(barcode) {
    const now = Date.now();
    if (mobileRegisterState.lastDetectedCode === barcode && (now - mobileRegisterState.lastDetectedAt) < 1500) return;
    mobileRegisterState.lastDetectedCode = barcode;
    mobileRegisterState.lastDetectedAt = now;

    mobileRegisterState.barcode = barcode;
    setInvWizardStatus(`Código detectado: ${barcode}. Buscando producto...`);
    try {
      const found = await fetchOpenFoodFactsProduct(barcode);
      if (!found) {
        setInvWizardStatus('Código detectado, pero sin datos en Open Food Facts. Puedes completar manualmente.');
        return;
      }
      if (found.name) mobileRegisterState.name = found.name;
      if (found.category) mobileRegisterState.category = found.category;
      renderInvWizardStep();
      stopBarcodeScanner();
      setInvWizardStatus('Producto autocompletado. Revisa los datos y continúa.');
    } catch (_) {
      setInvWizardStatus('No se pudo consultar Open Food Facts. Puedes completar manualmente.');
    }
  }

  function isSecureCameraContext() {
    const host = window.location.hostname;
    return window.isSecureContext || host === 'localhost' || host === '127.0.0.1';
  }

  async function detectBarcodeFromPhoto(file) {
    if (!file) return;
    if (!window.Quagga) {
      setInvWizardStatus('Escaneo no disponible en este navegador.');
      return;
    }

    const { barcodePhotoBtn } = getInvWizardElements();
    if (barcodePhotoBtn) {
      barcodePhotoBtn.disabled = true;
      barcodePhotoBtn.textContent = 'Leyendo código...';
    }

    try {
      const imageUrl = URL.createObjectURL(file);
      const result = await new Promise(resolve => {
        window.Quagga.decodeSingle({
          src: imageUrl,
          numOfWorkers: 0,
          locate: true,
          decoder: {
            readers: ['ean_reader', 'ean_8_reader', 'upc_reader', 'upc_e_reader', 'code_128_reader']
          }
        }, decodeResult => resolve(decodeResult));
      });

      URL.revokeObjectURL(imageUrl);

      const code = String(result?.codeResult?.code || '').trim();
      if (!code) {
        setInvWizardStatus('No se pudo leer el código en la foto. Prueba con más luz o completa los datos manualmente.');
        return;
      }

      await processDetectedBarcode(code);
    } catch (_) {
      setInvWizardStatus('Error al analizar la foto del código.');
    } finally {
      if (barcodePhotoBtn) {
        barcodePhotoBtn.disabled = false;
        barcodePhotoBtn.textContent = 'Escanear desde foto';
      }
    }
  }

  function startBarcodeScanner() {
    const { viewport } = getInvWizardElements();
    if (!viewport) return;
    if (mobileRegisterState.scannerActive) return;

    if (!window.Quagga) {
      setInvWizardStatus('Escaneo no disponible en este navegador.');
      return;
    }

    if (!isSecureCameraContext()) {
      setInvWizardStatus('La cámara en directo requiere HTTPS o localhost. Usa "Escanear desde foto" o introduce los datos manualmente.');
      return;
    }

    setInvWizardStatus('Iniciando cámara...');
    viewport.textContent = '';
    window.Quagga.init({
      inputStream: {
        type: 'LiveStream',
        target: viewport,
        constraints: {
          facingMode: 'environment'
        }
      },
      decoder: {
        readers: ['ean_reader', 'ean_8_reader', 'upc_reader', 'upc_e_reader', 'code_128_reader']
      },
      locate: true
    }, err => {
      if (err) {
        setInvWizardStatus('No se pudo acceder a la cámara. Revisa permisos del navegador o usa "Escanear desde foto".');
        return;
      }
      try {
        window.Quagga.start();
        mobileRegisterState.scannerActive = true;
        mobileRegisterState.scannerReady = true;
        setInvWizardStatus('Escaneando... centra el código de barras.');
        barcodeDetectedHandler = result => {
          const code = String(result?.codeResult?.code || '').trim();
          if (code) processDetectedBarcode(code);
        };
        window.Quagga.onDetected(barcodeDetectedHandler);
      } catch (_) {
        setInvWizardStatus('No se pudo iniciar el escáner.');
      }
    });
  }

  async function detectExpiryFromPhoto(file) {
    if (!file) return;
    if (mobileRegisterState.ocrBusy) return;

    const { photoBtn } = getInvWizardElements();
    if (photoBtn) {
      photoBtn.disabled = true;
      photoBtn.textContent = 'Leyendo fecha...';
    }

    try {
      await recognizeExpiryDate(file, { silent: false });
    } finally {
      if (photoBtn) {
        photoBtn.disabled = false;
        photoBtn.textContent = 'Leer fecha desde foto';
      }
    }
  }

  async function scanExpiryFromVideoFrame(forceManualCapture = false) {
    const { expiryViewport, captureExpiryBtn } = getInvWizardElements();
    const video = expiryViewport ? expiryViewport.querySelector('video') : null;
    if (!video || video.readyState < 2) {
      if (!forceManualCapture) scheduleExpiryOcrLoop(900);
      return;
    }
    if (mobileRegisterState.ocrBusy) {
      if (!forceManualCapture) scheduleExpiryOcrLoop(900);
      return;
    }
    if (mobileRegisterState.expiryDate && !forceManualCapture) {
      stopExpiryOcrLoop();
      return;
    }

    if (forceManualCapture && captureExpiryBtn) {
      captureExpiryBtn.disabled = true;
      captureExpiryBtn.textContent = 'Leyendo fecha...';
    }

    try {
      const canvas = buildExpiryCropCanvas(video);
      if (!canvas) throw new Error('No se pudo preparar la lectura.');
      const detectedDate = await recognizeExpiryDate(canvas, { silent: !forceManualCapture });
      if (!detectedDate && !forceManualCapture) {
        scheduleExpiryOcrLoop(1800);
      }
    } catch (_) {
      if (forceManualCapture) {
        setInvExpiryStatus('Error al capturar la imagen. Inténtalo de nuevo.');
      } else {
        scheduleExpiryOcrLoop(1500);
      }
    } finally {
      if (forceManualCapture && captureExpiryBtn) {
        captureExpiryBtn.disabled = false;
        captureExpiryBtn.textContent = 'Capturar y leer fecha';
      }
    }
  }

  function stopExpiryCamera() {
    const { expiryViewport } = getInvWizardElements();
    stopExpiryOcrLoop();
    if (expiryVideoStream) {
      expiryVideoStream.getTracks().forEach(track => track.stop());
      expiryVideoStream = null;
    }
    mobileRegisterState.expiryCameraActive = false;
    if (expiryViewport) {
      expiryViewport.innerHTML = '';
      expiryViewport.textContent = 'Apunta a la fecha de caducidad';
      expiryViewport.classList.remove('invw-camera--ocr');
    }
    setInvExpiryStatus('Cámara detenida.');
  }

  async function startExpiryCamera() {
    const { expiryViewport } = getInvWizardElements();
    if (!expiryViewport || mobileRegisterState.expiryCameraActive) return;

    if (!isSecureCameraContext()) {
      setInvExpiryStatus('La cámara en directo requiere HTTPS o localhost. Usa "Leer fecha desde foto" o escribe la fecha manualmente.');
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setInvExpiryStatus('Tu navegador no soporta cámara en directo. Usa foto o entrada manual.');
      return;
    }

    try {
      setInvExpiryStatus('Iniciando cámara...');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' }
        },
        audio: false
      });

      expiryVideoStream = stream;
      expiryViewport.innerHTML = '';
      const video = document.createElement('video');
      video.setAttribute('playsinline', 'true');
      video.autoplay = true;
      video.muted = true;
      video.srcObject = stream;
      expiryViewport.appendChild(video);
      expiryViewport.classList.add('invw-camera--ocr');
      await video.play();

      mobileRegisterState.expiryCameraActive = true;
      mobileRegisterState.expiryAutoScanEnabled = true;
      setInvExpiryStatus('Cámara lista. Estamos buscando la fecha automáticamente en el recuadro.');
      scheduleExpiryOcrLoop(800);
    } catch (_) {
      stopExpiryCamera();
      setInvExpiryStatus('No se pudo acceder a la cámara. Revisa permisos o usa foto.');
    }
  }

  async function captureExpiryFromCamera() {
    const { expiryViewport } = getInvWizardElements();
    const video = expiryViewport ? expiryViewport.querySelector('video') : null;
    if (!video) {
      setInvExpiryStatus('Primero inicia la cámara para capturar la etiqueta.');
      return;
    }
    await scanExpiryFromVideoFrame(true);
  }

  function resetInvMobileWizardState() {
    mobileRegisterState.step = 1;
    mobileRegisterState.barcode = '';
    mobileRegisterState.name = '';
    mobileRegisterState.category = '';
    mobileRegisterState.expiryDate = '';
    mobileRegisterState.quantity = 12;
    mobileRegisterState.unit = 'ud';
    mobileRegisterState.expiryCameraActive = false;
    mobileRegisterState.expiryAutoScanEnabled = false;
    mobileRegisterState.lastDetectedCode = '';
    mobileRegisterState.lastDetectedAt = 0;
    mobileRegisterState.ocrBusy = false;
  }

  function openInvMobileWizard() {
    const { modal } = getInvWizardElements();
    if (!modal) {
      openInvAddModal();
      return;
    }
    resetInvMobileWizardState();
    lockBodyScroll();
    modal.hidden = false;
    renderInvWizardStep();
    if (isSecureCameraContext()) {
      startBarcodeScanner();
    } else {
      setInvWizardStatus('En esta conexión la cámara en directo puede no funcionar. Usa "Escanear desde foto" o introduce los datos manualmente.');
    }
  }

  function closeInvMobileWizard() {
    const { modal } = getInvWizardElements();
    stopBarcodeScanner();
    stopExpiryCamera();
    if (modal) modal.hidden = true;
    unlockBodyScroll();
  }

  async function submitInvMobileWizard() {
    const payload = {
      name: mobileRegisterState.name.trim(),
      category: mobileRegisterState.category.trim(),
      quantity: Math.max(1, parseInt(mobileRegisterState.quantity, 10) || 1),
      expiry_date: mobileRegisterState.expiryDate
    };

    if (!payload.name || !payload.category || !payload.expiry_date) {
      alert('Completa nombre, categoría y fecha de caducidad.');
      return;
    }

    const { confirmSave } = getInvWizardElements();
    if (confirmSave) confirmSave.disabled = true;
    try {
      const userId = getCurrentUserId();
      if (!userId) { alert('Usuario no identificado'); return; }
      const res = await fetch(`${API_BASE}/products`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, created_by_name: getCurrentActorName(), user_id: userId })
      });
      if (!res.ok) throw new Error('No se pudo registrar el producto.');
      closeInvMobileWizard();
      await loadHomeData();
    } catch (err) {
      alert(err.message || 'Error al registrar producto.');
    } finally {
      if (confirmSave) confirmSave.disabled = false;
    }
  }

  function bindInvMobileWizard() {
    const {
      modal,
      back,
      startScan,
      stopScan,
      barcodePhotoBtn,
      barcodePhotoInput,
      nameInput,
      categoryInput,
      manualEntry,
      toStep2,
      expiryInput,
      startExpiryScan,
      stopExpiryScan,
      captureExpiryBtn,
      photoBtn,
      photoInput,
      qtyMinus,
      qtyPlus,
      unitTabs,
      toStep3,
      generateAlert,
      confirmSave,
      editBack
    } = getInvWizardElements();

    if (!modal || modal.dataset.bound === 'true') return;
    modal.dataset.bound = 'true';

    if (back) {
      back.addEventListener('click', () => {
        if (mobileRegisterState.step === 1) {
          closeInvMobileWizard();
          return;
        }
        mobileRegisterState.step = Math.max(1, mobileRegisterState.step - 1);
        renderInvWizardStep();
        if (mobileRegisterState.step === 1) {
          stopExpiryCamera();
          startBarcodeScanner();
        }
      });
    }

    modal.addEventListener('click', e => {
      if (e.target === modal) closeInvMobileWizard();
    });

    if (startScan) startScan.addEventListener('click', startBarcodeScanner);
    if (stopScan) stopScan.addEventListener('click', stopBarcodeScanner);
    if (startExpiryScan) startExpiryScan.addEventListener('click', startExpiryCamera);
    if (stopExpiryScan) stopExpiryScan.addEventListener('click', stopExpiryCamera);
    if (captureExpiryBtn) captureExpiryBtn.addEventListener('click', captureExpiryFromCamera);

    if (barcodePhotoBtn && barcodePhotoInput) {
      barcodePhotoBtn.addEventListener('click', () => barcodePhotoInput.click());
      barcodePhotoInput.addEventListener('change', () => {
        const file = barcodePhotoInput.files?.[0];
        detectBarcodeFromPhoto(file);
      });
    }

    if (nameInput) {
      nameInput.addEventListener('input', () => {
        mobileRegisterState.name = nameInput.value;
      });
    }

    if (categoryInput) {
      categoryInput.addEventListener('input', () => {
        mobileRegisterState.category = categoryInput.value;
      });
    }

    if (manualEntry) {
      manualEntry.addEventListener('click', () => {
        if (nameInput) nameInput.focus();
      });
    }

    if (toStep2) {
      toStep2.addEventListener('click', () => {
        mobileRegisterState.name = String(nameInput?.value || '').trim();
        mobileRegisterState.category = String(categoryInput?.value || '').trim();
        if (!mobileRegisterState.name || !mobileRegisterState.category) {
          alert('Completa nombre y categoría para continuar.');
          return;
        }
        stopBarcodeScanner();
        mobileRegisterState.step = 2;
        mobileRegisterState.expiryDate = '';
        renderInvWizardStep();
        if (isSecureCameraContext()) {
          startExpiryCamera();
        } else {
          setInvExpiryStatus('En esta conexión la cámara en directo puede no funcionar. Usa "Leer fecha desde foto" o introduce la fecha manualmente.');
        }
      });
    }

    if (expiryInput) {
      expiryInput.addEventListener('change', () => {
        mobileRegisterState.expiryDate = expiryInput.value;
        if (mobileRegisterState.expiryDate) {
          setInvExpiryStatus(`Fecha indicada manualmente: ${formatDateEs(mobileRegisterState.expiryDate)}`);
          stopExpiryOcrLoop();
        } else if (mobileRegisterState.expiryCameraActive) {
          scheduleExpiryOcrLoop(800);
        }
      });
    }

    if (photoBtn && photoInput) {
      photoBtn.addEventListener('click', () => photoInput.click());
      photoInput.addEventListener('change', () => {
        const file = photoInput.files?.[0];
        detectExpiryFromPhoto(file);
      });
    }

    if (qtyMinus) {
      qtyMinus.addEventListener('click', () => {
        mobileRegisterState.quantity = Math.max(1, mobileRegisterState.quantity - 1);
        renderInvWizardStep();
      });
    }

    if (qtyPlus) {
      qtyPlus.addEventListener('click', () => {
        mobileRegisterState.quantity = Math.min(9999, mobileRegisterState.quantity + 1);
        renderInvWizardStep();
      });
    }

    if (unitTabs) {
      unitTabs.addEventListener('click', evt => {
        const target = evt.target.closest('[data-unit]');
        if (!target) return;
        mobileRegisterState.unit = target.getAttribute('data-unit') || 'ud';
        renderInvWizardStep();
      });
    }

    if (toStep3) {
      toStep3.addEventListener('click', () => {
        mobileRegisterState.expiryDate = String(expiryInput?.value || '').trim();
        if (!mobileRegisterState.expiryDate) {
          alert('Introduce la fecha de caducidad para continuar.');
          return;
        }
        stopExpiryCamera();
        mobileRegisterState.step = 3;
        renderInvWizardStep();
      });
    }

    if (generateAlert) {
      generateAlert.addEventListener('click', () => {
        alert('Alerta preparada para este producto. Puedes confirmar el registro ahora.');
      });
    }

    if (confirmSave) {
      confirmSave.addEventListener('click', submitInvMobileWizard);
    }

    if (editBack) {
      editBack.addEventListener('click', () => {
        mobileRegisterState.step = 2;
        mobileRegisterState.expiryDate = '';
        renderInvWizardStep();
        if (isSecureCameraContext()) {
          startExpiryCamera();
        }
      });
    }
  }

  function openInventoryRegisterFlow(mode) {
    if (mode === 'mobile' && isMobileLayout() && document.getElementById('invMobileWizard')) {
      openInvMobileWizard();
      return;
    }
    openInvAddModal();
  }

  function bindInventoryInteractions() {
    const searchDesktop = document.getElementById('invSearchDesktop');
    const searchMobile = document.getElementById('invSearchMobile');

    if (searchDesktop) {
      searchDesktop.addEventListener('input', () => {
        inventoryState.query = searchDesktop.value;
        if (searchMobile) searchMobile.value = searchDesktop.value;
        renderInventoryPage();
      });
    }

    if (searchMobile) {
      searchMobile.addEventListener('input', () => {
        inventoryState.query = searchMobile.value;
        if (searchDesktop) searchDesktop.value = searchMobile.value;
        renderInventoryPage();
      });
    }

    document.querySelectorAll('#invFiltersDesktop .filter, #invFiltersMobile .filter').forEach(btn => {
      btn.addEventListener('click', () => {
        setInventoryFilter(btn.getAttribute('data-filter') || 'all');
      });
    });

    const onCategoryChange = value => {
      inventoryState.selectedCategory = value;
      const desktopSelect = document.getElementById('invCategoryDesktop');
      const mobileSelect = document.getElementById('invCategoryMobile');
      if (desktopSelect) desktopSelect.value = value;
      if (mobileSelect) mobileSelect.value = value;
      renderInventoryPage();
    };

    const desktopSelect = document.getElementById('invCategoryDesktop');
    const mobileSelect = document.getElementById('invCategoryMobile');
    if (desktopSelect) {
      desktopSelect.addEventListener('change', () => onCategoryChange(desktopSelect.value));
    }
    if (mobileSelect) {
      mobileSelect.addEventListener('change', () => onCategoryChange(mobileSelect.value));
    }

    const desktopRegisterBtn = document.getElementById('invRegisterDesktop');
    if (desktopRegisterBtn) {
      desktopRegisterBtn.addEventListener('click', () => openInventoryRegisterFlow('desktop'));
    }

    const mobileRegisterBtn = document.getElementById('invRegisterMobile');
    if (mobileRegisterBtn) {
      mobileRegisterBtn.addEventListener('click', () => openInventoryRegisterFlow('mobile'));
    }

    document.querySelectorAll('.inventory-add').forEach(btn => {
      btn.addEventListener('click', () => {
        const modal = document.getElementById('invAddModal');
        if (modal) openInvAddModal();
        else window.location.href = 'inventario.html';
      });
    });

    const invAddForm = document.getElementById('invAddForm');
    if (invAddForm && !invAddForm.dataset.bound) {
      invAddForm.dataset.bound = 'true';
      invAddForm.addEventListener('submit', async evt => {
        evt.preventDefault();
        const name = document.getElementById('invAddName').value.trim();
        const category = document.getElementById('invAddCategory').value.trim();
        const quantity = parseInt(document.getElementById('invAddQuantity').value, 10) || 1;
        const expiry_date = document.getElementById('invAddExpiry').value;
        const imageUrlInput = document.getElementById('invAddImageUrl');
        const imageFileInput = document.getElementById('invAddImageFile');
        if (!name || !category || !expiry_date) {
          alert('Completa todos los campos obligatorios.');
          return;
        }
        let image_url = normalizeProductImage(imageUrlInput ? imageUrlInput.value : '');
        const imageFile = imageFileInput && imageFileInput.files && imageFileInput.files[0] ? imageFileInput.files[0] : null;
        if (imageFile) {
          image_url = await fileToDataUrl(imageFile);
        }
        const submitBtn = invAddForm.querySelector('[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
        try {
          const userId = getCurrentUserId();
          if (!userId) { alert('Usuario no identificado'); return; }
          const res = await fetch(`${API_BASE}/products`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, category, quantity, expiry_date, image_url, created_by_name: getCurrentActorName(), user_id: userId })
          });
          if (!res.ok) throw new Error('No se pudo registrar el producto.');
          closeInvAddModal();
          await loadHomeData();
        } catch (err) {
          alert(err.message || 'Error al registrar producto.');
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    }

    document.querySelectorAll('#invAddModal .cfg-modal-close').forEach(btn => {
      btn.addEventListener('click', closeInvAddModal);
    });
    const invAddModal = document.getElementById('invAddModal');
    if (invAddModal) {
      invAddModal.addEventListener('click', e => {
        if (e.target === invAddModal) closeInvAddModal();
      });
    }

    bindInvMobileWizard();

    bindAlertsTabs();
    bindAlertsHistoryFilters();
    bindOfferModal();
  }

  async function loadHomeData() {
    const hasTargets = [
      'kpiAlerts',
      'kpiMobileAlerts',
      'alertsUrgentDesktop',
      'alertsUpcomingDesktop',
      'alertsWarningDesktop',
      'alertsHistoryDesktop',
      'alertsUrgentMobile',
      'alertsUpcomingMobile',
      'alertsWarningMobile',
      'alertsHistoryMobile',
      'inventoryListPageDesktop',
      'inventoryListPageMobile',
      'invRowsDesktop',
      'invRowsMobile',
      'reportAlerts',
      'reportMobileAlerts'
    ].some(id => document.getElementById(id));

    const hasBadgeTarget = !!document.querySelector('a[href="alertas.html"] .home-nav-icon, a[href="alertas.html"] .mob-nav-icon');

    if (!hasTargets && !hasBadgeTarget) return;

    try {
      const userId = getCurrentUserId();
      if (!userId) { window.location.href = 'login.html'; return; }
      const response = await fetch(`${API_BASE}/products?user_id=${userId}`);
      if (!response.ok) throw new Error('No se pudieron cargar productos.');
      let allProducts = await response.json();

      const resolvedExpired = await autoResolveExpiredProducts(allProducts);
      if (resolvedExpired > 0) {
        const refresh = await fetch(`${API_BASE}/products?user_id=${userId}`);
        if (refresh.ok) allProducts = await refresh.json();
      }

      const { active: products, retired: retiredProducts, sold: soldProducts } = splitProductsByResolution(allProducts);

      const stockTotal = products.reduce((sum, p) => sum + Number(p.quantity || 0), 0);
      const alerts = products.filter(p => p.status === 'urgente' || p.status === 'proximo').length;
      renderAlertBadge(alerts);
      const expiredByDate = products.filter(p => Number(p.days_remaining) < 0).length;
      const soldImpact = soldProducts.reduce((acc, p) => {
        const quantity = Math.max(0, Number(p.resolved_quantity || p.quantity || 0));
        const impact = productImpact({ ...p, quantity });
        acc.co2 += impact.co2;
        acc.water += impact.water;
        acc.eur += impact.eur;
        return acc;
      }, { co2: 0, water: 0, eur: 0 });

      const expired = retiredProducts.length + expiredByDate;
      const active = Math.max(0, products.length - expiredByDate);

      const savedEur = soldImpact.eur;
      const avoidedCo2 = soldImpact.co2;
      const savedWater = soldImpact.water;

      const urgentProducts = [...products]
        .filter(p => p.status === 'urgente' || p.status === 'proximo' || Number(p.days_remaining) < 0)
        .sort((a, b) => Number(a.days_remaining || 0) - Number(b.days_remaining || 0))
        .slice(0, 5);

      const offerProducts = [...products]
        .map(product => {
          const saved = loadSavedOffer(product.id);
          const currentOffer = saved?.final_offer || saved?.custom || saved?.preset || '';
          return currentOffer ? { ...product, current_offer: currentOffer } : null;
        })
        .filter(Boolean)
        .sort((a, b) => Number(a.days_remaining || 0) - Number(b.days_remaining || 0))
        .slice(0, 6);

      const inventoryPreview = [...products]
        .sort((a, b) => Number(a.days_remaining || 0) - Number(b.days_remaining || 0))
        .slice(0, 8);

      inventoryState.products = [...products].sort((a, b) => Number(a.days_remaining || 0) - Number(b.days_remaining || 0));
      populateCategorySelectors(inventoryState.products);

      const recommendation = buildRecommendation(products, retiredProducts, soldProducts);
      bindReportControls();

      const setText = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
      };

      setText('kpiAlerts', String(alerts));
      setText('kpiStock', String(stockTotal));
      setText('kpiExpired', String(expired));
      setText('kpiSaved', `${Math.round(savedEur)} EUR`);
      setText('kpiCo2', `${avoidedCo2.toFixed(1)} kg`);
      setText('kpiWater', `${savedWater} L`);

      setText('kpiMobileActive', String(active));
      setText('kpiMobileAlerts', String(alerts));
      setText('kpiMobileExpired', String(expired));
      setText('kpiMobileCo2', avoidedCo2.toFixed(1));
      setText('kpiMobileWater', String(savedWater));
      setText('kpiMobileSaved', String(Math.round(savedEur)));

      const recommendationEl = document.getElementById('recommendationText');
      if (recommendationEl) recommendationEl.textContent = recommendation;
      const recommendationMobileEl = document.getElementById('recommendationTextMobile');
      if (recommendationMobileEl) recommendationMobileEl.textContent = recommendation;

      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const endOfToday = new Date();
      endOfToday.setHours(23, 59, 59, 999);
      const isToday = value => {
        if (!value) return false;
        const d = new Date(value);
        if (Number.isNaN(d.getTime())) return false;
        return d >= startOfToday && d <= endOfToday;
      };

      const todayRegistered = allProducts.filter(p => isToday(p.created_at));
      const todaySold = soldProducts.filter(p => isToday(p.resolved_at));
      const byActor = {};
      todayRegistered.forEach(p => {
        const actor = String(p.created_by_name || '').trim() || 'Administrador';
        byActor[actor] = (byActor[actor] || 0) + 1;
      });
      const topActorEntry = Object.entries(byActor).sort((a, b) => b[1] - a[1])[0];
      const topActorLine = topActorEntry
        ? `${topActorEntry[0]} registró ${topActorEntry[1]} productos hoy.`
        : 'No se han registrado productos hoy.';

      const activityNotifications = todayRegistered.length > 0
        ? [
          { key: `actor-${topActorLine}`, text: topActorLine },
          { key: `sold-${todaySold.length}`, text: `Se han vendido ${todaySold.length} productos hoy.` },
          { key: `alerts-${alerts}`, text: `Tienes ${alerts} productos en alerta.` }
        ]
        : [];

      renderRecentNotifications('recentNotificationsDesktop', activityNotifications);
      renderRecentNotifications('recentNotificationsMobile', activityNotifications);

      renderReportsPage(allProducts);

      renderList('urgentListDesktop', urgentProducts, false);
      renderList('urgentListMobile', urgentProducts, false);
      renderOfferList('offerListDesktop', offerProducts);
      renderOfferList('offerListMobile', offerProducts);
      renderList('inventoryListDesktop', inventoryPreview, true);
      renderAlertsPage(products, retiredProducts, soldProducts);
      renderList('inventoryListPageDesktop', [...products].sort((a, b) => Number(a.days_remaining || 0) - Number(b.days_remaining || 0)), true);
      renderList('inventoryListPageMobile', [...products].sort((a, b) => Number(a.days_remaining || 0) - Number(b.days_remaining || 0)), true);
      renderInventoryPage();

      const totalUnits = products.reduce((sum, p) => sum + Number(p.quantity || 0), 0);
      const riskUnits = products
        .filter(p => p.status === 'urgente' || p.status === 'proximo' || Number(p.days_remaining || 0) < 0)
        .reduce((sum, p) => sum + Number(p.quantity || 0), 0);
      const criticalUnits = products
        .filter(p => Number(p.days_remaining || 0) <= 1)
        .reduce((sum, p) => sum + Number(p.quantity || 0), 0);

      setText('invKpiTotal', String(totalUnits));
      setText('invKpiRisk', String(riskUnits));
      setText('invKpiCritical', String(criticalUnits));

      const kpiRiskEl = document.getElementById('invKpiRisk');
      const kpiCriticalEl = document.getElementById('invKpiCritical');
      if (kpiRiskEl) kpiRiskEl.style.color = '#d9903d';
      if (kpiCriticalEl) kpiCriticalEl.style.color = '#c64b43';
      setText('invProductCountDesktop', `${totalUnits} productos`);
      setText('invProductCountMobile', `${totalUnits} productos`);
      renderSummaryTop(retiredProducts);
      renderSummaryChart(retiredProducts);

      if (todayDesktop && document.getElementById('kpiAlerts')) {
        todayDesktop.textContent = `Tienes ${alerts} alertas activas - ${todayText}`;
      }

      if (todayDesktop && document.getElementById('invRowsDesktop')) {
        todayDesktop.textContent = `Tienes ${alerts} alertas activas - ${todayText}`;
      }
    } catch (error) {
      console.error(error);
      const recommendationEl = document.getElementById('recommendationText');
      if (recommendationEl) {
        recommendationEl.textContent = 'No se pudieron cargar los datos de stock. Revisa que el servidor este activo.';
      }
    }
  }

  bindInventoryInteractions();
  loadHomeData();
  loadProductDetail();

  // cargar nombre en configuracion
  try {
    const rawUser = localStorage.getItem('currentUser');
    if (rawUser) {
      const user = JSON.parse(rawUser);
      const fullName = [user.first_name, user.last_name].filter(Boolean).join(' ').trim() || fallbackName;
      const cfgDesktop = document.getElementById('cfgUserNameDesktop');
      const cfgMobile = document.getElementById('cfgUserNameMobile');
      if (cfgDesktop) cfgDesktop.textContent = fullName;
      if (cfgMobile) cfgMobile.textContent = fullName;
    }
  } catch (_) {}
})();
