/* LTDD · Maquette de l'administration (CDC partie B).
   Données lues dans ../data/*.js (copies des fichiers .json). Les modifications sont gardées
   dans le navigateur (localStorage « ltdd-admin-v1 ») pour la démonstration : elles ne changent
   pas la vitrine. En production, chaque action passe par le serveur (droits, journal, validation). */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ic(n, c) { return '<svg class="icon' + (n === 'whatsapp' ? ' icon-fill' : '') + (c ? ' ' + c : '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
  function fcfa(n) { return (Math.round(n) || 0).toLocaleString('fr-FR').replace(/ |\s/g, ' ') + ' FCFA'; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function slugify(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function getp(o, p) { return p.split('.').reduce(function (a, k) { return a == null ? a : a[k]; }, o); }
  function setp(o, p, v) { var k = p.split('.'), l = k.pop(); k.forEach(function (x) { if (o[x] == null || typeof o[x] !== 'object') o[x] = {}; o = o[x]; }); o[l] = v; }
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SKEY = 'ltdd-admin-session';
  function session() { try { return JSON.parse(sessionStorage.getItem(SKEY)); } catch (e) { return null; } }
  var ROLES = { SA: 'Super administrateur', AB: 'Administrateur boutique', ED: 'Éditeur de contenu', GC: 'Gestionnaire des commandes' };

  /* ================================================================ CONNEXION (CDC 12.1, 12.2) */
  if (document.body.classList.contains('adm-login-page')) {
    var f = $('[data-login]'), fg = $('[data-forgot-form]'), err = $('[data-login-err]');
    var fails = +(sessionStorage.getItem('ltdd-admin-fails') || 0);
    var USERS = { 'promoteur@ltdd.cm': { nom: 'Tchatcho Mballa', role: 'SA' }, 'boutique@ltdd.cm': { nom: 'Gérant boutique', role: 'AB' }, 'contenus@ltdd.cm': { nom: 'Community manager', role: 'ED' }, 'ventes@ltdd.cm': { nom: 'Vendeur', role: 'GC' } };
    $('[data-demo-fill]').addEventListener('click', function () { f.email.value = 'promoteur@ltdd.cm'; f.pass.value = 'LTDD2026demo'; f.pass.focus(); });
    $('[data-pass-toggle]').addEventListener('click', function () { var t = f.pass.type === 'password'; f.pass.type = t ? 'text' : 'password'; this.setAttribute('aria-label', t ? 'Masquer le mot de passe' : 'Afficher le mot de passe'); });
    function msg(t) { err.textContent = t; err.hidden = !t; }
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (fails >= 5) { msg('Compte verrouillé pendant 15 minutes après 5 tentatives. Réessayez plus tard ou réinitialisez votre mot de passe.'); return; }
      var em = f.email.value.trim().toLowerCase(), pw = f.pass.value;
      f.email.setAttribute('aria-invalid', /^\S+@\S+\.\S+$/.test(em) ? 'false' : 'true');
      f.pass.setAttribute('aria-invalid', pw ? 'false' : 'true');
      if (!/^\S+@\S+\.\S+$/.test(em) || !pw) { msg('Renseignez votre adresse e-mail et votre mot de passe.'); return; }
      if (USERS[em] && pw === 'LTDD2026demo') {
        sessionStorage.setItem(SKEY, JSON.stringify({ email: em, nom: USERS[em].nom, role: USERS[em].role, debut: Date.now() }));
        sessionStorage.removeItem('ltdd-admin-fails');
        var next = new URLSearchParams(location.search).get('next');
        location.href = next && /^[a-z-]+\.html/.test(next) ? next : 'tableau-de-bord.html';
        return;
      }
      fails++; sessionStorage.setItem('ltdd-admin-fails', fails);
      msg(fails >= 5 ? 'Compte verrouillé pendant 15 minutes après 5 tentatives.' : 'Adresse e-mail ou mot de passe incorrect.' + (fails >= 3 ? ' Il reste ' + (5 - fails) + ' tentative(s) avant le verrouillage.' : ''));
    });
    $('[data-forgot]').addEventListener('click', function () { f.hidden = true; fg.hidden = false; $('#fg-mail').focus(); });
    $('[data-back]').addEventListener('click', function () { fg.hidden = true; f.hidden = false; });
    fg.addEventListener('submit', function (e) { e.preventDefault(); $('[data-forgot-ok]').hidden = false; });
    if (new URLSearchParams(location.search).get('expire')) msg('Votre session a expiré après 30 minutes d\'inactivité. Reconnectez-vous.');
    return;
  }

  /* ================================================================ SESSION, RÔLE, MENU */
  var S = session();
  var here = location.pathname.split('/').pop() || 'tableau-de-bord.html';
  if (!S) { location.replace('index.html?next=' + encodeURIComponent(here + location.search + location.hash)); return; }
  var last = +(sessionStorage.getItem('ltdd-admin-last') || Date.now());
  if (Date.now() - last > 30 * 60 * 1000) { sessionStorage.removeItem(SKEY); location.replace('index.html?expire=1&next=' + encodeURIComponent(here)); return; }
  sessionStorage.setItem('ltdd-admin-last', Date.now());
  ['click', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function () { sessionStorage.setItem('ltdd-admin-last', Date.now()); }, { passive: true }); });

  // Matrice des permissions (CDC 13.1) : G = gérer, L = lire, - = aucun accès ; ordre SA AB ED GC
  var PERM = { dashboard: 'LLLL', categories: 'GGLL', series: 'GGLL', produits: 'GGLL', stock: 'GGLG', soldes: 'GGL-', accueil: 'GGG-', ambassadeurs: 'GGG-', rewards: 'GGG-',
    partenaires: 'GGG-', pages: 'GGG-', menus: 'GGG-', credit: 'GLL-', medias: 'GGGL', reseaux: 'GGG-', comptes: 'GL--', commandes: 'GG-G', messages: 'GG-G', livraison: 'GG-L',
    parametres: 'GL--', utilisateurs: 'G---', journal: 'L---' };
  var MODNAMES = { dashboard: 'Tableau de bord', categories: 'Types de catégories et catégories', series: 'Marques et séries', produits: 'Produits, variantes et référentiels', stock: 'Stock et disponibilité',
    soldes: 'Soldes et promotions', accueil: "Page d'accueil, slider, bandeau, mises en avant", ambassadeurs: 'Brand Ambassadors', rewards: 'Rewards', partenaires: 'Partenaires',
    pages: 'Pages institutionnelles', menus: 'Menus et pied de page', credit: '« Made by Crina Studio »', medias: 'Médiathèque', reseaux: 'Réseaux sociaux : partage et publications',
    comptes: 'Réseaux sociaux : comptes connectés', commandes: 'Commandes', messages: 'Messages de contact', livraison: 'Livraison et modes de réception',
    parametres: 'Paramètres généraux', utilisateurs: 'Utilisateurs et rôles', journal: "Journal d'activité" };
  function perm(mod, role) { var i = ['SA', 'AB', 'ED', 'GC'].indexOf(role || S.role); var c = (PERM[mod] || 'LLLL').charAt(i); return c === '-' ? '' : c; }
  function can(mod) { return perm(mod) === 'G'; }

  var MOD = document.body.getAttribute('data-mod');
  $$('[data-mod]', $('.adm-nav')).forEach(function (a) { if (!perm(a.getAttribute('data-mod'))) a.hidden = true; });
  $$('[data-group]').forEach(function (g) { if (!$$('.adm-nav__link:not([hidden])', g).length) g.hidden = true; });
  $$('[data-mod-need]').forEach(function (a) { if (!can(a.getAttribute('data-mod-need'))) a.hidden = true; });
  var P = perm(MOD);
  if (!P) { $('[data-denied]').hidden = false; $$('.adm-content > :not([data-denied])').forEach(function (n) { n.hidden = true; }); }
  else if (P === 'L' && MOD !== 'dashboard') { $('[data-readonly]').hidden = false; document.body.classList.add('is-readonly'); }
  var RO = P !== 'G';

  $('[data-user-name]').textContent = S.nom; $('[data-user-role]').textContent = ROLES[S.role];
  $('[data-user-initials]').textContent = S.nom.split(' ').map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase();
  var rs = $('[data-role-switch]'); rs.value = S.role;
  rs.addEventListener('change', function () { S.role = rs.value; sessionStorage.setItem(SKEY, JSON.stringify(S)); location.reload(); });
  $('[data-logout]').addEventListener('click', function () { sessionStorage.removeItem(SKEY); });
  $('[data-menu-open]').addEventListener('click', function () { document.body.classList.add('menu-open'); });
  $$('[data-menu-close]').forEach(function (b) { b.addEventListener('click', function () { document.body.classList.remove('menu-open'); }); });
  $('[data-theme-toggle]').addEventListener('click', function () {
    var r = document.documentElement, n = r.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    r.setAttribute('data-theme', n); try { localStorage.setItem('ltdd-admin-theme', n); } catch (e) {}
  });

  /* ================================================================ DONNÉES */
  var CAT = window.LTDD_CATALOGUE, CON = window.LTDD_CONTENUS, DEMO = window.LTDD_DEMO, PART = window.LTDD_PARTENAIRES;
  var REF = CAT.referentiels;
  var KEY = 'ltdd-admin-v1', saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { saved = {}; }
  var DEF = {
    produits: function () { return CAT.produits; }, types: function () { return REF.types_categories.map(function (t) { t.statut = t.statut || 'publie'; return t; }); },
    categories: function () { return REF.categories.map(function (c) { c.statut = c.statut || 'publie'; return c; }); },
    series: function () { return REF.series.map(function (s, i) { s.ordre = i + 1; s.statut = s.statut || 'publie'; return s; }); },
    marques: function () { return REF.marques; }, couleurs: function () { return REF.couleurs.map(function (c, i) { c.slug = c.code; c.ordre = i + 1; return c; }); },
    grilles: function () { return Object.keys(REF.grilles_tailles).map(function (k) { return { slug: k, nom: REF.grilles_tailles[k].nom, tailles: REF.grilles_tailles[k].tailles.join(', '), guide: '' }; }); },
    campagnes: function () { return REF.campagnes.map(function (c) { c.priorite = c.priorite || 1; c.portee = c.portee || 'produits'; c.compte_a_rebours = true; c.bandeau = true; c.statut = c.statut === 'active' ? 'en_cours' : c.statut; return c; }); },
    zones: function () { return REF.livraison.zones.map(function (z, i) { return { slug: 'zone-' + (i + 1), nom: z.nom, tarif: z.tarif, delai: z.delai, statut: 'publie' }; }); },
    partenaires: function () { return PART.partenaires.map(function (p) { p.accueil = true; p.page = true; p.onglet = true; return p; }); },
    ambassadeurs: function () { return CON.ambassadeurs; }, rewards: function () { return CON.rewards; }, pages: function () { return CON.pages; },
    sections: function () { return CON.accueil.sections; }, slides: function () { return CON.accueil.slides; }, bandeau: function () { return CON.accueil.bandeau; },
    menus: function () { return CON.menus; }, comptes: function () { return CON.reseaux.comptes; }, publications: function () { return CON.reseaux.publications; },
    commandes: function () { return DEMO.commandes; }, messages: function () { return DEMO.messages; }, utilisateurs: function () { return DEMO.utilisateurs; },
    journal: function () { return DEMO.journal.map(function (j, i) { return { slug: 'j' + i, date: j[0], qui: j[1], action: j[2], module: j[3], detail: j[4] }; }); },
    medias: function () { return CON.medias.map(function (m) { m.slug = m.fichier; return m; }); },
    bannieres: function () { return CON.accueil.bannieres; }, reassurance: function () { return CON.accueil.reassurance; },
    redirections: function () { return CON.parametres.redirections; },
  };
  var DATA = {};
  function get(n) { if (!DATA[n]) DATA[n] = saved[n] ? saved[n] : clone(DEF[n]()); return DATA[n]; }
  function persist(n) { saved[n] = DATA[n]; try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) {} }
  function log(action, module, detail) {
    var j = get('journal'), d = new Date();
    j.unshift({ slug: 'j' + Date.now(), date: d.toISOString().slice(0, 16).replace('T', ' '), qui: S.nom, action: action, module: module, detail: detail }); persist('journal');
  }
  var SERIE = {}, COUL = {}, CATS = {};
  function refresh() { SERIE = {}; get('series').forEach(function (s) { SERIE[s.slug] = s; }); COUL = {}; get('couleurs').forEach(function (c) { COUL[c.code] = c; }); CATS = {}; get('categories').forEach(function (c) { CATS[c.slug] = c; }); }
  refresh();
  function prodBy(ref) { return get('produits').filter(function (p) { return p.ref === ref; })[0]; }
  function stockTotal(p) { var t = 0; Object.keys(p.stock || {}).forEach(function (c) { Object.keys(p.stock[c]).forEach(function (s) { t += +p.stock[c][s] || 0; }); }); return t; }
  function lowVariants(p) { var l = [], seuil = (getForm('commerce').seuil_stock_faible || 2); Object.keys(p.stock || {}).forEach(function (c) { Object.keys(p.stock[c]).forEach(function (s) { var q = +p.stock[c][s]; if (q <= seuil) l.push({ c: c, s: s, q: q }); }); }); return l; }
  function activeCamp(p) { return get('campagnes').filter(function (c) { return c.slug === p.campagne && c.statut === 'en_cours'; })[0]; }
  function finalPrice(p) { var c = activeCamp(p); return c ? Math.round(p.prix * (1 - c.remise / 100) / 100) * 100 : p.prix; }
  function img(src) { return src ? '../' + src : ''; }

  /* ================================================================ UI COMMUNE */
  var toastEl = $('[data-toast]'), tt;
  function toast(m, bad) { $('span', toastEl).textContent = m; toastEl.classList.toggle('is-bad', !!bad); toastEl.classList.add('is-visible'); clearTimeout(tt); tt = setTimeout(function () { toastEl.classList.remove('is-visible'); }, 3000); }
  function confirmBox(title, text, yes) {
    var c = $('[data-confirm]'); $('[data-confirm-title]', c).textContent = title; $('[data-confirm-text]', c).textContent = text; $('[data-confirm-yes]', c).textContent = yes || 'Confirmer';
    c.hidden = false; $('[data-confirm-no]', c).focus();
    return new Promise(function (res) {
      function done(v) { c.hidden = true; $('[data-confirm-yes]', c).onclick = $('[data-confirm-no]', c).onclick = null; res(v); }
      $('[data-confirm-yes]', c).onclick = function () { done(true); }; $('[data-confirm-no]', c).onclick = function () { done(false); };
    });
  }
  var BADGE = {
    publie: ['ok', 'Publié'], brouillon: ['draft', 'Brouillon'], masque: ['muted', 'Masqué'], programme: ['info', 'Programmé'],
    en_cours: ['ok', 'En cours'], programmee: ['info', 'Programmée'], terminee: ['muted', 'Terminée'], desactivee: ['muted', 'Désactivée'], active: ['ok', 'En cours'],
    transmise: ['new', 'À confirmer'], confirmee: ['info', 'Confirmée'], preparation: ['info', 'En préparation'], livree: ['ok', 'Livrée / retirée'], annulee: ['bad', 'Annulée'], expiree: ['muted', 'Expirée'],
    transmis: ['new', 'Non lu'], traite: ['ok', 'Traité'], archive: ['muted', 'Archivé'],
    actif: ['ok', 'Actif'], desactive: ['muted', 'Désactivé'], connecte: ['ok', 'Connecté'], expire: ['warn', 'À reconnecter'], deconnecte: ['muted', 'Non connecté'], manuel: ['info', 'Mode manuel'],
    publiee: ['ok', 'Publiée'], echec: ['bad', 'Échec'],
    disponible: ['ok', 'Disponible'], bientot: ['info', 'Bientôt'], indisponible: ['muted', 'Indisponible'],
  };
  function badge(v) { var b = BADGE[v] || ['muted', v || '—']; return '<span class="adm-badge adm-badge--' + b[0] + '">' + esc(b[1]) + '</span>'; }
  var ST_OPTS = [['publie', 'Publié'], ['brouillon', 'Brouillon'], ['masque', 'Masqué']];

  /* Tiroir d'édition (formulaire généré depuis la liste des champs) */
  var drawer = $('[data-drawer]'), dForm = $('form', drawer), dirty = false, dSave = null;
  function closeDrawer(force) {
    if (!force && dirty) { confirmBox('Quitter sans enregistrer ?', 'Les modifications de ce formulaire seront perdues.', 'Quitter').then(function (ok) { if (ok) { dirty = false; closeDrawer(true); } }); return; }
    drawer.classList.remove('is-open'); drawer.setAttribute('aria-hidden', 'true'); document.body.classList.remove('drawer-open'); dirty = false;
  }
  $$('[data-drawer-close]', drawer).forEach(function (b) { b.addEventListener('click', function () { closeDrawer(); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drawer.classList.contains('is-open')) closeDrawer(); });
  dForm.addEventListener('input', function () { dirty = true; });
  dForm.addEventListener('submit', function (e) { e.preventDefault(); });

  function optList(o) { return typeof o === 'function' ? o() : o; }
  function fieldHTML(f, item, idp) {
    var v = f.k ? getp(item, f.k) : null, id = (idp || 'f') + '-' + (f.k || 'x').replace(/\./g, '-'), req = f.req ? ' <i class="adm-req" title="Obligatoire">*</i>' : '';
    var dis = (RO || f.ro) ? ' disabled' : '';
    var lab = '<label for="' + id + '">' + esc(f.l) + req + '</label>', help = f.h ? '<p class="adm-help">' + esc(f.h) + '</p>' : '', h = '';
    switch (f.t) {
      case 'html': return '<div class="adm-field adm-field--full">' + (f.l ? '<p class="adm-label">' + esc(f.l) + '</p>' : '') + f.render(item) + '</div>';
      case 'section': return '<p class="adm-fsec">' + esc(f.l) + '</p>';
      case 'textarea': case 'rich': case 'list':
        var val = f.t === 'list' && Array.isArray(v) ? v.join('\n') : (v == null ? '' : v);
        h = (f.t === 'rich' ? '<div class="adm-rich-bar" aria-hidden="true"><b>B</b><i>I</i><u>U</u><span>•</span><span>1.</span>' + ic('link') + '</div>' : '') +
          '<textarea class="input" id="' + id + '" data-k="' + f.k + '" data-t="' + f.t + '" rows="' + (f.rows || (f.t === 'rich' ? 6 : 3)) + '"' + (f.max ? ' maxlength="' + f.max + '"' : '') + dis + '>' + esc(val) + '</textarea>';
        if (f.max) h += '<p class="adm-help adm-count" data-count-for="' + id + '">' + String(val).length + ' / ' + f.max + '</p>';
        return '<div class="adm-field adm-field--full">' + lab + h + help + '</div>';
      case 'select':
        h = '<select class="input" id="' + id + '" data-k="' + f.k + '"' + dis + '>' + (f.empty ? '<option value="">' + esc(f.empty) + '</option>' : '') +
          optList(f.o).map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v == null ? '' : v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
        break;
      case 'multi':
        var arr = Array.isArray(v) ? v : (v ? [v] : []);
        return '<fieldset class="adm-field adm-field--full adm-multi" data-k="' + f.k + '" data-t="multi"><legend>' + esc(f.l) + req + '</legend><div class="adm-chips">' +
          optList(f.o).map(function (o) { return '<label class="adm-chip"><input type="checkbox" value="' + esc(o[0]) + '"' + (arr.indexOf(o[0]) > -1 ? ' checked' : '') + dis + '><span>' + esc(o[1]) + '</span></label>'; }).join('') + '</div>' + help + '</fieldset>';
      case 'toggle':
        return '<div class="adm-field adm-field--toggle"><label class="adm-switch"><input type="checkbox" id="' + id + '" data-k="' + f.k + '" data-t="toggle"' + (v ? ' checked' : '') + dis + '><span class="adm-switch__ui"></span><span>' + esc(f.l) + '</span></label>' + help + '</div>';
      case 'image':
        h = '<div class="adm-img"><span class="adm-img__prev' + (f.contain ? ' is-contain' : '') + '" data-prev="' + id + '">' + (v ? '<img src="' + esc(img(v)) + '" alt="">' : ic('image')) + '</span>' +
          '<select class="input" id="' + id + '" data-k="' + f.k + '" data-t="image"' + dis + '><option value="">Aucune image</option>' + get('medias').filter(function (m) { return !f.dir || f.dir.indexOf(m.dossier) > -1; }).map(function (m) {
            return '<option value="' + esc(m.fichier) + '"' + (m.fichier === v ? ' selected' : '') + '>' + esc(m.fichier.split('/').slice(-2).join('/')) + '</option>'; }).join('') +
          (v && !get('medias').some(function (m) { return m.fichier === v; }) ? '<option selected value="' + esc(v) + '">' + esc(v) + '</option>' : '') + '</select>' +
          '<button class="btn btn-secondary adm-btn-sm" type="button" data-upload="' + id + '"' + dis + '>' + ic('upload') + 'Téléverser</button></div>';
        return '<div class="adm-field adm-field--full">' + lab + h + help + '</div>';
      case 'color':
        h = '<div class="adm-color"><input type="color" id="' + id + '" data-k="' + f.k + '" value="' + esc(v || '#000000') + '"' + dis + '><code>' + esc(v || '') + '</code></div>'; break;
      case 'number': h = '<input class="input" type="number" id="' + id + '" data-k="' + f.k + '" data-t="number" value="' + esc(v == null ? '' : v) + '"' + (f.min != null ? ' min="' + f.min + '"' : '') + (f.step ? ' step="' + f.step + '"' : '') + dis + '>' + (f.suf ? '<span class="adm-suf">' + esc(f.suf) + '</span>' : ''); break;
      case 'readonly': h = '<p class="adm-ro" id="' + id + '">' + (f.fmt ? f.fmt(v, item) : esc(v || '—')) + '</p>'; break;
      default:
        var type = { date: 'date', datetime: 'datetime-local', url: 'url', email: 'email', month: 'month', tel: 'tel' }[f.t] || 'text';
        var vv = v == null ? '' : v; if (f.t === 'datetime' && vv) vv = String(vv).slice(0, 16);
        h = '<input class="input" type="' + type + '" id="' + id + '" data-k="' + f.k + '" value="' + esc(vv) + '"' + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '') + (f.max ? ' maxlength="' + f.max + '"' : '') + (f.slugFrom ? ' data-slug-from="' + f.slugFrom + '"' : '') + dis + '>';
        if (f.max) h += '<p class="adm-help adm-count" data-count-for="' + id + '">' + String(vv).length + ' / ' + f.max + '</p>';
    }
    return '<div class="adm-field' + (f.full ? ' adm-field--full' : '') + '">' + lab + h + help + '<p class="field-error" hidden>Ce champ est obligatoire.</p></div>';
  }
  function bindFields(root) {
    root.addEventListener('change', function (e) {
      var t = e.target;
      if (t.getAttribute('data-t') === 'image') { var p = $('[data-prev="' + t.id + '"]', root); if (p) p.innerHTML = t.value ? '<img src="' + esc(img(t.value)) + '" alt="">' : ic('image'); }
      if (t.type === 'color') t.nextElementSibling.textContent = t.value;
    });
    root.addEventListener('input', function (e) {
      var t = e.target, c = $('[data-count-for="' + t.id + '"]', root); if (c) c.textContent = t.value.length + ' / ' + t.maxLength;
      if (t.getAttribute('data-k') && /nom|titre|libelle/.test(t.getAttribute('data-k'))) { var sl = $('[data-slug-from="' + t.getAttribute('data-k') + '"]', root); if (sl && !sl.dataset.touched) sl.value = slugify(t.value); }
      if (t.hasAttribute('data-slug-from')) t.dataset.touched = '1';
      if (t.getAttribute('aria-invalid') === 'true' && t.value) { t.setAttribute('aria-invalid', 'false'); var er = t.parentNode.querySelector('.field-error'); if (er) er.hidden = true; }
    });
    root.addEventListener('click', function (e) {
      var u = e.target.closest('[data-upload]'); if (!u) return;
      var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/jpeg,image/png,image/webp,image/svg+xml';
      inp.onchange = function () {
        var file = inp.files[0]; if (!file) return;
        if (file.size > 5 * 1024 * 1024) { toast('Fichier trop lourd : 5 Mo maximum', true); return; }
        var sel = $('#' + u.getAttribute('data-upload'), root), url = URL.createObjectURL(file);
        var o = document.createElement('option'); o.value = url; o.textContent = file.name + ' (nouveau)'; o.selected = true; sel.appendChild(o);
        var p = $('[data-prev="' + sel.id + '"]', root); if (p) p.innerHTML = '<img src="' + url + '" alt="">';
        toast('Image ajoutée à la médiathèque (maquette)');
      };
      inp.click();
    });
  }
  function readFields(root, fields, item) {
    var ok = true, first = null;
    fields.forEach(function (f) {
      if (!f.k || f.t === 'html' || f.t === 'readonly' || f.t === 'section') return;
      var v;
      if (f.t === 'multi') { var fs = $('[data-k="' + f.k + '"]', root); v = $$('input:checked', fs).map(function (i) { return i.value; }); if (f.req && !v.length) { ok = false; first = first || $('input', fs); } setp(item, f.k, v); return; }
      var el = $('[data-k="' + f.k + '"]', root); if (!el) return;
      if (f.t === 'toggle') v = el.checked;
      else if (f.t === 'number') v = el.value === '' ? null : +el.value;
      else if (f.t === 'list') v = el.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
      else v = el.value.trim();
      if (f.t === 'image' && /^blob:/.test(v)) v = el.options[el.selectedIndex].value;
      if (f.req && (v === '' || v == null || (Array.isArray(v) && !v.length))) { ok = false; el.setAttribute('aria-invalid', 'true'); var er = el.parentNode.querySelector('.field-error'); if (er) er.hidden = false; first = first || el; }
      setp(item, f.k, v);
    });
    if (first) first.focus();
    return ok;
  }
  function openDrawer(opt) {
    // opt : { kicker, title, fields, item, onSave(item, statut), preview, status, extraFoot }
    $('[data-drawer-kicker]', drawer).textContent = opt.kicker || ''; $('[data-drawer-title]', drawer).textContent = opt.title;
    var body = $('[data-drawer-body]', drawer); body.innerHTML = '<div class="adm-grid">' + opt.fields.map(function (f) { return fieldHTML(f, opt.item, 'd'); }).join('') + '</div>';
    var foot = '<button class="btn btn-secondary" type="button" data-d-cancel>Annuler</button>';
    if (opt.preview) foot += '<a class="btn btn-secondary" href="' + esc(opt.preview) + '" target="_blank" rel="noopener">' + ic('eye') + 'Aperçu</a>';
    if (!RO && opt.onSave) {
      if (opt.status) foot += '<button class="btn btn-secondary" type="button" data-d-save="brouillon">Enregistrer en brouillon</button>';
      foot += '<button class="btn btn-primary" type="button" data-d-save="' + (opt.status ? 'publie' : '') + '">' + esc(opt.saveLabel || (opt.status ? 'Publier' : 'Enregistrer')) + '</button>';
    }
    $('[data-drawer-foot]', drawer).innerHTML = (opt.extraFoot || '') + foot;
    $('[data-d-cancel]', drawer).onclick = function () { closeDrawer(); };
    $$('[data-d-save]', drawer).forEach(function (b) {
      b.onclick = function () {
        var it = clone(opt.item);
        if (!readFields(body, opt.fields, it)) { toast('Complétez les champs obligatoires', true); return; }
        var st = b.getAttribute('data-d-save'); if (st && opt.status) it[opt.status] = st;
        if (opt.onSave(it, st) !== false) { dirty = false; closeDrawer(true); }
      };
    });
    bindFieldsOnce(body);
    drawer.classList.add('is-open'); drawer.setAttribute('aria-hidden', 'false'); document.body.classList.add('drawer-open'); dirty = false;
    setTimeout(function () { var f = $('input:not([type=checkbox]):not([disabled]), select:not([disabled]), textarea:not([disabled])', body); if (f) f.focus(); }, 60);
  }
  var bound = new WeakSet();
  function bindFieldsOnce(el) { if (!bound.has(el)) { bound.add(el); bindFields(el); } }

  /* ================================================================ LISTES GÉNÉRIQUES (CDC 14.2) */
  function opts(list, k, l) { return function () { return get(list).map(function (x) { return [x[k || 'slug'], x[l || 'nom']]; }); }; }
  var SEO = [{ t: 'section', l: 'Référencement' }, { k: 'seo.titre', l: 'Titre pour les moteurs de recherche', max: 60, full: true }, { k: 'seo.description', l: 'Description', t: 'textarea', max: 160, rows: 2 }];
  function countProducts(fn) { return get('produits').filter(fn).length; }
  function thumbCell(src, contain) { return '<span class="adm-thumb' + (contain ? ' is-contain' : '') + '">' + (src ? '<img src="' + esc(img(src)) + '" alt="" loading="lazy">' : ic('image')) + '</span>'; }

  var CRUD = {
    produits: {
      title: 'Produits', icon: 'shirt', key: 'ref', add: 'Ajouter un produit', search: ['nom', 'ref'], mod: 'produits',
      editHref: function (p) { return 'produit.html?ref=' + encodeURIComponent(p.ref); }, newHref: 'produit.html',
      thumb: function (p) { return p.couleurs && p.couleurs[0] && p.couleurs[0].images[0]; },
      filters: [{ k: 'serie', l: 'Toutes les séries', o: opts('series') }, { k: 'categories.article', l: 'Tous les articles', o: function () { return get('categories').filter(function (c) { return c.type === 'article'; }).map(function (c) { return [c.slug, c.nom]; }); } },
        { k: 'disponibilite', l: 'Toutes les disponibilités', o: [['disponible', 'Disponible'], ['bientot', 'Bientôt'], ['indisponible', 'Indisponible']] }, { k: 'statut', l: 'Tous les statuts', o: ST_OPTS },
        { k: '_stock', l: 'Tout le stock', o: [['faible', 'Stock faible ou rupture'], ['rupture', 'En rupture totale']], test: function (p, v) { return v === 'rupture' ? stockTotal(p) === 0 : lowVariants(p).length > 0; } }],
      cols: [
        { l: 'Produit', r: function (p) { return '<b class="adm-strong">' + esc(p.nom) + '</b><small class="adm-sub">' + esc(p.ref) + ' · Série ' + esc((SERIE[p.serie] || {}).nom || '—') + '</small>'; } },
        { l: 'Article', r: function (p) { return esc((CATS[getp(p, 'categories.article')] || {}).nom || '—'); }, hide: 'md' },
        { l: 'Prix', r: function (p) { var f = finalPrice(p); return f !== p.prix ? '<b class="adm-sale">' + fcfa(f) + '</b><s class="adm-sub">' + fcfa(p.prix) + '</s>' : fcfa(p.prix); }, sort: 'prix' },
        { l: 'Stock', r: function (p) { var t = stockTotal(p), lo = lowVariants(p).length; return '<span class="adm-stock' + (t === 0 ? ' is-out' : lo ? ' is-low' : '') + '">' + t + '</span>' + (lo ? '<small class="adm-sub">' + lo + ' variante(s) faible(s)</small>' : ''); }, hide: 'sm' },
        { l: 'Disponibilité', r: function (p) {
          if (!can('stock')) return badge(p.disponibilite);
          return '<select class="input adm-inline" data-quick="disponibilite" aria-label="Disponibilité de ' + esc(p.nom) + '">' + [['disponible', 'Disponible'], ['bientot', 'Bientôt'], ['indisponible', 'Indisponible']].map(function (o) { return '<option value="' + o[0] + '"' + (p.disponibilite === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>'; } },
      ],
      duplicate: function (p) { var n = clone(p); n.ref = p.ref + '-C'; n.slug = p.slug + '-copie'; n.nom = p.nom + ' (copie)'; n.statut = 'brouillon'; return n; },
    },
    types: {
      title: 'Types de catégories', icon: 'folder', key: 'slug', add: 'Ajouter un type', search: ['nom'], sortable: 'ordre', mod: 'categories',
      cols: [{ l: 'Type', r: function (t) { return '<b class="adm-strong">' + esc(t.nom) + '</b><small class="adm-sub">/' + esc(t.slug) + '</small>'; } },
        { l: 'Affectation', r: function (t) { return t.affectation === 'multiple' ? 'Plusieurs par produit' : 'Une par produit'; } },
        { l: 'Affiché dans', r: function (t) { return ['filtre', 'menu', 'accueil'].filter(function (k) { return t[k]; }).map(function (k) { return '<span class="adm-tag">' + { filtre: 'Filtres', menu: 'Menu', accueil: 'Accueil' }[k] + '</span>'; }).join(' '); }, hide: 'sm' },
        { l: 'Catégories', r: function (t) { return get('categories').filter(function (c) { return c.type === t.slug; }).length; } }],
      fields: [{ k: 'nom', l: 'Nom', req: true }, { k: 'slug', l: 'Slug', req: true, slugFrom: 'nom', h: 'Utilisé dans les adresses de filtres' },
        { k: 'affectation', l: "Mode d'affectation", t: 'select', o: [['unique', 'Une catégorie par produit'], ['multiple', 'Plusieurs catégories par produit']] },
        { k: 'obligatoire', l: 'Obligatoire pour publier un produit', t: 'toggle' }, { k: 'filtre', l: 'Filtre dans le Store', t: 'toggle' }, { k: 'menu', l: 'Dans le menu principal', t: 'toggle' }, { k: 'accueil', l: "Tuiles sur l'accueil", t: 'toggle' }],
      canDelete: function (t) { var n = get('categories').filter(function (c) { return c.type === t.slug; }).length; return n ? 'Suppression impossible : ' + n + ' catégorie(s) rattachée(s).' : ''; },
    },
    categories: {
      title: 'Catégories', icon: 'tag', key: 'slug', add: 'Ajouter une catégorie', search: ['nom'], sortable: 'ordre', mod: 'categories',
      filters: [{ k: 'type', l: 'Tous les types', o: opts('types') }],
      cols: [{ l: 'Catégorie', r: function (c) { return '<b class="adm-strong">' + esc(c.nom) + '</b><small class="adm-sub">/' + esc(c.slug) + (c.parent ? ' · sous ' + esc((CATS[c.parent] || {}).nom || c.parent) : '') + '</small>'; } },
        { l: 'Type', r: function (c) { return esc((get('types').filter(function (t) { return t.slug === c.type; })[0] || {}).nom || c.type); } },
        { l: 'Produits', r: function (c) { return countProducts(function (p) { var v = getp(p, 'categories.' + c.type); return Array.isArray(v) ? v.indexOf(c.slug) > -1 : v === c.slug; }); } }],
      fields: [{ k: 'nom', l: 'Nom', req: true }, { k: 'slug', l: 'Slug', req: true, slugFrom: 'nom' }, { k: 'type', l: 'Type de catégorie', t: 'select', req: true, o: opts('types') },
        { k: 'parent', l: 'Catégorie parente', t: 'select', empty: 'Aucune (premier niveau)', o: opts('categories'), h: 'Deux niveaux au maximum, par exemple Chaussures > Sneakers' },
        { k: 'description', l: "Texte d'introduction de la page", t: 'textarea' }, { k: 'image', l: 'Image de tuile', t: 'image' }, { k: 'banniere', l: 'Bannière de page', t: 'image' },
        { k: 'grille', l: 'Grille de tailles par défaut', t: 'select', empty: '—', o: opts('grilles') }, { k: 'accueil', l: "Afficher sur l'accueil", t: 'toggle' }, { k: 'menu', l: 'Afficher dans le menu', t: 'toggle' }].concat(SEO),
      canDelete: function (c) { var n = countProducts(function (p) { var v = getp(p, 'categories.' + c.type); return Array.isArray(v) ? v.indexOf(c.slug) > -1 : v === c.slug; }); return n ? 'Réaffectez d\'abord les ' + n + ' produit(s) de cette catégorie, ou masquez-la.' : ''; },
    },
    series: {
      title: 'Séries', icon: 'layers', key: 'slug', add: 'Ajouter une série', search: ['nom'], sortable: 'ordre', mod: 'series', thumb: function (s) { return s.visuel; },
      cols: [{ l: 'Série', r: function (s) { return '<b class="adm-strong">' + esc(s.nom) + '</b><small class="adm-sub">' + esc((s.description || '').slice(0, 80)) + '…</small>'; } },
        { l: 'Marque', r: function (s) { return esc((get('marques').filter(function (m) { return m.slug === s.marque; })[0] || {}).nom || '—'); }, hide: 'sm' },
        { l: 'Produits', r: function (s) { return countProducts(function (p) { return p.serie === s.slug; }); } }],
      fields: [{ k: 'nom', l: 'Nom', req: true }, { k: 'slug', l: 'Slug', req: true, slugFrom: 'nom' }, { k: 'marque', l: 'Marque parente', t: 'select', req: true, o: opts('marques') },
        { k: 'collection', l: 'Collection ou saison' }, { k: 'description', l: 'Description', t: 'textarea' }, { k: 'visuel', l: 'Visuel (motif de la série)', t: 'image', dir: ['series', 'produits'] },
        { k: 'fond', l: 'Fond du visuel', t: 'select', o: [['clair', 'Clair'], ['sombre', 'Sombre']] }, { k: 'avant', l: 'Mettre en avant sur l\'accueil', t: 'toggle' }].concat(SEO),
      preview: function (s) { return '../serie.html?s=' + s.slug; },
      canDelete: function (s) { var n = countProducts(function (p) { return p.serie === s.slug; }); return n ? 'Suppression bloquée : ' + n + ' produit(s) rattaché(s) à cette série.' : ''; },
    },
    marques: {
      title: 'Marques', icon: 'award', key: 'slug', add: 'Ajouter une marque', search: ['nom'], mod: 'series', thumb: function (m) { return m.logo; }, thumbContain: true,
      cols: [{ l: 'Marque', r: function (m) { return '<b class="adm-strong">' + esc(m.nom) + '</b><small class="adm-sub">' + (m.slug === 'ltdd' ? 'Marque principale' : '') + '</small>'; } },
        { l: 'Séries', r: function (m) { return get('series').filter(function (s) { return s.marque === m.slug; }).length; } }],
      fields: [{ k: 'nom', l: 'Nom', req: true }, { k: 'slug', l: 'Slug', req: true, slugFrom: 'nom' }, { k: 'logo', l: 'Logo (fond sombre)', t: 'image', contain: true }, { k: 'logo_clair', l: 'Logo (fond clair)', t: 'image', contain: true },
        { k: 'banniere', l: 'Bannière', t: 'image' }, { k: 'description', l: 'Description', t: 'textarea' }, { k: 'liens', l: 'Liens externes (un par ligne)', t: 'list' }, { k: 'accueil', l: "Afficher sur l'accueil", t: 'toggle' }],
      canDelete: function (m) { return m.slug === 'ltdd' ? 'La marque principale ne peut pas être supprimée.' : (get('series').some(function (s) { return s.marque === m.slug; }) ? 'Suppression bloquée : des séries y sont rattachées.' : ''); },
    },
    couleurs: {
      title: 'Couleurs', icon: 'palette', key: 'code', add: 'Ajouter une couleur', search: ['nom'], sortable: 'ordre', mod: 'produits', noStatus: true,
      cols: [{ l: 'Couleur', r: function (c) { return '<span class="adm-swatch" style="background:' + esc(c.hex) + '"></span><b class="adm-strong">' + esc(c.nom) + '</b>'; } }, { l: 'Code', r: function (c) { return '<code>' + esc(c.hex) + '</code>'; } },
        { l: 'Produits', r: function (c) { return countProducts(function (p) { return p.couleurs.some(function (x) { return x.code === c.code; }); }); } }],
      fields: [{ k: 'nom', l: 'Nom', req: true }, { k: 'code', l: 'Code interne', req: true, slugFrom: 'nom' }, { k: 'hex', l: 'Couleur de la pastille', t: 'color' }],
      canDelete: function (c) { return countProducts(function (p) { return p.couleurs.some(function (x) { return x.code === c.code; }); }) ? 'Couleur utilisée par des produits.' : ''; },
    },
    grilles: {
      title: 'Grilles de tailles', icon: 'ruler', key: 'slug', add: 'Ajouter une grille', search: ['nom'], mod: 'produits', noStatus: true,
      cols: [{ l: 'Grille', r: function (g) { return '<b class="adm-strong">' + esc(g.nom) + '</b>'; } }, { l: 'Tailles', r: function (g) { return esc(g.tailles); } },
        { l: 'Produits', r: function (g) { return countProducts(function (p) { return p.grille_tailles === g.slug; }); } }],
      fields: [{ k: 'nom', l: 'Nom', req: true }, { k: 'slug', l: 'Slug', req: true, slugFrom: 'nom' }, { k: 'tailles', l: 'Tailles, dans l\'ordre (séparées par des virgules)', req: true, full: true },
        { k: 'guide', l: 'Guide des tailles (tableau de mesures affiché sur la fiche produit)', t: 'rich', h: 'Voir la page Guide des tailles de la vitrine' }],
      preview: function () { return '../guide-des-tailles.html'; },
      canDelete: function (g) { return countProducts(function (p) { return p.grille_tailles === g.slug; }) ? 'Grille utilisée par des produits.' : ''; },
    },
    campagnes: {
      title: 'Campagnes', icon: 'percent', key: 'slug', add: 'Créer une campagne', search: ['nom'], mod: 'soldes', status: 'statut',
      statusOpts: [['programmee', 'Programmée'], ['en_cours', 'En cours'], ['terminee', 'Terminée'], ['desactivee', 'Désactivée']],
      cols: [{ l: 'Campagne', r: function (c) { return '<b class="adm-strong">' + esc(c.nom) + '</b><small class="adm-sub">' + esc({ soldes: 'Soldes', promotion: 'Promotion ponctuelle', flash: 'Vente flash' }[c.type_campagne || 'soldes']) + ' · badge ' + esc(c.badge) + '</small>'; } },
        { l: 'Remise', r: function (c) { return c.type === 'montant' ? fcfa(c.remise) : '-' + c.remise + ' %'; } },
        { l: 'Période', r: function (c) { return 'du ' + new Date(c.debut).toLocaleDateString('fr-FR') + '<br>au ' + new Date(c.fin).toLocaleDateString('fr-FR'); }, hide: 'sm' },
        { l: 'Produits', r: function (c) { return countProducts(function (p) { return p.campagne === c.slug; }); } }],
      fields: [{ k: 'nom', l: 'Nom de la campagne', req: true }, { k: 'slug', l: 'Slug', req: true, slugFrom: 'nom' },
        { k: 'type_campagne', l: 'Type', t: 'select', o: [['soldes', 'Soldes'], ['promotion', 'Promotion ponctuelle'], ['flash', 'Vente flash']] },
        { k: 'priorite', l: 'Priorité', t: 'number', min: 1, h: 'La priorité la plus haute s\'applique en cas de chevauchement' },
        { t: 'section', l: 'Remise' }, { k: 'type', l: 'Mode de remise', t: 'select', o: [['pourcentage', 'Pourcentage'], ['montant', 'Montant fixe en FCFA'], ['prix', 'Prix saisi par produit']] },
        { k: 'remise', l: 'Valeur', t: 'number', min: 0, req: true },
        { t: 'section', l: 'Portée' }, { k: 'portee', l: 'S\'applique à', t: 'select', o: [['tout', 'Tout le catalogue'], ['categories', 'Des catégories'], ['series', 'Des séries'], ['produits', 'Des produits choisis']] },
        { k: 'cibles_series', l: 'Séries concernées', t: 'multi', o: opts('series') },
        { k: 'cibles_categories', l: 'Catégories concernées', t: 'multi', o: function () { return get('categories').map(function (c) { return [c.slug, c.nom]; }); } },
        { k: 'exclusions', l: 'Produits exclus (références, une par ligne)', t: 'list', rows: 2 },
        { t: 'section', l: 'Période' }, { k: 'debut', l: 'Début', t: 'datetime', req: true }, { k: 'fin', l: 'Fin', t: 'datetime', req: true },
        { t: 'section', l: 'Affichage sur la vitrine' }, { k: 'badge', l: 'Libellé du badge', ph: '-30 %' }, { k: 'page', l: 'Page dédiée', ph: 'soldes.html' },
        { k: 'intro', l: "Texte d'introduction de la page", t: 'textarea', rows: 2 }, { k: 'banniere', l: 'Bannière (ordinateur)', t: 'image' }, { k: 'banniere_mobile', l: 'Bannière (mobile)', t: 'image' },
        { k: 'menu', l: 'Entrée « Soldes » dans le menu', t: 'toggle' }, { k: 'compte_a_rebours', l: 'Compte à rebours', t: 'toggle' }, { k: 'bandeau', l: "Message dans le bandeau d'annonce", t: 'toggle' },
        { t: 'html', l: 'Contrôle avant activation', render: function (c) {
          var l = get('produits').filter(function (p) { return p.campagne === c.slug; });
          return '<div class="adm-preview-list">' + (l.length ? l.slice(0, 6).map(function (p) { return '<span>' + thumbCell(p.couleurs[0].images[0]) + esc(p.nom) + ' <s>' + fcfa(p.prix) + '</s> <b>' + fcfa(Math.round(p.prix * (1 - (c.remise || 0) / 100) / 100) * 100) + '</b></span>'; }).join('') + (l.length > 6 ? '<small>et ' + (l.length - 6) + ' autre(s)</small>' : '') : '<small>Aucun produit concerné pour l\'instant.</small>') + '</div>'; } }],
      preview: function (c) { return '../' + (c.page || 'soldes.html'); },
      duplicate: function (c) { var n = clone(c); n.slug += '-copie'; n.nom += ' (copie)'; n.statut = 'desactivee'; return n; },
    },
    zones: {
      title: 'Zones de livraison', icon: 'truck', key: 'slug', add: 'Ajouter une zone', search: ['nom'], sortable: 'ordre', mod: 'livraison',
      cols: [{ l: 'Zone', r: function (z) { return '<b class="adm-strong">' + esc(z.nom) + '</b>'; } }, { l: 'Tarif', r: function (z) { return z.tarif ? fcfa(z.tarif) : 'À confirmer'; } }, { l: 'Délai indicatif', r: function (z) { return esc(z.delai); } }],
      fields: [{ k: 'nom', l: 'Ville ou quartier', req: true, full: true }, { k: 'tarif', l: 'Tarif', t: 'number', suf: 'FCFA', h: 'Laisser vide pour « tarif à confirmer sur WhatsApp »' }, { k: 'delai', l: 'Délai indicatif', ph: '24 à 48 h' }],
    },
    partenaires: {
      title: 'Partenaires', icon: 'handshake', key: 'slug', add: 'Ajouter un partenaire', search: ['nom', 'role'], sortable: 'ordre', mod: 'partenaires', thumbContain: true,
      intro: 'Gère la page « Nos partenaires » et le bloc défilant de l\'accueil (CDC 16.10). L\'ordre de la liste est celui du défilement.',
      thumb: function (p) { return p.logo; }, thumbText: function (p) { return p.sigle; },
      filters: [{ k: 'categorie', l: 'Tous les types', o: function () { return PART.categories.map(function (c) { return [c.slug, c.nom]; }); } }, { k: 'statut', l: 'Tous les statuts', o: ST_OPTS }],
      cols: [{ l: 'Partenaire', r: function (p) { return '<b class="adm-strong">' + esc(p.nom) + '</b><small class="adm-sub">' + esc(p.role) + '</small>'; } },
        { l: 'Type', r: function (p) { return '<span class="adm-tag">' + esc((PART.categories.filter(function (c) { return c.slug === p.categorie; })[0] || {}).nom || '—') + '</span>'; } },
        { l: 'Lien', r: function (p) { return p.lien ? '<a class="adm-link" href="' + esc(p.lien) + '" target="_blank" rel="noopener">' + ic('external') + '</a>' : '<small class="adm-sub">À saisir</small>'; }, hide: 'sm' },
        { l: 'Affiché', r: function (p) { return [p.accueil ? 'Accueil' : '', p.page ? 'Page' : ''].filter(Boolean).join(' · ') || '—'; }, hide: 'md' }],
      fields: [{ k: 'nom', l: 'Nom', req: true }, { k: 'slug', l: 'Slug (ancre #slug)', req: true, slugFrom: 'nom' }, { k: 'sigle', l: 'Sigle', h: 'Affiché à la place du logo s\'il n\'y en a pas' },
        { k: 'categorie', l: 'Type de partenariat', t: 'select', req: true, o: function () { return PART.categories.map(function (c) { return [c.slug, c.nom]; }); } },
        { k: 'role', l: 'Rôle', ph: 'Partenaire infographe', full: true }, { k: 'description', l: 'Description du partenariat', t: 'textarea', req: true, max: 240 },
        { k: 'logo', l: 'Logo (fond sombre)', t: 'image', dir: ['partenaires'], contain: true }, { k: 'logo_clair', l: 'Logo (fond clair)', t: 'image', dir: ['partenaires'], contain: true },
        { k: 'lien', l: 'Lien du site ou de la page', t: 'url', ph: 'https://', h: 'Facultatif, saisi plus tard : sans lien, la carte n\'est pas cliquable', full: true }, { k: 'onglet', l: 'Ouvrir dans un nouvel onglet', t: 'toggle' },
        { k: 'accueil', l: "Afficher sur l'accueil (bloc défilant)", t: 'toggle' }, { k: 'page', l: 'Afficher sur la page Partenaires', t: 'toggle' },
        { k: 'debut', l: 'Début du partenariat', t: 'date' }, { k: 'fin', l: 'Fin du partenariat', t: 'date', h: 'Masquage automatique à cette date' }],
      preview: function (p) { return '../partenaires.html#' + p.slug; },
      tools: '<button class="btn btn-secondary adm-btn-sm" type="button" data-types-partenaires>' + ic('tag') + 'Types de partenariat</button>',
    },
    ambassadeurs: {
      title: 'Brand Ambassadors', icon: 'star', key: 'slug', add: 'Ajouter un ambassadeur', search: ['nom', 'pseudo'], sortable: 'ordre', mod: 'ambassadeurs', thumb: function (a) { return a.portrait; },
      cols: [{ l: 'Ambassadeur', r: function (a) { return '<b class="adm-strong">' + esc(a.nom) + (a.pseudo ? ' « ' + esc(a.pseudo) + ' »' : '') + '</b><small class="adm-sub">' + esc(a.role) + ' · ' + esc(a.look) + '</small>'; } },
        { l: 'Consentement', r: function (a) { if (!a.consentement_date) return '<span class="adm-badge adm-badge--warn">À recueillir</span>'; var d = a.consentement_fin && (new Date(a.consentement_fin) - Date.now()) / 864e5; return d != null && d < 30 ? '<span class="adm-badge adm-badge--warn">Expire bientôt</span>' : '<span class="adm-badge adm-badge--ok">Valide</span>'; } },
        { l: 'Accueil', r: function (a) { return a.accueil ? 'Oui' : '—'; }, hide: 'sm' }],
      fields: [{ k: 'nom', l: 'Nom', req: true }, { k: 'pseudo', l: 'Pseudonyme' }, { k: 'slug', l: 'Slug', req: true, slugFrom: 'nom' }, { k: 'role', l: 'Profil', ph: 'Artiste, sportif…' },
        { k: 'portrait', l: 'Portrait', t: 'image', req: true }, { k: 'bio', l: 'Biographie courte', t: 'textarea', max: 280 },
        { k: 'instagram', l: 'Instagram', t: 'url', ph: 'https://instagram.com/…' }, { k: 'tiktok', l: 'TikTok', t: 'url', ph: 'https://tiktok.com/@…' }, { k: 'facebook', l: 'Facebook', t: 'url', ph: 'https://facebook.com/…', h: 'Un réseau sans lien n\'est pas affiché sur la vitrine' },
        { k: 'galerie', l: 'Galerie de looks (un chemin d\'image par ligne)', t: 'list', rows: 4 }, { k: 'campagnes', l: 'Campagnes (une par ligne)', t: 'list', rows: 3 },
        { k: 'look', l: 'Légende du look porté', full: true }, { k: 'produits', l: 'Produits portés ou recommandés', t: 'multi', o: function () { return get('produits').map(function (p) { return [p.ref, p.nom]; }); } },
        { t: 'section', l: 'Consentement (droit à l\'image)' }, { k: 'consentement_date', l: "Date de l'accord", t: 'date' }, { k: 'consentement_fin', l: 'Fin des droits', t: 'date', h: 'Alerte 30 jours avant, masquage automatique à la date' },
        { k: 'consentement_doc', l: 'Document justificatif (accord signé)', ph: 'accord-signe.pdf', h: 'Obligatoire, avec la date de l\'accord, pour publier l\'ambassadeur' }, { k: 'accueil', l: "Mettre en avant sur l'accueil", t: 'toggle' }],
      preview: function (a) { return '../ambassadeurs.html#' + a.slug; },
      // CDC 9.2 : pas de publication sans accord écrit (date et document) pour le droit à l'image
      onSave: function (a) { if (a.statut === 'publie' && (!a.consentement_date || !a.consentement_doc)) { a.statut = 'brouillon'; setTimeout(function () { toast('Enregistré en brouillon : la date et le document de l\'accord sont obligatoires pour publier', true); }, 50); } },
    },
    rewards: {
      title: 'Récompenses', icon: 'trophy', key: 'slug', add: 'Ajouter une récompense', search: ['nom', 'evenement'], sortable: 'ordre', mod: 'rewards', thumb: function (r) { return r.photo; },
      cols: [{ l: 'Récompense', r: function (r) { return '<b class="adm-strong">' + esc(r.nom) + '</b><small class="adm-sub">' + esc(r.evenement) + '</small>'; } },
        { l: 'Année', r: function (r) { return esc(String(r.date || '').slice(0, 4)); } }, { l: 'Catégorie', r: function (r) { return r.categorie ? '<span class="adm-tag">' + esc(r.categorie) + '</span>' : '—'; }, hide: 'sm' },
        { l: 'Fiche', r: function (r) { var m = ['organisateur', 'categorie', 'photo_trophee', 'attestation'].filter(function (k) { return !r[k]; }).length + ((r.photos_ceremonie || []).length ? 0 : 1); return m ? '<span class="adm-badge adm-badge--warn">' + m + ' élément' + (m > 1 ? 's' : '') + ' à compléter</span>' : '<span class="adm-badge adm-badge--ok">Complète</span>'; } }],
      fields: [{ k: 'nom', l: 'Nom de la récompense', req: true, full: true }, { k: 'slug', l: 'Slug', req: true, slugFrom: 'nom' }, { k: 'evenement', l: 'Événement', req: true }, { k: 'organisateur', l: 'Organisateur', req: true },
        { k: 'categorie', l: 'Catégorie', t: 'select', req: true, empty: 'Choisir une catégorie', o: function () { return CON.categories_rewards.map(function (c) { return [c, c]; }); } }, { k: 'date', l: 'Date', t: 'month', req: true }, { k: 'lieu', l: 'Lieu' },
        { k: 'laureat', l: 'Lauréat', t: 'select', o: [['Marque LTDD', 'Marque LTDD'], ['Promoteur', 'Promoteur'], ['Ambassadeur', 'Ambassadeur'], ['Collection', 'Collection']] },
        { k: 'presentation', l: 'Présentation', t: 'rich' },
        { t: 'section', l: 'Photos (obligatoires : elles apparaissent dans la galerie plein écran de la vitrine)' },
        { k: 'photo', l: 'Photo principale (remise du prix)', t: 'image', req: true },
        { k: 'photo_trophee', l: 'Photo du trophée', t: 'image', req: true },
        { k: 'attestation', l: 'Attestation (photo ou scan)', t: 'image', req: true, h: 'Un PDF est aussi accepté en production' },
        { k: 'photos_ceremonie', l: 'Photos de la cérémonie (une par ligne, au moins une)', t: 'list', rows: 3, req: true },
        { k: 'lien', l: 'Lien vidéo ou article', t: 'url' }, { k: 'produits', l: 'Produits associés', t: 'multi', o: function () { return get('produits').map(function (p) { return [p.ref, p.nom]; }); } },
        { k: 'accueil', l: "Mettre en avant sur l'accueil", t: 'toggle' }].concat(SEO),
      preview: function (r) { return '../rewards.html#' + r.slug; },
      tools: '<button class="btn btn-secondary adm-btn-sm" type="button" data-page-settings="rewards">' + ic('settings') + 'Réglages de la page</button>',
    },
    pages: {
      title: 'Pages', icon: 'file', key: 'slug', add: 'Créer une page', search: ['titre'], mod: 'pages', newHref: 'page.html?p=nouvelle',
      intro: 'Les pages système (Accueil, Store, Contact) ne peuvent pas être supprimées : seuls leurs textes sont modifiables. Les pages Ambassadeurs, Rewards et Partenaires sont alimentées par leur module.',
      editHref: function (p) { return p.gere_par || 'page.html?p=' + p.slug; },
      filters: [{ k: 'type', l: 'Tous les types', o: [['systeme', 'Système'], ['institutionnelle', 'Institutionnelle'], ['module', 'Module']] }],
      cols: [{ l: 'Page', r: function (p) { return '<b class="adm-strong">' + esc(p.titre) + '</b><small class="adm-sub">/' + esc(p.url) + '</small>'; } },
        { l: 'Type', r: function (p) { return '<span class="adm-tag">' + { systeme: 'Système', institutionnelle: 'Institutionnelle', module: 'Module' }[p.type] + '</span>'; } },
        { l: 'Modifiée', r: function (p) { return new Date(p.maj).toLocaleDateString('fr-FR'); }, hide: 'sm' }],
      canDelete: function (p) { return p.type !== 'institutionnelle' ? 'Les pages système et les pages de module ne peuvent pas être supprimées.' : ''; },
      preview: function (p) { return '../' + p.url; },
      duplicate: function (p) { var n = clone(p); n.slug += '-copie'; n.titre += ' (copie)'; n.statut = 'brouillon'; n.type = 'institutionnelle'; delete n.gere_par; return n; },
    },
    sections: {
      title: "Sections de l'accueil", icon: 'home', key: 'id', sortable: 'ordre', noAdd: true, noDelete: true, noStatus: true, mod: 'accueil',
      intro: 'Glissez pour changer l\'ordre, cochez pour afficher ou masquer une section. Le contenu de chaque section vient de son module.',
      cols: [{ l: 'Section', r: function (s) { return '<b class="adm-strong">' + esc(s.nom) + '</b><small class="adm-sub">Titre : ' + esc(s.titre) + '</small>'; } },
        { l: 'Contenu', r: function (s) { var m = { hero: ['accueil.html#slides', 'Slider'], publics: ['categories.html', 'Catégories'], categories: ['categories.html', 'Catégories'], selection: ['accueil.html#mises-en-avant', 'Mises en avant'], soldes: ['soldes.html', 'Campagnes'], series: ['series.html', 'Séries'], ambassadeurs: ['ambassadeurs.html', 'Ambassadeurs'], histoire: ['rewards.html', 'À propos et Rewards'], social: ['reseaux.html', 'Réseaux sociaux'], partenaires: ['partenaires.html', 'Partenaires'] }[s.id]; return m ? '<a class="adm-link" href="' + m[0] + '">' + m[1] + ' ' + ic('arrow-right') + '</a>' : ''; }, hide: 'sm' },
        { l: 'Affichée', r: function (s) { return '<label class="adm-switch adm-switch--sm"><input type="checkbox" data-quick="actif"' + (s.actif ? ' checked' : '') + (RO ? ' disabled' : '') + ' aria-label="Afficher la section ' + esc(s.nom) + '"><span class="adm-switch__ui"></span></label>'; } }],
      fields: [{ k: 'nom', l: 'Section', t: 'readonly' }, { k: 'titre', l: 'Titre affiché', req: true, full: true }, { k: 'sous_titre', l: 'Sous-titre', full: true }, { k: 'actif', l: 'Afficher la section', t: 'toggle' }],
      preview: function () { return '../index.html'; },
    },
    slides: {
      title: 'Slides du hero', icon: 'image', key: 'slug', add: 'Ajouter une slide', sortable: 'ordre', mod: 'accueil', thumb: function (s) { return s.image; },
      cols: [{ l: 'Slide', r: function (s) { return '<b class="adm-strong">' + esc(s.texte || s.titre) + '</b><small class="adm-sub">' + esc(s.bouton) + ' → ' + esc(s.lien) + '</small>'; } },
        { l: 'Dates', r: function (s) { return s.debut || s.fin ? esc((s.debut || '…') + ' → ' + (s.fin || '…')) : 'Toujours'; }, hide: 'sm' }],
      fields: [{ k: 'image', l: 'Image ordinateur', t: 'image', req: true }, { k: 'image_mobile', l: 'Image mobile', t: 'image' }, { k: 'titre', l: 'Titre', full: true }, { k: 'texte', l: 'Texte', full: true },
        { k: 'bouton', l: 'Libellé du bouton' }, { k: 'lien', l: 'Lien du bouton' }, { k: 'debut', l: "Début d'affichage", t: 'date' }, { k: 'fin', l: "Fin d'affichage", t: 'date' }],
      preview: function () { return '../index.html'; },
    },
    bandeau: {
      title: "Messages du bandeau d'annonce", icon: 'bell', key: 'slug', add: 'Ajouter un message', sortable: 'ordre', mod: 'accueil',
      cols: [{ l: 'Message', r: function (b) { return '<b class="adm-strong">' + esc(b.texte) + '</b><small class="adm-sub">' + esc(b.lien) + '</small>'; } }, { l: 'Couleur', r: function (b) { return '<span class="adm-tag adm-tag--' + esc(b.couleur) + '">' + esc(b.couleur) + '</span>'; } },
        { l: 'Dates', r: function (b) { return b.debut || b.fin ? esc((b.debut || '…') + ' → ' + (b.fin || '…')) : 'Toujours'; }, hide: 'sm' }],
      fields: [{ k: 'texte', l: 'Texte', req: true, full: true, max: 110 }, { k: 'lien', l: 'Lien' }, { k: 'couleur', l: 'Couleur', t: 'select', o: [['standard', 'Standard'], ['rouge', 'Rouge (promotion)'], ['jaune', 'Jaune'], ['vert', 'Vert']] },
        { k: 'debut', l: 'Début', t: 'date' }, { k: 'fin', l: 'Fin', t: 'date' }],
    },
    bannieres: {
      title: 'Bannières réutilisables', icon: 'image', key: 'slug', add: 'Ajouter une bannière', search: ['titre'], sortable: 'ordre', mod: 'accueil', thumb: function (b) { return b.image; },
      intro: 'Une bannière se crée une fois et se place à un ou plusieurs emplacements (accueil, Store, page Soldes, page d\'information). Hors de ses dates, elle disparaît seule.',
      cols: [{ l: 'Bannière', r: function (b) { return '<b class="adm-strong">' + esc(b.titre) + '</b><small class="adm-sub">' + esc(b.texte) + '</small>'; } },
        { l: 'Emplacement', r: function (b) { return '<span class="adm-tag">' + esc(b.emplacement) + '</span>'; }, hide: 'sm' },
        { l: 'Dates', r: function (b) { return b.debut || b.fin ? esc((b.debut || '…') + ' → ' + (b.fin || '…')) : 'Toujours'; }, hide: 'md' }],
      fields: [{ k: 'titre', l: 'Titre', req: true, full: true }, { k: 'emplacement', l: 'Emplacement', t: 'select', o: [['Accueil · section V', 'Accueil · section V (bannière de soldes)'], ['Store · haut de liste', 'Store · haut de liste'], ['Soldes · en-tête', 'Page Soldes · en-tête'], ['Page d\'information', 'Page d\'information (bloc)']] },
        { k: 'image', l: 'Image ordinateur (1920 × 640)', t: 'image', req: true }, { k: 'image_mobile', l: 'Image mobile (800 × 1000)', t: 'image' }, { k: 'texte', l: 'Texte', full: true, max: 120 },
        { k: 'bouton', l: 'Libellé du bouton' }, { k: 'lien', l: 'Lien' }, { k: 'debut', l: 'Début', t: 'date' }, { k: 'fin', l: 'Fin', t: 'date' }],
      duplicate: function (b) { var n = clone(b); n.slug = b.slug + '-copie'; n.titre = b.titre + ' (copie)'; n.statut = 'brouillon'; return n; },
      preview: function () { return '../index.html#soldes'; },
    },
    reassurance: {
      title: 'Blocs de réassurance', icon: 'shield', key: 'slug', add: 'Ajouter un bloc', sortable: 'ordre', mod: 'accueil',
      intro: 'Les engagements affichés sous le slider de l\'accueil. Quatre blocs conseillés ; glissez pour changer l\'ordre.',
      cols: [{ l: 'Bloc', r: function (b) { return '<span class="adm-reass">' + ic(b.icone === 'whatsapp' ? 'whatsapp' : b.icone) + '</span><b class="adm-strong">' + esc(b.titre) + '</b><small class="adm-sub">' + esc(b.texte) + '</small>'; } }],
      fields: [{ k: 'icone', l: 'Icône', t: 'select', o: [['whatsapp', 'WhatsApp'], ['truck', 'Camion (livraison)'], ['store', 'Boutique'], ['shield', 'Bouclier (qualité)'], ['clock', 'Horloge'], ['tag', 'Étiquette (prix)'], ['award', 'Médaille']] },
        { k: 'titre', l: 'Titre', req: true, max: 40 }, { k: 'texte', l: 'Texte', full: true, max: 70 }],
      preview: function () { return '../index.html'; },
    },
    redirections: {
      title: 'Redirections', icon: 'link', key: 'slug', add: 'Ajouter une redirection', search: ['source', 'cible'], mod: 'parametres',
      intro: 'Quand le slug d\'un produit, d\'une catégorie ou d\'une page change, une redirection 301 est créée automatiquement pour ne pas perdre les liens partagés (CDC 16.9).',
      cols: [{ l: 'Ancienne adresse', r: function (r) { return '<b class="adm-strong">' + esc(r.source) + '</b><small class="adm-sub">→ ' + esc(r.cible) + '</small>'; } },
        { l: 'Type', r: function (r) { return '<span class="adm-tag">' + esc(r.type) + '</span>'; } }, { l: 'Origine', r: function (r) { return esc(r.origine); }, hide: 'sm' }],
      fields: [{ k: 'source', l: 'Ancienne adresse', req: true, ph: '/ancienne-page' }, { k: 'cible', l: 'Nouvelle adresse', req: true, ph: '/nouvelle-page' },
        { k: 'type', l: 'Type', t: 'select', o: [['301', '301 · définitive'], ['302', '302 · temporaire']] }],
      onSave: function (it) { if (!it.slug) it.slug = 'r' + Date.now(); it.origine = it.origine || 'Manuelle'; },
    },
    menus: {
      title: 'Entrées de menu', icon: 'list', key: 'slug', add: 'Ajouter une entrée', search: ['libelle'], sortable: 'ordre', mod: 'menus',
      filters: [{ k: 'emplacement', l: 'Tous les emplacements', o: [['Menu principal', 'Menu principal'], ['Pied de page · Aide', 'Pied de page · Aide'], ['Pied de page · La marque', 'Pied de page · La marque']] }],
      cols: [{ l: 'Libellé', r: function (m) { return '<b class="adm-strong">' + esc(m.libelle) + '</b><small class="adm-sub">' + esc(m.emplacement) + '</small>'; } }, { l: 'Cible', r: function (m) { return esc(m.cible); } }],
      fields: [{ k: 'emplacement', l: 'Emplacement', t: 'select', o: [['Menu principal', 'Menu principal'], ['Pied de page · Boutique', 'Pied de page · Boutique'], ['Pied de page · Aide', 'Pied de page · Aide'], ['Pied de page · La marque', 'Pied de page · La marque']] },
        { k: 'libelle', l: 'Libellé', req: true }, { k: 'cible', l: 'Cible', t: 'select', req: true, o: function () {
          return [['store.html', 'Store'], ['series.html', 'Toutes les séries']].concat(get('pages').map(function (p) { return ['Page : ' + p.titre, 'Page : ' + p.titre]; }), get('categories').map(function (c) { return ['Catégorie : ' + c.nom, 'Catégorie : ' + c.nom]; }),
            get('series').map(function (s) { return ['Série : ' + s.nom, 'Série : ' + s.nom]; }), get('campagnes').map(function (c) { return ['Campagne : ' + c.nom, 'Campagne : ' + c.nom]; })); } },
        { k: 'parent', l: 'Entrée parente', t: 'select', empty: 'Aucune', o: opts('menus', 'slug', 'libelle') }, { k: 'externe', l: 'Ou adresse externe', t: 'url', ph: 'https://' }],
    },
    comptes: {
      title: 'Comptes sociaux de la marque', icon: 'share', key: 'slug', add: 'Ajouter un compte', sortable: 'ordre', mod: 'reseaux', status: null, noStatus: true,
      cols: [{ l: 'Compte', r: function (c) { return '<b class="adm-strong">' + esc(c.reseau) + '</b><small class="adm-sub">' + esc(c.nom) + '</small>'; } },
        { l: 'Profil', r: function (c) { return c.url ? '<a class="adm-link" href="' + esc(c.url) + '" target="_blank" rel="noopener">Ouvrir ' + ic('external') + '</a>' : '<small class="adm-sub">À renseigner</small>'; }, hide: 'sm' },
        { l: 'Publication', r: function (c) { return badge(c.etat) + (can('comptes') && c.etat !== 'manuel' ? ' <button class="btn btn-secondary adm-btn-sm" type="button" data-connect="' + esc(c.slug) + '">' + (c.etat === 'connecte' ? 'Déconnecter' : 'Connecter') + '</button>' : ''); } }],
      fields: [{ k: 'reseau', l: 'Réseau', t: 'select', o: [['Facebook', 'Facebook'], ['Instagram', 'Instagram'], ['TikTok', 'TikTok'], ['YouTube', 'YouTube'], ['X', 'X (Twitter)'], ['WhatsApp (chaîne)', 'WhatsApp (chaîne)']] },
        { k: 'nom', l: 'Nom du compte', req: true }, { k: 'url', l: 'Adresse du profil', t: 'url', full: true }, { k: 'vitrine', l: 'Afficher sur la vitrine (pied de page, Contact, menu mobile)', t: 'toggle' }],
    },
    publications: {
      title: 'Publications', icon: 'calendar', key: 'slug', add: 'Nouvelle publication', mod: 'reseaux', status: 'statut',
      statusOpts: [['brouillon', 'Brouillon'], ['programmee', 'Programmée'], ['publiee', 'Publiée'], ['echec', 'Échec']],
      cols: [{ l: 'Contenu', r: function (p) { return '<b class="adm-strong">' + esc(p.contenu) + '</b><small class="adm-sub">' + esc(p.reseaux) + '</small>'; } }, { l: 'Date', r: function (p) { return esc(p.date); } }],
      fields: [{ k: 'contenu', l: 'Contenu lié (produit, page, campagne ou lien)', req: true, full: true }, { k: 'reseaux', l: 'Comptes', ph: 'Facebook, Instagram' },
        { k: 'date', l: 'Date de publication', t: 'datetime' }, { k: 'texte', l: 'Texte (variables {nom}, {prix}, {lien})', t: 'textarea', max: 2200 },
        { t: 'html', l: 'Formats générés', render: function () { return '<div class="adm-formats"><span>Carré<br>1080 × 1080</span><span>Portrait<br>1080 × 1350</span><span>Story<br>1080 × 1920</span></div>'; } }],
    },
    commandes: {
      title: 'Commandes', icon: 'clipboard', key: 'ref', search: ['ref', 'client', 'telephone'], noAdd: true, noDelete: true, mod: 'commandes', status: 'etat',
      statusOpts: [['transmise', 'À confirmer'], ['confirmee', 'Confirmée'], ['preparation', 'En préparation'], ['livree', 'Livrée / retirée'], ['annulee', 'Annulée']],
      intro: 'Chaque commande envoyée sur WhatsApp depuis la vitrine est enregistrée ici avec sa référence, identique à celle du message (CDC 18.1). Les prix sont figés au moment de l\'envoi.',
      filters: [{ k: 'etat', l: 'Tous les états', o: function () { return CRUD.commandes.statusOpts; } }],
      cols: [{ l: 'Commande', r: function (c) { return '<b class="adm-strong">' + esc(c.ref) + '</b><small class="adm-sub">' + esc(c.date) + '</small>'; } },
        { l: 'Client', r: function (c) { return esc(c.client) + '<small class="adm-sub">' + esc(c.telephone) + '</small>'; } }, { l: 'Réception', r: function (c) { return esc(c.reception); }, hide: 'md' },
        { l: 'Total', r: function (c) { return '<b>' + fcfa(c.total) + '</b>'; }, sort: 'total' }],
      fields: [{ t: 'html', render: function (c) {
        return '<div class="adm-order"><table class="adm-mini"><thead><tr><th>Article</th><th>Variante</th><th>Qté</th><th>Prix figé</th></tr></thead><tbody>' + c.lignes.map(function (l) { var p = prodBy(l.ref); return '<tr><td>' + (p ? thumbCell(p.couleurs[0].images[0]) : '') + esc(p ? p.nom : l.ref) + '<small class="adm-sub">' + esc(l.ref) + '</small></td><td>' + esc(l.couleur + ' · ' + l.taille) + '</td><td>' + l.qte + '</td><td>' + fcfa(l.prix * l.qte) + '</td></tr>'; }).join('') +
          '</tbody><tfoot><tr><td colspan="3">Livraison · ' + esc(c.reception) + '</td><td>' + fcfa(c.frais) + '</td></tr><tr><th colspan="3">Total</th><th>' + fcfa(c.total) + '</th></tr></tfoot></table>' +
          '<div class="adm-order__actions"><a class="btn btn-whatsapp adm-btn-sm" href="https://wa.me/237' + esc(String(c.telephone).replace(/\D/g, '')) + '?text=' + encodeURIComponent('Bonjour ' + c.client + ', au sujet de votre commande ' + c.ref + ' chez LTDD…') + '" target="_blank" rel="noopener">' + ic('whatsapp') + 'Ouvrir la conversation WhatsApp</a><button class="btn btn-secondary adm-btn-sm" type="button" onclick="window.print()">' + ic('file') + 'Imprimer le bon</button></div>' +
          '<p class="adm-label">Historique</p><ol class="adm-history">' + c.historique.map(function (h) { return '<li><b>' + esc(h[1]) + '</b> · ' + esc(h[0]) + ' · ' + esc(h[2]) + '</li>'; }).join('') + '</ol></div>'; } },
        { k: 'etat', l: 'État', t: 'select', o: function () { return CRUD.commandes.statusOpts; } }, { k: 'frais', l: 'Frais de livraison', t: 'number', suf: 'FCFA', h: 'Ajustables avant confirmation' },
        { k: 'note', l: 'Note interne', t: 'textarea', rows: 2 }],
      onSave: function (it, old) { if (it.etat !== old.etat) { it.historique = it.historique.concat([[new Date().toISOString().slice(0, 16).replace('T', ' '), (BADGE[it.etat] || [0, it.etat])[1], S.nom]]); log('État de commande', 'Commandes', it.ref + ' : ' + BADGE[old.etat][1] + ' → ' + BADGE[it.etat][1]); }
        it.total = it.lignes.reduce(function (t, l) { return t + l.prix * l.qte; }, 0) + (+it.frais || 0); },
      tools: '<button class="btn btn-secondary adm-btn-sm" type="button" data-export="commandes">' + ic('download') + 'Exporter (CSV)</button>',
    },
    messages: {
      title: 'Messages de contact', icon: 'inbox', key: 'slug', search: ['nom', 'objet', 'message'], noAdd: true, mod: 'messages', status: 'statut',
      statusOpts: [['transmis', 'Non lu'], ['traite', 'Traité'], ['archive', 'Archivé']],
      intro: 'Les messages du formulaire de contact sont enregistrés au moment de la redirection vers WhatsApp ; la conversation se poursuit ensuite dans WhatsApp (CDC 18.2).',
      filters: [{ k: 'objet', l: 'Tous les objets', o: function () { return CON.pages.filter(function (p) { return p.contact; })[0].contact.objets.map(function (o) { return [o, o]; }); } }, { k: 'statut', l: 'Tous les statuts', o: function () { return CRUD.messages.statusOpts; } }],
      cols: [{ l: 'Expéditeur', r: function (m) { return '<b class="adm-strong">' + esc(m.nom) + '</b><small class="adm-sub">' + esc(m.date) + '</small>'; } }, { l: 'Objet', r: function (m) { return '<span class="adm-tag">' + esc(m.objet) + '</span>'; } },
        { l: 'Message', r: function (m) { return '<span class="adm-ellipsis">' + esc(m.message) + '</span>'; }, hide: 'md' }],
      fields: [{ t: 'html', render: function (m) { return '<blockquote class="adm-quote">' + esc(m.message) + '</blockquote><p class="adm-help">Reçu le ' + esc(m.date) + ' depuis ' + esc(m.origine) + '. La réponse se fait dans WhatsApp, avec le numéro de l\'expéditeur s\'il est connu.</p>'; } },
        { k: 'statut', l: 'Statut', t: 'select', o: function () { return CRUD.messages.statusOpts; } }],
    },
    utilisateurs: {
      title: 'Utilisateurs', icon: 'users', key: 'slug', add: 'Ajouter un utilisateur', search: ['nom', 'email'], mod: 'utilisateurs', status: 'statut', statusOpts: [['actif', 'Actif'], ['desactive', 'Désactivé']],
      cols: [{ l: 'Utilisateur', r: function (u) { return '<b class="adm-strong">' + esc(u.nom) + '</b><small class="adm-sub">' + esc(u.email) + '</small>'; } }, { l: 'Rôle', r: function (u) { return '<span class="adm-tag">' + esc(ROLES[u.role]) + '</span>'; } },
        { l: 'Dernière connexion', r: function (u) { return esc(u.derniere); }, hide: 'sm' }],
      fields: [{ k: 'nom', l: 'Nom', req: true }, { k: 'email', l: 'E-mail', t: 'email', req: true }, { k: 'role', l: 'Rôle', t: 'select', o: function () { return Object.keys(ROLES).map(function (k) { return [k, ROLES[k]]; }); }, h: 'Un utilisateur ne peut pas modifier son propre rôle' },
        { t: 'html', render: function () { return '<button class="btn btn-secondary adm-btn-sm" type="button" data-toast-msg="Lien d\'activation envoyé (valable 1 heure)">' + ic('mail') + 'Envoyer un lien d\'activation</button>'; } }],
      beforeEdit: function (u, fields) { return fields.map(function (f) { return f.k === 'role' && u.email === S.email ? Object.assign({}, f, { ro: true }) : f; }); },
      canDelete: function (u) { return u.role === 'SA' && get('utilisateurs').filter(function (x) { return x.role === 'SA' && x.statut === 'actif'; }).length < 2 ? 'Au moins un Super administrateur actif doit exister.' : (u.email === S.email ? 'Vous ne pouvez pas supprimer votre propre compte.' : ''); },
    },
    journal: {
      title: "Journal d'activité", icon: 'history', key: 'slug', search: ['qui', 'detail'], noAdd: true, noDelete: true, noEdit: true, noStatus: true, mod: 'journal',
      intro: 'Connexions, créations, modifications, suppressions, prix, campagnes, commandes, utilisateurs et paramètres. Conservation 12 mois (CDC 19.3).',
      filters: [{ k: 'qui', l: 'Tous les utilisateurs', o: function () { var s = {}; get('journal').forEach(function (j) { s[j.qui] = 1; }); return Object.keys(s).map(function (k) { return [k, k]; }); } },
        { k: 'module', l: 'Tous les modules', o: function () { var s = {}; get('journal').forEach(function (j) { s[j.module] = 1; }); return Object.keys(s).map(function (k) { return [k, k]; }); } }],
      cols: [{ l: 'Date', r: function (j) { return esc(j.date); } }, { l: 'Utilisateur', r: function (j) { return esc(j.qui); } }, { l: 'Action', r: function (j) { return '<span class="adm-tag' + (/échou/i.test(j.action) ? ' adm-tag--rouge' : '') + '">' + esc(j.action) + '</span>'; } },
        { l: 'Détail', r: function (j) { return esc(j.module) + '<small class="adm-sub">' + esc(j.detail) + '</small>'; } }],
    },
  };
  CRUD.pages.fields = [];

  /* Corbeille (CDC 3.2) : les éléments supprimés y restent 30 jours, puis sont supprimés définitivement */
  function trashList(n) {
    if (!saved.trash) saved.trash = { bandeau: [{ item: { slug: 'bandeau-black-friday', texte: 'Black Friday · -20 % sur les casquettes', lien: 'soldes.html', couleur: 'rouge', debut: '2026-11-27', fin: '2026-11-30', ordre: 9, statut: 'masque' }, date: '2026-11-30 23:10', par: 'contenus@ltdd.cm' }] };
    return saved.trash[n] = saved.trash[n] || [];
  }
  function saveTrash() { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) {} }
  function toTrash(n, x) { trashList(n).unshift({ item: x, date: new Date().toISOString().slice(0, 16).replace('T', ' '), par: S.email }); saveTrash(); }
  function expire(d) { var t = new Date(d.replace(' ', 'T')); t.setDate(t.getDate() + 30); return t.toISOString().slice(0, 10); }
  function renderCrud(el) {
    var name = el.getAttribute('data-crud'), cfg = CRUD[name]; if (!cfg) return;
    var ro = RO || !can(cfg.mod || MOD), st = { q: '', f: {}, page: 1, sort: null, sel: {} };
    var qs = new URLSearchParams(location.search); if (name === 'produits' && qs.get('stock')) st.f._stock = qs.get('stock');
    var statusKey = cfg.noStatus ? null : (cfg.status || 'statut'), sopts = cfg.statusOpts || ST_OPTS, PER = 12;
    function items() {
      var l = get(name).slice();
      if (cfg.sortable) l.sort(function (a, b) { return (a[cfg.sortable] || 0) - (b[cfg.sortable] || 0); });
      if (st.q) { var q = slugify(st.q); l = l.filter(function (x) { return (cfg.search || ['nom']).some(function (k) { return slugify(getp(x, k)).indexOf(q) > -1; }); }); }
      (cfg.filters || []).concat(statusKey ? [{ k: statusKey }] : []).forEach(function (f) { var v = st.f[f.k]; if (!v) return; l = l.filter(function (x) { return f.test ? f.test(x, v) : String(getp(x, f.k)) === v; }); });
      if (st.sort) l.sort(function (a, b) { return (getp(a, st.sort.k) - getp(b, st.sort.k)) * st.sort.d; });
      return l;
    }
    function drawTrash() {
      var tl = trashList(name), sa = S.role === 'SA';
      var h = '<header class="adm-card__head"><h2>' + ic('trash') + 'Corbeille · ' + esc(cfg.title) + ' <span class="adm-count">' + tl.length + '</span></h2><div class="adm-card__tools"><button class="btn btn-secondary adm-btn-sm" type="button" data-trash-back>' + ic('arrow-left') + 'Retour à la liste</button></div></header>' +
        '<p class="adm-intro adm-intro--card">Les éléments supprimés restent ici 30 jours, puis sont supprimés définitivement. Restaurer remet l\'élément dans la liste, masqué, pour vérification avant publication.' + (sa ? '' : ' Seul le Super administrateur peut supprimer définitivement.') + '</p>';
      h += '<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>Élément</th><th class="adm-hide-sm">Supprimé le</th><th class="adm-hide-md">Par</th><th>Suppression définitive</th><th class="adm-col-actions"><span class="sr-only">Actions</span></th></tr></thead><tbody>';
      if (!tl.length) h += '<tr><td colspan="5" class="adm-empty">' + ic('trash') + 'La corbeille est vide.</td></tr>';
      tl.forEach(function (t, i) {
        var x = t.item;
        h += '<tr><td><b class="adm-strong">' + esc(x.nom || x.titre || x.libelle || x.texte || x.ref || x.source || '') + '</b></td><td class="adm-hide-sm">' + esc(t.date) + '</td><td class="adm-hide-md">' + esc(t.par) + '</td><td>' + esc(expire(t.date)) + '</td>' +
          '<td class="adm-col-actions"><button class="btn btn-secondary adm-btn-sm" type="button" data-restore="' + i + '">' + ic('restore') + 'Restaurer</button>' +
          (sa ? '<button class="adm-icon-btn adm-danger" type="button" data-purge="' + i + '" title="Supprimer définitivement" aria-label="Supprimer définitivement">' + ic('trash') + '</button>' : '') + '</td></tr>';
      });
      el.innerHTML = h + '</tbody></table></div>';
    }
    function draw() {
      if (st.trash) return drawTrash();
      var all = items(), pages = Math.max(1, Math.ceil(all.length / PER)); st.page = Math.min(st.page, pages);
      var l = all.slice((st.page - 1) * PER, st.page * PER), nsel = Object.keys(st.sel).filter(function (k) { return st.sel[k]; }).length;
      var flt = (cfg.filters || []).concat(statusKey && !(cfg.filters || []).some(function (f) { return f.k === statusKey; }) ? [{ k: statusKey, l: 'Tous les statuts', o: sopts }] : []);
      var h = '<header class="adm-card__head"><h2>' + ic(cfg.icon) + esc(cfg.title) + ' <span class="adm-count">' + all.length + '</span></h2><div class="adm-card__tools">' + (cfg.tools || '') +
        (!ro && !cfg.noDelete ? '<button class="btn btn-secondary adm-btn-sm adm-trash-btn" type="button" data-trash title="Éléments supprimés depuis moins de 30 jours">' + ic('trash') + 'Corbeille' + (trashList(name).length ? ' <span class="adm-count">' + trashList(name).length + '</span>' : '') + '</button>' : '') +
        (!ro && !cfg.noAdd ? (cfg.newHref ? '<a class="btn btn-primary adm-btn-sm" href="' + cfg.newHref + '">' + ic('plus') + esc(cfg.add) + '</a>' : '<button class="btn btn-primary adm-btn-sm" type="button" data-add>' + ic('plus') + esc(cfg.add) + '</button>') : '') + '</div></header>';
      if (cfg.intro) h += '<p class="adm-intro adm-intro--card">' + esc(cfg.intro) + '</p>';
      if (cfg.search || flt.length) {
        h += '<div class="adm-toolbar">' + (cfg.search ? '<label class="adm-search">' + ic('search') + '<input class="input" type="search" placeholder="Rechercher par ' + esc(cfg.search.map(function (k) { return { nom: 'nom', ref: 'référence', client: 'client', telephone: 'téléphone', titre: 'titre', libelle: 'libellé', email: 'e-mail', role: 'rôle', objet: 'objet', message: 'message', qui: 'utilisateur', detail: 'détail', pseudo: 'pseudo', evenement: 'événement' }[k] || k; }).join(', ')) + '" value="' + esc(st.q) + '" data-q aria-label="Rechercher"></label>' : '') +
          flt.map(function (f) { return '<select class="input adm-filter" data-f="' + f.k + '" aria-label="' + esc(f.l) + '"><option value="">' + esc(f.l) + '</option>' + optList(f.o).map(function (o) { return '<option value="' + esc(o[0]) + '"' + (st.f[f.k] === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; }).join('') + '</div>';
      }
      if (nsel && !ro) h += '<div class="adm-bulk"><b>' + nsel + ' sélectionné(s)</b>' + (statusKey === 'statut' && sopts === ST_OPTS ? '<button class="btn btn-secondary adm-btn-sm" type="button" data-bulk="publie">' + ic('eye') + 'Publier</button><button class="btn btn-secondary adm-btn-sm" type="button" data-bulk="masque">' + ic('eye-off') + 'Masquer</button>' : '') + (!cfg.noDelete ? '<button class="btn btn-secondary adm-btn-sm adm-danger" type="button" data-bulk="suppr">' + ic('trash') + 'Supprimer</button>' : '') + '<button class="btn-ghost" type="button" data-bulk="none">Désélectionner</button></div>';
      h += '<div class="adm-table-wrap"><table class="adm-table"><thead><tr>' + (!ro ? '<th class="adm-col-check"><input type="checkbox" data-all aria-label="Tout sélectionner"></th>' : '') + (cfg.sortable && !ro ? '<th class="adm-col-grip"><span class="sr-only">Ordre</span></th>' : '') + (cfg.thumb ? '<th class="adm-col-thumb"><span class="sr-only">Visuel</span></th>' : '') +
        cfg.cols.map(function (c) { return '<th' + (c.hide ? ' class="adm-hide-' + c.hide + '"' : '') + '>' + (c.sort ? '<button type="button" class="adm-sort" data-sort="' + c.sort + '">' + esc(c.l) + ic('chevron-down') + '</button>' : esc(c.l)) + '</th>'; }).join('') + (statusKey ? '<th>Statut</th>' : '') + '<th class="adm-col-actions"><span class="sr-only">Actions</span></th></tr></thead><tbody>';
      if (!l.length) h += '<tr><td colspan="12" class="adm-empty">' + ic('search') + 'Aucun élément ne correspond. <button class="btn-ghost" type="button" data-reset>Effacer les filtres</button></td></tr>';
      l.forEach(function (x) {
        var k = esc(getp(x, cfg.key)), t = cfg.thumb && cfg.thumb(x);
        h += '<tr data-key="' + k + '"' + (cfg.sortable && !ro && !st.q ? ' draggable="true"' : '') + (statusKey && x[statusKey] === 'masque' ? ' class="is-muted"' : '') + '>' + (!ro ? '<td class="adm-col-check"><input type="checkbox" data-sel' + (st.sel[k] ? ' checked' : '') + ' aria-label="Sélectionner"></td>' : '') +
          (cfg.sortable && !ro ? '<td class="adm-col-grip" title="Glisser pour réordonner">' + ic('grip') + '</td>' : '') +
          (cfg.thumb ? '<td class="adm-col-thumb">' + (t ? thumbCell(t, cfg.thumbContain) : '<span class="adm-thumb adm-thumb--txt">' + esc(cfg.thumbText ? cfg.thumbText(x) : '') + '</span>') + '</td>' : '') +
          cfg.cols.map(function (c) { return '<td' + (c.hide ? ' class="adm-hide-' + c.hide + '"' : '') + '>' + c.r(x) + '</td>'; }).join('') +
          (statusKey ? '<td>' + badge(x[statusKey]) + '</td>' : '') +
          '<td class="adm-col-actions">' + (!cfg.noEdit ? (cfg.editHref ? '<a class="adm-icon-btn" href="' + esc(cfg.editHref(x)) + '" title="' + (ro ? 'Voir' : 'Modifier') + '" aria-label="' + (ro ? 'Voir' : 'Modifier') + '">' + ic(ro ? 'eye' : 'edit') + '</a>' : '<button class="adm-icon-btn" type="button" data-edit title="' + (ro ? 'Voir' : 'Modifier') + '" aria-label="' + (ro ? 'Voir' : 'Modifier') + '">' + ic(ro ? 'eye' : 'edit') + '</button>') : '') +
          (!ro && cfg.duplicate ? '<button class="adm-icon-btn" type="button" data-dup title="Dupliquer" aria-label="Dupliquer">' + ic('copy') + '</button>' : '') +
          (!ro && statusKey === 'statut' && sopts === ST_OPTS ? '<button class="adm-icon-btn" type="button" data-toggle-st title="' + (x.statut === 'masque' ? 'Publier' : 'Masquer') + '" aria-label="' + (x.statut === 'masque' ? 'Publier' : 'Masquer') + '">' + ic(x.statut === 'masque' ? 'eye' : 'eye-off') + '</button>' : '') +
          (!ro && !cfg.noDelete ? '<button class="adm-icon-btn adm-danger" type="button" data-del title="Supprimer" aria-label="Supprimer">' + ic('trash') + '</button>' : '') + '</td></tr>';
      });
      h += '</tbody></table></div>';
      if (pages > 1) { h += '<nav class="adm-pager" aria-label="Pagination">'; for (var i = 1; i <= pages; i++) h += '<button type="button" class="adm-pager__b' + (i === st.page ? ' is-on' : '') + '" data-page="' + i + '"' + (i === st.page ? ' aria-current="page"' : '') + '>' + i + '</button>'; h += '<span>' + all.length + ' éléments</span></nav>'; }
      el.innerHTML = h;
      var qi = $('[data-q]', el); if (qi && st.focusQ) { qi.focus(); qi.setSelectionRange(qi.value.length, qi.value.length); st.focusQ = false; }
      if (!reduceMotion) $$('tbody tr', el).forEach(function (r, i) { r.style.setProperty('--d', Math.min(i, 10) * 25 + 'ms'); r.classList.add('adm-row-in'); });
    }
    function find(k) { return get(name).filter(function (x) { return String(getp(x, cfg.key)) === k; })[0]; }
    function save(it, old) {
      var l = get(name), i = old ? l.indexOf(old) : -1;
      if (cfg.onSave) cfg.onSave(it, old || {});
      if (old && String(getp(old, cfg.key)) !== String(getp(it, cfg.key)) && find(String(getp(it, cfg.key)))) { toast('Ce slug est déjà utilisé', true); return false; }
      if (!old && find(String(getp(it, cfg.key)))) { toast('Cet identifiant existe déjà', true); return false; }
      if (i > -1) l[i] = it; else { if (cfg.sortable) it[cfg.sortable] = l.length + 1; l.push(it); }
      it.maj = new Date().toISOString().slice(0, 10);
      persist(name); refresh(); draw();
      log(old ? 'Modification' : 'Création', cfg.title, (it.nom || it.titre || it.libelle || it.texte || it.ref || '') + (statusKey && it[statusKey] ? ' · ' + (BADGE[it[statusKey]] || [0, it[statusKey]])[1] : ''));
      toast(old ? 'Modifications enregistrées' : 'Élément ajouté'); return true;
    }
    function edit(x) {
      var it = x ? x : { statut: 'publie' };
      if (!x && cfg.status && cfg.statusOpts) it[cfg.status] = cfg.statusOpts[0][0];
      var fields = (cfg.fields || []).slice(); if (cfg.beforeEdit) fields = cfg.beforeEdit(it, fields);
      if (statusKey && !fields.some(function (f) { return f.k === statusKey; }) && !(statusKey === 'statut' && sopts === ST_OPTS)) fields.push({ k: statusKey, l: 'Statut', t: 'select', o: sopts });
      openDrawer({ kicker: cfg.title, title: x ? (x.nom || x.titre || x.libelle || x.reseau || x.texte || x.ref || 'Modifier') : cfg.add, fields: fields, item: it,
        status: statusKey === 'statut' && sopts === ST_OPTS ? 'statut' : null, preview: cfg.preview && x ? cfg.preview(x) : null,
        onSave: (ro ? null : function (n) { return save(n, x); }) });
    }
    el.addEventListener('click', function (e) {
      var t = e.target, row = t.closest('tr[data-key]'), x = row && find(row.getAttribute('data-key'));
      if (t.closest('[data-trash]')) { st.trash = true; draw(); return; }
      if (t.closest('[data-trash-back]')) { st.trash = false; draw(); return; }
      if (t.closest('[data-restore]')) {
        var ri = +t.closest('[data-restore]').getAttribute('data-restore'), tl = trashList(name), it = tl[ri].item;
        if (find(String(getp(it, cfg.key)))) { toast('Un élément avec le même identifiant existe déjà', true); return; }
        if (it.statut && (!cfg.statusOpts)) it.statut = 'masque';
        get(name).push(it); tl.splice(ri, 1); saveTrash(); persist(name); refresh(); draw();
        log('Restauration', cfg.title, it.nom || it.titre || it.texte || ''); toast('Élément restauré (masqué, à vérifier avant publication)'); return;
      }
      if (t.closest('[data-purge]')) {
        var pi = +t.closest('[data-purge]').getAttribute('data-purge'), pl = trashList(name), py = pl[pi].item;
        confirmBox('Supprimer définitivement ?', 'Cette action est irréversible.', 'Supprimer définitivement').then(function (ok) { if (!ok) return; pl.splice(pi, 1); saveTrash(); draw(); log('Suppression définitive', cfg.title, py.nom || py.titre || py.texte || ''); toast('Supprimé définitivement'); });
        return;
      }
      if (t.closest('[data-add]')) edit(null);
      else if (t.closest('[data-edit]')) edit(x);
      else if (t.closest('[data-dup]')) { var n = cfg.duplicate(x); get(name).push(n); persist(name); draw(); log('Duplication', cfg.title, n.nom || n.titre); toast('Copie créée en brouillon'); }
      else if (t.closest('[data-toggle-st]')) { x.statut = x.statut === 'masque' ? 'publie' : 'masque'; persist(name); draw(); log(x.statut === 'masque' ? 'Masquage' : 'Publication', cfg.title, x.nom || x.titre || ''); toast(x.statut === 'masque' ? 'Retiré de la vitrine (masqué)' : 'Publié sur la vitrine'); }
      else if (t.closest('[data-del]')) {
        var why = cfg.canDelete && cfg.canDelete(x); if (why) { toast(why, true); return; }
        confirmBox('Supprimer « ' + (x.nom || x.titre || x.libelle || x.texte || x.ref) + ' » ?', 'L\'élément part dans la corbeille pendant 30 jours avant sa suppression définitive. « Masquer » permet de le retirer de la vitrine sans le supprimer.', 'Placer dans la corbeille').then(function (ok) {
          if (!ok) return; var l = get(name); l.splice(l.indexOf(x), 1); toTrash(name, x); persist(name); draw(); log('Suppression', cfg.title, x.nom || x.titre || ''); toast('Placé dans la corbeille (30 jours)');
        });
      }
      else if (t.closest('[data-bulk]')) {
        var b = t.closest('[data-bulk]').getAttribute('data-bulk'), keys = Object.keys(st.sel).filter(function (k) { return st.sel[k]; });
        if (b === 'none') { st.sel = {}; draw(); return; }
        if (b === 'suppr') { var blocked = keys.filter(function (k) { return cfg.canDelete && cfg.canDelete(find(k)); }); if (blocked.length) { toast(blocked.length + ' élément(s) ne peuvent pas être supprimés', true); return; }
          confirmBox('Supprimer ' + keys.length + ' élément(s) ?', 'Ils partent dans la corbeille pendant 30 jours.', 'Placer dans la corbeille').then(function (ok) { if (!ok) return; var l = get(name); keys.forEach(function (k) { var y = find(k); l.splice(l.indexOf(y), 1); toTrash(name, y); }); st.sel = {}; persist(name); draw(); toast(keys.length + ' élément(s) dans la corbeille'); }); return; }
        keys.forEach(function (k) { find(k).statut = b; }); st.sel = {}; persist(name); draw(); toast(keys.length + ' élément(s) ' + (b === 'publie' ? 'publié(s)' : 'masqué(s)'));
      }
      else if (t.closest('[data-page]')) { st.page = +t.closest('[data-page]').getAttribute('data-page'); draw(); }
      else if (t.closest('[data-sort]')) { var sk = t.closest('[data-sort]').getAttribute('data-sort'); st.sort = st.sort && st.sort.k === sk ? { k: sk, d: -st.sort.d } : { k: sk, d: 1 }; draw(); }
      else if (t.closest('[data-reset]')) { st.q = ''; st.f = {}; draw(); }
      else if (t.closest('[data-export]')) exportCSV(name);
      else if (t.closest('[data-connect]')) { var c = find(t.closest('[data-connect]').getAttribute('data-connect')); c.etat = c.etat === 'connecte' ? 'deconnecte' : 'connecte'; persist(name); draw(); toast(c.etat === 'connecte' ? c.reseau + ' connecté (autorisation officielle simulée)' : c.reseau + ' déconnecté'); }
      else if (t.closest('[data-types-partenaires]')) {
        openDrawer({ kicker: 'Partenaires', title: 'Types de partenariat', item: { l: PART.categories.map(function (c) { return c.nom; }) }, fields: [{ k: 'l', l: 'Un type par ligne, dans l\'ordre', t: 'list', rows: 6, h: 'Technologie, Création graphique, Médias, Musique, Divertissement…' }],
          onSave: function (it) { PART.categories = it.l.map(function (n) { return { slug: slugify(n), nom: n }; }); draw(); toast('Types de partenariat enregistrés'); } });
      }
      else if (t.closest('[data-page-settings]')) {
        openDrawer({ kicker: 'Rewards', title: 'Réglages de la page Rewards', item: getForm('rewards-page'), fields: FORMS['rewards-page'].fields, onSave: function (it) { setForm('rewards-page', it); toast('Réglages enregistrés'); } });
      }
    });
    el.addEventListener('change', function (e) {
      var t = e.target, row = t.closest('tr[data-key]'), x = row && find(row.getAttribute('data-key'));
      if (t.matches('[data-f]')) { st.f[t.getAttribute('data-f')] = t.value; st.page = 1; draw(); }
      else if (t.matches('[data-all]')) { $$('tbody tr[data-key]', el).forEach(function (r) { st.sel[r.getAttribute('data-key')] = t.checked; }); draw(); }
      else if (t.matches('[data-sel]')) { st.sel[row.getAttribute('data-key')] = t.checked; draw(); }
      else if (t.matches('[data-quick]')) { var k = t.getAttribute('data-quick'); x[k] = t.type === 'checkbox' ? t.checked : t.value; persist(name); log('Mise à jour rapide', cfg.title, (x.nom || '') + ' · ' + k); toast(k === 'actif' ? (x.actif ? 'Section affichée' : 'Section masquée') : 'Disponibilité mise à jour'); if (t.type !== 'checkbox') draw(); }
    });
    el.addEventListener('input', function (e) { if (e.target.matches('[data-q]')) { st.q = e.target.value; st.page = 1; st.focusQ = true; draw(); } });
    // Ordre par glisser-déposer (CDC 14.2)
    var dragKey = null;
    el.addEventListener('dragstart', function (e) { var r = e.target.closest('tr[data-key]'); if (!r) return; dragKey = r.getAttribute('data-key'); r.classList.add('is-drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', dragKey); } catch (er) {} });
    el.addEventListener('dragover', function (e) { var r = e.target.closest('tr[data-key]'); if (!r || !dragKey) return; e.preventDefault(); $$('.is-over', el).forEach(function (x) { x.classList.remove('is-over'); }); r.classList.add('is-over'); });
    el.addEventListener('drop', function (e) {
      var r = e.target.closest('tr[data-key]'); if (!r || !dragKey) return; e.preventDefault();
      var l = items(), from = l.indexOf(find(dragKey)), to = l.indexOf(find(r.getAttribute('data-key')));
      var m = l.splice(from, 1)[0]; l.splice(to, 0, m); l.forEach(function (x, i) { x[cfg.sortable] = i + 1; }); dragKey = null; persist(name); draw(); toast('Ordre enregistré : il s\'applique sur la vitrine');
    });
    el.addEventListener('dragend', function () { dragKey = null; $$('.is-drag, .is-over', el).forEach(function (x) { x.classList.remove('is-drag', 'is-over'); }); });
    draw();
    if (location.hash === '#nouveau' && !ro && !cfg.noAdd) edit(null);
  }

  function exportCSV(name) {
    var rows = [['Référence', 'Date', 'Client', 'Téléphone', 'Réception', 'Total (FCFA)', 'État']].concat(get(name).map(function (c) { return [c.ref, c.date, c.client, c.telephone, c.reception, c.total, (BADGE[c.etat] || [0, c.etat])[1]]; }));
    var csv = '﻿' + rows.map(function (r) { return r.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(';'); }).join('\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'commandes-ltdd.csv'; document.body.appendChild(a); a.click(); a.remove();
    toast('Export des commandes téléchargé');
  }

  /* ================================================================ FORMULAIRES DE RÉGLAGES */
  var PRM = CON.parametres, ACC = CON.accueil;
  var FORMS = {
    slider: { title: 'Réglages du slider', icon: 'sliders', mod: 'accueil', def: ACC.slider, fields: [{ k: 'duree', l: 'Durée par image', t: 'number', suf: 's', min: 2 }, { k: 'transition', l: 'Durée de la transition', t: 'number', suf: 's', step: 0.1 },
      { k: 'type', l: 'Type de transition', t: 'select', o: [['flou', 'Flou vers net'], ['fondu', 'Fondu'], ['aucune', 'Aucune']] }, { k: 'sens', l: 'Sens', t: 'select', o: [['droite-gauche', 'De la droite vers la gauche'], ['gauche-droite', 'De la gauche vers la droite']] },
      { k: 'auto', l: 'Lecture automatique', t: 'toggle' }, { k: 'pause_survol', l: 'Pause au survol', t: 'toggle' }] },
    mises: { title: 'Mises en avant', icon: 'star', mod: 'accueil', def: ACC.mises_en_avant, intro: 'Les produits se cochent dans leur fiche (Nouveauté, Best-seller, Coup de cœur). Ici, les règles des blocs (CDC 16.2).',
      fields: [{ k: 'nouveautes_jours', l: 'Nouveautés : produits publiés depuis moins de', t: 'number', suf: 'jours' }, { k: 'nb_articles', l: "Nombre d'articles par bloc", t: 'number', min: 2 },
        { k: 'best_mode', l: 'Best-sellers', t: 'select', o: [['manuel', 'Sélection manuelle'], ['auto', 'Calcul à partir des commandes confirmées']] },
        { t: 'html', l: 'Sélection actuelle', render: function () { var m = function (k) { return get('produits').filter(function (p) { return p.mises_en_avant[k]; }).length; }; return '<p class="adm-ro">' + m('nouveaute') + ' nouveauté(s) · ' + m('best_seller') + ' best-seller(s) · ' + m('coup_de_coeur') + ' coup(s) de cœur · <a class="adm-link" href="produits.html">Gérer dans les produits</a></p>'; } }] },
    'partenaires-bloc': { title: 'Bloc « Nos partenaires »', icon: 'handshake', mod: 'accueil', def: ACC.partenaires, fields: [{ k: 'actif', l: 'Afficher le bloc', t: 'toggle' }, { k: 'titre', l: 'Titre', full: true },
      { k: 'vitesse', l: 'Durée d\'un tour complet', t: 'number', suf: 's' }, { k: 'sens', l: 'Sens', t: 'select', o: [['droite-gauche', 'De la droite vers la gauche'], ['gauche-droite', 'De la gauche vers la droite']] },
      { t: 'html', render: function () { return '<a class="adm-link" href="partenaires.html">Gérer les partenaires et leur ordre ' + ic('arrow-right') + '</a>'; } }] },
    animations: { title: 'Animations de la vitrine', icon: 'sparkles', mod: 'accueil', def: ACC.animations, intro: 'Chaque effet peut être coupé séparément. Ils restent désactivés pour les visiteurs qui demandent moins d\'animations (CDC 16.3).',
      fields: [{ k: 'intro_logo', l: 'Introduction du logo', t: 'toggle' }, { k: 'vague', l: 'Vague sur la devise et les titres', t: 'toggle' }, { k: 'zoom_titres', l: 'Zoom des titres de section', t: 'toggle' },
        { k: 'survol_photos', l: 'Survol des photos (flou → net)', t: 'toggle' }, { k: 'piece_commander', l: 'Bouton « Commander » qui tombe comme une pièce', t: 'toggle' }, { k: 'prix_or', l: 'Effet « prix d\'or » des récompenses', t: 'toggle' },
        { k: 'fleche_store', l: 'Flèche du bouton Store', t: 'toggle' }, { k: 'logo_intro', l: "Logo de l'introduction", t: 'select', o: [['LTDD_logo_blanc.svg', 'Logo blanc'], ['LTDD_logo_jaune.svg', 'Logo jaune'], ['LTDD_favicon_horloge.svg', 'Horloge']] },
        { k: 'sens', l: 'Sens par défaut des transitions', t: 'select', o: [['droite-gauche', 'De la droite vers la gauche'], ['gauche-droite', 'De la gauche vers la droite']] }] },
    footer: { title: 'Pied de page', icon: 'list', mod: 'menus', def: CON.pied_de_page, fields: [{ k: 'presentation', l: 'Texte de présentation', t: 'textarea' }, { k: 'copyright', l: 'Mention de copyright', full: true },
      { t: 'section', l: 'Crédit de réalisation (Super administrateur uniquement)' }, { k: 'credit_texte', l: 'Texte', ro: function () { return !can('credit'); } }, { k: 'credit_lien', l: 'Lien', t: 'url' }, { k: 'credit_onglet', l: 'Ouvrir dans un nouvel onglet', t: 'toggle' },
      { t: 'section', l: 'Accès à l\'administration' }, { k: 'acces_admin', l: 'Afficher le petit cadenas « Espace équipe » dans le pied de page', t: 'toggle', h: 'Accès discret : le cadenas mène à la page de connexion. L\'adresse /admin reste toujours accessible.' }] },
    partage: { title: 'Partage sur la vitrine', icon: 'share', mod: 'reseaux', def: PRM.partage, fields: [{ k: 'boutons', l: 'Boutons de partage actifs', t: 'multi', o: [['natif', 'Partage natif'], ['whatsapp', 'WhatsApp'], ['facebook', 'Facebook'], ['x', 'X'], ['telegram', 'Telegram'], ['copier', 'Copier le lien']] },
      { k: 'modele', l: 'Modèle du texte (variables {nom}, {marque}, {prix}, {prix_promo}, {lien})', full: true }, { k: 'hashtags', l: 'Hashtags par défaut', full: true }, { k: 'utm', l: 'Paramètres UTM', full: true }] },
    reception: { title: 'Modes de réception', icon: 'store', mod: 'livraison', def: { livraison: true, retrait: true, adresse_retrait: REF.livraison.retrait, email_obligatoire: false, adresse_obligatoire: true, texte_panier: 'Livraison partout au Cameroun. Le tarif exact est confirmé sur WhatsApp.' },
      fields: [{ k: 'livraison', l: 'Livraison', t: 'toggle' }, { k: 'retrait', l: 'Retrait en boutique', t: 'toggle' }, { k: 'adresse_retrait', l: 'Adresse de retrait', full: true },
        { k: 'email_obligatoire', l: 'E-mail obligatoire dans le panier', t: 'toggle' }, { k: 'adresse_obligatoire', l: 'Adresse et point de repère obligatoires', t: 'toggle' }, { k: 'texte_panier', l: "Texte d'information (panier, réassurance)", t: 'textarea' }] },
    identite: { title: 'Identité', icon: 'award', mod: 'parametres', def: PRM.identite, fields: [{ k: 'nom', l: 'Nom de la boutique', req: true, full: true }, { k: 'devise_marque', l: 'Devise de la marque', full: true },
      { k: 'logo_sombre', l: 'Logo (fond sombre)', t: 'image', contain: true }, { k: 'logo_clair', l: 'Logo (fond clair)', t: 'image', contain: true }, { k: 'favicon', l: 'Favicon', t: 'image', contain: true }] },
    coordonnees: { title: 'Coordonnées', icon: 'pin', mod: 'parametres', def: PRM.coordonnees, intro: 'Affichées dans le pied de page, la page Contact et les pages d\'information.',
      fields: [{ k: 'telephone', l: 'Téléphone', t: 'tel' }, { k: 'whatsapp', l: 'WhatsApp affiché', t: 'tel' }, { k: 'email', l: 'E-mail', t: 'email', ph: 'À renseigner' }, { k: 'adresse', l: 'Adresse', full: true },
        { k: 'horaires', l: "Horaires d'ouverture", full: true }, { k: 'localisation', l: 'Lien de localisation (Google Maps)', t: 'url', full: true }] },
    whatsapp: { title: 'WhatsApp', icon: 'whatsapp', mod: 'parametres', def: PRM.whatsapp, intro: 'Numéro qui reçoit les commandes et les messages de contact (redirection depuis la page Contact).',
      fields: [{ k: 'numero', l: 'Numéro de destination (format international)', req: true, ph: '237679175746', h: 'Sans + ni espaces' }, { k: 'intro', l: 'Formule d\'introduction du message' }, { k: 'fin', l: 'Formule de fin du message', full: true },
        { t: 'html', render: function (it) { return '<a class="btn btn-whatsapp adm-btn-sm" href="https://wa.me/' + esc(it.numero) + '" target="_blank" rel="noopener">' + ic('whatsapp') + 'Tester le lien</a>'; } }] },
    commerce: { title: 'Commerce', icon: 'tag', mod: 'parametres', def: PRM.commerce, fields: [{ k: 'devise', l: 'Devise', t: 'readonly' }, { k: 'format', l: 'Format des prix', t: 'readonly' }, { k: 'prefixe', l: 'Préfixe des références de commande', ph: 'CMD' },
      { k: 'expiration_jours', l: 'Expiration des commandes non confirmées', t: 'number', suf: 'jours' }, { k: 'seuil_stock_faible', l: 'Seuil « dernières pièces » et stock faible', t: 'number', min: 0 }] },
    apparence: { title: 'Apparence', icon: 'palette', mod: 'parametres', def: PRM.apparence, fields: [{ k: 'theme', l: 'Thème par défaut', t: 'select', o: [['sombre', 'Sombre'], ['clair', 'Clair']] }, { k: 'accent', l: "Couleur d'accent (charte)", t: 'color' },
      { k: 'animations', l: 'Animations activées sur toute la vitrine', t: 'toggle', h: 'Le détail de chaque effet se règle dans Page d\'accueil > Animations' }] },
    notifications: { title: 'Notifications', icon: 'bell', mod: 'parametres', def: PRM.notifications, fields: [{ k: 'emails', l: 'Adresses e-mail recevant les alertes (commandes, messages, stock faible)', t: 'textarea', rows: 2, ph: 'une adresse par ligne' }] },
    maintenance: { title: 'Maintenance', icon: 'alert', mod: 'parametres', def: PRM.maintenance, fields: [{ k: 'active', l: 'Afficher la page de maintenance aux visiteurs', t: 'toggle', h: 'Les visiteurs voient la page de maintenance (réponse 503) ; l\'équipe connectée voit le site normal.' }, { k: 'message', l: 'Message', t: 'textarea' },
      { t: 'html', render: function () { return '<a class="adm-link" href="../maintenance.html" target="_blank" rel="noopener">Aperçu de la page de maintenance ' + ic('external') + '</a>'; } }] },
    referencement: { title: 'Référencement du site', icon: 'globe', mod: 'parametres', def: PRM.referencement, intro: 'Valeurs par défaut quand un élément n\'a pas son propre SEO. Le plan du site se met à jour à chaque publication.',
      fields: [{ k: 'titre_defaut', l: 'Titre par défaut', full: true, max: 60 }, { k: 'description_defaut', l: 'Description par défaut', t: 'textarea', max: 160 }, { k: 'image_partage', l: 'Image de partage par défaut (1200 × 630)', t: 'image' },
        { k: 'indexation', l: 'Autoriser l\'indexation par les moteurs de recherche', t: 'toggle' }, { k: 'sitemap_auto', l: 'Plan du site généré automatiquement', t: 'toggle' },
        { t: 'html', render: function () { return '<p class="adm-links"><a class="adm-link" href="../sitemap.xml" target="_blank" rel="noopener">Voir le plan du site (sitemap.xml) ' + ic('external') + '</a> <a class="adm-link" href="../robots.txt" target="_blank" rel="noopener">Voir robots.txt ' + ic('external') + '</a></p>'; } }] },
    'rewards-page': { title: 'Page Rewards', mod: 'rewards', def: { titre: 'Rewards', intro: 'Les distinctions qui saluent le travail de la marque et de son promoteur.', ordre: 'chronologique', groupe: 'aucun', chiffres: true },
      fields: [{ k: 'titre', l: 'Titre', full: true }, { k: 'intro', l: "Texte d'introduction", t: 'textarea' }, { k: 'banniere', l: 'Bannière', t: 'image' }, { k: 'ordre', l: "Ordre d'affichage", t: 'select', o: [['chronologique', 'Chronologique'], ['manuel', 'Manuel']] },
        { k: 'groupe', l: 'Regroupement', t: 'select', o: [['aucun', 'Aucun'], ['annee', 'Par année'], ['categorie', 'Par catégorie']] }, { k: 'chiffres', l: 'Afficher les chiffres clés', t: 'toggle' }] },
  };
  function getForm(n) { saved.forms = saved.forms || {}; return saved.forms[n] || clone(FORMS[n].def); }
  function setForm(n, v) { saved.forms = saved.forms || {}; saved.forms[n] = v; try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) {} log('Paramètres', FORMS[n].title, 'Réglages modifiés'); }
  function renderForm(el) {
    var n = el.getAttribute('data-form'), cfg = FORMS[n]; if (!cfg) return;
    var ro = RO || !can(cfg.mod), it = getForm(n);
    var fields = cfg.fields.map(function (f) { return typeof f.ro === 'function' ? Object.assign({}, f, { ro: f.ro() }) : f; });
    var keep = RO; RO = ro;
    el.innerHTML = '<header class="adm-card__head"><h2>' + (cfg.icon ? ic(cfg.icon) : '') + esc(cfg.title) + '</h2>' + (!ro ? '<button class="btn btn-primary adm-btn-sm" type="button" data-form-save>' + ic('check') + 'Enregistrer</button>' : '') + '</header>' +
      (cfg.intro ? '<p class="adm-intro adm-intro--card">' + esc(cfg.intro) + '</p>' : '') + '<div class="adm-grid adm-grid--pad">' + fields.map(function (f) { return fieldHTML(f, it, n); }).join('') + '</div>';
    RO = keep;
    bindFieldsOnce(el);
    el.addEventListener('click', function (e) {
      if (!e.target.closest('[data-form-save]')) return;
      var v = clone(it); if (!readFields(el, fields, v)) { toast('Complétez les champs obligatoires', true); return; }
      it = v; setForm(n, v); toast('Réglages enregistrés'); el.classList.remove('is-dirty');
    });
    el.addEventListener('input', function () { el.classList.add('is-dirty'); });
  }

  /* ================================================================ ONGLETS */
  $$('[data-tabs]').forEach(function (tabs) {
    function show(id) {
      if (!$('[data-tab="' + id + '"]')) return;
      $$('a', tabs).forEach(function (a) { var on = a.getAttribute('href') === '#' + id; a.classList.toggle('is-on', on); if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      $$('[data-tab]').forEach(function (p) { p.hidden = p.getAttribute('data-tab') !== id; });
    }
    tabs.addEventListener('click', function (e) { var a = e.target.closest('a'); if (!a) return; e.preventDefault(); history.replaceState(null, '', a.getAttribute('href')); show(a.getAttribute('href').slice(1)); });
    if (location.hash) show(location.hash.slice(1));
  });

  /* ================================================================ FICHE PRODUIT (CDC 15.4, 15.5) */
  function productEditor(root) {
    var ref = new URLSearchParams(location.search).get('ref'), orig = ref && prodBy(ref), isNew = !orig;
    var p = orig ? clone(orig) : { ref: '', slug: '', nom: '', marque: 'ltdd', serie: '', categories: { public: [], article: '' }, prix: null, campagne: null, mises_en_avant: { nouveaute: true, best_seller: false, coup_de_coeur: false },
      disponibilite: 'disponible', description: '', caracteristiques: { matiere: '', coupe: '', entretien: '', origine: 'Conçu et personnalisé à Yaoundé' }, grille_tailles: 'adulte', couleurs: [], stock: {}, date_ajout: new Date().toISOString().slice(0, 10), ambassadeurs: [], statut: 'brouillon', seo: { titre: '', description: '' } };
    if (ref && !orig) { root.innerHTML = '<div class="adm-card adm-empty">' + ic('search') + 'Produit introuvable. <a class="adm-link" href="produits.html">Retour aux produits</a></div>'; return; }
    $('.adm-top__h').textContent = isNew ? 'Nouveau produit' : p.nom;
    var ro = RO;
    function sizes() { var g = get('grilles').filter(function (g) { return g.slug === p.grille_tailles; })[0]; return g ? g.tailles.split(',').map(function (s) { return s.trim(); }).filter(Boolean) : ['TU']; }
    function F(f) { var k = RO; RO = ro; var h = fieldHTML(f, p, 'p'); RO = k; return h; }
    function checks() {
      var types = get('types').filter(function (t) { return t.obligatoire; });
      return [['Au moins une image', p.couleurs.some(function (c) { return c.images && c.images.length; })], ['Un prix de référence', p.prix > 0],
        ['Une catégorie pour chaque type obligatoire (' + types.map(function (t) { return t.nom; }).join(', ') + ')', types.every(function (t) { var v = p.categories[t.slug]; return Array.isArray(v) ? v.length : v; })],
        ['Au moins une variante disponible', stockTotal(p) > 0]];
    }
    function matrix() {
      var sz = sizes(), seuil = getForm('commerce').seuil_stock_faible || 2;
      if (!p.couleurs.length) return '<p class="adm-help">Choisissez au moins une couleur ci-dessus pour générer les variantes.</p>';
      return '<div class="adm-table-wrap"><table class="adm-matrix"><thead><tr><th>Couleur</th>' + sz.map(function (s) { return '<th>' + esc(s) + '</th>'; }).join('') + '<th>Total</th></tr></thead><tbody>' +
        p.couleurs.map(function (c) { var row = p.stock[c.code] || {}, tot = 0; return '<tr><th><span class="adm-swatch" style="background:' + esc((COUL[c.code] || {}).hex) + '"></span>' + esc((COUL[c.code] || {}).nom || c.code) + '</th>' +
          sz.map(function (s) { var q = row[s] == null ? '' : row[s]; tot += +q || 0; return '<td><input class="input adm-qty' + (q === '' ? ' is-none' : +q === 0 ? ' is-out' : +q <= seuil ? ' is-low' : '') + '" type="number" min="0" value="' + q + '" data-stock="' + esc(c.code) + '|' + esc(s) + '" aria-label="Stock ' + esc(c.code) + ' ' + esc(s) + '"' + (ro && !can('stock') ? ' disabled' : '') + ' placeholder="—"></td>'; }).join('') +
          '<td><b>' + tot + '</b></td></tr>'; }).join('') + '</tbody></table></div><p class="adm-legend"><span><i class="is-out"></i>Épuisé (taille non sélectionnable)</span><span><i class="is-low"></i>Dernières pièces (≤ ' + seuil + ')</span><span><i class="is-none"></i>Vide = combinaison inexistante</span></p>';
    }
    function mediaBlock() {
      if (!p.couleurs.length) return '<p class="adm-help">Les photos se rangent par couleur : choisissez d\'abord les couleurs.</p>';
      return p.couleurs.map(function (c) { return '<div class="adm-media-row"><p class="adm-label"><span class="adm-swatch" style="background:' + esc((COUL[c.code] || {}).hex) + '"></span>' + esc((COUL[c.code] || {}).nom || c.code) + '</p><div class="adm-media-list">' +
        (c.images || []).map(function (src, i) { return '<figure class="adm-media"><img src="' + esc(img(src)) + '" alt="">' + (i === 0 ? '<span class="adm-badge adm-badge--ok">Principale</span>' : '') + (!ro ? '<button type="button" class="adm-icon-btn" data-rm-img="' + esc(c.code) + '|' + i + '" aria-label="Retirer">' + ic('x') + '</button>' : '') + '</figure>'; }).join('') +
        (!ro ? '<label class="adm-media adm-media--add">' + ic('plus') + '<span>Ajouter</span><select data-add-img="' + esc(c.code) + '" aria-label="Ajouter une photo pour ' + esc(c.code) + '"><option value="">Médiathèque…</option>' + get('medias').filter(function (m) { return m.dossier === 'produits'; }).map(function (m) { return '<option value="' + esc(m.fichier) + '">' + esc(m.fichier.split('/').pop()) + '</option>'; }).join('') + '</select></label>' : '') + '</div></div>'; }).join('');
    }
    function draw() {
      var arts = get('categories').filter(function (c) { return c.type === 'article'; }).map(function (c) { return [c.slug, c.nom]; });
      var pubs = get('categories').filter(function (c) { return c.type === 'public'; }).map(function (c) { return [c.slug, c.nom]; });
      var fp = p.prix ? finalPrice(p) : 0, cs = checks(), okAll = cs.every(function (c) { return c[1]; });
      root.innerHTML = '<div class="adm-editor">' +
        '<div class="adm-editor__main">' +
        '<section class="adm-card"><header class="adm-card__head"><h2>' + ic('file') + 'Informations générales</h2></header><div class="adm-grid adm-grid--pad">' +
          F({ k: 'nom', l: 'Nom du produit', req: true, full: true }) + F({ k: 'ref', l: 'Référence', req: true, ph: 'LTDD-TS-000' }) + F({ k: 'slug', l: 'Slug (adresse)', slugFrom: 'nom' }) +
          F({ k: 'description', l: 'Description', t: 'rich', rows: 5 }) +
          F({ t: 'section', l: 'Caractéristiques' }) + F({ k: 'caracteristiques.matiere', l: 'Matière' }) + F({ k: 'caracteristiques.coupe', l: 'Coupe' }) + F({ k: 'caracteristiques.impression', l: 'Impression ou broderie' }) + F({ k: 'caracteristiques.entretien', l: 'Entretien' }) + F({ k: 'caracteristiques.origine', l: 'Origine', full: true }) + '</div></section>' +
        '<section class="adm-card"><header class="adm-card__head"><h2>' + ic('folder') + 'Classement</h2></header><div class="adm-grid adm-grid--pad">' +
          F({ k: 'marque', l: 'Marque', t: 'select', o: opts('marques') }) + F({ k: 'serie', l: 'Série', t: 'select', empty: 'Aucune série', o: function () { return get('series').filter(function (s) { return s.marque === p.marque; }).map(function (s) { return [s.slug, s.nom]; }); }, h: 'Liste filtrée selon la marque' }) +
          F({ k: 'categories.public', l: 'Public (plusieurs choix)', t: 'multi', req: true, o: pubs }) + F({ k: 'categories.article', l: "Type d'article", t: 'select', req: true, empty: 'Choisir', o: arts }) +
          F({ k: 'grille_tailles', l: 'Grille de tailles', t: 'select', o: opts('grilles') }) + '</div></section>' +
        '<section class="adm-card"><header class="adm-card__head"><h2>' + ic('palette') + 'Couleurs, variantes et stock</h2>' + (!ro ? '<button class="btn btn-secondary adm-btn-sm" type="button" data-gen>' + ic('sparkles') + 'Générer les variantes</button>' : '') + '</header><div class="adm-grid adm-grid--pad">' +
          F({ k: '_couleurs', l: 'Couleurs proposées', t: 'multi', o: function () { return get('couleurs').map(function (c) { return [c.code, c.nom]; }); } }) +
          '<div class="adm-field adm-field--full" data-matrix>' + matrix() + '</div></div></section>' +
        '<section class="adm-card"><header class="adm-card__head"><h2>' + ic('image') + 'Photos par couleur</h2><span class="adm-muted">La première photo est l\'image principale</span></header><div class="adm-grid--pad" data-medias-block>' + mediaBlock() + '</div></section>' +
        '<section class="adm-card"><header class="adm-card__head"><h2>' + ic('globe') + 'Référencement</h2></header><div class="adm-grid adm-grid--pad">' + F({ k: 'seo.titre', l: 'Titre', max: 60, full: true }) + F({ k: 'seo.description', l: 'Description', t: 'textarea', max: 160, rows: 2 }) +
          '<div class="adm-field adm-field--full"><p class="adm-label">Aperçu dans Google</p><div class="adm-serp"><cite>ltdd.cm › produit › ' + esc(p.slug || 'nouveau-produit') + '</cite><b>' + esc(p.seo.titre || p.nom || 'Titre du produit') + '</b><span>' + esc(p.seo.description || p.description.slice(0, 150) || 'Description du produit.') + '</span></div></div></div></section>' +
        '</div>' +
        '<aside class="adm-editor__side">' +
        '<section class="adm-card adm-sticky"><div class="adm-sum">' + (p.couleurs[0] && p.couleurs[0].images && p.couleurs[0].images[0] ? '<img src="' + esc(img(p.couleurs[0].images[0])) + '" alt="">' : '<span class="adm-sum__ph">' + ic('image') + '</span>') +
          '<div><b>' + esc(p.nom || 'Nouveau produit') + '</b><small>' + esc(p.ref || 'Référence à saisir') + '</small>' + badge(p.statut) + '</div></div>' +
          '<div class="adm-grid adm-grid--pad">' + F({ k: 'statut', l: 'Statut', t: 'select', o: [['brouillon', 'Brouillon'], ['publie', 'Publié'], ['masque', 'Masqué'], ['archive', 'Archivé']] }) +
          F({ k: 'publication', l: 'Publication programmée', t: 'datetime' }) +
          F({ k: 'disponibilite', l: 'Disponibilité', t: 'select', o: [['disponible', 'Disponible'], ['bientot', 'Bientôt disponible'], ['indisponible', 'Indisponible']] }) + '</div>' +
          '<div class="adm-sep"></div><div class="adm-grid adm-grid--pad">' + F({ k: 'prix', l: 'Prix de référence', t: 'number', suf: 'FCFA', req: true, min: 0, step: 500 }) +
          F({ k: 'campagne', l: 'Campagne', t: 'select', empty: 'Aucune', o: opts('campagnes') }) +
          '<div class="adm-field adm-field--full"><p class="adm-ro">' + (fp && fp !== p.prix ? 'Prix affiché : <b class="adm-sale">' + fcfa(fp) + '</b> au lieu de <s>' + fcfa(p.prix) + '</s> (calculé, jamais stocké)' : 'Prix affiché : <b>' + (p.prix ? fcfa(p.prix) : '—') + '</b>') + '</p></div></div>' +
          '<div class="adm-sep"></div><div class="adm-grid adm-grid--pad">' + F({ k: 'mises_en_avant.nouveaute', l: 'Nouveauté', t: 'toggle' }) + F({ k: 'mises_en_avant.best_seller', l: 'Best-seller', t: 'toggle' }) + F({ k: 'mises_en_avant.coup_de_coeur', l: 'Coup de cœur', t: 'toggle' }) +
          F({ k: 'ambassadeurs', l: 'Porté par', t: 'multi', o: function () { return get('ambassadeurs').map(function (a, i) { return [a.slug, a.nom === 'Nom à renseigner' ? 'Ambassadeur ' + (i + 1) : a.nom]; }); } }) + '</div>' +
          '<div class="adm-sep"></div><div class="adm-checks"><p class="adm-label">Contrôle avant publication</p>' + cs.map(function (c) { return '<p class="' + (c[1] ? 'is-ok' : 'is-ko') + '">' + ic(c[1] ? 'check' : 'x') + esc(c[0]) + '</p>'; }).join('') + '</div>' +
          '<div class="adm-side-actions">' + (!ro ? '<button class="btn btn-primary" type="button" data-p-save="publie"' + (okAll ? '' : ' data-blocked') + '>' + ic('check') + (p.statut === 'publie' ? 'Enregistrer' : 'Publier') + '</button><button class="btn btn-secondary" type="button" data-p-save="brouillon">Enregistrer en brouillon</button>' : '') +
          (!isNew ? '<a class="btn btn-secondary" href="../store.html#produit=' + esc(p.ref) + '" target="_blank" rel="noopener">' + ic('eye') + 'Aperçu sur la vitrine</a>' : '') +
          (!isNew && !ro ? '<div class="adm-side-links"><button class="btn-ghost" type="button" data-p-dup>' + ic('copy') + 'Dupliquer</button><a class="btn-ghost" href="reseaux.html#publications">' + ic('share') + 'Publier sur les réseaux</a></div>' : '') + '</div>' +
        '</section></aside></div>';
      // valeurs dérivées
      var cc = $('[data-k="_couleurs"]', root); if (cc) $$('input', cc).forEach(function (i) { i.checked = p.couleurs.some(function (c) { return c.code === i.value; }); });
    }
    function sync() { var tmp = clone(p); readFields(root, allFields(), tmp); tmp.couleurs = p.couleurs; tmp.stock = p.stock; p = tmp; }
    function allFields() { return $$('[data-k]', root).filter(function (el) { return el.getAttribute('data-k') !== '_couleurs'; }).map(function (el) { return { k: el.getAttribute('data-k'), t: el.getAttribute('data-t') || (el.type === 'number' ? 'number' : el.type === 'checkbox' ? 'toggle' : 'text') }; }); }
    root.addEventListener('change', function (e) {
      var t = e.target;
      if (t.closest('[data-k="_couleurs"]')) {
        sync(); var on = $$('input:checked', t.closest('[data-k]')).map(function (i) { return i.value; });
        p.couleurs = on.map(function (code) { return p.couleurs.filter(function (c) { return c.code === code; })[0] || { code: code, images: [] }; });
        on.forEach(function (c) { p.stock[c] = p.stock[c] || {}; }); draw(); return;
      }
      if (t.matches('[data-stock]')) { var a = t.getAttribute('data-stock').split('|'); p.stock[a[0]] = p.stock[a[0]] || {}; if (t.value === '') delete p.stock[a[0]][a[1]]; else p.stock[a[0]][a[1]] = Math.max(0, +t.value); sync(); draw(); return; }
      if (t.matches('[data-add-img]')) { if (!t.value) return; sync(); p.couleurs.filter(function (c) { return c.code === t.getAttribute('data-add-img'); })[0].images.push(t.value); draw(); return; }
      if (t.matches('[data-k="marque"], [data-k="grille_tailles"], [data-k="prix"], [data-k="campagne"], [data-k="statut"], [data-k="categories.article"]') || t.closest('[data-k="categories.public"]')) { sync(); draw(); }
    });
    root.addEventListener('input', function (e) { if (e.target.matches('[data-k="nom"], [data-k^="seo"]')) { var serp = $('.adm-serp b', root); if (serp) { sync(); $('.adm-serp b', root).textContent = p.seo.titre || p.nom; $('.adm-serp span', root).textContent = p.seo.description || p.description.slice(0, 150); } } });
    bindFieldsOnce(root);
    root.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('[data-rm-img]')) { var a = t.closest('[data-rm-img]').getAttribute('data-rm-img').split('|'); sync(); p.couleurs.filter(function (c) { return c.code === a[0]; })[0].images.splice(+a[1], 1); draw(); }
      else if (t.closest('[data-gen]')) { sync(); var sz = sizes(); p.couleurs.forEach(function (c) { p.stock[c.code] = p.stock[c.code] || {}; sz.forEach(function (s) { if (p.stock[c.code][s] == null) p.stock[c.code][s] = 0; }); }); draw(); toast(p.couleurs.length * sz.length + ' variantes générées : saisissez les quantités'); }
      else if (t.closest('[data-p-dup]')) { var n = clone(orig); n.ref += '-C'; n.slug += '-copie'; n.nom += ' (copie)'; n.statut = 'brouillon'; get('produits').push(n); persist('produits'); toast('Copie créée en brouillon'); setTimeout(function () { location.href = 'produit.html?ref=' + encodeURIComponent(n.ref); }, 700); }
      else if (t.closest('[data-p-save]')) {
        var st = t.closest('[data-p-save]').getAttribute('data-p-save'); sync();
        var req = $$('[data-k="nom"], [data-k="ref"], [data-k="prix"]', root).filter(function (i) { return !i.value; });
        req.forEach(function (i) { i.setAttribute('aria-invalid', 'true'); var er = i.parentNode.querySelector('.field-error'); if (er) er.hidden = false; });
        if (req.length) { req[0].focus(); toast('Complétez les champs obligatoires', true); return; }
        if (st === 'publie' && !checks().every(function (c) { return c[1]; })) { toast('Publication impossible : voir le contrôle avant publication', true); $('.adm-checks', root).classList.add('is-shake'); setTimeout(function () { $('.adm-checks', root).classList.remove('is-shake'); }, 600); return; }
        if (get('produits').some(function (x) { return x.ref === p.ref && x !== orig; })) { toast('Cette référence existe déjà', true); return; }
        p.statut = st === 'publie' ? 'publie' : (p.statut === 'publie' && st === 'brouillon' ? 'brouillon' : p.statut === 'brouillon' ? 'brouillon' : p.statut);
        if (!p.slug) p.slug = slugify(p.nom);
        var l = get('produits'); if (orig) { if (orig.prix !== p.prix) log('Changement de prix', 'Produits', p.ref + ' : ' + fcfa(orig.prix) + ' → ' + fcfa(p.prix)); l[l.indexOf(orig)] = p; } else l.push(p);
        orig = p; isNew = false; p = clone(p); persist('produits'); log(isNew ? 'Création' : 'Modification', 'Produits', p.ref + ' · ' + p.nom);
        toast(st === 'publie' ? 'Produit publié sur la vitrine' : 'Brouillon enregistré'); history.replaceState(null, '', 'produit.html?ref=' + encodeURIComponent(p.ref)); draw();
      }
    });
    draw();
  }

  /* ================================================================ ÉDITEUR DE PAGE (CDC 16.6) */
  var BLOCKS = { section: ['image', 'Image et texte'], texte: ['type', 'Texte riche'], faq: ['help', 'Questions / réponses'], citation: ['message', 'Citation'], bouton: ['link', 'Bouton'],
    frise: ['history', 'Frise chronologique'], valeurs: ['star', 'Valeurs'], galerie: ['image', 'Galerie'], video: ['external', 'Vidéo intégrée'] };
  function pageEditor(root) {
    var slug = new URLSearchParams(location.search).get('p'), all = get('pages'), orig = all.filter(function (x) { return x.slug === slug; })[0], isNew = slug === 'nouvelle' || !orig;
    var pg = orig ? clone(orig) : { slug: '', titre: '', type: 'institutionnelle', url: '', statut: 'brouillon', chapeau: '', blocs: [{ type: 'texte', titre: '', texte: '' }], seo: {} };
    if (pg.gere_par) { location.replace(pg.gere_par); return; }
    $('.adm-top__h').textContent = isNew ? 'Nouvelle page' : pg.titre;
    var ro = RO;
    function F(f, it, idp) { var k = RO; RO = ro; var h = fieldHTML(f, it, idp); RO = k; return h; }
    function blockFields(b) {
      switch (b.type) {
        case 'section': return [{ k: 'surtitre', l: 'Surtitre' }, { k: 'titre', l: 'Nom de la section', req: true }, { k: 'accroche', l: 'Titre affiché', full: true }, { k: 'texte', l: 'Texte', t: 'rich' }, { k: 'image', l: 'Illustration', t: 'image' }, { k: 'legende', l: "Légende de l'image", full: true }];
        case 'citation': return [{ k: 'texte', l: 'Citation', t: 'textarea', rows: 2 }];
        case 'bouton': return [{ k: 'texte', l: 'Libellé' }, { k: 'lien', l: 'Lien' }];
        case 'video': return [{ k: 'lien', l: 'Adresse de la vidéo (YouTube, Facebook…)', t: 'url', full: true }, { k: 'legende', l: 'Légende', full: true }];
        case 'galerie': return [{ k: 'images', l: 'Images (un chemin par ligne)', t: 'list', rows: 3 }];
        case 'frise': case 'valeurs': return [{ k: 'titre', l: 'Titre du bloc', full: true }];
        default: return [{ k: 'titre', l: b.type === 'faq' ? 'Groupe de questions' : 'Titre de la section', full: true }, { k: 'texte', l: b.type === 'faq' ? 'Questions et réponses' : 'Texte', t: 'rich', rows: 5, h: b.type === 'faq' ? 'Une question par paragraphe, suivie de sa réponse' : '' }];
      }
    }
    function itemsBlock(b, i) {
      if (b.type !== 'frise' && b.type !== 'valeurs') return '';
      return '<div class="adm-items">' + (b.items || []).map(function (r, j) { return '<div class="adm-items__row"><input class="input" value="' + esc(r[0]) + '" data-item="' + i + '|' + j + '|0" aria-label="' + (b.type === 'frise' ? 'Date' : 'Valeur') + '"' + (ro ? ' disabled' : '') + '><input class="input" value="' + esc(r[1]) + '" data-item="' + i + '|' + j + '|1" aria-label="Texte"' + (ro ? ' disabled' : '') + '>' + (!ro ? '<button type="button" class="adm-icon-btn adm-danger" data-item-rm="' + i + '|' + j + '" aria-label="Retirer">' + ic('x') + '</button>' : '') + '</div>'; }).join('') +
        (!ro ? '<button type="button" class="btn-ghost" data-item-add="' + i + '">' + ic('plus') + (b.type === 'frise' ? 'Ajouter une date' : 'Ajouter une valeur') + '</button>' : '') + '</div>';
    }
    function draw() {
      var contact = pg.contact;
      var h = '<div class="adm-editor"><div class="adm-editor__main">';
      h += '<section class="adm-card"><header class="adm-card__head"><h2>' + ic('file') + 'Page</h2>' + (pg.type === 'systeme' ? '<span class="adm-tag">Page système : textes modifiables</span>' : '') + '</header><div class="adm-grid adm-grid--pad">' +
        F({ k: 'titre', l: 'Titre', req: true }, pg, 'pg') + F({ k: 'slug', l: 'Slug', slugFrom: 'titre', ro: pg.type === 'systeme' }, pg, 'pg') + (contact ? '' : F({ k: 'chapeau', l: 'Chapeau (introduction)', t: 'textarea', rows: 2 }, pg, 'pg')) + '</div></section>';
      if (contact) {
        h += '<section class="adm-card"><header class="adm-card__head"><h2>' + ic('whatsapp') + 'Contact par WhatsApp</h2></header><p class="adm-intro adm-intro--card">Le visiteur contacte l\'administrateur sur WhatsApp : le formulaire prépare le message, l\'enregistre dans Messages de contact, puis redirige vers WhatsApp. Le numéro, l\'adresse et les horaires se règlent dans <a class="adm-link" href="parametres.html#coordonnees">Paramètres</a>.</p><div class="adm-grid adm-grid--pad">' +
          F({ k: 'chapeau', l: 'Chapeau', t: 'textarea', rows: 2 }, contact, 'ct') + F({ k: 'encadre_titre', l: "Titre de l'encadré WhatsApp", full: true }, contact, 'ct') + F({ k: 'encadre_texte', l: "Texte de l'encadré", t: 'textarea', rows: 3 }, contact, 'ct') +
          F({ k: 'objets', l: 'Objets proposés dans le formulaire (un par ligne)', t: 'list', rows: 6, h: '« Devenir partenaire » et « Devenir ambassadeur » sont préremplis depuis les pages concernées' }, contact, 'ct') +
          F({ k: 'bouton', l: 'Libellé du bouton' }, contact, 'ct') + F({ k: 'delai_redirection', l: 'Délai avant redirection', t: 'number', suf: 's', min: 0 }, contact, 'ct') + F({ k: 'mention', l: 'Mention sous le bouton', full: true }, contact, 'ct') +
          F({ k: 'afficher_carte', l: "Afficher le plan d'accès", t: 'toggle' }, contact, 'ct') + '</div></section>';
      } else {
        h += '<div class="adm-blocks">' + pg.blocs.map(function (b, i) {
          return '<section class="adm-card adm-block" data-block="' + i + '"><header class="adm-card__head"><h2>' + ic((BLOCKS[b.type] || ['file'])[0]) + '<span class="adm-tag">' + esc((BLOCKS[b.type] || [0, b.type])[1]) + '</span>' + esc(b.titre || '') + '</h2>' +
            (!ro ? '<div class="adm-card__tools"><button class="adm-icon-btn" type="button" data-mv="-1" aria-label="Monter"' + (i === 0 ? ' disabled' : '') + '>' + ic('arrow-up') + '</button><button class="adm-icon-btn adm-rot" type="button" data-mv="1" aria-label="Descendre"' + (i === pg.blocs.length - 1 ? ' disabled' : '') + '>' + ic('arrow-up') + '</button><button class="adm-icon-btn adm-danger" type="button" data-rm aria-label="Supprimer le bloc">' + ic('trash') + '</button></div>' : '') +
            '</header><div class="adm-grid adm-grid--pad">' + blockFields(b).map(function (f) { return F(f, b, 'b' + i); }).join('') + itemsBlock(b, i) + '</div></section>';
        }).join('') + '</div>';
        if (!ro) h += '<div class="adm-addblock"><p class="adm-label">Ajouter un bloc</p>' + Object.keys(BLOCKS).map(function (k) { return '<button class="btn btn-secondary adm-btn-sm" type="button" data-add-block="' + k + '">' + ic(BLOCKS[k][0]) + esc(BLOCKS[k][1]) + '</button>'; }).join('') + '</div>';
      }
      h += '<section class="adm-card"><header class="adm-card__head"><h2>' + ic('globe') + 'Référencement</h2></header><div class="adm-grid adm-grid--pad">' + F({ k: 'seo.titre', l: 'Titre', max: 60, full: true }, pg, 'pg') + F({ k: 'seo.description', l: 'Description', t: 'textarea', max: 160, rows: 2 }, pg, 'pg') + '</div></section>';
      h += '</div><aside class="adm-editor__side"><section class="adm-card adm-sticky"><div class="adm-grid adm-grid--pad">' + F({ k: 'statut', l: 'Statut', t: 'select', o: ST_OPTS }, pg, 'pg') +
        '<div class="adm-field adm-field--full"><p class="adm-ro">Dernière modification : ' + esc(pg.maj ? new Date(pg.maj).toLocaleDateString('fr-FR') : '—') + '</p></div></div>' +
        '<div class="adm-side-actions">' + (!ro ? '<button class="btn btn-primary" type="button" data-pg-save="publie">' + ic('check') + 'Publier</button><button class="btn btn-secondary" type="button" data-pg-save="brouillon">Enregistrer en brouillon</button>' : '') +
        (pg.url ? '<a class="btn btn-secondary" href="../' + esc(pg.url) + '" target="_blank" rel="noopener">' + ic('eye') + 'Aperçu</a>' : '') + '</div>' +
        '<div class="adm-sep"></div><div class="adm-versions"><p class="adm-label">Historique des versions</p>' + [['Aujourd\'hui, 16:42', S.nom], ['1er déc. 2026, 11:05', 'Community manager'], ['30 nov. 2026, 18:20', 'Tchatcho Mballa']].map(function (v, i) {
          return '<p><span>' + esc(v[0]) + '<small>' + esc(v[1]) + '</small></span>' + (i ? (!ro ? '<button class="btn-ghost" type="button" data-restore>Restaurer</button>' : '') : '<span class="adm-badge adm-badge--ok">Actuelle</span>') + '</p>'; }).join('') + '</div></section></aside></div>';
      root.innerHTML = h;
    }
    function sync() {
      var keep = clone(pg);
      readFields(root, [{ k: 'titre' }, { k: 'slug' }, { k: 'chapeau' }, { k: 'statut' }, { k: 'seo.titre' }, { k: 'seo.description' }].filter(function (f) { return $('[data-k="' + f.k + '"]', root) && !$('[data-k="' + f.k + '"]', root).closest('[data-block]') && !(pg.contact && f.k === 'chapeau'); }), keep);
      if (pg.contact) { var ct = $$('.adm-card', root)[1]; readFields(ct, [{ k: 'chapeau' }, { k: 'encadre_titre' }, { k: 'encadre_texte' }, { k: 'objets', t: 'list' }, { k: 'bouton' }, { k: 'delai_redirection', t: 'number' }, { k: 'mention' }, { k: 'afficher_carte', t: 'toggle' }], keep.contact); }
      $$('[data-block]', root).forEach(function (sec) { var i = +sec.getAttribute('data-block'); readFields(sec, blockFields(keep.blocs[i]), keep.blocs[i]); });
      $$('[data-item]', root).forEach(function (inp) { var a = inp.getAttribute('data-item').split('|'); keep.blocs[+a[0]].items[+a[1]][+a[2]] = inp.value; });
      pg = keep;
    }
    bindFieldsOnce(root);
    root.addEventListener('click', function (e) {
      var t = e.target, sec = t.closest('[data-block]'), i = sec ? +sec.getAttribute('data-block') : -1;
      if (t.closest('[data-mv]')) { sync(); var d = +t.closest('[data-mv]').getAttribute('data-mv'), b = pg.blocs.splice(i, 1)[0]; pg.blocs.splice(i + d, 0, b); draw(); }
      else if (t.closest('[data-rm]')) { confirmBox('Supprimer ce bloc ?', 'Son contenu sera retiré de la page à la prochaine publication.', 'Supprimer').then(function (ok) { if (ok) { sync(); pg.blocs.splice(i, 1); draw(); } }); }
      else if (t.closest('[data-add-block]')) { sync(); var k = t.closest('[data-add-block]').getAttribute('data-add-block'); pg.blocs.push({ type: k, titre: '', texte: '', items: k === 'frise' || k === 'valeurs' ? [['', '']] : undefined }); draw(); $$('[data-block]', root).pop().scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' }); }
      else if (t.closest('[data-item-add]')) { sync(); pg.blocs[+t.closest('[data-item-add]').getAttribute('data-item-add')].items.push(['', '']); draw(); }
      else if (t.closest('[data-item-rm]')) { sync(); var a = t.closest('[data-item-rm]').getAttribute('data-item-rm').split('|'); pg.blocs[+a[0]].items.splice(+a[1], 1); draw(); }
      else if (t.closest('[data-restore]')) { confirmBox('Restaurer cette version ?', 'La version actuelle reste dans l\'historique.', 'Restaurer').then(function (ok) { if (ok) toast('Version restaurée (maquette)'); }); }
      else if (t.closest('[data-pg-save]')) {
        sync(); if (!pg.titre) { var ti = $('[data-k="titre"]', root); ti.setAttribute('aria-invalid', 'true'); ti.focus(); toast('Le titre est obligatoire', true); return; }
        pg.statut = t.closest('[data-pg-save]').getAttribute('data-pg-save'); pg.slug = pg.slug || slugify(pg.titre); pg.url = pg.url || pg.slug + '.html'; pg.maj = new Date().toISOString().slice(0, 10);
        if (orig) all[all.indexOf(orig)] = pg; else all.push(pg); orig = pg; pg = clone(pg); persist('pages'); log('Publication', 'Pages', pg.titre + ' · ' + BADGE[pg.statut][1]);
        toast(pg.statut === 'publie' ? 'Page publiée' : 'Brouillon enregistré'); history.replaceState(null, '', 'page.html?p=' + pg.slug); draw();
      }
    });
    draw();
  }

  /* ================================================================ MÉDIATHÈQUE (CDC 16.8) */
  function usages(f) {
    var u = [];
    get('produits').forEach(function (p) { if (p.couleurs.some(function (c) { return (c.images || []).indexOf(f) > -1; })) u.push('Produit · ' + p.nom); });
    get('series').forEach(function (s) { if (s.visuel === f) u.push('Série · ' + s.nom); });
    get('partenaires').forEach(function (p) { if (p.logo === f) u.push('Partenaire · ' + p.nom); });
    get('ambassadeurs').forEach(function (a) { if (a.portrait === f) u.push('Ambassadeur'); });
    get('rewards').forEach(function (r) { if (r.photo === f) u.push('Récompense · ' + r.nom); });
    get('slides').forEach(function (s) { if (s.image === f) u.push('Slider de l\'accueil'); });
    get('pages').forEach(function (p) { (p.blocs || []).forEach(function (b) { if (b.image === f) u.push('Page · ' + p.titre); }); });
    return u;
  }
  function renderMedias(el) {
    var st = { q: '', d: '' }, ro = RO;
    function draw() {
      var l = get('medias').filter(function (m) { return (!st.d || m.dossier === st.d) && (!st.q || m.fichier.toLowerCase().indexOf(st.q.toLowerCase()) > -1); });
      el.innerHTML = '<header class="adm-card__head"><h2>' + ic('image') + 'Médiathèque <span class="adm-count">' + get('medias').length + '</span></h2>' + (!ro ? '<label class="btn btn-primary adm-btn-sm adm-upload">' + ic('upload') + 'Téléverser<input type="file" accept="image/jpeg,image/png,image/webp" multiple data-upload-many hidden></label>' : '') + '</header>' +
        '<p class="adm-intro adm-intro--card">JPEG, PNG ou WebP, 5 Mo maximum par fichier. Les tailles pour mobile et ordinateur sont générées automatiquement. Un média encore utilisé ne peut pas être supprimé.</p>' +
        '<div class="adm-toolbar"><label class="adm-search">' + ic('search') + '<input class="input" type="search" placeholder="Rechercher un fichier" value="' + esc(st.q) + '" data-mq aria-label="Rechercher un fichier"></label>' +
        '<div class="adm-seg" role="group" aria-label="Dossier">' + [['', 'Tout'], ['produits', 'Produits'], ['series', 'Séries'], ['marque', 'Marque'], ['partenaires', 'Partenaires']].map(function (o) { return '<button type="button" data-md="' + o[0] + '" aria-pressed="' + (st.d === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div>' +
        '<ul class="adm-mgrid" role="list">' + l.map(function (m) { var u = usages(m.fichier).length; return '<li><button type="button" class="adm-mcard" data-media="' + esc(m.fichier) + '"><span class="adm-mcard__img' + (m.dossier === 'partenaires' ? ' is-contain' : '') + '"><img src="' + esc(img(m.fichier)) + '" alt="" loading="lazy"></span><span class="adm-mcard__name">' + esc(m.fichier.split('/').pop()) + '</span><small>' + (m.poids_ko ? m.poids_ko + ' Ko · ' : '') + (u ? u + ' utilisation(s)' : 'Non utilisé') + '</small></button></li>'; }).join('') + '</ul>';
      var q = $('[data-mq]', el); if (st.fq) { q.focus(); st.fq = false; }
    }
    el.addEventListener('input', function (e) { if (e.target.matches('[data-mq]')) { st.q = e.target.value; st.fq = true; draw(); } });
    el.addEventListener('change', function (e) {
      if (!e.target.matches('[data-upload-many]')) return;
      var n = 0; Array.prototype.forEach.call(e.target.files, function (f) { if (f.size > 5 * 1024 * 1024) { toast(f.name + ' dépasse 5 Mo', true); return; } get('medias').unshift({ slug: f.name, fichier: URL.createObjectURL(f), dossier: 'produits', alt: '', poids_ko: Math.round(f.size / 1024) }); n++; });
      draw(); if (n) toast(n + ' image(s) ajoutée(s) (maquette : non conservées)');
    });
    el.addEventListener('click', function (e) {
      var s = e.target.closest('[data-md]'); if (s) { st.d = s.getAttribute('data-md'); draw(); return; }
      var c = e.target.closest('[data-media]'); if (!c) return;
      var m = get('medias').filter(function (x) { return x.fichier === c.getAttribute('data-media'); })[0], u = usages(m.fichier);
      m.focal = m.focal || '50% 50%';
      openDrawer({ kicker: 'Médiathèque', title: m.fichier.split('/').pop(), item: m, fields: [{ t: 'html', render: function () { return '<div class="adm-media-big adm-focal' + (m.dossier === 'partenaires' ? ' is-contain' : '') + '" data-focal-pick title="Cliquez pour placer le point focal"><img src="' + esc(img(m.fichier)) + '" alt=""><i class="adm-focal__dot" style="left:' + m.focal.split(' ')[0] + ';top:' + m.focal.split(' ')[1] + '"></i></div>'; } },
        { t: 'html', l: 'Point focal et recadrages', render: function () { return '<p class="adm-hint">' + ic('focus') + 'Cliquez sur l\'image pour placer le point focal : il reste visible dans tous les formats générés.</p><div class="adm-crops" data-crops>' + [['4/5', 'Fiche produit 4:5'], ['1/1', 'Carré 1:1'], ['16/9', 'Bannière 16:9'], ['1200/630', 'Partage 1200 × 630']].map(function (c) { return '<figure><span style="aspect-ratio:' + c[0] + '"><img src="' + esc(img(m.fichier)) + '" alt="" style="object-position:' + m.focal + '"></span><figcaption>' + c[1] + '</figcaption></figure>'; }).join('') + '</div>'; } },
        { k: 'alt', l: 'Texte alternatif (décrit l\'image pour l\'accessibilité et le référencement)', t: 'textarea', rows: 2 },
        { t: 'html', l: 'Utilisé par', render: function () { return u.length ? '<ul class="adm-uses">' + u.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '<p class="adm-ro">Aucun contenu n\'utilise ce média.</p>'; } }],
        extraFoot: !ro ? '<button class="btn btn-secondary adm-danger" type="button" data-m-del' + (u.length ? ' disabled title="Média encore utilisé"' : '') + '>' + ic('trash') + 'Supprimer</button>' : '',
        onSave: function (it) { Object.assign(m, it); persist('medias'); toast('Texte alternatif enregistré'); } });
      var fp = $('[data-focal-pick]', drawer);
      if (fp && !ro) fp.addEventListener('click', function (ev) {
        var r = fp.getBoundingClientRect(), x = Math.round((ev.clientX - r.left) / r.width * 100), y = Math.round((ev.clientY - r.top) / r.height * 100);
        m.focal = x + '% ' + y + '%'; var dot = $('.adm-focal__dot', fp); dot.style.left = x + '%'; dot.style.top = y + '%';
        $$('[data-crops] img', drawer).forEach(function (i) { i.style.objectPosition = m.focal; }); persist('medias');
      });
      var del = $('[data-m-del]', drawer); if (del) del.onclick = function () { var l = get('medias'); l.splice(l.indexOf(m), 1); persist('medias'); closeDrawer(true); draw(); toast('Média supprimé'); };
    });
    draw();
  }

  /* ================================================================ RÉSEAUX : CALENDRIER ET STATISTIQUES (CDC 17.4, 17.5) */
  function renderCalendar(el) {
    var cur = new Date(2026, 11, 1), MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    function draw() {
      var y = cur.getFullYear(), m = cur.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
      var pubs = get('publications'), h = '<header class="adm-card__head"><h2>' + ic('calendar') + 'Calendrier des publications</h2><div class="adm-card__tools">' +
        '<button class="adm-icon-btn" type="button" data-cal="-1" aria-label="Mois précédent">' + ic('chevron-left') + '</button><b class="adm-cal__month">' + MOIS[m] + ' ' + y + '</b><button class="adm-icon-btn" type="button" data-cal="1" aria-label="Mois suivant">' + ic('chevron-right') + '</button>' +
        (can('reseaux') && !RO ? '<a class="btn btn-primary adm-btn-sm" href="#publications" data-tab-go="publications">' + ic('plus') + 'Nouvelle publication</a>' : '') + '</div></header>' +
        '<p class="adm-intro adm-intro--card">Publications programmées, publiées, en brouillon ou en échec, par jour. Cliquez sur une publication pour la modifier dans l\'onglet Publications.</p>' +
        '<div class="adm-cal"><div class="adm-cal__head">' + ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(function (d) { return '<span>' + d + '</span>'; }).join('') + '</div><div class="adm-cal__grid">';
      for (var i = 0; i < first; i++) h += '<div class="adm-cal__day is-out"></div>';
      for (var d = 1; d <= days; d++) {
        var iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0'), l = pubs.filter(function (p) { return String(p.date || '').slice(0, 10) === iso; });
        h += '<div class="adm-cal__day' + (iso === '2026-12-01' ? ' is-today' : '') + '"><span class="adm-cal__num">' + d + '</span>' + l.map(function (p) {
          return '<a class="adm-cal__ev adm-cal__ev--' + esc(p.statut) + '" href="#publications" data-tab-go="publications" title="' + esc(p.contenu + ' · ' + p.reseaux) + '"><b>' + esc(String(p.date).slice(11, 16)) + '</b> ' + esc(p.contenu.replace(/^[^:]+ : /, '')) + '</a>';
        }).join('') + '</div>';
      }
      h += '</div></div><p class="adm-cal__legend"><span class="adm-cal__ev adm-cal__ev--programmee">Programmée</span><span class="adm-cal__ev adm-cal__ev--publiee">Publiée</span><span class="adm-cal__ev adm-cal__ev--brouillon">Brouillon</span><span class="adm-cal__ev adm-cal__ev--echec">Échec</span></p>';
      el.innerHTML = h;
    }
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cal]'); if (b) { cur.setMonth(cur.getMonth() + +b.getAttribute('data-cal')); draw(); return; }
      var g = e.target.closest('[data-tab-go]'); if (g) { e.preventDefault(); var a = $('.adm-tabs a[href="#' + g.getAttribute('data-tab-go') + '"]'); if (a) a.click(); }
    });
    draw();
  }
  function renderSocialStats(el) {
    var st = CON.reseaux.stats, l = st.par_reseau, max = Math.max.apply(null, l.map(function (r) { return r.visites; }));
    var tot = l.reduce(function (a, r) { a.v += r.visites; a.c += r.commandes; a.p += r.partages; return a; }, { v: 0, c: 0, p: 0 });
    var pmax = Math.max.apply(null, st.produits_partages.map(function (p) { return p.partages; }));
    el.innerHTML = '<header class="adm-card__head"><h2>' + ic('chart') + 'Statistiques des réseaux</h2><div class="adm-card__tools"><span class="adm-tag">' + esc(st.periode) + '</span></div></header>' +
      '<p class="adm-intro adm-intro--card">Visites et commandes mesurées grâce aux paramètres UTM des liens partagés ; partages comptés à chaque clic sur un bouton de partage. Données fictives dans la maquette.</p>' +
      '<div class="adm-kpis adm-kpis--pad"><div class="adm-kpi"><span class="adm-kpi__l">Visites depuis les réseaux</span><b class="adm-kpi__v">' + tot.v.toLocaleString('fr-FR').replace(/\s/g, ' ') + '</b></div><div class="adm-kpi"><span class="adm-kpi__l">Commandes transmises</span><b class="adm-kpi__v">' + tot.c + '</b><small>' + (tot.c / tot.v * 100).toFixed(1).replace('.', ',') + ' % des visites</small></div><div class="adm-kpi"><span class="adm-kpi__l">Partages</span><b class="adm-kpi__v">' + tot.p + '</b></div></div>' +
      '<div class="adm-stats2"><div><h3 class="adm-h3">Visites et commandes par réseau</h3><ul class="adm-bars" role="list">' + l.map(function (r) {
        return '<li><span class="adm-bars__l">' + esc(r.reseau) + '</span><span class="adm-bars__t"><i style="width:' + Math.round(r.visites / max * 100) + '%"></i></span><span class="adm-bars__v">' + r.visites + ' visites · <b>' + r.commandes + ' cmd</b></span></li>';
      }).join('') + '</ul></div>' +
      '<div><h3 class="adm-h3">Produits les plus partagés</h3><ol class="adm-bars adm-bars--rank">' + st.produits_partages.map(function (p) {
        return '<li><span class="adm-bars__l">' + esc(p.nom) + '</span><span class="adm-bars__t"><i style="width:' + Math.round(p.partages / pmax * 100) + '%"></i></span><span class="adm-bars__v">' + p.partages + ' partages</span></li>';
      }).join('') + '</ol></div></div>' +
      '<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>Réseau</th><th>Visites</th><th>Commandes</th><th class="adm-hide-sm">Taux</th><th>Partages</th></tr></thead><tbody>' + l.map(function (r) {
        return '<tr><td><b class="adm-strong">' + esc(r.reseau) + '</b></td><td>' + r.visites + '</td><td>' + r.commandes + '</td><td class="adm-hide-sm">' + (r.commandes / r.visites * 100).toFixed(1).replace('.', ',') + ' %</td><td>' + r.partages + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* ================================================================ RÔLES (CDC 13.1) */
  function renderRoles(el) {
    var lab = { G: '<span class="adm-perm adm-perm--g">Gérer</span>', L: '<span class="adm-perm adm-perm--l">Lire</span>', '': '<span class="adm-perm">—</span>' };
    el.innerHTML = '<div class="adm-table-wrap"><table class="adm-table adm-roles"><thead><tr><th>Module</th>' + Object.keys(ROLES).map(function (r) { return '<th>' + esc(ROLES[r]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      Object.keys(PERM).map(function (m) { return '<tr><td>' + esc(MODNAMES[m]) + '</td>' + Object.keys(ROLES).map(function (r) { return '<td>' + lab[perm(m, r)] + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }

  /* ================================================================ TABLEAU DE BORD (CDC 14.3) */
  function dashboard() {
    var cmd = get('commandes'), today = '2026-12-01', h = new Date().getHours();
    $('[data-hello]').textContent = (h < 18 ? 'Bonjour ' : 'Bonsoir ') + S.nom.split(' ')[0];
    $('[data-today]').textContent = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    var low = []; get('produits').forEach(function (p) { lowVariants(p).forEach(function (v) { low.push({ p: p, v: v }); }); });
    var out = low.filter(function (x) { return x.v.q === 0; }).length, unread = get('messages').filter(function (m) { return m.statut === 'transmis'; }).length;
    var aConf = cmd.filter(function (c) { return c.etat === 'transmise'; }), jour = cmd.filter(function (c) { return c.date.indexOf(today) === 0; });
    var ca = cmd.filter(function (c) { return ['confirmee', 'preparation', 'livree'].indexOf(c.etat) > -1; }).reduce(function (t, c) { return t + c.total; }, 0);
    var K = [
      { l: 'Commandes du jour', v: jour.length, s: cmd.length + ' sur 7 jours', i: 'clipboard', href: 'commandes.html', mod: 'commandes' },
      { l: 'À confirmer', v: aConf.length, s: 'transmises sur WhatsApp', i: 'whatsapp', href: 'commandes.html', mod: 'commandes', hot: aConf.length > 0 },
      { l: 'Chiffre confirmé', v: ca, money: true, s: 'sur 7 jours', i: 'tag', mod: 'commandes' },
      { l: 'Messages non lus', v: unread, s: 'formulaire de contact', i: 'inbox', href: 'messages.html', mod: 'messages' },
      { l: 'Variantes épuisées', v: out, s: (low.length - out) + ' en stock faible', i: 'alert', href: 'produits.html?stock=faible', mod: 'produits' },
      { l: 'Produits publiés', v: get('produits').filter(function (p) { return p.statut === 'publie'; }).length, s: get('series').length + ' séries · ' + get('categories').length + ' catégories', i: 'shirt', href: 'produits.html', mod: 'produits' },
    ].filter(function (k) { return perm(k.mod); });
    $('[data-kpis]').innerHTML = K.map(function (k) { return '<' + (k.href ? 'a href="' + k.href + '"' : 'div') + ' class="adm-kpi' + (k.hot ? ' is-hot' : '') + '"><span class="adm-kpi__ic">' + ic(k.i) + '</span><span class="adm-kpi__l">' + esc(k.l) + '</span><b class="adm-kpi__v" data-to="' + k.v + '"' + (k.money ? ' data-money' : '') + '>' + (k.money ? fcfa(k.v) : k.v) + '</b><small>' + esc(k.s) + '</small></' + (k.href ? 'a' : 'div') + '>'; }).join('');
    if (!reduceMotion) $$('[data-to]').forEach(function (b) { var to = +b.getAttribute('data-to'), m = b.hasAttribute('data-money'), t0 = performance.now(); (function step(t) { var k = Math.min(1, (t - t0) / 900), v = Math.round(to * (1 - Math.pow(1 - k, 3))); b.textContent = m ? fcfa(v) : v; if (k < 1) requestAnimationFrame(step); })(t0); });
    function box(n, html) { var e = $('[data-dash="' + n + '"]'); if (e) e.innerHTML = html; }
    function hideIf(n, mod) { if (!perm(mod)) { var e = $('[data-dash="' + n + '"]'); if (e) e.closest('.adm-card').hidden = true; } }
    box('commandes', aConf.concat(cmd.filter(function (c) { return c.etat !== 'transmise'; })).slice(0, 5).map(function (c) { return '<a class="adm-line" href="commandes.html"><span><b>' + esc(c.ref) + '</b><small>' + esc(c.client) + ' · ' + esc(c.date.slice(11)) + ' · ' + esc(c.reception) + '</small></span><span class="adm-line__r"><b>' + fcfa(c.total) + '</b>' + badge(c.etat) + '</span></a>'; }).join(''));
    box('messages', get('messages').filter(function (m) { return m.statut === 'transmis'; }).map(function (m) { return '<a class="adm-line" href="messages.html"><span><b>' + esc(m.nom) + '</b><small>' + esc(m.objet) + ' · ' + esc(m.message.slice(0, 50)) + '…</small></span>' + badge('transmis') + '</a>'; }).join('') || '<p class="adm-ro">Aucun message en attente.</p>');
    box('stock', low.sort(function (a, b) { return a.v.q - b.v.q; }).slice(0, 6).map(function (x) { return '<a class="adm-line" href="produit.html?ref=' + encodeURIComponent(x.p.ref) + '">' + thumbCell(x.p.couleurs[0].images[0]) + '<span><b>' + esc(x.p.nom) + '</b><small>' + esc((COUL[x.v.c] || {}).nom || x.v.c) + ' · ' + esc(x.v.s) + '</small></span><span class="adm-stock' + (x.v.q === 0 ? ' is-out' : ' is-low') + '">' + x.v.q + '</span></a>'; }).join(''));
    box('campagnes', get('campagnes').map(function (c) { var d = Math.ceil((new Date(c.fin) - Date.now()) / 864e5); return '<a class="adm-line" href="soldes.html"><span><b>' + esc(c.nom) + '</b><small>-' + c.remise + ' % · ' + countProducts(function (p) { return p.campagne === c.slug; }) + ' produits · ' + (d > 0 ? 'se termine dans ' + d + ' jours' : 'terminée') + '</small></span>' + badge(c.statut) + '</a>'; }).join('') + '<a class="adm-line adm-line--add" href="soldes.html#nouveau">' + ic('plus') + 'Programmer une campagne</a>');
    var top = {}; cmd.forEach(function (c) { if (c.etat === 'annulee') return; c.lignes.forEach(function (l) { top[l.ref] = (top[l.ref] || 0) + l.qte; }); });
    box('top', Object.keys(top).sort(function (a, b) { return top[b] - top[a]; }).slice(0, 5).map(function (r, i) { var p = prodBy(r); return p ? '<a class="adm-line" href="produit.html?ref=' + encodeURIComponent(r) + '"><span class="adm-rank">' + (i + 1) + '</span>' + thumbCell(p.couleurs[0].images[0]) + '<span><b>' + esc(p.nom) + '</b><small>' + esc(r) + '</small></span><b>' + top[r] + '</b></a>' : ''; }).join(''));
    var secs = get('sections'), on = secs.filter(function (s) { return s.actif; }).length;
    box('vitrine', '<ul class="adm-vitrine">' + [
      ['home', "Sections de l'accueil", on + ' / ' + secs.length + ' affichées', 'accueil.html'], ['image', 'Slides du hero', get('slides').filter(function (s) { return s.statut === 'publie'; }).length + ' publiées', 'accueil.html#slides'],
      ['layers', 'Séries', get('series').length, 'series.html'], ['star', 'Ambassadeurs', get('ambassadeurs').filter(function (a) { return a.statut === 'publie'; }).length, 'ambassadeurs.html'],
      ['trophy', 'Récompenses', get('rewards').length, 'rewards.html'], ['handshake', 'Partenaires', get('partenaires').filter(function (p) { return p.statut === 'publie'; }).length + ' (' + get('partenaires').filter(function (p) { return !p.lien; }).length + ' liens à saisir)', 'partenaires.html'],
      ['file', 'Pages', get('pages').length, 'pages.html']].map(function (r) { return '<li><a href="' + r[3] + '">' + ic(r[0]) + '<span>' + esc(r[1]) + '</span><b>' + esc(r[2]) + '</b></a></li>'; }).join('') + '</ul>');
    var al = [];
    get('ambassadeurs').forEach(function (a) { if (!a.consentement_date) al.push(['warn', 'Consentement à recueillir', 'Ambassadeur ' + a.slug.split('-').pop(), 'ambassadeurs.html']); });
    get('comptes').forEach(function (c) { if (c.etat === 'deconnecte' && c.reseau !== 'YouTube') al.push(['info', 'Compte à connecter', c.reseau, 'reseaux.html']); });
    get('publications').forEach(function (p) { if (p.statut === 'echec') al.push(['bad', 'Publication en échec', p.contenu, 'reseaux.html']); else if (p.statut === 'programmee') al.push(['info', 'Publication programmée', p.contenu + ' · ' + p.date, 'reseaux.html']); });
    get('pages').forEach(function (p) { if (p.statut === 'brouillon') al.push(['draft', 'Page en brouillon', p.titre, 'page.html?p=' + p.slug]); });
    box('alertes', al.slice(0, 7).map(function (a) { return '<a class="adm-line" href="' + a[3] + '"><span><b>' + esc(a[1]) + '</b><small>' + esc(a[2]) + '</small></span><span class="adm-dot adm-dot--' + a[0] + '"></span></a>'; }).join(''));
    hideIf('commandes', 'commandes'); hideIf('messages', 'messages'); hideIf('campagnes', 'soldes'); hideIf('top', 'commandes'); hideIf('stock', 'produits');
  }

  /* ================================================================ DÉMARRAGE */
  if (P) {
    $$('[data-crud]').forEach(renderCrud);
    $$('[data-calendar]').forEach(renderCalendar);
    $$('[data-social-stats]').forEach(renderSocialStats);
    $$('[data-form]').forEach(renderForm);
    var pe = $('[data-product-editor]'); if (pe) productEditor(pe);
    var ge = $('[data-page-editor]'); if (ge) pageEditor(ge);
    var md = $('[data-medias]'); if (md) renderMedias(md);
    var rl = $('[data-roles]'); if (rl) renderRoles(rl);
    if ($('[data-kpis]')) dashboard();
  }
  $$('[data-count="commandes"]').forEach(function (b) { var n = get('commandes').filter(function (c) { return c.etat === 'transmise'; }).length; b.textContent = n || ''; });
  $$('[data-count="messages"]').forEach(function (b) { var n = get('messages').filter(function (c) { return c.statut === 'transmis'; }).length; b.textContent = n || ''; });
  document.addEventListener('click', function (e) { var t = e.target.closest('[data-toast-msg]'); if (t) toast(t.getAttribute('data-toast-msg')); });
  window.addEventListener('beforeunload', function (e) { if (dirty || $('.is-dirty')) { e.preventDefault(); e.returnValue = ''; } });
})();
