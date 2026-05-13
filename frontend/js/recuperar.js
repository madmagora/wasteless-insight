'use strict';

const form = document.getElementById('recoverForm');
const emailInput = document.getElementById('recoverEmail');
const emailError = document.getElementById('recoverEmailError');
const feedback = document.getElementById('recoverFeedback');
const feedbackMsg = document.getElementById('recoverFeedbackMsg');
const submitBtn = document.getElementById('recoverSubmitBtn');
const btnLoader = document.getElementById('recoverBtnLoader');

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function setLoading(isLoading) {
  if (submitBtn) submitBtn.disabled = isLoading;
  if (submitBtn) submitBtn.classList.toggle('loading', isLoading);
  if (btnLoader) btnLoader.classList.toggle('visible', isLoading);
}

function showFeedback(message, isError) {
  if (!feedback || !feedbackMsg) return;
  feedbackMsg.textContent = message;
  feedback.classList.add('visible');
  feedback.style.background = isError ? '#fff5f5' : '#eaf7ef';
  feedback.style.color = isError ? '#c64b43' : '#2f7f52';
  feedback.style.borderColor = isError ? '#f2c3c3' : '#b9dfc3';
}

function clearEmailError() {
  if (!emailInput || !emailError) return;
  emailInput.classList.remove('has-error');
  emailError.textContent = '';
  emailError.classList.remove('visible');
}

function showEmailError(message) {
  if (!emailInput || !emailError) return;
  emailInput.classList.add('has-error');
  emailError.textContent = message;
  emailError.classList.add('visible');
}

if (emailInput) {
  emailInput.addEventListener('input', () => {
    clearEmailError();
    if (feedback) feedback.classList.remove('visible');
  });
}

if (form) {
  form.addEventListener('submit', async evt => {
    evt.preventDefault();
    clearEmailError();
    if (feedback) feedback.classList.remove('visible');

    const email = String(emailInput?.value || '').trim();
    if (!email) {
      showEmailError('El correo electrónico es obligatorio.');
      if (emailInput) emailInput.focus();
      return;
    }
    if (!isValidEmail(email)) {
      showEmailError('Introduce un correo electrónico válido.');
      if (emailInput) emailInput.focus();
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${window.location.origin}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });

      if (!response.ok) {
        let message = 'No se pudo procesar la solicitud.';
        try {
          const data = await response.json();
          if (data && data.message) message = data.message;
        } catch (_) {}
        throw new Error(message);
      }

      showFeedback('Si el correo existe, te hemos enviado un enlace de recuperación.', false);
      form.reset();
    } catch (error) {
      showFeedback(error.message || 'No se pudo conectar con el servidor.', true);
    } finally {
      setLoading(false);
    }
  });
}
