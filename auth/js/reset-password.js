(function () {
  'use strict';

  let form = document.getElementById('resetForm');
  let newPass = document.getElementById('newPassword');
  let confirmPass = document.getElementById('confirmPassword');
  let newPassToggle = document.getElementById('newPassToggle');
  let confirmToggle = document.getElementById('confirmToggle');
  let newPassIcon = document.getElementById('newPassIcon');
  let confirmIcon = document.getElementById('confirmIcon');
  let resetBtn = document.getElementById('resetBtn');
  let toastContainer = document.getElementById('toastContainer');
  let newPassError = document.getElementById('newPasswordError');
  let confirmError = document.getElementById('confirmError');

  let params = new URLSearchParams(window.location.search);
  let email = params.get('email');
  let token = params.get('token');

  function escapeHtml(str) {
    let div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }

  function showToast(message, type) {
    if (!toastContainer) return;
    let icons = { success: 'check_circle', error: 'error' };
    let toast = document.createElement('div');
    toast.className = 'toast toast-' + type;
    toast.innerHTML =
      '<span class="toast-icon"><span class="material-symbols-outlined">' + (icons[type] || 'info') + '</span></span>' +
      '<span>' + escapeHtml(message) + '</span>' +
      '<button class="toast-close" aria-label="Close">&times;</button>';
    toastContainer.appendChild(toast);
    toast.querySelector('.toast-close').addEventListener('click', function () { closeToast(toast); });
    setTimeout(function () { closeToast(toast); }, 4000);
  }

  function closeToast(toast) {
    if (!toast || toast.classList.contains('toast-exit')) return;
    toast.classList.add('toast-exit');
    setTimeout(function () { toast.remove(); }, 300);
  }

  function toggleVisibility(input, icon) {
    if (input.type === 'password') { input.type = 'text'; icon.textContent = 'visibility'; }
    else { input.type = 'password'; icon.textContent = 'visibility_off'; }
  }

  newPassToggle.addEventListener('click', function () { toggleVisibility(newPass, newPassIcon); });
  confirmToggle.addEventListener('click', function () { toggleVisibility(confirmPass, confirmIcon); });

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    let valid = true;

    newPass.classList.remove('error');
    confirmPass.classList.remove('error');
    newPassError.textContent = '';
    confirmError.textContent = '';

    if (!newPass.value.trim()) { newPass.classList.add('error'); newPassError.textContent = 'New password is required.'; valid = false; }
    else if (newPass.value.length < 8) { newPass.classList.add('error'); newPassError.textContent = 'Password must be at least 8 characters.'; valid = false; }

    if (!confirmPass.value.trim()) { confirmPass.classList.add('error'); confirmError.textContent = 'Please confirm your password.'; valid = false; }
    else if (confirmPass.value !== newPass.value) { confirmPass.classList.add('error'); confirmError.textContent = 'Passwords do not match.'; valid = false; }

    if (!valid) return;
    if (!email || !token) { showToast('Invalid reset link. Please request a new one.', 'error'); return; }

    let btn = resetBtn;
    let text = btn.querySelector('.btn-text');
    let spinner = btn.querySelector('.btn-spinner');
    let arrow = btn.querySelector('.material-symbols-outlined');
    btn.disabled = true;
    text.style.display = 'none';
    spinner.style.display = 'flex';
    if (arrow) arrow.style.display = 'none';

    try {
      await apiPost('/api/reset-password', {
        email: email,
        token: token,
        password: newPass.value,
        password_confirmation: confirmPass.value
      });
      showToast('Password reset successfully! Redirecting to login...', 'success');
      setTimeout(function () { window.location.href = 'index.html'; }, 1500);
    } catch (err) {
      showToast(err.message || 'Failed to reset password', 'error');
      btn.disabled = false;
      text.style.display = 'flex';
      spinner.style.display = 'none';
      if (arrow) arrow.style.display = '';
    }
  });
})();
