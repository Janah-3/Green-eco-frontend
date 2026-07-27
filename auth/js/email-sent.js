(function () {
  'use strict';

  let resendBtn = document.getElementById('resendBtn');
  let toastContainer = document.getElementById('toastContainer');
  let emailDisplay = document.getElementById('esEmailDisplay');

  let params = new URLSearchParams(window.location.search);
  let email = params.get('email');
  let token = params.get('token');
  if (email && emailDisplay) emailDisplay.textContent = email;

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

  // Build reset link with token
  if (email && token) {
    let resetLink = document.getElementById('resetLink');
    if (!resetLink) {
      let p = document.querySelector('.es-desc');
      if (p) {
        let a = document.createElement('p');
        a.style.marginTop = '16px';
        a.innerHTML = '<a href="reset-password.html?email=' + encodeURIComponent(email) + '&token=' + encodeURIComponent(token) + '" style="color:#3a9e3e;font-weight:700;">Click here to reset your password</a>';
        p.parentNode.insertBefore(a, p.nextSibling);
      }
    }
  }

  resendBtn.addEventListener('click', async function () {
    let btn = resendBtn;
    let text = btn.querySelector('.btn-text');
    let spinner = btn.querySelector('.btn-spinner');
    if (btn.disabled) return;
    btn.disabled = true;
    text.style.display = 'none';
    spinner.style.display = 'flex';

    try {
      await apiPost('/api/forgot-password', { email: email });
      showToast('Email resent successfully.', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to resend', 'error');
    } finally {
      btn.disabled = false;
      text.style.display = 'flex';
      spinner.style.display = 'none';
    }
  });
})();
