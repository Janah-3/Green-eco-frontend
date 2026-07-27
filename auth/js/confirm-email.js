(function () {
  'use strict';

  let resendBtn = document.getElementById('resendBtn');
  let toastContainer = document.getElementById('toastContainer');
  let emailDisplay = document.getElementById('confEmailDisplay');

  let params = new URLSearchParams(window.location.search);
  let email = params.get('email');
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

  resendBtn.addEventListener('click', async function () {
    let btn = resendBtn;
    let text = btn.querySelector('.btn-text');
    let spinner = btn.querySelector('.btn-spinner');
    if (btn.disabled) return;
    btn.disabled = true;
    text.style.display = 'none';
    spinner.style.display = 'flex';

    try {
      await apiPost('/api/resend-verification-email', { email: email });
      showToast('Verification email resent successfully.', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to resend', 'error');
    } finally {
      btn.disabled = false;
      text.style.display = 'flex';
      spinner.style.display = 'none';
    }
  });
})();
