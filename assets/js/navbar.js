(function () {
  let c = document.getElementById('navbar-container');
  if (!c) return;

  let p = window.location.pathname;
  let isAdmin = p.indexOf('/admin/') !== -1;
  let isProfile = p.indexOf('/profile/') !== -1;
  let isPublic = p.indexOf('/public/') !== -1;
  let pfx = isAdmin ? '../' : isProfile ? '../../' : isPublic ? '../' : '';
  let dashHref = isAdmin ? 'overview.html' : pfx + 'admin/overview.html';
  let current = p.split('/').pop() || 'index.html';

  fetch(pfx + 'components/navbar.html')
    .then(function (r) { return r.text(); })
    .then(function (html) {
      html = html.replace(/\{\{pfx\}\}/g, pfx).replace(/\{\{dashHref\}\}/g, dashHref);
      c.innerHTML = html;

      let nav = document.getElementById('mainNavbar');
      if (!nav) return;

      function onScroll() {
        nav.classList.toggle('scrolled', window.scrollY > 30);
      }
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();

      let navLinks = nav.querySelectorAll('.nav-link');
      let foundActive = false;
      navLinks.forEach(function (a) {
        let href = a.getAttribute('href');
        if (!href || href === '#') return;
        let page = href.split('/').pop();
        if (page === current || (!current && page === 'index.html')) {
          foundActive = true;
          a.classList.add('active');
        }
      });

      let token = typeof getToken === 'function' ? getToken() : null;
      let loggedIn = !!token;

      function toggle(el, show) {
        if (el) el.classList.toggle('d-none', !show);
      }
      toggle(document.getElementById('navLoggedOut'), !loggedIn);
      toggle(document.getElementById('navLoggedIn'), loggedIn);
      toggle(document.getElementById('actionsLoggedOut'), !loggedIn);
      toggle(document.getElementById('actionsLoggedIn'), loggedIn);

      if (loggedIn && typeof getUser === 'function') {
        let user = getUser();
        if (user) {
          document.querySelectorAll('.auth-user-name').forEach(function (el) {
            el.textContent = user.name || 'User';
          });
          document.querySelectorAll('.auth-user-img').forEach(function (el) {
            if (user.photo) el.src = user.photo;
          });
          let dashLink = document.getElementById('adminDashLink');
          if (dashLink && (user.role === 'admin' || user.role === 'super_admin')) {
            dashLink.style.display = '';
          }
          pollNotif();
        }
      }
    })
    .catch(function (e) {
      console.error('Navbar load failed:', e);
    });

  function pollNotif() {
    if (typeof apiGet !== 'function') return;
    apiGet('/api/notifications/unread-count').then(function (r) {
      let b = document.getElementById('notifBadge');
      if (!b) return;
      if (r && r.success && r.count > 0) {
        b.textContent = r.count > 99 ? '99+' : r.count;
        b.style.display = '';
      } else {
        b.style.display = 'none';
      }
    }).catch(function () {});
    setTimeout(pollNotif, 30000);
  }
})();
