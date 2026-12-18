/* SDM Web Studio — portada y pie de página: mosaico de proyectos y letras gigantes */
(function () {
  var imgs = ['terraza-bar', 'fuoco', 'barberia', 'hotel', 'bruma', 'tienda-central', 'gimnasio-3d', 'aura', 'facturacion', 'landing', 'cantina-roja', 'restaurante'];
  var wall = document.getElementById('hfWall');
  if (wall) {
    for (var c = 0; c < 4; c++) {
      var col = document.createElement('div'); col.className = 'hf-col';
      var html = '';
      for (var k = 0; k < 2; k++) for (var j = 0; j < 6; j++) {
        html += '<img src="demos/previews/' + imgs[(c * 3 + j) % imgs.length] + '.jpg" alt="" decoding="async">';
      }
      col.innerHTML = html; wall.appendChild(col);
    }
  }

  // stagger the letters
  document.querySelectorAll('.wm').forEach(function (el) {
    el.querySelectorAll('span').forEach(function (s, i) { s.style.transitionDelay = (i * 42) + 'ms'; });
  });

  // fit each wordmark to the width of its box
  function fit() {
    document.querySelectorAll('.wm').forEach(function (el) {
      el.style.fontSize = '100px';
      var kids = el.children;
      var w = kids[kids.length - 1].getBoundingClientRect().right - kids[0].getBoundingClientRect().left;
      var cs = getComputedStyle(el);
      var avail = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      el.style.fontSize = Math.floor(100 * avail / w * 0.985) + 'px';
    });
  }
  fit();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  var lastW = innerWidth;
  addEventListener('resize', function () { if (innerWidth !== lastW) { lastW = innerWidth; fit(); } });

  // reveal hero letters on load, footer letters when they scroll into view
  function ready() { document.body.classList.add('hf-ready'); }
  if (document.readyState === 'complete') ready(); else addEventListener('load', ready);
  setTimeout(ready, 1400);
  var big = document.getElementById('ffBig');
  if (big && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { big.classList.add('in'); io.disconnect(); } });
    }, { threshold: 0.3 });
    io.observe(big);
  } else if (big) big.classList.add('in');
})();
