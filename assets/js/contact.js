/* Contact us: category filter, "Let's collaborate" cards, company picker, inquiry form (POST /api/contact). */
(function () {
  'use strict';
  var form = document.getElementById('ct-form');
  if (!form) return;
  var $ = function (id) { return document.getElementById(id); };
  var add = $('ct-add'), chips = $('ct-chips'), none = $('ct-none'), status = $('ct-status'), done = $('ct-done');
  var cards = Array.prototype.slice.call(document.querySelectorAll('.ct-card'));
  var picked = [];
  var text = function (k) { return $('ct-t-' + k).textContent; };
  var nameOf = function (id) { var o = add.querySelector('option[value="' + id + '"]'); return o ? o.textContent : id; };

  function render() {
    chips.innerHTML = '';
    picked.forEach(function (id) {
      var li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.textContent = nameOf(id) + '  ×'; b.setAttribute('aria-label', text('remove') + ' ' + nameOf(id));
      b.addEventListener('click', function () { toggle(id, false); add.focus(); });
      li.appendChild(b); chips.appendChild(li);
    });
    none.hidden = picked.length > 0;
    cards.forEach(function (c) {
      var b = c.querySelector('[data-pick]'), on = picked.indexOf(b.getAttribute('data-pick')) > -1;
      c.classList.toggle('is-picked', on);
      b.querySelector('span').textContent = on ? text('added') : text('cta');
    });
  }
  function toggle(id, on) {
    var i = picked.indexOf(id);
    if (on && i < 0 && add.querySelector('option[value="' + id + '"]')) picked.push(id);
    if (!on && i > -1) picked.splice(i, 1);
    render();
  }
  function go() {
    var target = done.hidden ? $('enquiry') : done;
    if (window.lenis) window.lenis.scrollTo(target, { offset: -80 }); else target.scrollIntoView();
    if (done.hidden) setTimeout(function () { $('ct-name').focus({ preventScroll: true }); }, 900);
  }
  cards.forEach(function (c) {
    c.querySelector('[data-pick]').addEventListener('click', function (e) {
      if (!done.hidden) reset();
      toggle(e.currentTarget.getAttribute('data-pick'), true); go();
    });
  });
  add.addEventListener('change', function () { if (add.value) toggle(add.value, true); add.value = ''; });
  Array.prototype.forEach.call(document.querySelectorAll('.ct-fbtn'), function (b) {
    b.addEventListener('click', function () {
      var cat = b.getAttribute('data-cat');
      Array.prototype.forEach.call(document.querySelectorAll('.ct-fbtn'), function (x) { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      cards.forEach(function (c) { c.hidden = !!cat && c.getAttribute('data-cat') !== cat; });
      if (window.lenis) window.lenis.resize();
    });
  });

  function mark(name, bad) {
    var box = form.querySelector('[data-f="' + name + '"]');
    if (box) box.classList.toggle('is-bad', bad);
    if (form.elements[name]) form.elements[name].setAttribute('aria-invalid', bad ? 'true' : 'false');
  }
  function check() {
    var f = form.elements, first = null;
    var rules = {
      name: f.name.value.trim().length > 1,
      phone: (f.phone.value.match(/\d/g) || []).length >= 6,
      email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.value.trim()),
      need: !!f.need.value,
      consent: f.consent.checked
    };
    Object.keys(rules).forEach(function (k) { mark(k, !rules[k]); if (!rules[k] && !first) first = f[k]; });
    if (first) first.focus();
    return !first;
  }
  function reset() { form.reset(); picked = []; render(); done.hidden = true; form.hidden = false; status.textContent = ''; }
  $('ct-again').addEventListener('click', function () { reset(); go(); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    status.textContent = '';
    if (!check()) { status.textContent = text('fields'); return; }
    var f = form.elements, btn = form.querySelector('.ct-send'), label = btn.querySelector('span'), was = label.textContent;
    btn.disabled = true; label.textContent = text('sending');
    var body = {
      name: f.name.value, phone: f.phone.value, email: f.email.value, company: f.company.value, need: f.need.value,
      where: f.where.value, message: f.message.value, companies: picked.slice(), consent: f.consent.checked,
      website: f.website.value, lang: document.documentElement.lang || 'en'
    };
    fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw new Error('send ' + r.status); form.hidden = true; done.hidden = false; done.focus({ preventScroll: true }); go(); })
      .catch(function () { status.textContent = text('send'); })
      .then(function () { btn.disabled = false; label.textContent = was; });
  });

  window.addEventListener('sindyan:lang', render);
  var q = new URLSearchParams(location.search).get('company');
  if (q) toggle(q, true);
  render();
})();
