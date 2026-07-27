(function () {
  'use strict';

  let toastContainer = document.getElementById('toastContainer');

  function escapeHtml(str) {
    let div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }

  function showToast(message, type) {
    let icons = {
      success: 'check_circle',
      error: 'error'
    };
    let toast = document.createElement('div');
    toast.className = 'toast toast-' + type;
    toast.setAttribute('role', 'alert');
    toast.innerHTML =
      '<span class="toast-icon"><span class="material-symbols-outlined">' + icons[type] + '</span></span>' +
      '<span>' + escapeHtml(message) + '</span>' +
      '<button class="toast-close" aria-label="Dismiss notification">&times;</button>';
    if (toastContainer) toastContainer.appendChild(toast);
    
    let closeBtn = toast.querySelector('.toast-close');
    if (closeBtn) closeBtn.addEventListener('click', function () { dismissToast(toast); });
    setTimeout(function () { dismissToast(toast); }, 4000);
  }

  function dismissToast(toast) {
    if (toast.classList.contains('toast-exit')) return;
    toast.classList.add('toast-exit');
    setTimeout(function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 300);
  }

  function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function setLoading(btn, loading) {
    if (!btn) return;
    let text = btn.querySelector('.btn-text');
    let spinner = btn.querySelector('.btn-spinner');
    let arrow = btn.querySelector('.rg-btn-arrow');
    if (text) text.style.display = loading ? 'none' : '';
    if (spinner) spinner.style.display = loading ? '' : 'none';
    if (arrow) arrow.style.display = loading ? 'none' : '';
    btn.disabled = loading;
  }

  function setupPasswordToggle(toggleBtn, iconEl, inputEl) {
    if (!toggleBtn || !iconEl || !inputEl) return;
    toggleBtn.addEventListener('click', function () {
      let isPassword = inputEl.type === 'password';
      inputEl.type = isPassword ? 'text' : 'password';
      iconEl.textContent = isPassword ? 'visibility' : 'visibility_off';
    });
  }

  function validateField(input, errorEl, validator) {
    let val = input.value.trim();
    if (!val) {
      input.classList.remove('success', 'error');
      if (errorEl) errorEl.textContent = '';
      return false;
    }
    let result = validator(val);
    if (result !== true) {
      input.classList.remove('success');
      input.classList.add('error');
      if (errorEl) errorEl.textContent = result;
      return false;
    }
    input.classList.remove('error');
    input.classList.add('success');
    if (errorEl) errorEl.textContent = '';
    return true;
  }

  function setupRealtimeValidation(input, errorEl, validator) {
    if (!input) return;
    input.addEventListener('blur', function () { validateField(input, errorEl, validator); });
    input.addEventListener('input', function () {
      if (this.value.trim()) {
        validateField(input, errorEl, validator);
      } else {
        input.classList.remove('success', 'error');
        if (errorEl) errorEl.textContent = '';
      }
    });
  }

  // ─── LOGIN ───
  function initLogin() {
    let form = document.getElementById('loginForm');
    if (!form) return;

    let emailInput = document.getElementById('email');
    let passwordInput = document.getElementById('password');
    let rememberMe = document.getElementById('rememberMe');
    let loginBtn = document.getElementById('loginBtn');
    let emailError = document.getElementById('emailError');
    let passwordError = document.getElementById('passwordError');
    let isSubmitting = false;

    setupPasswordToggle(
      document.getElementById('passwordToggle'),
      document.getElementById('visibilityIcon'),
      passwordInput
    );

    function loadRememberedEmail() {
      try {
        let saved = localStorage.getItem('ecocycle_remembered_email');
        if (saved && emailInput) {
          emailInput.value = saved;
          if (rememberMe) rememberMe.checked = true;
          emailInput.classList.add('success');
        }
      } catch (_) {}
    }

    function saveRememberedEmail(email) {
      try {
        if (rememberMe && rememberMe.checked) localStorage.setItem('ecocycle_remembered_email', email);
        else localStorage.removeItem('ecocycle_remembered_email');
      } catch (_) {}
    }

    let emailValidator = function (v) { return validateEmail(v) ? true : 'Please enter a valid email address.'; };
    let passwordValidator = function (v) { return v.length >= 6 ? true : 'Password must be at least 6 characters.'; };

    setupRealtimeValidation(emailInput, emailError, emailValidator);
    setupRealtimeValidation(passwordInput, passwordError, passwordValidator);

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (isSubmitting) return;

      let emailOk = validateField(emailInput, emailError, emailValidator);
      let passOk = validateField(passwordInput, passwordError, passwordValidator);

      if (!emailOk || !passOk) {
        if (!emailInput.value.trim()) { emailInput.classList.add('error'); if (emailError) emailError.textContent = 'Email is required.'; }
        if (!passwordInput.value) { passwordInput.classList.add('error'); if (passwordError) passwordError.textContent = 'Password is required.'; }
        showToast('Please fix the errors before continuing.', 'error');
        return;
      }

      isSubmitting = true;
      setLoading(loginBtn, true);

      try {
        // ✅ Fixed: Use relative endpoint route to pass through API proxy cleanly
        let res = await apiPost('/api/login', {
          email: emailInput.value.trim(),
          password: passwordInput.value
        });
        saveRememberedEmail(emailInput.value.trim());
        setToken(res.data.token);
        setUser(res.data.user);
        showToast('Welcome back! Redirecting...', 'success');
        setTimeout(function () {
          let user = res.data && res.data.user;
          if (user && (user.role === 'admin' || user.role === 'super_admin')) {
            window.location.href = '../admin/overview.html';
          } else {
            window.location.href = '../index.html';
          }
        }, 800);
      } catch (err) {
        showToast(err.message || 'Login failed', 'error');
      } finally {
        setLoading(loginBtn, false);
        isSubmitting = false;
      }
    });

    loadRememberedEmail();
  }

  // ─── SIGN UP ───
  function initSignUp() {
    let form = document.getElementById('signupForm');
    if (!form) return;

    let fullNameInput = document.getElementById('fullName');
    let phoneInput = document.getElementById('phone');
    let emailInput = document.getElementById('email');
    let passwordInput = document.getElementById('password');
    let confirmInput = document.getElementById('confirmPassword');
    let termsInput = document.getElementById('terms');
    let signupBtn = document.getElementById('signupBtn');
    let fullNameError = document.getElementById('fullNameError');
    let emailError = document.getElementById('emailError');
    let passwordError = document.getElementById('passwordError');
    let confirmError = document.getElementById('confirmError');
    let isSubmitting = false;

    setupPasswordToggle(
      document.getElementById('passwordToggle'),
      document.getElementById('visibilityIcon'),
      passwordInput
    );
    setupPasswordToggle(
      document.getElementById('confirmToggle'),
      document.getElementById('confirmIcon'),
      confirmInput
    );

    let fullNameValidator = function (v) { return v.trim().length >= 2 ? true : 'Full name must be at least 2 characters.'; };
    let emailValidator = function (v) { return validateEmail(v) ? true : 'Please enter a valid email address.'; };
    let passwordValidator = function (v) { return v.length >= 8 ? true : 'Password must be at least 8 characters.'; };
    let confirmValidator = function (v) {
      if (!v) return 'Please confirm your password.';
      if (v !== passwordInput.value) return 'Passwords do not match.';
      return true;
    };

    setupRealtimeValidation(fullNameInput, fullNameError, fullNameValidator);
    setupRealtimeValidation(emailInput, emailError, emailValidator);
    setupRealtimeValidation(passwordInput, passwordError, passwordValidator);

    if (confirmInput) {
      confirmInput.addEventListener('blur', function () { validateField(confirmInput, confirmError, confirmValidator); });
      confirmInput.addEventListener('input', function () {
        if (this.value) {
          validateField(confirmInput, confirmError, confirmValidator);
        } else {
          confirmInput.classList.remove('success', 'error');
          if (confirmError) confirmError.textContent = '';
        }
      });
    }

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (isSubmitting) return;

      let fnOk = validateField(fullNameInput, fullNameError, fullNameValidator);
      let emailOk = validateField(emailInput, emailError, emailValidator);
      let passOk = validateField(passwordInput, passwordError, passwordValidator);
      let confirmOk = validateField(confirmInput, confirmError, confirmValidator);

      if (!fnOk || !emailOk || !passOk || !confirmOk) {
        if (!fullNameInput.value.trim()) { fullNameInput.classList.add('error'); if (fullNameError) fullNameError.textContent = 'Full name is required.'; }
        if (!emailInput.value.trim()) { emailInput.classList.add('error'); if (emailError) emailError.textContent = 'Email is required.'; }
        if (!passwordInput.value) { passwordInput.classList.add('error'); if (passwordError) passwordError.textContent = 'Password is required.'; }
        if (!confirmInput.value) { confirmInput.classList.add('error'); if (confirmError) confirmError.textContent = 'Please confirm your password.'; }
        showToast('Please fix the errors before continuing.', 'error');
        return;
      }

      if (termsInput && !termsInput.checked) {
        showToast('Please accept the Terms of Service to continue.', 'error');
        return;
      }

      isSubmitting = true;
      setLoading(signupBtn, true);

      try {
        let res = await apiPost('/api/register', {
          name: fullNameInput.value.trim(),
          email: emailInput.value.trim(),
          phone: phoneInput ? phoneInput.value.trim() : '',
          password: passwordInput.value,
          password_confirmation: confirmInput.value
        });
        setToken(res.data.token);
        setUser(res.data.user);
        showToast('Account created!', 'success');
        setTimeout(function () {
          window.location.href = 'confirm-email.html?email=' + encodeURIComponent(emailInput.value.trim());
        }, 800);
      } catch (err) {
        showToast(err.message || 'Registration failed', 'error');
      } finally {
        setLoading(signupBtn, false);
        isSubmitting = false;
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initLogin();
    initSignUp();
  });

})();