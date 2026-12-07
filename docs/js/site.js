/*
 * Brightpath Studio - the only page script.
 * 1. Pricing: monthly / yearly toggle.
 * 2. Contact: client-side validation with an error summary, then a normal form POST to the Worker.
 */
(function () {
  'use strict';

  // 1. Pricing toggle
  var toggle = document.querySelector('.billing-toggle');
  if (toggle) {
    toggle.addEventListener('click', function (event) {
      var button = event.target.closest('button[data-billing]');
      if (!button) return;
      var period = button.getAttribute('data-billing');
      toggle.querySelectorAll('button[data-billing]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b === button));
      });
      document.querySelectorAll('[data-monthly][data-yearly]').forEach(function (el) {
        el.textContent = el.getAttribute('data-' + period);
      });
    });
  }

  // 2. Contact form
  var form = document.getElementById('contact-form');
  if (!form) return;

  var config = window.BRIGHTPATH_CONFIG || {};
  if (config.contactEndpoint) form.setAttribute('action', config.contactEndpoint);

  var summary = document.getElementById('error-summary');
  var list = document.getElementById('error-list');
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  var rules = [
    { id: 'name', test: function (v) { return v.trim().length > 0; }, msg: 'Enter your name' },
    { id: 'email', test: function (v) { return v.trim().length > 0; }, msg: 'Enter your email address' },
    { id: 'email', test: function (v) { return v.trim() === '' || EMAIL.test(v.trim()); }, msg: 'Enter an email address in the right format, like name@example.com' },
    { id: 'budget', test: function (v) { return v !== ''; }, msg: 'Choose a budget range' },
    { id: 'message', test: function (v) { return v.trim().length >= 20; }, msg: 'Tell us about your project in at least 20 characters' },
    { id: 'consent', test: function (_, el) { return el.checked; }, msg: 'Agree that we may store your details so we can reply' }
  ];

  function clearErrors() {
    form.querySelectorAll('.error-text').forEach(function (e) { e.remove(); });
    form.querySelectorAll('[aria-invalid]').forEach(function (e) {
      e.removeAttribute('aria-invalid');
      var described = (e.getAttribute('aria-describedby') || '').split(' ').filter(function (id) {
        return id && id.indexOf('-error') === -1;
      });
      if (described.length) e.setAttribute('aria-describedby', described.join(' '));
      else e.removeAttribute('aria-describedby');
    });
    list.innerHTML = '';
    summary.hidden = true;
  }

  function showError(el, msg) {
    if (el.getAttribute('aria-invalid') === 'true') return; // one message per field
    var errId = el.id + '-error';
    var span = document.createElement('span');
    span.className = 'error-text';
    span.id = errId;
    span.textContent = msg;
    el.closest('.field').appendChild(span);
    el.setAttribute('aria-invalid', 'true');
    var described = el.getAttribute('aria-describedby');
    el.setAttribute('aria-describedby', described ? described + ' ' + errId : errId);

    var li = document.createElement('li');
    var a = document.createElement('a');
    a.href = '#' + el.id;
    a.textContent = msg;
    li.appendChild(a);
    list.appendChild(li);
  }

  form.addEventListener('submit', function (event) {
    clearErrors();
    var failed = false;
    rules.forEach(function (rule) {
      var el = document.getElementById(rule.id);
      if (!rule.test(el.value, el)) {
        showError(el, rule.msg);
        failed = true;
      }
    });
    if (failed) {
      event.preventDefault();
      summary.hidden = false;
      summary.focus();
    }
  });
})();
