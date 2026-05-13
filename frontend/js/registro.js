'use strict';

const registerForm = document.getElementById('registerForm');

if (registerForm) {
  const fields = [
    {
      input: document.getElementById('firstName'),
      error: document.getElementById('firstNameError'),
      validate: (value) => value.trim().length > 0,
      message: 'El nombre es obligatorio.'
    },
    {
      input: document.getElementById('lastName'),
      error: document.getElementById('lastNameError'),
      validate: (value) => value.trim().length > 0,
      message: 'Los apellidos son obligatorios.'
    },
    {
      input: document.getElementById('businessName'),
      error: document.getElementById('businessNameError'),
      validate: (value) => value.trim().length > 0,
      message: 'El nombre del comercio es obligatorio.'
    },
    {
      input: document.getElementById('registerEmail'),
      error: document.getElementById('registerEmailError'),
      validate: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()),
      message: 'Introduce un correo electrónico válido.'
    },
    {
      input: document.getElementById('registerPassword'),
      error: document.getElementById('registerPasswordError'),
      validate: (value) => value.length >= 6,
      message: 'La contraseña debe tener al menos 6 caracteres.'
    },
    {
      input: document.getElementById('confirmPassword'),
      error: document.getElementById('confirmPasswordError'),
      validate: (value) => value === document.getElementById('registerPassword').value,
      message: 'Las contraseñas no coinciden.'
    }
  ];

  function showError(input, errorEl, message) {
    input.classList.add('has-error');
    errorEl.textContent = message;
    errorEl.classList.add('visible');
  }

  function clearError(input, errorEl) {
    input.classList.remove('has-error');
    errorEl.textContent = '';
    errorEl.classList.remove('visible');
  }

  function setFormLoading(isLoading) {
    const submitButton = registerForm.querySelector('.register-submit');
    if (!submitButton) return;

    submitButton.disabled = isLoading;
    submitButton.textContent = isLoading ? 'Creando...' : 'Crear cuenta';
  }

  function parseApiError(errorPayload) {
    if (!errorPayload) return 'No se pudo completar el registro.';
    if (typeof errorPayload === 'string') return errorPayload;
    if (typeof errorPayload.message === 'string') return errorPayload.message;
    return 'No se pudo completar el registro.';
  }

  function validateField(field) {
    const isValid = field.validate(field.input.value);
    if (!isValid) {
      showError(field.input, field.error, field.message);
      return false;
    }
    clearError(field.input, field.error);
    return true;
  }

  fields.forEach((field) => {
    field.input.addEventListener('blur', () => validateField(field));
    field.input.addEventListener('input', () => {
      if (field.input.classList.contains('has-error')) {
        validateField(field);
      }
    });
  });

  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    let isFormValid = true;

    fields.forEach((field) => {
      const valid = validateField(field);
      if (!valid) {
        isFormValid = false;
      }
    });

    if (!isFormValid) {
      const firstError = registerForm.querySelector('.has-error');
      if (firstError) firstError.focus();
      return;
    }

    const payload = {
      firstName: document.getElementById('firstName').value.trim(),
      lastName: document.getElementById('lastName').value.trim(),
      businessName: document.getElementById('businessName').value.trim(),
      email: document.getElementById('registerEmail').value.trim(),
      password: document.getElementById('registerPassword').value
    };

    setFormLoading(true);

    try {
      const response = await fetch(`${window.location.origin}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const responseText = await response.text();
      let data = null;

      try {
        data = responseText ? JSON.parse(responseText) : null;
      } catch {
        data = responseText;
      }

      if (!response.ok) {
        const message = parseApiError(data);

        if (response.status === 409) {
          const emailField = fields.find((field) => field.input.id === 'registerEmail');
          if (emailField) {
            showError(emailField.input, emailField.error, message);
            emailField.input.focus();
          }
        } else {
          window.alert(message);
        }

        return;
      }

      window.alert('Cuenta creada correctamente. Ya puedes iniciar sesion.');
      window.location.href = 'login.html';
    } catch (error) {
      window.alert('No se pudo conectar con el servidor. Verifica que el backend este en ejecucion.');
    } finally {
      setFormLoading(false);
    }
  });
}
