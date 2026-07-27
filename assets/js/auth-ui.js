(function () {
    'use strict';

let AUTH_CALLBACKS = [];

function onAuthChange(cb) {
  AUTH_CALLBACKS.push(cb);
}

function fireAuthChange(user) {
  AUTH_CALLBACKS.forEach(function (cb) { cb(user); });
}

async function initAuthUI() {
  let token = getToken();
  if (!token) {
    applyAuthState(null);
    return;
  }
  try {
    let res = await apiGet('/api/me');
    setUser(res.data);
    applyAuthState(res.data);
  } catch (e) {
    setToken(null);
    setUser(null);
    applyAuthState(null);
  }
}

function applyAuthState(user) {
  let navOut = document.getElementById('navLoggedOut');
  let navIn = document.getElementById('navLoggedIn');
  let actOut = document.getElementById('actionsLoggedOut');
  let actIn = document.getElementById('actionsLoggedIn');
  if (navOut) navOut.classList.toggle('d-none', !!user);
  if (navIn) navIn.classList.toggle('d-none', !user);
  if (actOut) actOut.classList.toggle('d-none', !!user);
  if (actIn) actIn.classList.toggle('d-none', !user);
  if (user) {
    let nameEls = document.querySelectorAll('.auth-user-name');
    nameEls.forEach(function (el) { el.textContent = user.name; });
    let emailEls = document.querySelectorAll('.auth-user-email');
    emailEls.forEach(function (el) { el.textContent = user.email; });
    let imgEls = document.querySelectorAll('.auth-user-img');
    imgEls.forEach(function (el) {
      if (user.photo) {
        fetch(user.photo, { headers: { 'skip-ngrok-warning': 'true' } })
          .then(function (r) { return r.blob(); })
          .then(function (b) { el.src = URL.createObjectURL(b); })
          .catch(function () { el.src = 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=72'; });
      } else {
        el.src = 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=72';
      }
    });
    let pointsEls = document.querySelectorAll('.auth-user-points');
    pointsEls.forEach(function (el) { el.textContent = user.points || 0; });
  }
  fireAuthChange(user);
}

function appLogout() {
  setToken(null);
  setUser(null);
  applyAuthState(null);
  window.location.href = '/index.html'; // absolute path, works regardless of current folder depth
}

document.addEventListener('DOMContentLoaded', initAuthUI);

    // ─── Exports needed by inline HTML event handlers ───
    window.appLogout = appLogout;
})();
