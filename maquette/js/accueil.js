/* ==========================================================================
   LTDD — Maquette : socle commun à toutes les pages
   (menus, recherche, tiroirs, onglets, compte à rebours, thème clair/sombre,
   retour en haut, effets et intro de l'accueil). Aucune dépendance.
   Catalogue, fiche produit, panier et Store : js/catalogue.js.
   En production, les données (produits, prix, numéro WhatsApp, textes)
   viennent du back-office (CDC ch. 3.1).
   ========================================================================== */
(function () {
  'use strict';

  var WHATSAPP = '237679175746'; // Paramètres > Coordonnées (19.1)
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var fcfa = function (n) { return n.toLocaleString('fr-FR').replace(/\s/g, ' ') + ' FCFA'; };

  /* ---------- Toast ---------- */
  var toastEl = $('[data-toast]'), toastTimer;
  function toast(msg) {
    $('span', toastEl).textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-visible'); }, 2800);
  }

  /* ---------- Bandeau d'annonce (rotation) ---------- */
  var msgs = $$('.announce__msg'), cur = 0, annTimer;
  function showMsg(i) {
    msgs[cur].classList.remove('is-active');
    cur = (i + msgs.length) % msgs.length;
    msgs[cur].classList.add('is-active');
  }
  function startAnn() { clearInterval(annTimer); annTimer = setInterval(function () { showMsg(cur + 1); }, 5000); }
  if (msgs.length > 1) {
    $('[data-announce-next]').addEventListener('click', function () { showMsg(cur + 1); startAnn(); });
    $('[data-announce-prev]').addEventListener('click', function () { showMsg(cur - 1); startAnn(); });
    startAnn();
  }

  /* ---------- Méga-menus (survol sur ordinateur, clic/clavier partout) ---------- */
  var megas = $$('[data-mega]');
  function closeMegas(except) {
    megas.forEach(function (m) {
      if (m !== except) { m.classList.remove('is-open'); $('.nav__link', m).setAttribute('aria-expanded', 'false'); }
    });
  }
  megas.forEach(function (item) {
    var btn = $('.nav__link', item), t;
    var open = function () { clearTimeout(t); closeMegas(item); item.classList.add('is-open'); btn.setAttribute('aria-expanded', 'true'); };
    var close = function () { t = setTimeout(function () { item.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); }, 120); };
    item.addEventListener('mouseenter', open);
    item.addEventListener('mouseleave', close);
    btn.addEventListener('click', function () { item.classList.contains('is-open') ? (item.classList.remove('is-open'), btn.setAttribute('aria-expanded', 'false')) : open(); });
  });

  /* ---------- Panneaux : menu mobile, panier, recherche ---------- */
  var searchPanel = $('#search-panel');
  var drawers = { menu: $('[data-drawer="menu"]'), cart: $('[data-drawer="cart"]') };
  var lastFocus;
  function openPanel(name) {
    lastFocus = document.activeElement;
    closeMegas();
    if (name === 'search') {
      var isOpen = searchPanel.classList.toggle('is-open');
      $('[data-open="search"]').setAttribute('aria-expanded', String(isOpen));
      if (isOpen) $('#q').focus();
      return;
    }
    var d = drawers[name]; if (!d) return;
    if (name === 'cart' && window.LTDD) window.LTDD.renderCart();
    d.classList.add('is-open'); d.setAttribute('aria-hidden', 'false');
    $$('[data-open="' + name + '"]').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
    document.body.classList.add('is-locked');
    setTimeout(function () { var f = $('.drawer__head .icon-btn', d); if (f) f.focus(); }, 50);
  }
  function closePanel(name) {
    if (name === 'search') { searchPanel.classList.remove('is-open'); $('[data-open="search"]').setAttribute('aria-expanded', 'false'); return; }
    if (name === 'product') return; // géré par catalogue.js
    var d = drawers[name]; if (!d) return;
    d.classList.remove('is-open'); d.setAttribute('aria-hidden', 'true');
    $$('[data-open="' + name + '"]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    document.body.classList.remove('is-locked');
    if (lastFocus) lastFocus.focus();
  }
  document.addEventListener('click', function (e) {
    var o = e.target.closest('[data-open]'); if (o) { e.preventDefault(); openPanel(o.getAttribute('data-open')); return; }
    var c = e.target.closest('[data-close]'); if (c) { closePanel(c.getAttribute('data-close')); }
    if (!e.target.closest('[data-mega]')) closeMegas();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    closeMegas(); closePanel('search'); closePanel('menu'); closePanel('cart');
  });

  /* Panier, fiche produit (modale) et commande : voir js/catalogue.js */

  /* ---------- Onglets Nouveautés / Best-sellers / Coups de cœur ---------- */
  var tabs = $$('[role="tab"]');
  function selectTab(t) {
    tabs.forEach(function (x) {
      var on = x === t;
      x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1;
      document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
    });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { selectTab(t); });
    t.addEventListener('keydown', function (e) {
      var n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (n) { var nx = tabs[(i + n + tabs.length) % tabs.length]; selectTab(nx); nx.focus(); }
    });
  });

  /* ---------- Compte à rebours des soldes ---------- */
  var promo = $('[data-campaign-end]');
  if (promo) {
    var end = new Date(promo.getAttribute('data-campaign-end')).getTime();
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var tick = function () {
      var d = Math.max(0, end - Date.now()), s = Math.floor(d / 1000);
      $('[data-cd="d"]').textContent = pad(Math.floor(s / 86400));
      $('[data-cd="h"]').textContent = pad(Math.floor(s % 86400 / 3600));
      $('[data-cd="m"]').textContent = pad(Math.floor(s % 3600 / 60));
      $('[data-cd="s"]').textContent = pad(s % 60);
    };
    tick(); setInterval(tick, 1000);
  }

  /* ---------- Thème sombre / clair ---------- */
  var root = document.documentElement, themeBtn = $('[data-theme-toggle]');
  function syncThemeLabel() { themeBtn.setAttribute('aria-label', root.getAttribute('data-theme') === 'light' ? 'Passer au thème sombre' : 'Passer au thème clair'); }
  themeBtn.addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('ltdd-theme', next); } catch (e) {}
    syncThemeLabel();
  });
  syncThemeLabel();

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Vague discrète (devise + titres de section), de la droite vers la gauche ---------- */
  var splitWave = function (waveEl) {
    waveEl.setAttribute('aria-label', waveEl.textContent.replace(/\s+/g, ' ').trim());
    var chars = [];
    (function split(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            var w = document.createElement('span'); w.className = 'wave-word'; w.setAttribute('aria-hidden', 'true');
            part.split('').forEach(function (ch) {
              var c = document.createElement('span'); c.className = 'wave-char'; c.textContent = ch; w.appendChild(c); chars.push(c);
            });
            frag.appendChild(w);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1) { split(child); }
      });
    })(waveEl);
    // La vague part de la dernière lettre : --i compté depuis la fin
    chars.forEach(function (c, i) { c.style.setProperty('--i', chars.length - 1 - i); });
  };
  if (!reduceMotion) $$('[data-wave]').forEach(splitWave);

  /* ---------- Titres de section : zoom ×2 puis dézoom à l'arrivée à l'écran, puis vague ---------- */
  var zoomTitles = $$('[data-zoom-title]');
  if (zoomTitles.length && !reduceMotion && 'IntersectionObserver' in window) {
    var zio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target; zio.unobserve(el);
        el.classList.add('zt-in');
        setTimeout(function () { el.classList.add('is-waving'); }, 1100);
      });
    }, { threshold: 0.6, rootMargin: '0px 0px -8% 0px' });
    zoomTitles.forEach(function (el) { el.classList.add('zt'); zio.observe(el); });
    // Défilement rapide ou saut d'ancre : un titre déjà passé au-dessus de l'écran s'affiche sans animation
    var ztTick = false;
    window.addEventListener('scroll', function () {
      if (ztTick) return; ztTick = true;
      requestAnimationFrame(function () {
        ztTick = false;
        zoomTitles.forEach(function (el) {
          if (!el.classList.contains('zt-in') && el.getBoundingClientRect().bottom < 0) { zio.unobserve(el); el.classList.add('zt-in', 'zt-skip', 'is-waving'); }
        });
      });
    }, { passive: true });
  }

  /* ---------- Récompense : la médaille-trophée tombe quand la photo arrive à l'écran ---------- */
  $$('.award-fx').forEach(function (fx) {
    if (!('IntersectionObserver' in window)) { fx.classList.add('is-seen'); return; }
    var aio = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { fx.classList.add('is-seen'); aio.disconnect(); }
    }, { threshold: 0.5 });
    aio.observe(fx);
  });

  /* ---------- Slider des images d'entête (Entête2 puis Entête1, 5 s par image, fondu lent flou → net) ---------- */
  var slider = $('[data-hero-slider]');
  if (slider) {
    var slides = $$('.hero__slide', slider), si = 0;
    var interval = +slider.getAttribute('data-interval') || 5000, fade = reduceMotion ? 0 : 2200;
    if (slides.length > 1) setInterval(function () {
      if (document.hidden) return;
      var prev = slides[si]; si = (si + 1) % slides.length; var next = slides[si];
      next.classList.add('is-entering'); prev.classList.add('is-leaving');
      setTimeout(function () { next.classList.remove('is-entering'); next.classList.add('is-active'); prev.classList.remove('is-active', 'is-leaving'); }, fade);
    }, interval + fade);
  }

  /* ---------- Partenaires : piste dupliquée pour un défilement continu ---------- */
  $$('[data-marquee] .marquee__track').forEach(function (track) {
    if (reduceMotion) return;
    $$('.partner', track).forEach(function (li) {
      var c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true');
      $$('a', c).forEach(function (a) { a.tabIndex = -1; });
      track.appendChild(c);
    });
  });

  /* ---------- Intro : logo plein écran → se dépose dans l'en-tête → l'en-tête se construit ---------- */
  var root0 = document.documentElement, intro = $('[data-intro]');
  if (intro && root0.classList.contains('is-intro')) {
    // Ordre de construction, de la droite vers la gauche (actions, menu à rebours, burger, bandeau), puis le texte de l'entête
    var build = [].concat($$('.header__actions > *').reverse(), $$('.nav__item').reverse(), $$('.header__burger'), $$('.announce__inner > *').reverse(),
      $$('.hero__eyebrow, .hero__title, .hero__lead, .hero__ctas, .hero__proof'));
    build.forEach(function (el, i) { el.setAttribute('data-build', ''); el.style.setProperty('--b', i); });
    var introLogo = $('.intro__logo', intro), finished = false;
    var finish = function () {
      if (finished) return; finished = true;
      root0.classList.add('is-building');
      intro.classList.add('is-done');
      setTimeout(function () {
        root0.classList.remove('is-intro', 'is-building');
        build.forEach(function (el) { el.removeAttribute('data-build'); });
      }, 2400);
    };
    var land = function () {
      var target = $$('.site-header .brand > *').filter(function (el) { return el.offsetWidth > 0; })[0];
      intro.classList.add('is-leaving');
      if (!target || !introLogo.animate) { finish(); return; }
      var from = introLogo.getBoundingClientRect(), to = target.getBoundingClientRect();
      var sx = to.width / from.width, sy = to.height / from.height, s = Math.min(sx, sy);
      var dx = to.left - from.left + (to.width - from.width * s) / 2, dy = to.top - from.top + (to.height - from.height * s) / 2;
      var mono = target.classList.contains('brand__mono');
      var anim = introLogo.animate([
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + s + ')', opacity: mono ? 0 : 1 }
      ], { duration: 900, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'forwards' });
      anim.onfinish = finish;
    };
    window.scrollTo(0, 0);
    var t1 = setTimeout(land, 1300);
    intro.addEventListener('click', function () { clearTimeout(t1); finish(); });
    setTimeout(finish, 4000); // garde-fou
  }

  /* ---------- Pied de page : colonnes repliées sur mobile ---------- */
  if (window.matchMedia('(max-width: 767px)').matches) $$('.footer__col details').forEach(function (d) { d.open = false; });

  /* ---------- Retour en haut ---------- */
  var topBtn = $('[data-back-to-top]');
  var onScroll = function () { topBtn.classList.toggle('is-visible', window.scrollY > 600); };
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  topBtn.addEventListener('click', function () { window.scrollTo({ top: 0 }); });
})();
