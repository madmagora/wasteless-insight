/* login */

'use strict';

// elementos del dom

const form         = document.getElementById('loginForm');
const emailInput   = document.getElementById('email');
const passwordInput= document.getElementById('password');
const emailError   = document.getElementById('emailError');
const passwordError= document.getElementById('passwordError');
const errorBanner  = document.getElementById('errorBanner');
const errorMsg     = document.getElementById('errorMsg');
const submitBtn    = document.getElementById('submitBtn');
const btnLoader    = document.getElementById('btnLoader');
const toggleBtn    = document.getElementById('togglePassword');
const eyeIcon      = document.getElementById('eyeIcon');

// mostrar u ocultar contrasena

toggleBtn.addEventListener('click', () => {
  const isPassword = passwordInput.type === 'password';
  passwordInput.type = isPassword ? 'text' : 'password';
  toggleBtn.setAttribute('aria-label', isPassword ? 'Ocultar contraseña' : 'Mostrar contraseña');

  // cambiar icono del ojo
  if (isPassword) {
    eyeIcon.innerHTML = `
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    `;
  } else {
    eyeIcon.innerHTML = `
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
      <circle cx="12" cy="12" r="3"/>
    `;
  }
});

// validaciones

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function showFieldError(input, errorEl, msg) {
  input.classList.add('has-error');
  errorEl.textContent = msg;
  errorEl.classList.add('visible');
  input.setAttribute('aria-invalid', 'true');
  input.setAttribute('aria-describedby', errorEl.id);
}

function clearFieldError(input, errorEl) {
  input.classList.remove('has-error');
  errorEl.textContent = '';
  errorEl.classList.remove('visible');
  input.removeAttribute('aria-invalid');
  input.removeAttribute('aria-describedby');
}

function showBanner(msg) {
  errorMsg.textContent = msg;
  errorBanner.classList.add('visible');
}

function hideBanner() {
  errorBanner.classList.remove('visible');
}

// validar al salir del campo

emailInput.addEventListener('blur', () => {
  const val = emailInput.value.trim();
  if (!val) {
    showFieldError(emailInput, emailError, 'El correo electrónico es obligatorio.');
  } else if (!isValidEmail(val)) {
    showFieldError(emailInput, emailError, 'Introduce un correo electrónico válido.');
  } else {
    clearFieldError(emailInput, emailError);
  }
});

passwordInput.addEventListener('blur', () => {
  if (!passwordInput.value) {
    showFieldError(passwordInput, passwordError, 'La contraseña es obligatoria.');
  } else {
    clearFieldError(passwordInput, passwordError);
  }
});

// limpiar errores al escribir
emailInput.addEventListener('input', () => {
  if (emailInput.classList.contains('has-error')) {
    clearFieldError(emailInput, emailError);
  }
  hideBanner();
});

passwordInput.addEventListener('input', () => {
  if (passwordInput.classList.contains('has-error')) {
    clearFieldError(passwordInput, passwordError);
  }
  hideBanner();
});

// validar al enviar

function validateForm() {
  let valid = true;

  const emailVal = emailInput.value.trim();
  const passVal  = passwordInput.value;

  if (!emailVal) {
    showFieldError(emailInput, emailError, 'El correo electrónico es obligatorio.');
    valid = false;
  } else if (!isValidEmail(emailVal)) {
    showFieldError(emailInput, emailError, 'Introduce un correo electrónico válido.');
    valid = false;
  } else {
    clearFieldError(emailInput, emailError);
  }

  if (!passVal) {
    showFieldError(passwordInput, passwordError, 'La contraseña es obligatoria.');
    valid = false;
  } else if (passVal.length < 6) {
    showFieldError(passwordInput, passwordError, 'La contraseña debe tener al menos 6 caracteres.');
    valid = false;
  } else {
    clearFieldError(passwordInput, passwordError);
  }

  return valid;
}

// estado de carga del boton

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  submitBtn.classList.toggle('loading', isLoading);
  btnLoader.classList.toggle('visible', isLoading);
}

// enviar formulario

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideBanner();

  if (!validateForm()) {
    // foco en el primer error
    const firstError = form.querySelector('.has-error');
    if (firstError) firstError.focus();
    return;
  }

  setLoading(true);

  try {
    const response = await fetch(`${window.location.origin}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: emailInput.value.trim(),
        password: passwordInput.value
      })
    });

    const responseText = await response.text();
    let data = null;

    try {
      data = responseText ? JSON.parse(responseText) : null;
    } catch {
      data = null;
    }

    if (!response.ok) {
      if (response.status === 401) {
        throw new Error('El correo electronico o la contrasena son incorrectos.');
      }
      throw new Error((data && data.message) || 'Error al iniciar sesion. Intentalo de nuevo.');
    }

    if (data && data.user) {
      localStorage.setItem('currentUser', JSON.stringify(data.user));
    }

    window.location.href = 'home.html';

  } catch (error) {
    showBanner(error.message || 'Error al iniciar sesión. Inténtalo de nuevo.');
    emailInput.classList.add('has-error');
    passwordInput.classList.add('has-error');
    emailInput.focus();
  } finally {
    setLoading(false);
  }
});

// enter en email pasa a contrasena

emailInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    passwordInput.focus();
  }
});

// limpiar errores si el navegador autocompleta

window.addEventListener('load', () => {
  if (emailInput.value) clearFieldError(emailInput, emailError);
  if (passwordInput.value) clearFieldError(passwordInput, passwordError);
});