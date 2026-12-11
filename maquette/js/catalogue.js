/* ==========================================================================
   LTDD — Maquette : catalogue, fiche produit (modale), panier et Store
   Chargé sur toutes les pages, après accueil.js (socle commun : menus,
   recherche, thème, effets). Les données viennent de data/produits.json
   (ou data/produits.js quand la maquette est ouverte sans serveur).
   En production : API du back-office (CDC ch. 15, 16.1, 18, 21).
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fcfa = function (n) { return n.toLocaleString('fr-FR').replace(/\s/g, ' ') + ' FCFA'; };
  var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’]/g, ' '); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var icon = function (n, cls) { return '<svg class="icon' + (n === 'whatsapp' ? ' icon-fill' : '') + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; };

  var toastEl = $('[data-toast]'), toastTimer;
  function toast(msg) {
    if (!toastEl) return;
    $('span', toastEl).textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-visible'); }, 2800);
  }

  /* ======================================================================
     1. DONNÉES
     ====================================================================== */
  var DATA, REF, BY = {};
  function index(d) {
    DATA = d; REF = d.referentiels;
    BY = { produit: {}, serie: {}, cat: {}, couleur: {}, campagne: {} };
    d.produits.forEach(function (p) { BY.produit[p.ref] = p; });
    REF.series.forEach(function (s) { BY.serie[s.slug] = s; });
    REF.categories.forEach(function (c) { BY.cat[c.slug] = c; });
    REF.couleurs.forEach(function (c) { BY.couleur[c.code] = c; });
    REF.campagnes.forEach(function (c) { BY.campagne[c.slug] = c; });
    BY.marque = {}; (REF.marques || []).forEach(function (m) { BY.marque[m.slug] = m; });
    BY.amb = {}; ((window.LTDD_CONTENUS || {}).ambassadeurs || []).forEach(function (a) { if (a.statut === 'publie') BY.amb[a.slug] = a; });
    // Démonstration du cas « numéro WhatsApp non configuré » (CDC 10.7) : ajouter ?demo=sans-numero à l'URL
    REF.telephone_affiche = '679 175 746';
    if (/[?&]demo=sans-numero/.test(location.search)) REF.whatsapp = '';
  }
  function load() {
    // Servie par un serveur : on lit le JSON (enrichissable sans régénération). Ouverte en fichier local : repli sur produits.js.
    if (location.protocol.indexOf('http') === 0 && window.fetch) {
      return fetch('data/produits.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw r; return r.json(); })
        .catch(function () { return window.LTDD_CATALOGUE; });
    }
    return Promise.resolve(window.LTDD_CATALOGUE);
  }

  /* ---------- Règles métier (prix, stock, disponibilité) ---------- */
  function campagne(p) {
    var c = p.campagne && BY.campagne[p.campagne];
    if (!c || c.statut !== 'active') return null;
    var now = Date.now();
    return now >= Date.parse(c.debut) && now <= Date.parse(c.fin) ? c : null;
  }
  function prix(p) { // Prix remisé calculé, jamais stocké (CDC ch. 8)
    var c = campagne(p);
    return c ? { final: Math.round(p.prix * (1 - c.remise / 100) / 100) * 100, ref: p.prix, campagne: c } : { final: p.prix, ref: null, campagne: null };
  }
  function tailles(p) { return REF.grilles_tailles[p.grille_tailles].tailles; }
  function stock(p, c, t) { return (p.stock[c] && p.stock[c][t]) || 0; }
  function couleurDispo(p, c) { return p.disponibilite === 'disponible' && tailles(p).some(function (t) { return stock(p, c, t) > 0; }); }
  function produitDispo(p) { return p.couleurs.some(function (c) { return couleurDispo(p, c.code); }); }
  function etat(q) { return q <= 0 ? 'out' : q <= REF.seuil_dernieres_pieces ? 'low' : 'ok'; }
  function imagePrincipale(p) { return p.couleurs[0].images[0]; }
  function serieNom(p) { var s = BY.serie[p.serie]; return s ? 'Série ' + s.nom : ''; }

  function badges(p) {
    var b = [], pr = prix(p);
    if (pr.campagne) b.push(['sale', pr.campagne.badge]);
    if (p.disponibilite === 'bientot') b.push(['outline', 'Bientôt']);
    else if (!produitDispo(p)) b.push(['out', 'Épuisé']);
    if (p.mises_en_avant.nouveaute) b.push(['new', 'Nouveau']);
    if (p.mises_en_avant.best_seller) b.push(['outline', 'Best-seller']);
    if (p.mises_en_avant.coup_de_coeur && b.length < 3) b.push(['new', 'Coup de cœur']);
    return b.slice(0, 3);
  }
  function badgesHTML(p) { return badges(p).map(function (x) { return '<span class="badge badge-' + x[0] + '">' + esc(x[1]) + '</span>'; }).join(''); }
  function prixHTML(p, cls) {
    var pr = prix(p);
    return '<p class="' + (cls || 'product-card__price') + (pr.ref ? ' product-card__price--sale' : '') + '">' + fcfa(pr.final) + (pr.ref ? ' <s>' + fcfa(pr.ref) + '</s>' : '') + '</p>';
  }

  /* ---------- Carte produit (même gabarit que les cartes générées de l'accueil) ---------- */
  function carte(p) {
    var href = 'store.html#produit=' + p.ref;
    var sw = p.couleurs.map(function (c) { var k = BY.couleur[c.code]; return '<span class="swatch" style="background:' + k.hex + '" title="' + esc(k.nom) + '"></span>'; }).join('');
    return '<article class="product-card" data-ref="' + p.ref + '">' +
      '<a class="product-card__media" href="' + href + '" data-details aria-label="' + esc(p.nom) + '">' +
      '<img src="' + imagePrincipale(p) + '" alt="' + esc(p.nom) + '" loading="lazy" width="720" height="900">' +
      '<span class="product-card__badges">' + badgesHTML(p) + '</span></a>' +
      '<button class="product-card__share" type="button" data-share aria-label="Partager ' + esc(p.nom) + '">' + icon('share') + '</button>' +
      '<div class="product-card__body"><p class="product-card__serie">' + esc(serieNom(p)) + '</p>' +
      '<h3 class="product-card__name"><a href="' + href + '" data-details>' + esc(p.nom) + '</a></h3>' +
      '<div class="product-card__row">' + prixHTML(p) + '<span class="swatches" aria-label="Couleurs disponibles">' + sw + '</span></div>' +
      '<div class="product-card__ctas"><button class="btn btn-whatsapp" type="button" data-order>' + icon('whatsapp') + 'Commander</button>' +
      '<a class="btn btn-outline" href="' + href + '" data-details>Détails</a></div></div></article>';
  }

  /* Apparition discrète des cartes (fondu + léger glissement de la droite vers la gauche) */
  var revealIO = ('IntersectionObserver' in window) && !reduceMotion ? new IntersectionObserver(function (en) {
    en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); revealIO.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -6% 0px' }) : null;
  function reveal(els) {
    els.forEach(function (el, i) {
      if (!revealIO) return;
      el.classList.add('reveal'); el.style.setProperty('--d', (i % 4) * 70 + 'ms'); revealIO.observe(el);
    });
  }

  /* ======================================================================
     2. PANIER (mémorisé dans le navigateur pour naviguer entre les pages)
     ====================================================================== */
  var CART_KEY = 'ltdd-panier', cart = [];
  function loadCart() {
    try { var raw = localStorage.getItem(CART_KEY); cart = raw ? JSON.parse(raw) : null; } catch (e) { cart = null; }
    if (!Array.isArray(cart)) { // Panier de démonstration à la première visite
      cart = [{ ref: 'LTDD-TS-010', couleur: 'noir', taille: 'L', qte: 1 }, { ref: 'LTDD-CA-004', couleur: 'noir', taille: 'Unique', qte: 1 }];
    }
    cart = cart.filter(function (l) { return BY.produit[l.ref]; });
  }
  function saveCart() { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {} updateCount(); if (window.LTDD_onCart) window.LTDD_onCart(); }
  function cartCount() { return cart.reduce(function (s, l) { return s + l.qte; }, 0); }
  function ligne(l) { var p = BY.produit[l.ref], pr = prix(p); return { p: p, pu: pr.final, ref: pr.ref, total: pr.final * l.qte, dispo: stock(p, l.couleur, l.taille), couleur: BY.couleur[l.couleur] }; }
  function cartTotals() {
    var sous = 0, remise = 0;
    cart.forEach(function (l) { var x = ligne(l); sous += (x.ref || x.pu) * l.qte; if (x.ref) remise += (x.ref - x.pu) * l.qte; });
    return { brut: sous, remise: remise, net: sous - remise };
  }
  function updateCount() { $$('[data-cart-count]').forEach(function (el) { el.textContent = cartCount(); }); }
  function addToCart(ref, couleur, taille, qte) {
    var l = cart.filter(function (x) { return x.ref === ref && x.couleur === couleur && x.taille === taille; })[0];
    var max = stock(BY.produit[ref], couleur, taille);
    if (l) l.qte = Math.min(max, l.qte + qte); else cart.push({ ref: ref, couleur: couleur, taille: taille, qte: Math.min(max, qte) });
    saveCart();
  }
  function renderDrawer() {
    var list = $('[data-cart-list]'); if (!list) return;
    if (!cart.length) {
      list.innerHTML = '<p class="cart-empty">Votre panier est vide.<br>Découvrez nos nouveautés dans le Store.</p><p style="text-align:center"><a class="btn btn-secondary" href="store.html">Aller au Store</a></p>';
    } else {
      list.innerHTML = cart.map(function (l, i) {
        var x = ligne(l);
        return '<div class="cart-item"><img src="' + imagePrincipale(x.p) + '" alt="">' +
          '<div><p class="cart-item__name">' + esc(x.p.nom) + '</p><p class="cart-item__meta">Taille : ' + esc(l.taille) + ' · Couleur : ' + esc(x.couleur.nom) + '</p>' +
          '<div class="qty"><button type="button" data-cart-qty="' + i + '" data-d="-1" aria-label="Diminuer">' + icon('minus') + '</button><output>' + l.qte + '</output><button type="button" data-cart-qty="' + i + '" data-d="1" aria-label="Augmenter">' + icon('plus') + '</button></div></div>' +
          '<div style="display:grid;justify-items:end;align-content:space-between"><span class="cart-item__price">' + fcfa(x.total) + '</span>' +
          '<button class="icon-btn" type="button" data-cart-del="' + i + '" aria-label="Retirer ' + esc(x.p.nom) + '">' + icon('trash') + '</button></div></div>';
      }).join('');
    }
    var t = $('[data-cart-total]'); if (t) t.textContent = fcfa(cartTotals().net);
    updateCount();
  }
  function cartClick(e) {
    var q = e.target.closest('[data-cart-qty]'), d = e.target.closest('[data-cart-del]');
    if (q) { var l = cart[+q.getAttribute('data-cart-qty')], max = stock(BY.produit[l.ref], l.couleur, l.taille); var n = l.qte + +q.getAttribute('data-d'); if (n > max) toast('Stock maximum atteint pour cette taille'); l.qte = Math.max(1, Math.min(max, n)); saveCart(); renderDrawer(); }
    if (d) { cart.splice(+d.getAttribute('data-cart-del'), 1); saveCart(); renderDrawer(); }
  }

  /* ---------- Message WhatsApp (CDC 10.6) ---------- */
  function waURL(text, web) { return (web ? 'https://web.whatsapp.com/send?phone=' + REF.whatsapp + '&text=' : 'https://wa.me/' + REF.whatsapp + '?text=') + encodeURIComponent(text); }
  function ligneMsg(p, couleur, taille, qte, pu) { return '- ' + p.nom + ' (' + p.ref + ') – LTDD – Taille : ' + taille + ' – Couleur : ' + BY.couleur[couleur].nom + ' – Qté : ' + qte + ' – PU : ' + fcfa(pu); }

  /* ======================================================================
     3. MODALE PRODUIT UNIQUE (Détails et Commander : même gabarit)
     ====================================================================== */
  var modal = $('#fiche-produit'), pm = {}, cur = null, sel = {}, lastFocus = null;
  if (modal) $$('[data-pm]', modal).forEach(function (el) { pm[el.getAttribute('data-pm')] = el; });

  /* Historique (CDC 7.2) : l'ouverture par le visiteur ajoute une entrée, si bien que le bouton Retour
     du navigateur ferme la modale et laisse le visiteur sur la liste. */
  var pushed = false;
  function setHash(ref, push) {
    var url = location.pathname + location.search + (ref ? '#produit=' + ref : '');
    try {
      if (push) { history.pushState({ ltddProduit: ref }, '', url); pushed = true; }
      else history.replaceState(pushed ? { ltddProduit: ref } : null, '', url);
    } catch (e) {}
  }
  function openProduct(ref, mode, fromHistory) {
    var p = BY.produit[ref]; if (!p || !modal) return;
    var wasOpen = modal.classList.contains('is-open');
    cur = p;
    var first = p.couleurs.filter(function (c) { return couleurDispo(p, c.code); })[0] || p.couleurs[0];
    var ts = tailles(p);
    sel = { couleur: first.code, taille: ts.length === 1 && stock(p, first.code, ts[0]) > 0 ? ts[0] : null, qte: 1, img: 0 };
    if (!wasOpen) lastFocus = document.activeElement;
    modal.classList.toggle('is-quick', mode === 'quick');
    renderProduct(true);
    if (!wasOpen) {
      modal.classList.add('is-open'); modal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('is-locked');
    }
    $('.modal__box', modal).scrollTop = 0;
    if (!fromHistory) {
      if (!wasOpen && !/^#produit=/.test(location.hash)) setHash(mode === 'quick' ? null : p.ref, true);
      else if (mode !== 'quick') setHash(p.ref, false);
    }
    setTimeout(function () { var f = mode === 'quick' ? ($('.size:not(:disabled)', pm.sizes) || pm.wa) : $('.modal__close', modal); if (f) f.focus(); }, 60);
  }
  function closeProduct(fromHistory) {
    if (!modal || !modal.classList.contains('is-open')) return;
    modal.classList.remove('is-open'); modal.setAttribute('aria-hidden', 'true');
    modal.classList.remove('is-zoomed'); pm.img.parentNode.classList.remove('is-zoomed');
    if (!document.querySelector('.modal.is-open')) document.body.classList.remove('is-locked');
    if (fromHistory !== true) {
      if (pushed) { pushed = false; try { history.back(); } catch (e) {} }
      else if (/^#produit=/.test(location.hash)) setHash(null);
    } else pushed = false;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function imagesCouleur() { var c = cur.couleurs.filter(function (x) { return x.code === sel.couleur; })[0] || cur.couleurs[0]; return c.images; }
  function setMainImage(src) {
    var img = pm.img;
    if (img.getAttribute('src') === src) return;
    img.classList.remove('is-swapping'); void img.offsetWidth; // relance l'animation flou → net
    img.src = src; img.alt = cur.nom + ' – ' + BY.couleur[sel.couleur].nom;
    if (!reduceMotion) img.classList.add('is-swapping');
  }
  function renderProduct(full) {
    var p = cur, pr = prix(p), ts = tailles(p), imgs = imagesCouleur(), s = BY.serie[p.serie];
    if (full) {
      pm.serie.textContent = s ? 'Série ' + s.nom : ''; pm.serie.href = 'serie.html?s=' + p.serie;
      var mq = BY.marque[p.marque]; pm.marque.textContent = mq ? mq.nom : ''; pm.marque.href = 'marque.html?m=' + p.marque; pm.marque.hidden = !mq;
      // « Porté par » (CDC 7, 15.5) : ambassadeurs liés au produit, avec consentement publié
      var amb = (p.ambassadeurs || []).map(function (a) { return BY.amb[a]; }).filter(Boolean);
      pm.porte.hidden = !amb.length;
      pm['porte-list'].innerHTML = amb.map(function (a) {
        return '<a class="pm-amb" href="ambassadeurs.html#' + a.slug + '"><img src="' + a.portrait + '" alt="" loading="lazy"><span><b>' + esc(a.nom) + '</b><small>' + esc(a.role) + '</small></span></a>';
      }).join('');
      pm.name.textContent = p.nom;
      pm.ref.textContent = 'Réf. ' + p.ref;
      pm.badges.innerHTML = badgesHTML(p);
      pm.price.innerHTML = fcfa(pr.final) + (pr.ref ? ' <s>' + fcfa(pr.ref) + '</s>' : '');
      pm.price.classList.toggle('product-card__price--sale', !!pr.ref);
      pm.promo.hidden = !pr.campagne;
      if (pr.campagne) pm.promo.innerHTML = icon('tag') + esc(pr.campagne.nom) + ' : ' + esc(pr.campagne.badge) + ' jusqu’au ' + new Date(pr.campagne.fin).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) + ', remise déjà appliquée.';
      pm.desc.textContent = p.description;
      var dispo = p.disponibilite === 'bientot' ? ['out', 'Bientôt disponible'] : produitDispo(p) ? ['stock', 'En stock'] : ['out', 'Épuisé'];
      pm.dispo.className = 'badge badge-' + dispo[0]; pm.dispo.textContent = dispo[1];
      var labels = { matiere: 'Matière', coupe: 'Coupe', impression: 'Marquage', entretien: 'Entretien', origine: 'Origine' };
      pm.carac.innerHTML = Object.keys(p.caracteristiques).map(function (k) { return '<dt>' + (labels[k] || k) + '</dt><dd>' + esc(p.caracteristiques[k]) + '</dd>'; }).join('');
      pm['grid-name'].textContent = REF.grilles_tailles[p.grille_tailles].nom;
      // Tableau des disponibilités couleurs × tailles
      pm.matrix.innerHTML = '<thead><tr><th scope="col">Couleur</th>' + ts.map(function (t) { return '<th scope="col">' + esc(t) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        p.couleurs.map(function (c) {
          var k = BY.couleur[c.code];
          return '<tr><th scope="row"><span class="swatch" style="background:' + k.hex + '"></span>' + esc(k.nom) + '</th>' + ts.map(function (t) {
            var q = p.disponibilite === 'disponible' ? stock(p, c.code, t) : 0, e = etat(q);
            return '<td class="av av--' + e + '">' + (e === 'ok' ? '<span aria-hidden="true">●</span><span class="sr-only">disponible</span>' : e === 'low' ? q + '<span class="sr-only"> dernières pièces</span>' : '<span aria-hidden="true">–</span><span class="sr-only">épuisé</span>') + '</td>';
          }).join('') + '</tr>';
        }).join('') + '</tbody>';
      // Suggestions : même série, puis même type d'article
      var sugg = DATA.produits.filter(function (x) { return x.ref !== p.ref && x.serie === p.serie; })
        .concat(DATA.produits.filter(function (x) { return x.ref !== p.ref && x.serie !== p.serie && x.categories.article === p.categories.article; })).slice(0, 4);
      pm.more.innerHTML = sugg.map(function (x) {
        return '<button class="mini" type="button" data-open-product="' + x.ref + '"><span class="mini__img"><img src="' + imagePrincipale(x) + '" alt="" loading="lazy"></span><span class="mini__name">' + esc(x.nom) + '</span>' + prixHTML(x, 'mini__price') + '</button>';
      }).join('');
      var url = shareURL(p);
      pm['share-wa'].href = 'https://wa.me/?text=' + encodeURIComponent(p.nom + ' – ' + fcfa(pr.final) + ' ' + url);
      pm['share-fb'].href = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url);
      var txt = p.nom + ' – ' + fcfa(pr.final) + ' #LTDD #LeTempsDeDieu';
      pm['share-x'].href = 'https://twitter.com/intent/tweet?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(txt);
      pm['share-tg'].href = 'https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(txt);
    }
    // Galerie de la couleur choisie
    if (sel.img >= imgs.length) sel.img = 0;
    setMainImage(imgs[sel.img]);
    pm.thumbs.innerHTML = imgs.length > 1 ? imgs.map(function (src, i) { return '<button class="pm__thumb" type="button" data-img="' + i + '" aria-pressed="' + (i === sel.img) + '" aria-label="Vue ' + (i + 1) + '"><img src="' + src + '" alt=""></button>'; }).join('') : '';
    // Couleurs
    var k = BY.couleur[sel.couleur];
    pm['color-name'].textContent = k.nom;
    pm.colors.innerHTML = p.couleurs.map(function (c) {
      var kk = BY.couleur[c.code], ok = couleurDispo(p, c.code);
      return '<button class="pm-color" type="button" data-color="' + c.code + '" aria-pressed="' + (c.code === sel.couleur) + '"' + (ok ? '' : ' disabled') + ' title="' + esc(kk.nom) + (ok ? '' : ' (épuisé)') + '"><span class="swatch" style="background:' + kk.hex + '"></span><span>' + esc(kk.nom) + '</span></button>';
    }).join('');
    // Tailles avec disponibilité de la couleur choisie
    pm.sizes.innerHTML = ts.map(function (t) {
      var q = p.disponibilite === 'disponible' ? stock(p, sel.couleur, t) : 0, e = etat(q);
      return '<button class="size size--' + e + '" type="button" data-size="' + esc(t) + '" aria-pressed="' + (t === sel.taille) + '"' + (q ? '' : ' disabled') +
        ' aria-label="' + esc(t) + (e === 'low' ? ', dernières pièces' : e === 'out' ? ', épuisé' : '') + '">' + esc(t) + (e === 'low' ? '<i aria-hidden="true"></i>' : '') + '</button>';
    }).join('');
    var q = sel.taille ? stock(p, sel.couleur, sel.taille) : 0;
    pm['size-state'].textContent = !sel.taille ? '' : etat(q) === 'low' ? 'Plus que ' + q + ' pièce' + (q > 1 ? 's' : '') + ' en ' + sel.taille + '.' : 'Taille ' + sel.taille + ' disponible.';
    pm['size-state'].className = 'pm__state' + (etat(q) === 'low' ? ' is-low' : '');
    // Quantité et actions
    if (sel.taille) sel.qte = Math.max(1, Math.min(sel.qte, q));
    pm.qty.textContent = sel.qte;
    var ready = !!sel.taille && q > 0, bientot = p.disponibilite === 'bientot';
    if (bientot) {
      pm.wa.innerHTML = icon('whatsapp') + 'Me prévenir sur WhatsApp';
      pm.wa.href = waURL('Bonjour, pouvez-vous me prévenir quand « ' + p.nom + ' » (' + p.ref + ') sera disponible ? Merci.');
      pm.wa.classList.remove('is-disabled'); pm.wa.removeAttribute('aria-disabled');
      pm.add.hidden = true; pm.hint.textContent = 'Article en cours de production : nous vous écrivons dès son arrivée.';
    } else {
      pm.add.hidden = false;
      pm.wa.innerHTML = icon('whatsapp') + 'Commander sur WhatsApp';
      if (!REF.whatsapp) ready = false;
      pm.wa.classList.toggle('is-disabled', !ready); pm.wa.setAttribute('aria-disabled', String(!ready));
      pm.add.disabled = !ready;
      pm.wa.href = ready ? waURL('Bonjour, je souhaite commander :\n\n' + ligneMsg(p, sel.couleur, sel.taille, sel.qte, pr.final) +
        '\n\nTOTAL : ' + fcfa(pr.final * sel.qte) + '\n\nMerci de me confirmer la disponibilité et les modalités de livraison.') : '#';
      pm.hint.classList.remove('modal__hint--error');
      pm.hint.textContent = !REF.whatsapp ? 'Commande momentanément indisponible, contactez-nous au ' + REF.telephone_affiche + '.' : ready ? 'WhatsApp s’ouvre avec votre message prérempli : vérifiez-le puis appuyez sur Envoyer.' : 'Choisissez une couleur et une taille pour continuer.';
    }
  }
  /* Zoom au clic sur la photo principale (CDC 7) : la loupe suit le pointeur ; second clic ou Échap pour sortir */
  function toggleZoom(box, e) {
    var on = !box.classList.contains('is-zoomed');
    box.classList.toggle('is-zoomed', on);
    if (on) moveZoom(box, e); else pm.img.style.transformOrigin = '';
  }
  function moveZoom(box, e) {
    var r = box.getBoundingClientRect(), x = e.clientX != null ? (e.clientX - r.left) / r.width : .5, y = e.clientY != null ? (e.clientY - r.top) / r.height : .5;
    pm.img.style.transformOrigin = Math.round(x * 100) + '% ' + Math.round(y * 100) + '%';
  }
  if (modal) modal.addEventListener('mousemove', function (e) { var b = e.target.closest('.pm__main.is-zoomed'); if (b) moveZoom(b, e); });
  function shareURL(p) { return location.href.split('#')[0].split('?')[0].replace(/[^/]*$/, '') + 'store.html#produit=' + p.ref; }
  function share(p) {
    var url = shareURL(p) + '&utm_source=partage';
    var data = { title: p.nom + ' · LTDD', text: p.nom + ' – ' + fcfa(prix(p).final), url: url };
    if (navigator.share) { navigator.share(data).catch(function () {}); }
    else if (navigator.clipboard) { navigator.clipboard.writeText(url).then(function () { toast('Lien copié dans le presse-papiers'); }, function () { toast('Copie impossible'); }); }
    else { toast('Partage indisponible sur ce navigateur'); }
  }
  if (modal) {
    modal.addEventListener('click', function (e) {
      var t;
      if ((t = e.target.closest('[data-color]')) && !t.disabled) {
        sel.couleur = t.getAttribute('data-color'); sel.img = 0;
        if (sel.taille && !stock(cur, sel.couleur, sel.taille)) sel.taille = null;
        renderProduct(false);
      } else if ((t = e.target.closest('[data-size]')) && !t.disabled) { sel.taille = t.getAttribute('data-size'); renderProduct(false); }
      else if ((t = e.target.closest('[data-img]'))) { sel.img = +t.getAttribute('data-img'); renderProduct(false); }
      else if ((t = e.target.closest('[data-pm-qty]'))) {
        var max = sel.taille ? stock(cur, sel.couleur, sel.taille) : 1;
        var n = sel.qte + +t.getAttribute('data-pm-qty'); if (n > max && sel.taille) toast('Stock maximum atteint pour cette taille');
        sel.qte = Math.max(1, Math.min(max, n)); renderProduct(false);
      }
      else if ((t = e.target.closest('[data-open-product]'))) { openProduct(t.getAttribute('data-open-product')); }
      else if (e.target.closest('[data-pm="share"]')) { share(cur); }
      else if (e.target.closest('[data-pm="full"]')) { e.preventDefault(); openProduct(cur.ref); }
      else if (e.target.closest('[data-close="product"]')) { closeProduct(); }
      else if ((t = e.target.closest('.pm__main')) && !e.target.closest('.product-card__badges')) { toggleZoom(t, e); }
    });
    pm.wa.addEventListener('click', function (e) {
      if (pm.wa.getAttribute('aria-disabled') === 'true') { e.preventDefault(); pm.hint.textContent = sel.taille ? 'Taille indisponible.' : 'Veuillez choisir une taille.'; pm.hint.classList.add('modal__hint--error'); }
    });
    pm.add.addEventListener('click', function () {
      addToCart(cur.ref, sel.couleur, sel.taille, sel.qte);
      closeProduct(); toast('« ' + cur.nom + ' » ajouté au panier');
    });
  }

  /* Délégation sur toutes les pages : Commander / Détails / Partager */
  document.addEventListener('click', function (e) {
    var order = e.target.closest('[data-order]'), det = e.target.closest('[data-details]'), sh = e.target.closest('[data-share]');
    var host = (order || det || sh) && (order || det || sh).closest('[data-ref]');
    if (!host || !DATA) return;
    var ref = host.getAttribute('data-ref');
    e.preventDefault();
    if (order) openProduct(ref, 'quick');
    else if (det) openProduct(ref);
    else share(BY.produit[ref]);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var z = modal && $('.pm__main.is-zoomed', modal);
    if (z) { z.classList.remove('is-zoomed'); return; }
    closeProduct();
  });
  function syncFromURL() {
    var m = /^#produit=([\w-]+)/.exec(location.hash);
    var st = history.state && history.state.ltddProduit !== undefined;
    if (m) openProduct(m[1], null, true);
    else if (!st) closeProduct(true);
  }
  window.addEventListener('popstate', syncFromURL);
  window.addEventListener('hashchange', syncFromURL);

  /* ======================================================================
     4. RECHERCHE : suggestions pendant la saisie (CDC 6.7)
     ====================================================================== */
  function texteProduit(p) {
    var s = BY.serie[p.serie];
    return norm([p.nom, p.ref, 'ltdd le temps de dieu', s && s.nom, BY.cat[p.categories.article].nom].concat(p.categories.public.map(function (c) { return BY.cat[c].nom; })).concat(p.couleurs.map(function (c) { return BY.couleur[c.code].nom; })).join(' '));
  }
  function recherche(q) {
    var mots = norm(q).split(/\s+/).filter(Boolean).map(function (m) { return m.replace(/s$/, ''); });
    if (!mots.length) return DATA.produits.slice();
    return DATA.produits.filter(function (p) { var t = texteProduit(p); return mots.every(function (m) { return t.indexOf(m) > -1; }); });
  }
  function initSuggest() {
    var input = $('#q'); if (!input) return;
    var box = document.createElement('div'); box.className = 'suggest'; box.setAttribute('role', 'listbox'); box.setAttribute('aria-label', 'Suggestions');
    input.form.parentNode.insertBefore(box, input.form.nextSibling);
    input.addEventListener('input', function () {
      var q = input.value.trim();
      if (q.length < 2) { box.innerHTML = ''; return; }
      var r = recherche(q).slice(0, 5);
      box.innerHTML = r.length ? r.map(function (p) {
        return '<a class="suggest__item" role="option" href="store.html?q=' + encodeURIComponent(q) + '#produit=' + p.ref + '"><img src="' + imagePrincipale(p) + '" alt=""><span><b>' + esc(p.nom) + '</b><small>' + esc(serieNom(p)) + '</small></span>' + prixHTML(p, 'suggest__price') + '</a>';
      }).join('') + '<a class="suggest__all" href="store.html?q=' + encodeURIComponent(q) + '">Voir tous les résultats pour « ' + esc(q) + ' »</a>'
        : '<p class="suggest__none">Aucun article pour « ' + esc(q) + ' ». Essayez « hoodie », « bandeau » ou « casquette ».</p>';
    });
  }

  /* ======================================================================
     5. STORE : filtres combinables, tri, chargement progressif (CDC 6.6)
     ====================================================================== */
  var PAGE = 12;
  var FACETS = ['public', 'article', 'serie', 'taille', 'couleur'];
  var PRIX = [{ v: 'lt10', l: 'Moins de 10 000 FCFA', t: function (n) { return n < 10000; } }, { v: '10-20', l: '10 000 à 20 000 FCFA', t: function (n) { return n >= 10000 && n <= 20000; } }, { v: 'gt20', l: 'Plus de 20 000 FCFA', t: function (n) { return n > 20000; } }];
  var SELECTIONS = { 'nouveautes': 'Nouveautés', 'best-sellers': 'Best-sellers', 'coups-de-coeur': 'Coups de cœur' };
  var TRIS = [['pertinence', 'Pertinence'], ['nouveautes', 'Nouveautés'], ['prix-asc', 'Prix croissant'], ['prix-desc', 'Prix décroissant'], ['popularite', 'Popularité']];

  function initStore(root) {
    var fixed = {}; try { fixed = JSON.parse(root.getAttribute('data-fixed') || '{}'); } catch (e) {}
    var qs = new URLSearchParams(location.search);
    if (root.hasAttribute('data-serie-param')) { var sp = qs.get('s'); if (sp && BY.serie[sp]) fixed.serie = [sp]; else fixed.serie = [REF.series[0].slug]; }
    var st = { tri: qs.get('tri') || 'pertinence', q: qs.get('q') || '', selection: qs.get('selection') || '', dispo: qs.get('dispo') === '1', promo: qs.get('promo') === '1', prix: qs.get('prix') || '', shown: PAGE };
    if (st.tri === 'nouveautes' && !qs.get('selection')) { /* lien « Nouveautés » du menu : tri par date */ }
    FACETS.forEach(function (f) { st[f] = (qs.get(f) || '').split(',').filter(Boolean); });
    var el = {
      filters: $('[data-filters]', root), results: $('[data-results]', root), count: $('[data-count]', root), active: $('[data-active]', root),
      more: $('[data-more]', root), progress: $('[data-progress]', root), empty: $('[data-empty]', root), sort: $('[data-sort]', root),
      toggle: $('[data-filters-open]', root), apply: $('[data-filters-apply]', root), hero: $('[data-store-hero]')
    };
    el.sort.innerHTML = TRIS.map(function (t) { return '<option value="' + t[0] + '"' + (t[0] === st.tri ? ' selected' : '') + '>' + t[1] + '</option>'; }).join('');

    function val(f) { return (fixed[f] || []).concat(st[f]); }
    function match(p, skip) {
      var pr = prix(p).final;
      if (fixed.promo && !campagne(p)) return false;
      if (fixed.marque && fixed.marque.indexOf(p.marque) < 0) return false;
      if (st.q && recherche(st.q).indexOf(p) < 0) return false;
      if (st.selection === 'nouveautes' && !p.mises_en_avant.nouveaute) return false;
      if (st.selection === 'best-sellers' && !p.mises_en_avant.best_seller) return false;
      if (st.selection === 'coups-de-coeur' && !p.mises_en_avant.coup_de_coeur) return false;
      if (skip !== 'dispo' && st.dispo && !produitDispo(p)) return false;
      if (skip !== 'promo' && st.promo && !campagne(p)) return false;
      if (skip !== 'prix' && st.prix) { var r = PRIX.filter(function (x) { return x.v === st.prix; })[0]; if (r && !r.t(pr)) return false; }
      var pub = val('public'); if (skip !== 'public' && pub.length && !pub.some(function (c) { return p.categories.public.indexOf(c) > -1; })) return false;
      var art = val('article'); if (skip !== 'article' && art.length && art.indexOf(p.categories.article) < 0) return false;
      var ser = val('serie'); if (skip !== 'serie' && ser.length && ser.indexOf(p.serie) < 0) return false;
      var col = val('couleur'); if (skip !== 'couleur' && col.length && !p.couleurs.some(function (c) { return col.indexOf(c.code) > -1; })) return false;
      var tai = val('taille'); if (skip !== 'taille' && tai.length) {
        var cols = col.length ? col : p.couleurs.map(function (c) { return c.code; });
        if (!tai.some(function (t) { return cols.some(function (c) { return stock(p, c, t) > 0; }); })) return false;
      }
      return true;
    }
    function count(f, v) {
      return DATA.produits.filter(function (p) {
        if (!match(p, f)) return false;
        if (f === 'public') return p.categories.public.indexOf(v) > -1;
        if (f === 'article') return p.categories.article === v;
        if (f === 'serie') return p.serie === v;
        if (f === 'couleur') return p.couleurs.some(function (c) { return c.code === v; });
        if (f === 'taille') return p.couleurs.some(function (c) { return stock(p, c.code, v) > 0; });
        if (f === 'dispo') return produitDispo(p);
        if (f === 'promo') return !!campagne(p);
        if (f === 'prix') return PRIX.filter(function (x) { return x.v === v; })[0].t(prix(p).final);
        return true;
      }).length;
    }
    function sorted(list) {
      var l = list.slice();
      var by = {
        'pertinence': function (a, b) { return (produitDispo(b) - produitDispo(a)) || (DATA.produits.indexOf(a) - DATA.produits.indexOf(b)); },
        'nouveautes': function (a, b) { return b.date_ajout.localeCompare(a.date_ajout); },
        'prix-asc': function (a, b) { return prix(a).final - prix(b).final; },
        'prix-desc': function (a, b) { return prix(b).final - prix(a).final; },
        'popularite': function (a, b) { return (b.mises_en_avant.best_seller - a.mises_en_avant.best_seller) || (b.mises_en_avant.coup_de_coeur - a.mises_en_avant.coup_de_coeur); }
      }[st.tri] || null;
      return by ? l.sort(by) : l;
    }

    function groupe(id, titre, body, open) { return '<details class="fgroup" ' + (open ? 'open' : '') + ' data-group="' + id + '"><summary>' + titre + icon('chevron-down') + '</summary><div class="fgroup__body">' + body + '</div></details>'; }
    function checks(f, items) {
      return items.map(function (it) {
        var n = count(f, it.v), on = st[f].indexOf(it.v) > -1;
        return '<label class="fcheck' + (!n && !on ? ' is-empty' : '') + '"><input type="checkbox" data-f="' + f + '" value="' + it.v + '"' + (on ? ' checked' : '') + (!n && !on ? ' disabled' : '') + '><span>' + esc(it.l) + '</span><small>' + n + '</small></label>';
      }).join('');
    }
    function renderFilters() {
      var h = '';
      var cats = function (type) { return REF.categories.filter(function (c) { return c.type === type; }).map(function (c) { return { v: c.slug, l: c.nom }; }); };
      if (!fixed.public) h += groupe('public', 'Public', checks('public', cats('public')), true);
      if (!fixed.article) h += groupe('article', 'Type d’article', checks('article', cats('article')), true);
      if (!fixed.serie) h += groupe('serie', 'Série', checks('serie', REF.series.map(function (s) { return { v: s.slug, l: s.nom }; })), false);
      var allSizes = REF.grilles_tailles.adulte.tailles.concat(REF.grilles_tailles.enfant.tailles, REF.grilles_tailles.pointures.tailles, ['Unique']);
      h += groupe('taille', 'Taille', '<div class="fsizes">' + allSizes.map(function (t) {
        var n = count('taille', t), on = st.taille.indexOf(t) > -1;
        return n || on ? '<button type="button" class="size' + '" data-f="taille" data-v="' + t + '" aria-pressed="' + on + '">' + t + '</button>' : '';
      }).join('') + '</div><p class="fnote">Tailles en stock dans la sélection.</p>', true);
      h += groupe('couleur', 'Couleur', '<div class="fcolors">' + REF.couleurs.map(function (c) {
        var n = count('couleur', c.code), on = st.couleur.indexOf(c.code) > -1;
        return n || on ? '<button type="button" class="fcolor" data-f="couleur" data-v="' + c.code + '" aria-pressed="' + on + '" title="' + esc(c.nom) + '"><span class="swatch" style="background:' + c.hex + '"></span><span>' + esc(c.nom) + '</span></button>' : '';
      }).join('') + '</div>', true);
      h += groupe('prix', 'Prix', PRIX.map(function (r) {
        var n = count('prix', r.v), on = st.prix === r.v;
        return '<label class="fcheck' + (!n && !on ? ' is-empty' : '') + '"><input type="radio" name="prix" data-f="prix" value="' + r.v + '"' + (on ? ' checked' : '') + (!n && !on ? ' disabled' : '') + '><span>' + r.l + '</span><small>' + n + '</small></label>';
      }).join('') + (st.prix ? '<button class="btn-ghost fclear" type="button" data-f="prix" value="">Tous les prix</button>' : ''), false);
      h += groupe('autres', 'Disponibilité et promotions',
        '<label class="fswitch"><input type="checkbox" data-f="dispo"' + (st.dispo ? ' checked' : '') + '><span>En stock uniquement</span><small>' + count('dispo') + '</small></label>' +
        (fixed.promo ? '' : '<label class="fswitch"><input type="checkbox" data-f="promo"' + (st.promo ? ' checked' : '') + '><span>En promotion</span><small>' + count('promo') + '</small></label>'), true);
      // Conserver l'état ouvert/fermé des groupes entre deux rendus
      var openState = {}; $$('.fgroup', el.filters).forEach(function (g) { openState[g.getAttribute('data-group')] = g.open; });
      $('[data-filters-body]', el.filters).innerHTML = h;
      $$('.fgroup', el.filters).forEach(function (g) { var k = g.getAttribute('data-group'); if (k in openState) g.open = openState[k]; });
    }
    function chips() {
      var c = [];
      if (st.q) c.push(['q', '', 'Recherche : « ' + st.q + ' »']);
      if (st.selection) c.push(['selection', '', SELECTIONS[st.selection] || st.selection]);
      FACETS.forEach(function (f) {
        st[f].forEach(function (v) {
          var l = f === 'serie' ? 'Série ' + BY.serie[v].nom : f === 'couleur' ? BY.couleur[v].nom : f === 'taille' ? 'Taille ' + v : BY.cat[v] ? BY.cat[v].nom : v;
          c.push([f, v, l]);
        });
      });
      if (st.prix) c.push(['prix', st.prix, PRIX.filter(function (x) { return x.v === st.prix; })[0].l]);
      if (st.dispo) c.push(['dispo', '', 'En stock']);
      if (st.promo) c.push(['promo', '', 'En promotion']);
      el.active.innerHTML = c.length ? c.map(function (x) { return '<button class="chip chip--on" type="button" data-rm="' + x[0] + '" data-v="' + esc(x[1]) + '">' + esc(x[2]) + icon('x') + '</button>'; }).join('') +
        '<button class="btn-ghost" type="button" data-reset>Tout effacer</button>' : '';
      var n = c.length; if (el.toggle) $('[data-nb]', el.toggle).textContent = n ? '(' + n + ')' : '';
    }
    function hero() {
      if (!el.hero || root.hasAttribute('data-serie-param') || fixed.promo) return;
      var t = 'Le Store', lead = 'Tout le streetwear LTDD : t-shirts, hoodies, ensembles, casquettes et accessoires, aux couleurs du Cameroun.', crumb = '';
      if (st.q) { t = 'Résultats pour « ' + st.q + ' »'; lead = 'Recherche dans les noms, références, séries et catégories.'; crumb = 'Recherche'; }
      else if (st.selection && SELECTIONS[st.selection]) { t = SELECTIONS[st.selection]; crumb = t; lead = { 'nouveautes': 'Les dernières pièces arrivées dans le Store.', 'best-sellers': 'Les articles les plus commandés sur WhatsApp.', 'coups-de-coeur': 'La sélection de l’équipe LTDD.' }[st.selection]; }
      else if (st.article.length === 1 && !st.public.length) { t = BY.cat[st.article[0]].nom; crumb = t; lead = 'Tous les articles « ' + t + ' » de la marque, toutes séries confondues.'; }
      else if (st.public.length === 1 && !st.article.length) { t = BY.cat[st.public[0]].nom; crumb = t; lead = 'La sélection ' + t.toLowerCase() + ' : combinez avec les filtres de taille, couleur ou série.'; }
      $('[data-hero-title]', el.hero).textContent = t;
      $('[data-hero-lead]', el.hero).textContent = lead;
      var bc = $('[data-hero-crumb]', el.hero); bc.hidden = !crumb; bc.textContent = crumb;
      $('[data-hero-store]', el.hero).toggleAttribute('aria-current', !crumb);
      document.title = (t === 'Le Store' ? 'Store' : t) + ' · Le Temps De Dieu (LTDD)';
      $$('[data-quick]', el.hero).forEach(function (a) { var v = a.getAttribute('data-quick'); a.setAttribute('aria-pressed', String(v ? st.public.length === 1 && st.public[0] === v : !st.public.length)); });
    }
    function syncURL() {
      var p = new URLSearchParams();
      if (root.hasAttribute('data-serie-param')) p.set('s', fixed.serie[0]);
      if (st.q) p.set('q', st.q);
      if (st.selection) p.set('selection', st.selection);
      FACETS.forEach(function (f) { if (st[f].length) p.set(f, st[f].join(',')); });
      if (st.prix) p.set('prix', st.prix); if (st.dispo) p.set('dispo', '1'); if (st.promo) p.set('promo', '1');
      if (st.tri !== 'pertinence') p.set('tri', st.tri);
      var s = p.toString();
      try { history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash); } catch (e) {}
    }
    var lastList = [];
    function render(opts) {
      opts = opts || {};
      var list = sorted(DATA.produits.filter(function (p) { return match(p); }));
      lastList = list;
      if (!opts.keepFilters) renderFilters();
      chips(); hero();
      el.count.innerHTML = '<b>' + list.length + '</b> article' + (list.length > 1 ? 's' : '');
      if (el.apply) el.apply.textContent = 'Voir les ' + list.length + ' article' + (list.length > 1 ? 's' : '');
      el.empty.hidden = !!list.length;
      if (!list.length) {
        var sug = DATA.produits.filter(function (p) { return p.mises_en_avant.best_seller; }).slice(0, 4);
        $('[data-empty-grid]', el.empty).innerHTML = sug.map(carte).join('');
        reveal($$('.product-card', el.empty));
      }
      var shown = list.slice(0, st.shown);
      el.results.classList.remove('is-refresh'); void el.results.offsetWidth; if (!reduceMotion && !opts.append) el.results.classList.add('is-refresh');
      if (opts.append) {
        var before = el.results.children.length;
        el.results.insertAdjacentHTML('beforeend', shown.slice(before).map(carte).join(''));
        reveal(Array.prototype.slice.call(el.results.children, before));
      } else {
        el.results.innerHTML = shown.map(carte).join('');
        reveal($$('.product-card', el.results));
      }
      el.more.hidden = list.length <= st.shown;
      el.progress.textContent = list.length ? 'Vous avez vu ' + shown.length + ' article' + (shown.length > 1 ? 's' : '') + ' sur ' + list.length + '.' : '';
      el.progress.style.setProperty('--p', list.length ? shown.length / list.length : 0);
      syncURL();
    }
    // Interactions des filtres
    el.filters.addEventListener('change', function (e) {
      var i = e.target, f = i.getAttribute('data-f'); if (!f) return;
      if (f === 'dispo' || f === 'promo') st[f] = i.checked;
      else if (f === 'prix') st.prix = i.value;
      else { var v = i.value; st[f] = i.checked ? st[f].concat(v) : st[f].filter(function (x) { return x !== v; }); }
      st.shown = PAGE; render();
    });
    el.filters.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-f]'); if (!b) return;
      var f = b.getAttribute('data-f');
      if (f === 'prix') { st.prix = ''; }
      else { var v = b.getAttribute('data-v'); st[f] = st[f].indexOf(v) > -1 ? st[f].filter(function (x) { return x !== v; }) : st[f].concat(v); }
      st.shown = PAGE; render();
    });
    root.addEventListener('click', function (e) {
      var rm = e.target.closest('[data-rm]'), rs = e.target.closest('[data-reset]');
      if (rm) {
        var f = rm.getAttribute('data-rm'), v = rm.getAttribute('data-v');
        if (f === 'q' || f === 'selection' || f === 'prix') st[f] = ''; else if (f === 'dispo' || f === 'promo') st[f] = false; else st[f] = st[f].filter(function (x) { return x !== v; });
        st.shown = PAGE; render();
      }
      if (rs) { st.q = ''; st.selection = ''; st.prix = ''; st.dispo = false; st.promo = false; FACETS.forEach(function (f) { st[f] = []; }); st.shown = PAGE; render(); }
    });
    if (el.hero) el.hero.addEventListener('click', function (e) {
      var a = e.target.closest('[data-quick]'); if (!a) return; e.preventDefault();
      var v = a.getAttribute('data-quick'); st.public = v ? [v] : []; st.shown = PAGE; render();
    });
    el.sort.addEventListener('change', function () { st.tri = el.sort.value; st.shown = PAGE; render({ keepFilters: true }); });
    el.more.addEventListener('click', function () { st.shown += PAGE; render({ append: true, keepFilters: true }); });
    // Filtres en tiroir sur mobile
    var panel = $('.filters', root);
    function openF(on) {
      panel.classList.toggle('is-open', on); document.body.classList.toggle('is-locked', on);
      if (el.toggle) el.toggle.setAttribute('aria-expanded', String(on));
      if (on) setTimeout(function () { var c = $('[data-filters-close]', panel); if (c) c.focus(); }, 50);
    }
    if (el.toggle) el.toggle.addEventListener('click', function () { openF(true); });
    panel.addEventListener('click', function (e) { if (e.target === panel && panel.classList.contains('is-open')) openF(false); }); // zone sombre à droite du tiroir
    $$('[data-filters-close], [data-filters-apply]', root).forEach(function (b) { b.addEventListener('click', function () { openF(false); if (el.toggle) el.toggle.focus(); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && panel.classList.contains('is-open')) openF(false); });

    // En-tête de la page Série
    if (root.hasAttribute('data-serie-param')) {
      var s = BY.serie[fixed.serie[0]], h = $('[data-serie-hero]');
      if (h && s) {
        $('[data-s="nom"]', h).textContent = s.nom; $('[data-s="desc"]', h).textContent = s.description;
        var im = $('[data-s="img"]', h); im.src = s.visuel; im.alt = 'Motif de la série ' + s.nom; im.parentNode.classList.toggle('is-dark', s.fond === 'sombre');
        $('[data-s="crumb"]', h).textContent = 'Série ' + s.nom;
        var n = DATA.produits.filter(function (p) { return p.serie === s.slug; });
        $('[data-s="meta"]', h).textContent = n.length + ' article' + (n.length > 1 ? 's' : '') + ' · ' + Array.from(new Set(n.map(function (p) { return BY.cat[p.categories.article].nom; }))).join(', ');
        document.title = 'Série ' + s.nom + ' · Le Temps De Dieu (LTDD)';
        $$('[data-serie-nav] a').forEach(function (a) { if (a.getAttribute('href') === 'serie.html?s=' + s.slug) a.setAttribute('aria-current', 'page'); });
      }
    }
    render();
  }

  /* Page Séries : nombre d'articles par série */
  function initSeries() {
    $$('[data-serie-count]').forEach(function (el) {
      var s = el.getAttribute('data-serie-count'), l = DATA.produits.filter(function (p) { return p.serie === s; });
      el.textContent = l.length + ' article' + (l.length > 1 ? 's' : '') + ' · ' + Array.from(new Set(l.map(function (p) { return BY.cat[p.categories.article].nom; }))).join(', ');
    });
  }

  /* ======================================================================
     6. PAGE PANIER ET COMMANDE (CDC ch. 10)
     ====================================================================== */
  function initCheckout(root) {
    var el = { lines: $('[data-co-lines]', root), sum: $('[data-co-summary]', root), form: $('[data-co-form]', root), send: $('[data-co-send]', root),
      zone: $('[name="zone"]', root), done: $('[data-co-done]', root), recap: $('[data-co-recap]', root), steps: $$('[data-step]'), body: $('[data-co-body]', root), empty: $('[data-co-empty]', root) };
    el.zone.innerHTML = '<option value="">Choisissez votre ville ou quartier</option>' + REF.livraison.zones.map(function (z, i) { return '<option value="' + i + '">' + esc(z.nom) + ' · ' + (z.tarif == null ? 'tarif à confirmer' : fcfa(z.tarif)) + ' · ' + esc(z.delai) + '</option>'; }).join('');
    $('[data-co-pickup]', root).textContent = REF.livraison.retrait;
    function mode() { var m = $('[name="mode"]:checked', root); return m ? m.value : 'livraison'; }
    function frais() { if (mode() === 'retrait') return 0; var z = REF.livraison.zones[el.zone.value]; return z ? z.tarif : undefined; }
    var sent = false;
    function renderLines() {
      el.body.hidden = !cart.length && !sent; el.empty.hidden = !!cart.length || sent;
      el.lines.innerHTML = cart.map(function (l, i) {
        var x = ligne(l), ko = x.dispo < l.qte;
        return '<div class="co-line' + (ko ? ' is-ko' : '') + '"><img src="' + imagePrincipale(x.p) + '" alt="">' +
          '<div class="co-line__info"><a class="co-line__name" href="#produit=' + x.p.ref + '">' + esc(x.p.nom) + '</a><p class="co-line__meta">Réf. ' + x.p.ref + ' · Couleur : ' + esc(x.couleur.nom) + ' · Taille : ' + esc(l.taille) + '</p>' +
          '<p class="co-line__pu">PU ' + fcfa(x.pu) + (x.ref ? ' <s>' + fcfa(x.ref) + '</s>' : '') + '</p>' + (ko ? '<p class="field-error">Plus que ' + x.dispo + ' en stock pour cette variante : ajustez la quantité.</p>' : '') + '</div>' +
          '<div class="qty"><button type="button" data-cart-qty="' + i + '" data-d="-1" aria-label="Diminuer">' + icon('minus') + '</button><output>' + l.qte + '</output><button type="button" data-cart-qty="' + i + '" data-d="1" aria-label="Augmenter">' + icon('plus') + '</button></div>' +
          '<p class="co-line__total">' + fcfa(x.total) + '</p><button class="icon-btn" type="button" data-cart-del="' + i + '" aria-label="Retirer ' + esc(x.p.nom) + '">' + icon('trash') + '</button></div>';
      }).join('');
      renderSummary();
    }
    function renderSummary() {
      var t = cartTotals(), f = frais();
      el.sum.innerHTML = '<div><span>Sous-total (' + cartCount() + ' article' + (cartCount() > 1 ? 's' : '') + ')</span><span>' + fcfa(t.brut) + '</span></div>' +
        (t.remise ? '<div class="is-sale"><span>Remise soldes</span><span>−' + fcfa(t.remise) + '</span></div>' : '') +
        '<div><span>Livraison</span><span>' + (mode() === 'retrait' ? 'Gratuit (retrait)' : f == null ? 'À confirmer' : fcfa(f)) + '</span></div>' +
        '<div class="co-total"><span>Total</span><span>' + fcfa(t.net + (f || 0)) + (mode() !== 'retrait' && f == null ? ' + livraison' : '') + '</span></div>';
    }
    window.LTDD_onCart = function () { renderLines(); renderDrawer(); };
    root.addEventListener('click', cartClick);
    root.addEventListener('change', function (e) {
      if (e.target.name === 'mode') { $('[data-co-delivery]', root).hidden = mode() === 'retrait'; $('[data-co-pickup-box]', root).hidden = mode() !== 'retrait'; }
      renderSummary();
    });
    function field(n) { return $('[name="' + n + '"]', root); }
    function check() {
      var ok = true, first = null;
      $$('.field-error[data-for]', root).forEach(function (x) { x.remove(); });
      function err(n, msg) { var i = field(n); i.setAttribute('aria-invalid', 'true'); var p = document.createElement('p'); p.className = 'field-error'; p.setAttribute('data-for', n); p.textContent = msg; i.insertAdjacentElement('afterend', p); ok = false; first = first || i; }
      $$('[aria-invalid]', root).forEach(function (i) { i.removeAttribute('aria-invalid'); });
      if (!field('nom').value.trim()) err('nom', 'Indiquez votre nom complet.');
      if (!/^\+?[\d\s.-]{8,}$/.test(field('tel').value.trim())) err('tel', 'Indiquez un numéro de téléphone ou WhatsApp valide.');
      if (mode() === 'livraison') {
        if (el.zone.value === '') err('zone', 'Choisissez votre ville ou quartier.');
        if (!field('adresse').value.trim()) err('adresse', 'Indiquez une adresse ou un point de repère.');
      }
      if (cart.some(function (l) { return ligne(l).dispo < l.qte; })) { ok = false; toast('Une variante n’est plus disponible en quantité suffisante'); }
      if (first) first.focus();
      return ok;
    }
    function refCommande() { var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); }; return 'CMD-' + String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + '-' + String(Math.floor(1000 + Math.random() * 9000)); }
    function message(ref) {
      var t = cartTotals(), f = frais(), z = REF.livraison.zones[el.zone.value];
      var loc = mode() === 'retrait' ? 'Retrait en boutique' : (z ? z.nom : '') + (field('adresse').value.trim() ? ', ' + field('adresse').value.trim() : '');
      return 'Bonjour, je souhaite passer la commande suivante :\n\n' +
        'Référence : ' + ref + '\nClient : ' + field('nom').value.trim() + '\nTéléphone : ' + field('tel').value.trim() + '\nVille / quartier : ' + loc + '\n\nArticles :\n' +
        cart.map(function (l) { var x = ligne(l); return ligneMsg(x.p, l.couleur, l.taille, l.qte, x.pu); }).join('\n') +
        '\n\nSous-total : ' + fcfa(t.brut) + '\nRemise : ' + fcfa(t.remise) + '\nLivraison : ' + (mode() === 'retrait' ? 'Retrait (gratuit)' : f == null ? 'À confirmer' : fcfa(f)) +
        '\nTOTAL : ' + fcfa(t.net + (f || 0)) + (mode() !== 'retrait' && f == null ? ' + livraison' : '') +
        '\n\nMode de réception : ' + (mode() === 'retrait' ? 'Retrait' : 'Livraison') + '\nCommentaire : ' + (field('commentaire').value.trim() || '-') +
        '\n\nMerci de me confirmer la disponibilité et les modalités de règlement.';
    }
    if (!REF.whatsapp) { // CDC 10.7 : numéro administrateur non configuré
      el.send.disabled = true; el.send.setAttribute('aria-disabled', 'true');
      var nn = document.createElement('p'); nn.className = 'field-error co-nonum'; nn.setAttribute('role', 'status');
      nn.textContent = 'Commande momentanément indisponible, contactez-nous au ' + REF.telephone_affiche + '.';
      el.send.insertAdjacentElement('afterend', nn);
    }
    el.send.addEventListener('click', function (e) {
      e.preventDefault();
      if (!REF.whatsapp) return;
      if (!cart.length || !check()) return;
      var ref = refCommande(), msg = message(ref);
      // Démonstration : en production, la demande est enregistrée côté serveur (état « Transmise ») avant l'ouverture de WhatsApp (CDC 10.5)
      try { var h = JSON.parse(localStorage.getItem('ltdd-commandes') || '[]'); h.push({ ref: ref, date: new Date().toISOString(), etat: 'transmise', lignes: cart, message: msg }); localStorage.setItem('ltdd-commandes', JSON.stringify(h)); } catch (x) {}
      window.open(waURL(msg), '_blank', 'noopener');
      el.recap.textContent = msg;
      $('[data-co-ref]', root).textContent = ref;
      $('[data-co-retry]', root).href = waURL(msg);
      $('[data-co-web]', root).href = waURL(msg, true);
      sent = true; root.classList.add('is-sent'); el.done.hidden = false;
      el.steps.forEach(function (s, i) { s.classList.toggle('is-done', i < 2); s.classList.toggle('is-current', i === 2); });
      cart = []; saveCart();
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
    $('[data-co-copy]', root).addEventListener('click', function () {
      if (navigator.clipboard) navigator.clipboard.writeText(el.recap.textContent).then(function () { toast('Récapitulatif copié'); }, function () { toast('Copie impossible : sélectionnez le texte'); });
    });
    $('[data-co-next]', root).addEventListener('click', function () {
      if (!cart.length) return;
      this.hidden = true; el.send.hidden = false;
      el.form.hidden = false; el.steps[1].classList.add('is-current'); el.steps[0].classList.add('is-done');
      el.form.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      setTimeout(function () { field('nom').focus({ preventScroll: true }); }, 400);
    });
    renderLines();
  }

  /* ======================================================================
     7. DÉMARRAGE
     ====================================================================== */
  load().then(function (d) {
    if (!d) { console.error('Catalogue introuvable (data/produits.json ou data/produits.js)'); return; }
    index(d);
    loadCart(); updateCount();
    var list = $('[data-cart-list]'); if (list) list.addEventListener('click', cartClick);
    window.LTDD = { renderCart: renderDrawer, closeProduct: closeProduct, openProduct: openProduct, data: DATA };
    initSuggest();
    var store = $('[data-listing]'); if (store) initStore(store);
    var co = $('[data-checkout]'); if (co) initCheckout(co);
    if ($('[data-serie-count]')) initSeries();
    reveal($$('.products .product-card').filter(function (c) { return !c.closest('[data-listing]') && !c.closest('[hidden]'); }));
    var m = /^#produit=([\w-]+)/.exec(location.hash); if (m) openProduct(m[1]);
  });
})();
