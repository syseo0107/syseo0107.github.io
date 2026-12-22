// Copy buttons and table-of-contents highlight for lesson pages.
(function () {
  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var src = document.getElementById(btn.getAttribute('data-copy'));
      if (!src) return;
      var text = src.innerText.trim();
      var label = btn.querySelector('span');
      var done = function () {
        btn.setAttribute('data-done', '');
        var orig = btn.getAttribute('data-label') || '복사';
        if (label) label.textContent = '복사했어요';
        setTimeout(function () { btn.removeAttribute('data-done'); if (label) label.textContent = orig; }, 1800);
      };
      var fallback = function () {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (e) {}
        ta.remove(); done();
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(done, fallback);
      } else { fallback(); }
    });
  });


  // Gantt bars: when a label does not fit inside its bar (narrow screens), show it under the row label instead.
  var bars = Array.prototype.slice.call(document.querySelectorAll('.dg-bar'));
  function fitBars() {
    bars.forEach(function (b) {
      if (b.dataset.t == null) b.dataset.t = b.textContent.trim();
      var row = b.closest('.dg-row');
      var old = row && row.querySelector('.dg-sub');
      if (old) old.remove();
      b.textContent = b.dataset.t;
      if (row && b.scrollWidth > b.clientWidth + 1) {
        b.textContent = '';
        var lab = row.querySelector('.dg-lab');
        if (lab && lab.textContent.trim() !== b.dataset.t) {
          var sm = document.createElement('small'); sm.className = 'dg-sub'; sm.textContent = b.dataset.t; lab.appendChild(sm);
        }
      }
    });
  }
  if (bars.length) {
    var t; fitBars();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitBars);
    window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(fitBars, 150); });
  }

  if (!('IntersectionObserver' in window)) return;
  var links = Array.prototype.slice.call(document.querySelectorAll('.toc a'));
  var byId = {};
  links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      links.forEach(function (a) { a.removeAttribute('aria-current'); });
      var a = byId[en.target.id];
      if (a) {
        a.setAttribute('aria-current', 'true');
        var list = a.closest('ol');
        if (list && list.scrollWidth > list.clientWidth) list.scrollLeft = a.getBoundingClientRect().left - list.getBoundingClientRect().left + list.scrollLeft - 16;
      }
    });
  }, { rootMargin: '-30% 0px -60% 0px' });
  document.querySelectorAll('.part[id]').forEach(function (s) { io.observe(s); });
})();
