# 03 · Design system

**Source de vérité** : `graphic_charter/04_Tokens_dev/` (charte v1.2). Elle contient :
- `tokens.css` (variables CSS, thème sombre et thème clair) ;
- `components.css` ;
- `tokens.json` ;
- `tailwind.config.js` ;
- `README_Claude_Code.md`.

La référence visuelle complète est `graphic_charter/Charte_graphique_LTDD.html`.

> ⚠️ `maquette/css/tokens.css` est une **copie ancienne (v1.0)**. Il lui manque l'or, les pastilles `--swatch-*` et le thème clair, et son `--header-height` vaut 72 px. La maquette compense dans `accueil.css`. En développement, **copier les fichiers de `04_Tokens_dev/`** et ne jamais modifier les jetons ailleurs.

## 1. Règles impératives de la charte

1. **Thème sombre par défaut**, vitrine et administration. Le thème clair s'active en posant `data-theme="light"` sur `<html>` ; les variables existent déjà. En thème clair : logo noir, et prix en couleur de texte (pas en jaune).
2. **Jaune** `#FCD116` (texte noir dessus) = action principale, **une seule action jaune par écran**.
3. **Vert** `#1DB97E` = succès, en stock, WhatsApp.
4. **Rouge** `#D7193A` (texte blanc dessus) = soldes, erreurs, suppression. En texte sur fond noir, utiliser `#FF5468`.
5. Vert drapeau `#007A5E` et rouge drapeau `#CE1126` : **aplats uniquement**, jamais du texte sur noir.
6. **Or** `--ltdd-or-cadran` `#D4A63A` : réservé à la série Cadran d'or, à la page Rewards et aux éditions limitées. Jamais sur un bouton.
7. **Bande tricolore** (`.ltdd-tricolore`, 6 px) : en haut de page et en pied de page, une seule par écran. Dans l'admin, une version réduite à 3 px × 48 px apparaît dans le pied du menu et sur la connexion.
8. **Logo** monochrome, jamais déformé :
   - largeur minimale 120 px ; 136 px dans l'en-tête de 96 px ;
   - sur mobile : monogramme « LTDD » + bande tricolore, ou favicon horloge ;
   - SVG de `01_Logos/` : `LTDD_logo_blanc.svg` en thème sombre, `LTDD_logo_noir.svg` en thème clair.
9. **Prix** : `15 000 FCFA`, avec une espace fine insécable ` ` pour les milliers et une insécable avant FCFA. Une seule fonction `formatPrix()` partagée.
10. **Photos produits** : format **4:5**, `object-fit: cover`, fond `#EDEBE6` ou noir. Les visuels de série s'affichent **intacts** (`contain`) sur leur fond neutre.
11. **Angles** :
    - 2 px sur la vitrine (`--radius-s`) ;
    - 6 px pour les cartes et modales de l'admin (`--radius-m`) ;
    - pilules pour les badges (`--radius-pill`).
12. **Accessibilité** : focus visible (halo jaune `--glow-primary`), cibles tactiles ≥ 44 px, `prefers-reduced-motion` respecté.
13. **Icônes** Lucide, trait 2 px : 20 px pour l'interface, 24 px pour la navigation.
14. **Langue** : français, **vouvoiement** dans tous les textes de la vitrine.
15. La bande à motif (triangles noir et blanc) et les coulures sont du décor : elles ne portent jamais d'information.

## 2. Typographies (Google Fonts)

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Montserrat:wght@700;800;900&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
```

En production, préférer `next/font` (auto-hébergement, `display: swap`).

| Police | Usage | Règle |
|---|---|---|
| **Anton** | Grands titres (`--text-display-xl`, `--text-display-l`, `--text-h1`) | Toujours en MAJUSCULES, 2 lignes au maximum, `line-height: 0.95` |
| **Montserrat** 700–900 | Sous-titres, boutons (majuscules, +0,08 em), prix, libellés de champ, surtitres (`.ltdd-caption`) | — |
| **Inter** 400–700 | Texte courant, formulaires, **tout le back-office** (14 px dense) | — |

## 3. Mise en page

- Conteneur maximal 1320 px. Gouttière 24 px, ou 16 px sous 768 px. Grille de 12 colonnes.
- Points de rupture : 480, 768, 1024, 1280 et 1536 px. **Mobile d'abord.** La recette se fait à 390 px et à 1440 px.
- En-tête de la vitrine : 96 px (64 px sur mobile), fond graphite semi-opaque, collant.
- Grille de produits : 2 colonnes sur mobile, 3 sur tablette, 4 sur ordinateur.
- Admin :
  - menu latéral de 240 px, qui devient un tiroir sous 960 px ;
  - barre haute de 64 px ;
  - contenu limité à 1440 px ;
  - éditeurs (fiche produit, page) en deux colonnes : formulaire, plus une colonne latérale collante de 320 px.

## 4. Composants

Les noms sont ceux à créer dans `components/ui`. La maquette en donne le rendu exact.

| Composant | Variantes et règles | Maquette |
|---|---|---|
| `Button` | `primary` (jaune), `secondary` (contour), `whatsapp` (vert, icône WhatsApp pleine), `danger`, `ghost` (souligné). Tailles : normale (48 px vitrine, 40 px admin) et `sm` (34 px). L'état désactivé utilise `surface-2`. | `components.css` |
| `Badge` | Vitrine : `new` (jaune, « Nouveau »), `sale` (rouge, « -30 % »), `stock` (vert), `out` (gris), `outline` | `components.css` |
| `StatusBadge` (admin) | Pastille + libellé. ok = vert (Publié, Livrée, En cours, Actif) ; new/warn = jaune (À confirmer, Non lu, À recueillir) ; info = bleu (Programmée, Confirmée, En préparation) ; bad = rouge (Annulée, Échec) ; muted = gris (Brouillon, Masqué, Terminée, Archivé). Le statut n'est **jamais signalé par la couleur seule** : le libellé est toujours présent. | `css/admin.css` `.adm-badge` |
| `Field` | Libellé en majuscules (vitrine) ou 12 px semi-gras (admin), `*` pour un champ obligatoire, aide, erreur liée par `aria-describedby`, `aria-invalid` | `components.css`, `.adm-field` |
| `ProductCard` | Image 4:5 (survol flou → net), série, nom, prix (prix barré si remise), badges, bouton de partage sur l'image, **« Commander »** (vert WhatsApp, animation « pièce ») et **« Détails »** (contour) | `index.html`, `catalogue.css` |
| `Swatch` / `SizeChip` | Pastille couleur ; puce de taille avec trois états : disponible, dernières pièces, épuisée (barrée, désactivée) | `store.html` (modale) |
| `Modal` | Focus piégé, Échap, clic extérieur, retour du focus, `aria-labelledby` | modale produit |
| `Drawer` | Panneau latéral : panier et menu mobile sur la vitrine ; formulaire d'édition dans l'admin (640 px) | — |
| `Tabs` | Clavier (flèches), `aria-selected` ; l'onglet actif porte un soulignement jaune | accueil, admin |
| `Toast` | En haut à droite, sous la barre haute (décision du 16 déc. 2026), `role="status"`, 3 s ; variante erreur rouge | admin |
| `ConfirmDialog` | `role="alertdialog"`, bouton danger, focus sur Annuler | admin |
| `ClockLoader` | Chargement : horloge animée (`.ltdd-clock-loader`) | `components.css` |
| `SectionHead` | Numéro en chiffres romains, surtitre, titre Anton avec les animations zoom et vague | accueil |
| `Tricolore` | Bande de 6 px | partout |
| `RewardMedia` | **Filtre sombre léger et neutre** (demande de Victoire, 1er déc. 2026) appliqué à **toutes les cartes images des Rewards** : bloc « Nos récompenses » de l'accueil, sections de la page Rewards, et futures images de récompenses (vignettes, galerie de la page). **Aucune teinte** : les couleurs de la photo sont conservées. La photo reçoit `filter: brightness(.82)` (variable `--reward-dark-filter`), puis un voile noir en dégradé de `rgba(0,0,0,.08)` en haut à `rgba(0,0,0,.3)` en bas. Le voile reste sous l'effet A9 et sous les badges. Le filtre est identique en thème clair et en thème sombre. Il s'ajoute au flou d'apparition (`var(--reward-dark-filter) blur(8px)` → `var(--reward-dark-filter)`). Un filtre or a été essayé puis écarté, parce qu'il dénaturait la photo. L'image d'origine n'est **pas modifiée** : le filtre est purement CSS, et l'admin téléverse la photo normale. | `css/accueil.css` (`.reward__img`), `css/pages.css` (`.rw__img`) |

## 5. Thème clair

- Bascule par un bouton **flottant à gauche** sur toutes les pages de la vitrine, et par un bouton dans la barre haute de l'admin.
- Le choix est mémorisé (cookie et `localStorage`). La valeur par défaut est `parametres.apparence.theme` (sombre).
- Seuls les rôles de couleur changent. La tricolore, le jaune d'action et les formes restent identiques.

## 6. Icônes utilisées (Lucide)

- **Vitrine** : `menu`, `x`, `search`, `shopping-bag`, `chevron-down`, `chevron-left`, `chevron-right`, `arrow-right`, `arrow-up`, `arrow-up-right`, `share-2`, `heart`, `truck`, `store`, `shield-check`, `clock`, `map-pin`, `phone`, `mail`, `sun`, `moon`, `lock` (accès équipe), `plus`, `minus`, `trash-2`, `check`, `copy`, `ruler`, `sparkles`, `trophy`, `handshake`, `star`, `filter`, `sliders-horizontal`. WhatsApp et les logos des réseaux sont des SVG pleins dédiés, car Lucide n'a pas d'icônes de marques.
- **Admin** : `layout-dashboard`, `shirt`, `folder`, `layers`, `palette`, `percent`, `home`, `handshake`, `star`, `trophy`, `file-text`, `list`, `image`, `share-2`, `clipboard-list`, `inbox`, `truck`, `settings`, `users`, `history`, `eye`, `eye-off`, `pencil`, `grip-vertical`, `log-out`, `upload`, `download`, `external-link`, `alert-triangle`, `bell`, `globe`, `copy`, `ruler`, `tag`, `calendar`.
