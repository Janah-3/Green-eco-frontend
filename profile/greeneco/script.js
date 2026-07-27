document.addEventListener('DOMContentLoaded', function () {
  // Auth guard
  if (!getToken()) { window.location.href = '../../auth/index.html'; return; }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function showToast(msg, type) {
    let existing = document.querySelector('.toast-msg');
    if (existing) existing.remove();
    let t = document.createElement('div');
    t.className = 'toast-msg';
    t.innerHTML = msg;
    if (type === 'success') {
      Object.assign(t.style, {
        position: 'fixed', bottom: '24px', right: '24px', zIndex: '9999',
        background: 'transparent', color: '#09710D', padding: '14px 0',
        borderRadius: '0', fontWeight: '700', fontSize: '15px',
        display: 'flex', alignItems: 'center', gap: '8px',
        opacity: '0', transform: 'translateY(12px)',
        transition: 'all 0.3s ease'
      });
    } else {
      Object.assign(t.style, {
        position: 'fixed', bottom: '24px', right: '24px', zIndex: '9999',
        background: '#09710D', color: '#fff', padding: '14px 24px',
        borderRadius: '12px', fontWeight: '600', fontSize: '14px',
        boxShadow: '0 4px 20px rgba(9,113,13,0.3)',
        opacity: '0', transform: 'translateY(12px)',
        transition: 'all 0.3s ease'
      });
    }
    document.body.appendChild(t);
    requestAnimationFrame(function () { t.style.opacity = '1'; t.style.transform = 'translateY(0)'; });
    setTimeout(function () {
      t.style.opacity = '0'; t.style.transform = 'translateY(12px)';
      setTimeout(function () { t.remove(); }, 300);
    }, 2500);
  }

  // ─── Load user data from API ───
  async function loadProfile() {
    try {
      let res = await apiGet('/api/me');
      let user = res.data;
      let nameInput = document.getElementById('fullname-input');
      let emailInput = document.getElementById('email-input');
      let phoneInput = document.getElementById('phone-input');
      let displayName = document.getElementById('display-name');
      if (nameInput) nameInput.value = user.name || '';
      if (emailInput) emailInput.value = user.email || '';
      if (phoneInput) phoneInput.value = user.phone || '';
      if (displayName) displayName.textContent = user.name || 'User';
      if (user.photo) {
        let avatar = document.getElementById('avatar-img');
        if (avatar) avatar.src = user.photo;
      }
    } catch (e) {
      showToast('Failed to load profile. Please login again.', 'error');
    }
  }

  // ─── Avatar Upload ───
  let uploadBtn = document.getElementById('upload-btn');
  let avatarInput = document.getElementById('avatar-input');
  let avatarImg = document.getElementById('avatar-img');

  if (uploadBtn && avatarInput) {
    uploadBtn.addEventListener('click', function () { avatarInput.click(); });
    avatarInput.addEventListener('change', function (e) {
      let file = e.target.files[0];
      if (!file) return;
      let reader = new FileReader();
      reader.onload = function (e) { avatarImg.src = e.target.result; };
      reader.readAsDataURL(file);
    });
  }

  // ─── Edit Profile Toggle ───
  let editProfileBtn = document.getElementById('editProfileBtn');
  let formInputs = document.querySelectorAll('#profile-form .form-group input');
  let saveActions = document.getElementById('saveActions');

  if (editProfileBtn && formInputs.length && saveActions) {
    editProfileBtn.addEventListener('click', function () {
      formInputs.forEach(function (inp) { inp.disabled = false; });
      saveActions.style.display = 'flex';
      editProfileBtn.style.display = 'none';
    });
  }

  // ─── Profile Form Submit ───
  let profileForm = document.getElementById('profile-form');
  let displayName = document.getElementById('display-name');

  if (profileForm) {
    profileForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      let newName = document.getElementById('fullname-input').value;
      let phone = document.getElementById('phone-input').value;

      try {
        await apiPut('/api/me', { name: newName, phone: phone });
        if (displayName) displayName.textContent = newName;
        let user = getUser();
        if (user) { user.name = newName; user.phone = phone; setUser(user); }
        formInputs.forEach(function (inp) { inp.disabled = true; });
        saveActions.style.display = 'none';
        if (editProfileBtn) editProfileBtn.style.display = 'inline-flex';
        showToast('<span class="material-symbols-outlined" style="font-size:18px;">loop</span> Profile updated successfully!', 'success');
      } catch (err) {
        showToast(escapeHtml(err.message) || 'Update failed', 'error');
      }
    });
  }

  // ─── Addresses: Load from API ───
  async function loadAddresses() {
    try {
      let res = await apiGet('/api/addresses');
      let list = document.getElementById('address-list');
      if (!list) return;
      let addrContainer = list.querySelector('.address-box');
      if (!addrContainer) return;
      let addresses = getArray(res);
      if (addresses.length > 0) {
        let addr = addresses[0];
        document.getElementById('street-input').value = addr.street || '';
        document.getElementById('city-input').value = (addr.city || '') + ', ' + (addr.government || '');
        document.getElementById('country-input').value = 'Egypt';
        document.getElementById('line1').textContent = addr.street || '';
        document.getElementById('line2').textContent = (addr.city || '') + ', ' + (addr.government || '');
        document.getElementById('line3').textContent = 'Egypt';
      }
    } catch (e) {
      // No addresses yet, that's fine
    }
  }

  // ─── Edit Address ───
  let editAddressBtn = document.getElementById('edit-address-btn');
  let addressDisplay = document.getElementById('address-display');
  let addressForm = document.getElementById('address-form');

  if (editAddressBtn && addressForm) {
    editAddressBtn.addEventListener('click', function () {
      addressDisplay.classList.toggle('hidden');
      addressForm.classList.toggle('hidden');
    });

    addressForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      let street = document.getElementById('street-input').value;
      let city = document.getElementById('city-input').value;
      document.getElementById('line1').textContent = street;
      document.getElementById('line2').textContent = city;
      document.getElementById('line3').textContent = 'Egypt';
      addressForm.classList.add('hidden');
      addressDisplay.classList.remove('hidden');

      // Try to create/update via API
      try {
        let res = await apiGet('/api/addresses');
        let parts = city.split(',');
        let addresses = getArray(res);
        let firstAddr = addresses[0] || {};
        let body = {
          label: firstAddr.label || 'Primary',
          street: street,
          city: (parts[0] || city).trim(),
          government: (parts[1] || 'Cairo').trim()
        };
        if (addresses.length > 0) {
          await apiPut('/api/addresses/' + addresses[0].id, body);
        } else {
          await apiPost('/api/addresses', body);
        }
        showToast('Address updated!');
      } catch (err) {
        showToast('Address saved locally', 'success');
      }
    });
  }

  // ─── Add New Address ───
  let addAddressBtn = document.getElementById('add-address-btn');
  let newAddressForm = document.getElementById('new-address-form');
  let addressList = document.getElementById('address-list');

  if (addAddressBtn && newAddressForm) {
    addAddressBtn.addEventListener('click', function () {
      newAddressForm.classList.toggle('hidden');
    });

    newAddressForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      let street = document.getElementById('new-street').value;
      let city = document.getElementById('new-city').value;
      let country = document.getElementById('new-country').value;

      let card = document.createElement('div');
      card.className = 'address-box';
      card.style.marginTop = '10px';
      card.innerHTML = '<div class="address-box-top"><span class="default-badge" style="background:#e2e8f0;color:#475569;">Secondary Address</span><i class="fa-solid fa-ellipsis-vertical"></i></div><div><p>' + escapeHtml(street) + '</p><p>' + escapeHtml(city) + '</p><p>' + escapeHtml(country) + '</p></div>';
      addressList.appendChild(card);
      newAddressForm.reset();
      newAddressForm.classList.add('hidden');

      let parts = city.split(',');
      try {
        await apiPost('/api/addresses', {
          label: 'Secondary',
          street: street,
          city: (parts[0] || city).trim(),
          government: (parts[1] || 'Cairo').trim()
        });
        showToast('New address added!');
      } catch (err) {
        showToast('Address saved locally', 'success');
      }
    });
  }

  // ─── Password Modal ───
  let openPasswordModalBtn = document.getElementById('open-password-modal');
  let closePasswordModalBtn = document.getElementById('close-password-modal');
  let passwordModal = document.getElementById('password-modal');
  let passwordForm = document.getElementById('password-form');
  let passwordLastChanged = document.getElementById('password-last-changed');

  if (openPasswordModalBtn && passwordModal) {
    openPasswordModalBtn.addEventListener('click', function () { passwordModal.classList.remove('hidden'); });
    closePasswordModalBtn.addEventListener('click', function () { passwordModal.classList.add('hidden'); });

    window.addEventListener('click', function (e) {
      if (e.target === passwordModal) passwordModal.classList.add('hidden');
    });

    passwordForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      let newPass = document.getElementById('new-pass').value;
      let confirmPass = document.getElementById('confirm-pass').value;
      let currentPass = document.getElementById('current-pass').value;

      if (newPass !== confirmPass) {
        showToast('Passwords do not match!');
        return;
      }

      try {
        await apiPut('/api/me', {
          current_password: currentPass,
          new_password: newPass,
          password_confirmation: confirmPass
        });
        if (passwordLastChanged) passwordLastChanged.textContent = 'Last changed Just now';
        passwordForm.reset();
        passwordModal.classList.add('hidden');
        showToast('Password updated!');
      } catch (err) {
        showToast(escapeHtml(err.message) || 'Failed to update password', 'error');
      }
    });
  }

  // ─── Init ───
  loadProfile();
  loadAddresses();

});
