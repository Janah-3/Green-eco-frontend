(function () {
    'use strict';

document.addEventListener('DOMContentLoaded', function () {
  scrollReveal();
  scrollNavbar();
  counterAnimation();
  smoothScroll();
});

function scrollNavbar() {
  let nav = document.querySelector('.navbar-green');
  if (!nav) return;
  function onScroll() {
    if (window.scrollY > 30) {
      nav.classList.add('scrolled');
    } else {
      nav.classList.remove('scrolled');
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

function scrollReveal() {
  let els = document.querySelectorAll('.fade-up');
  if (!els.length) return;
  let observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('animated');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
  els.forEach(function (el) { observer.observe(el); });
}

function counterAnimation() {
  let counters = document.querySelectorAll('.stat-number');
  if (!counters.length) return;
  let observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        animateCounter(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });
  counters.forEach(function (el) { observer.observe(el); });
}

function animateCounter(el) {
  let target = parseInt(el.getAttribute('data-target')) || 0;
  let suffix = el.getAttribute('data-suffix') || '';
  let duration = 1500;
  let startTime = null;
  function step(timestamp) {
    if (!startTime) startTime = timestamp;
    let progress = Math.min((timestamp - startTime) / duration, 1);
    let eased = 1 - Math.pow(1 - progress, 3);
    let current = Math.round(eased * target);
    el.textContent = current.toLocaleString() + suffix;
    if (progress < 1) {
      requestAnimationFrame(step);
    } else {
      el.textContent = target.toLocaleString() + suffix;
    }
  }
  requestAnimationFrame(step);
}

function smoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
    anchor.addEventListener('click', function (e) {
      let href = this.getAttribute('href');
      if (href === '#') return;
      let target = document.querySelector(href);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });
}

})();
