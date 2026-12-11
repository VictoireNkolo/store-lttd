/* LTDD · Pages institutionnelles (v1.6) : apparitions, contact WhatsApp, filtre des partenaires, partage.
   Chargé après accueil.js et catalogue.js. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var WA = '237679175746';

  function toast(msg) {
    var t = $('[data-toast]'); if (!t) return;
    $('span', t).textContent = msg; t.classList.add('is-visible');
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('is-visible'); }, 2800);
  }

  /* Apparitions discrètes (droite → gauche), comme sur l'accueil et le Store */
  var io = ('IntersectionObserver' in window) && !reduceMotion ? new IntersectionObserver(function (en) {
    en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px' }) : null;
  $$('[data-reveal]').forEach(function (el, i) {
    if (!io) return;
    var sib = el.parentNode ? Array.prototype.indexOf.call(el.parentNode.children, el) : i;
    el.classList.add('reveal'); el.style.setProperty('--d', (sib % 4) * 80 + 'ms'); io.observe(el);
  });

  /* Contact : le formulaire prépare le message puis redirige vers WhatsApp (administrateur) */
  var form = $('[data-contact]');
  if (form) {
    var f = { nom: form.nom, objet: form.objet, message: form.message }, pre = $('[data-contact-preview]');
    var red = $('[data-wa-redirect]'), timer = null;
    var q = new URLSearchParams(location.search).get('objet');
    if (q) { Array.prototype.forEach.call(f.objet.options, function (o) { if (o.value === q) f.objet.value = q; }); }
    function text() {
      return 'Bonjour LTDD,\n\n' +
        'Nom : ' + (f.nom.value.trim() || '…') + '\n' +
        'Objet : ' + (f.objet.value || '…') + '\n\n' +
        (f.message.value.trim() || '…') + '\n\n(Message envoyé depuis la page Contact du site)';
    }
    function url() { return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(text()); }
    function preview() { pre.textContent = text(); }
    function check(el, ok) {
      el.setAttribute('aria-invalid', ok ? 'false' : 'true');
      var err = el.parentNode.querySelector('.field-error'); if (err) err.hidden = ok;
      return ok;
    }
    form.addEventListener('input', function (e) { preview(); if (e.target.getAttribute('aria-invalid') === 'true') validate(e.target); });
    form.addEventListener('change', preview);
    function validate(el) {
      if (el === f.nom) return check(el, el.value.trim().length >= 2);
      if (el === f.objet) return check(el, !!el.value);
      return check(el, el.value.trim().length >= 10);
    }
    function close() { clearInterval(timer); red.hidden = true; document.body.style.overflow = ''; }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = [f.nom, f.objet, f.message].map(validate);
      var bad = [f.nom, f.objet, f.message].filter(function (el, i) { return !ok[i]; });
      if (bad.length) { bad[0].focus(); return; }
      var u = url(), n = 3, c = $('[data-wa-count]', red);
      $('[data-wa-go]', red).href = u;
      red.hidden = false; document.body.style.overflow = 'hidden';
      red.classList.remove('is-run'); void red.offsetWidth; red.classList.add('is-run');
      c.textContent = n; $('[data-wa-go]', red).focus();
      clearInterval(timer);
      timer = setInterval(function () {
        n -= 1; c.textContent = Math.max(n, 0);
        if (n <= 0) { clearInterval(timer); location.href = u; }
      }, 1000);
    });
    red.addEventListener('click', function (e) {
      if (e.target.closest('[data-wa-cancel]') || e.target === red) close();
      if (e.target.closest('[data-wa-go]')) clearInterval(timer);
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !red.hidden) close(); });
    preview();
  }

  /* Partenaires : filtre par type de partenariat */
  var pf = $('[data-pt-filters]');
  if (pf) {
    var cards = $$('.pt-card');
    pf.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pt-cat]'); if (!b) return;
      $$('[data-pt-cat]', pf).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      var c = b.getAttribute('data-pt-cat');
      cards.forEach(function (card, i) {
        var show = !c || card.getAttribute('data-cat') === c;
        card.hidden = !show;
        if (show && !reduceMotion) { card.classList.remove('pt-pop'); void card.offsetWidth; card.style.setProperty('--d', (i % 4) * 60 + 'ms'); card.classList.add('pt-pop'); }
      });
    });
    /* Arrivée depuis l'accueil (partenaires.html#slug) : met la carte en évidence */
    var h = location.hash && document.getElementById(location.hash.slice(1));
    if (h && h.classList.contains('pt-card')) { h.classList.add('is-target'); setTimeout(function () { h.classList.remove('is-target'); }, 2600); }
  }

  /* Partage d'une page (Rewards) */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-share-page]'); if (!b) return;
    var data = { title: b.getAttribute('data-share-page'), url: location.href.split('#')[0] + (b.closest('[id]') ? '' : '') };
    var sec = b.closest('section[id], .amb-modal[id]'); if (sec) data.url += '#' + sec.id;
    if (navigator.share) navigator.share(data).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(data.url).then(function () { toast('Lien copié dans le presse-papiers'); }, function () { toast('Copie impossible'); });
  });

  /* ======================================================================
     v2.0 · Fiche d'un ambassadeur (CDC 9.2) : modale ouverte au clic ou par l'ancre #ambassadeur-N
     (lien « Porté par » de la modale produit). Le bouton Retour la ferme, comme la modale produit.
     ====================================================================== */
  var ambOpen = null, ambPushed = false, ambFocus = null;
  function openAmb(id, fromHistory) {
    var m = document.getElementById(id); if (!m || !m.hasAttribute('data-amb-modal')) return;
    if (ambOpen && ambOpen !== m) closeAmb(true);
    ambFocus = document.activeElement; ambOpen = m;
    m.classList.add('is-open'); m.setAttribute('aria-hidden', 'false'); document.body.classList.add('is-locked');
    $('.modal__box', m).scrollTop = 0;
    if (!fromHistory) { try { history.pushState({ ltddAmb: id }, '', location.pathname + location.search + '#' + id); ambPushed = true; } catch (e) {} }
    setTimeout(function () { var c = $('.modal__close', m); if (c) c.focus(); }, 60);
  }
  function closeAmb(fromHistory) {
    if (!ambOpen) return;
    ambOpen.classList.toggle('is-open', false); ambOpen.setAttribute('aria-hidden', 'true'); ambOpen = null;
    if (!document.querySelector('.modal.is-open')) document.body.classList.toggle('is-locked', false);
    if (fromHistory !== true) {
      if (ambPushed) { ambPushed = false; try { history.back(); } catch (e) {} }
      else { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
    } else ambPushed = false;
    if (ambFocus && ambFocus.focus) ambFocus.focus();
  }
  if ($('[data-amb-modal]')) {
    document.addEventListener('click', function (e) {
      var o = e.target.closest('[data-amb-open]'), c = e.target.closest('[data-amb-close]');
      if (o) { e.preventDefault(); openAmb(o.getAttribute('data-amb-open')); }
      else if (c) closeAmb();
    });
    var syncAmb = function () {
      var id = location.hash.slice(1);
      if (/^ambassadeur-\d+$/.test(id)) { if (!ambOpen || ambOpen.id !== id) openAmb(id, true); }
      else closeAmb(true);
    };
    window.addEventListener('popstate', syncAmb);
    window.addEventListener('hashchange', syncAmb);
    if (/^#ambassadeur-\d+$/.test(location.hash)) openAmb(location.hash.slice(1), true);
  }

  /* ======================================================================
     v2.0 · Visionneuse plein écran (galeries Rewards et ambassadeurs, CDC 9.2 et 9.4)
     Flèches, glissement sur mobile, Échap pour fermer.
     ====================================================================== */
  var lb = null, lbItems = [], lbIdx = 0, lbFocus = null;
  function lbBuild() {
    lb = document.createElement('div'); lb.className = 'lightbox'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Galerie');
    lb.innerHTML = '<button class="lightbox__close icon-btn" type="button" data-lb="close" aria-label="Fermer"><svg class="icon icon-24" aria-hidden="true"><use href="#i-x"/></svg></button>' +
      '<button class="lightbox__nav lightbox__nav--prev icon-btn" type="button" data-lb="prev" aria-label="Photo précédente"><svg class="icon icon-24" aria-hidden="true"><use href="#i-chevron-left"/></svg></button>' +
      '<figure class="lightbox__fig"><img alt=""><figcaption></figcaption></figure>' +
      '<button class="lightbox__nav lightbox__nav--next icon-btn" type="button" data-lb="next" aria-label="Photo suivante"><svg class="icon icon-24" aria-hidden="true"><use href="#i-chevron-right"/></svg></button>' +
      '<p class="lightbox__count" aria-live="polite"></p>';
    document.body.appendChild(lb);
    lb.addEventListener('click', function (e) {
      var a = e.target.closest('[data-lb]');
      if (a) { var k = a.getAttribute('data-lb'); if (k === 'close') lbClose(); else lbShow(lbIdx + (k === 'next' ? 1 : -1)); }
      else if (e.target === lb || e.target.classList.contains('lightbox__fig')) lbClose();
    });
    var x0 = null;
    lb.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) { if (x0 == null) return; var d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 40) lbShow(lbIdx + (d < 0 ? 1 : -1)); x0 = null; });
  }
  function lbShow(i) {
    lbIdx = (i + lbItems.length) % lbItems.length;
    var it = lbItems[lbIdx], img = $('img', lb);
    img.src = it.getAttribute('data-src'); img.alt = it.getAttribute('data-caption') || '';
    $('figcaption', lb).textContent = it.getAttribute('data-caption') || '';
    $('.lightbox__count', lb).textContent = (lbIdx + 1) + ' / ' + lbItems.length;
    $$('.lightbox__nav', lb).forEach(function (b) { b.hidden = lbItems.length < 2; });
  }
  function lbOpen(group, start) {
    lbItems = $$('[data-lightbox="' + group + '"]'); if (!lbItems.length) return;
    if (!lb) lbBuild();
    lbFocus = document.activeElement;
    lbShow(start || 0); lb.classList.add('is-open'); document.body.classList.add('is-locked');
    $('.lightbox__close', lb).focus();
  }
  function lbClose() {
    if (!lb || !lb.classList.contains('is-open')) return;
    lb.classList.toggle('is-open', false);
    if (!document.querySelector('.modal.is-open')) document.body.classList.toggle('is-locked', false);
    if (lbFocus && lbFocus.focus) lbFocus.focus();
  }
  document.addEventListener('click', function (e) {
    var it = e.target.closest('[data-lightbox]'), op = e.target.closest('[data-lightbox-open]');
    if (it) { e.preventDefault(); var g = it.getAttribute('data-lightbox'); lbOpen(g, $$('[data-lightbox="' + g + '"]').indexOf(it)); }
    else if (op) { e.preventDefault(); lbOpen(op.getAttribute('data-lightbox-open'), 0); }
  });
  document.addEventListener('keydown', function (e) {
    if (lb && lb.classList.contains('is-open')) {
      if (e.key === 'Escape') { e.stopImmediatePropagation(); lbClose(); }
      else if (e.key === 'ArrowRight') lbShow(lbIdx + 1);
      else if (e.key === 'ArrowLeft') lbShow(lbIdx - 1);
      return;
    }
    if (e.key === 'Escape' && ambOpen && !document.querySelector('#fiche-produit.is-open')) closeAmb();
    var op = e.target.closest && e.target.closest('[data-lightbox-open][role="button"]');
    if (op && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); lbOpen(op.getAttribute('data-lightbox-open'), 0); }
  }, true);
})();
