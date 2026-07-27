(function () {
  'use strict';

  let form = document.getElementById('forgotForm');
  if (!form) return;

  let emailInput = document.getElementById('email');
  let forgotBtn = document.getElementById('forgotBtn');
  let emailError = document.getElementById('emailError');
  let toastContainer = document.getElementById('toastContainer');
  let isSubmitting = false;

  function escapeHtml(str) {
    let div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }

  function showToast(message, type) {
    let icons = { success: 'check_circle', error: 'error' };
    let toast = document.createElement('div');
    toast.className = 'toast toast-' + type;
    toast.setAttribute('role', 'alert');
    toast.innerHTML =
      '<span class="toast-icon"><span class="material-symbols-outlined">' + icons[type] + '</span></span>' +
      '<span>' + escapeHtml(message) + '</span>' +
      '<button class="toast-close" aria-label="Dismiss notification">&times;</button>';
    toastContainer.appendChild(toast);
    let closeBtn = toast.querySelector('.toast-close');
    closeBtn.addEventListener('click', function () { dismissToast(toast); });
    setTimeout(function () { dismissToast(toast); }, 4000);
  }

  function dismissToast(toast) {
    if (toast.classList.contains('toast-exit')) return;
    toast.classList.add('toast-exit');
    setTimeout(function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 300);
  }

  function validateEmail(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); }

  function setLoading(btn, loading) {
    let text = btn.querySelector('.btn-text');
    let spinner = btn.querySelector('.btn-spinner');
    let arrow = btn.querySelector('.material-symbols-outlined');
    text.style.display = loading ? 'none' : '';
    spinner.style.display = loading ? '' : 'none';
    if (arrow) arrow.style.display = loading ? 'none' : '';
    btn.disabled = loading;
  }

  function validateField(input, errorEl, validator) {
    let val = input.value.trim();
    if (!val) { input.classList.remove('success', 'error'); if (errorEl) errorEl.textContent = ''; return false; }
    let result = validator(val);
    if (result !== true) { input.classList.remove('success'); input.classList.add('error'); if (errorEl) errorEl.textContent = result; return false; }
    input.classList.remove('error'); input.classList.add('success'); if (errorEl) errorEl.textContent = ''; return true;
  }

  function setupRealtimeValidation(input, errorEl, validator) {
    input.addEventListener('blur', function () { validateField(input, errorEl, validator); });
    input.addEventListener('input', function () {
      if (this.value.trim()) { validateField(input, errorEl, validator); }
      else { input.classList.remove('success', 'error'); if (errorEl) errorEl.textContent = ''; }
    });
  }

  let emailValidator = function (v) { return validateEmail(v) ? true : 'Please enter a valid email address.'; };
  setupRealtimeValidation(emailInput, emailError, emailValidator);

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (isSubmitting) return;

    let ok = validateField(emailInput, emailError, emailValidator);
    if (!ok) {
      if (!emailInput.value.trim()) { emailInput.classList.add('error'); if (emailError) emailError.textContent = 'Email is required.'; }
      showToast('Please fix the errors before continuing.', 'error');
      return;
    }

    isSubmitting = true;
    setLoading(forgotBtn, true);

    try {
      let res = await apiPost('/api/forgot-password', { email: emailInput.value.trim() });
      let token = res.data.token;
      window.location.href = 'email-sent.html?email=' + encodeURIComponent(emailInput.value.trim()) + '&token=' + encodeURIComponent(token);
    } catch (err) {
      showToast(err.message || 'Failed to send reset link', 'error');
      setLoading(forgotBtn, false);
      isSubmitting = false;
    }
  });

})();
