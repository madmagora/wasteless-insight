'use strict';

const CFG_API = window.location.origin;
let draftProfilePhoto = '';

function getCurrentUser() {
  try { return JSON.parse(localStorage.getItem('currentUser') || 'null'); }
  catch { return null; }
}

function saveCurrentUser(user) {
  localStorage.setItem('currentUser', JSON.stringify(user));
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resizeImageFileToDataUrl(file, options = {}) {
  const { maxWidth = 1280, maxHeight = 1280, quality = 0.82 } = options;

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

      const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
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
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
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

// cargar pantalla
function hydrateConfig(user) {
  if (!user) return;

  const fullName = [user.first_name, user.last_name].filter(Boolean).join(' ').trim() || '—';
  document.querySelectorAll('.cfg-user-name-val').forEach(el => { el.textContent = fullName; });
  document.querySelectorAll('.cfg-biz-name-val').forEach(el => { el.textContent = user.business_name || '—'; });
  document.querySelectorAll('.cfg-biz-addr-val').forEach(el => { el.textContent = user.business_address || '—'; });
  document.querySelectorAll('.cfg-threshold-val').forEach(el => { el.textContent = user.alert_threshold ?? 3; });
  document.querySelectorAll('.cfg-push-toggle').forEach(input => { input.checked = !!user.alert_push; });

  document.querySelectorAll('.cfg-self-avatar').forEach(el => {
    if (user.profile_photo) {
      el.style.backgroundImage = `url('${user.profile_photo}')`;
      el.classList.add('has-photo');
    } else {
      el.style.backgroundImage = '';
      el.classList.remove('has-photo');
    }
  });

  if (typeof window.syncMobileBottomNavAvatar === 'function') {
    window.syncMobileBottomNavAvatar();
  }
}

async function persistAlertPush(alertPush) {
  const user = getCurrentUser();
  if (!user) throw new Error('No hay usuario en sesión.');

  const res = await fetch(`${CFG_API}/auth/user/${user.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ alert_push: alertPush })
  });

  if (!res.ok) {
    let message = 'No se pudo actualizar notificaciones push.';
    try {
      const data = await res.json();
      if (data && data.message) message = data.message;
    } catch (_) {}
    throw new Error(message);
  }

  const { user: updated } = await res.json();
  saveCurrentUser(updated);
  hydrateConfig(updated);
}

// operarios
async function loadOperators(userId) {
  try {
    const res = await fetch(`${CFG_API}/operators?userId=${encodeURIComponent(userId)}`);
    if (!res.ok) return;
    renderOperators(await res.json());
  } catch (e) { console.error(e); }
}

function renderOperators(ops) {
  document.querySelectorAll('.cfg-operators-list').forEach(container => {
    if (ops.length === 0) {
      container.innerHTML = '<p class="cfg-no-ops">Sin operarios añadidos</p>';
      return;
    }
    container.innerHTML = ops.map(op => `
      <div class="cfg-user-row cfg-operator-row" data-id="${op.id}">
        <div class="cfg-avatar" aria-hidden="true"></div>
        <div class="cfg-user-info">
          <p class="cfg-user-name">${escHtml(op.name)}</p>
          <p class="cfg-user-role">${escHtml(op.role)} · ${op.active ? 'Activo' : 'Inactivo'}</p>
        </div>
        <button class="cfg-edit-op-btn" data-id="${op.id}" data-name="${escHtml(op.name)}" data-role="${escHtml(op.role)}" data-active="${op.active ? '1' : '0'}" type="button" aria-label="Editar operario">Editar</button>
        <button class="cfg-del-op-btn" data-id="${op.id}" type="button" aria-label="Eliminar operario">✕</button>
      </div>
    `).join('');

    container.querySelectorAll('.cfg-edit-op-btn').forEach(btn => {
      btn.addEventListener('click', () => openEditOperator(btn));
    });

    container.querySelectorAll('.cfg-del-op-btn').forEach(btn => {
      btn.addEventListener('click', () => deleteOperator(btn.dataset.id));
    });
  });
}

function openEditOperator(button) {
  document.getElementById('modalOpTitle').textContent = 'Editar operario';
  document.getElementById('opSubmitBtn').textContent = 'Guardar';
  document.getElementById('editOpId').value = button.dataset.id || '';
  document.getElementById('newOpName').value = button.dataset.name || '';
  document.getElementById('newOpRole').value = button.dataset.role || 'Operario';
  document.getElementById('newOpActive').checked = button.dataset.active === '1';
  openModal('modalOperator');
}

async function deleteOperator(id) {
  if (!confirm('¿Eliminar este operario?')) return;
  try {
    const res = await fetch(`${CFG_API}/operators/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error();
    const user = getCurrentUser();
    if (user) await loadOperators(user.id);
  } catch { alert('Error al eliminar operario.'); }
}

// modales
function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.removeAttribute('hidden');
  const first = modal.querySelector('input, button');
  if (first) first.focus();
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.setAttribute('hidden', '');
}

// cerrar al hacer click fuera
document.querySelectorAll('.cfg-modal').forEach(modal => {
  modal.addEventListener('click', e => {
    if (e.target === modal) modal.setAttribute('hidden', '');
  });
});

document.querySelectorAll('.cfg-modal-close').forEach(btn => {
  btn.addEventListener('click', () => {
    btn.closest('.cfg-modal').setAttribute('hidden', '');
  });
});

// editar perfil
document.querySelectorAll('.cfg-edit-profile-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const user = getCurrentUser();
    if (!user) return;
    document.getElementById('editFirstName').value = user.first_name || '';
    document.getElementById('editLastName').value = user.last_name || '';
    draftProfilePhoto = user.profile_photo || '';
    const preview = document.getElementById('profilePhotoPreview');
    if (draftProfilePhoto) {
      preview.src = draftProfilePhoto;
      preview.removeAttribute('hidden');
    } else {
      preview.setAttribute('hidden', '');
      preview.removeAttribute('src');
    }
    document.getElementById('editProfilePhoto').value = '';
    openModal('modalProfile');
  });
});

document.getElementById('editProfilePhoto')?.addEventListener('change', e => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    alert('Selecciona una imagen válida.');
    e.target.value = '';
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    alert('La foto no debe superar 2MB.');
    e.target.value = '';
    return;
  }

  resizeImageFileToDataUrl(file)
    .then(dataUrl => {
      draftProfilePhoto = dataUrl;
      const preview = document.getElementById('profilePhotoPreview');
      preview.src = draftProfilePhoto;
      preview.removeAttribute('hidden');
    })
    .catch(error => {
      alert(error.message || 'No se pudo procesar la imagen.');
      e.target.value = '';
    });
});

document.getElementById('formProfile')?.addEventListener('submit', async e => {
  e.preventDefault();
  const user = getCurrentUser();
  if (!user) return;
  const first_name = document.getElementById('editFirstName').value.trim();
  const last_name  = document.getElementById('editLastName').value.trim();
  if (!first_name) { document.getElementById('editFirstName').focus(); return; }

  try {
    const res = await fetch(`${CFG_API}/auth/user/${user.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ first_name, last_name, profile_photo: draftProfilePhoto })
    });
    if (!res.ok) {
      let message = 'Error al guardar el perfil.';
      try {
        const data = await res.json();
        if (data && data.message) message = data.message;
      } catch (_) {}
      throw new Error(message);
    }
    const { user: updated } = await res.json();
    saveCurrentUser(updated);
    hydrateConfig(updated);
    closeModal('modalProfile');
    if (typeof window.syncMobileBottomNavAvatar === 'function') {
      window.syncMobileBottomNavAvatar();
    }
  } catch (error) { alert(error.message || 'Error al guardar el perfil.'); }
});

// editar comercio
document.querySelectorAll('.cfg-edit-biz-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const user = getCurrentUser();
    if (!user) return;
    document.getElementById('editBizName').value = user.business_name || '';
    document.getElementById('editBizAddr').value = user.business_address || '';
    openModal('modalBusiness');
  });
});

document.getElementById('formBusiness')?.addEventListener('submit', async e => {
  e.preventDefault();
  const user = getCurrentUser();
  if (!user) return;
  const business_name    = document.getElementById('editBizName').value.trim();
  const business_address = document.getElementById('editBizAddr').value.trim();
  if (!business_name) { document.getElementById('editBizName').focus(); return; }

  try {
    const res = await fetch(`${CFG_API}/auth/user/${user.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ business_name, business_address })
    });
    if (!res.ok) {
      let message = 'Error al guardar el comercio.';
      try {
        const data = await res.json();
        if (data && data.message) message = data.message;
      } catch (_) {}
      throw new Error(message);
    }
    const { user: updated } = await res.json();
    saveCurrentUser(updated);
    hydrateConfig(updated);
    closeModal('modalBusiness');
  } catch (error) { alert(error.message || 'Error al guardar el comercio.'); }
});

// configurar alertas
document.querySelectorAll('.cfg-edit-alerts-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const user = getCurrentUser();
    if (!user) return;
    document.getElementById('editThreshold').value = user.alert_threshold ?? 3;
    document.getElementById('editAlertPush').checked = !!user.alert_push;
    openModal('modalAlerts');
  });
});

document.getElementById('formAlerts')?.addEventListener('submit', async e => {
  e.preventDefault();
  const user = getCurrentUser();
  if (!user) return;
  const alert_threshold = parseInt(document.getElementById('editThreshold').value, 10) || 3;
  const alert_push      = document.getElementById('editAlertPush').checked ? 1 : 0;

  try {
    const res = await fetch(`${CFG_API}/auth/user/${user.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ alert_threshold, alert_push })
    });
    if (!res.ok) throw new Error();
    const { user: updated } = await res.json();
    saveCurrentUser(updated);
    hydrateConfig(updated);
    closeModal('modalAlerts');
  } catch { alert('Error al guardar configuración de alertas.'); }
});

// cambiar push desde la tarjeta
document.querySelectorAll('.cfg-push-toggle').forEach(input => {
  input.addEventListener('change', async e => {
    const target = e.currentTarget;
    const previousState = !target.checked;

    document.querySelectorAll('.cfg-push-toggle').forEach(el => { el.disabled = true; });
    try {
      await persistAlertPush(target.checked ? 1 : 0);
    } catch (error) {
      document.querySelectorAll('.cfg-push-toggle').forEach(el => { el.checked = previousState; });
      alert(error.message || 'No se pudo actualizar notificaciones push.');
    } finally {
      document.querySelectorAll('.cfg-push-toggle').forEach(el => { el.disabled = false; });
    }
  });
});

// anadir operario
document.querySelectorAll('.cfg-add-op-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.getElementById('modalOpTitle').textContent = 'Añadir operario';
    document.getElementById('opSubmitBtn').textContent = 'Añadir';
    document.getElementById('editOpId').value = '';
    document.getElementById('newOpName').value = '';
    document.getElementById('newOpRole').value = 'Operario';
    document.getElementById('newOpActive').checked = true;
    openModal('modalOperator');
  });
});

document.getElementById('formOperator')?.addEventListener('submit', async e => {
  e.preventDefault();
  const user = getCurrentUser();
  if (!user) return;
  const editId = document.getElementById('editOpId').value;
  const name = document.getElementById('newOpName').value.trim();
  const role = document.getElementById('newOpRole').value.trim() || 'Operario';
  const active = document.getElementById('newOpActive').checked ? 1 : 0;
  if (!name) { document.getElementById('newOpName').focus(); return; }

  try {
    const endpoint = editId ? `${CFG_API}/operators/${editId}` : `${CFG_API}/operators`;
    const method = editId ? 'PUT' : 'POST';
    const payload = editId
      ? { user_id: user.id, name, role, active }
      : { user_id: user.id, name, role, active };

    const res = await fetch(endpoint, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error();
    await loadOperators(user.id);
    closeModal('modalOperator');
  } catch {
    alert(editId ? 'Error al editar operario.' : 'Error al añadir operario.');
  }
});

// cambiar contrasena
document.querySelectorAll('.cfg-change-password-btn').forEach(btn => {
  btn.addEventListener('click', e => {
    e.preventDefault();
    const form = document.getElementById('formPassword');
    if (form) form.reset();
    const errEl = document.getElementById('passwordModalError');
    if (errEl) { errEl.hidden = true; errEl.textContent = ''; }
    openModal('modalPassword');
  });
});

document.getElementById('formPassword')?.addEventListener('submit', async e => {
  e.preventDefault();
  const user = getCurrentUser();
  if (!user) return;
  const currentPassword = document.getElementById('currentPassword').value;
  const newPassword     = document.getElementById('newPassword').value;
  const confirmNew      = document.getElementById('confirmNewPassword').value;
  const errEl           = document.getElementById('passwordModalError');

  const showErr = msg => {
    if (errEl) { errEl.textContent = msg; errEl.hidden = false; }
    else alert(msg);
  };

  if (newPassword.length < 6) { showErr('La nueva contraseña debe tener al menos 6 caracteres.'); return; }
  if (newPassword !== confirmNew) { showErr('Las contraseñas nuevas no coinciden.'); return; }

  const submitBtn = e.target.querySelector('[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;

  try {
    const res = await fetch(`${CFG_API}/auth/user/${user.id}/password`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword })
    });
    if (!res.ok) {
      let message = 'No se pudo cambiar la contraseña.';
      try { const d = await res.json(); if (d && d.message) message = d.message; } catch (_) {}
      showErr(message);
      return;
    }
    closeModal('modalPassword');
    alert('Contraseña cambiada correctamente.');
  } catch { showErr('Error de conexión. Verifica que el servidor esté activo.'); }
  finally { if (submitBtn) submitBtn.disabled = false; }
});

// cerrar sesion
document.querySelectorAll('.cfg-logout').forEach(el => {
  el.addEventListener('click', e => {
    e.preventDefault();
    localStorage.removeItem('currentUser');
    window.location.href = 'login.html';
  });
});

// iniciar
const _cfgUser = getCurrentUser();
hydrateConfig(_cfgUser);
if (_cfgUser) loadOperators(_cfgUser.id);

// cargar usuario en sidebar
(function populateSidebarUser() {
  const sidebarAvatar = document.getElementById('sidebarAvatar');
  const sidebarUserName = document.getElementById('sidebarUserName');
  const sidebarLogout = document.getElementById('sidebarLogout');
  const u = _cfgUser;
  if (u) {
    const fullName = [u.first_name, u.last_name].filter(Boolean).join(' ').trim() || 'Usuario';
    const initial = (u.first_name || 'U').charAt(0).toUpperCase();
    if (sidebarAvatar) sidebarAvatar.textContent = initial;
    if (sidebarUserName) sidebarUserName.textContent = fullName;
  }
  if (sidebarLogout) {
    sidebarLogout.addEventListener('click', function (e) {
      e.preventDefault();
      localStorage.removeItem('currentUser');
      window.location.href = 'login.html';
    });
  }
})();
