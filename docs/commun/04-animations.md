# 04 · Animations de la vitrine

Ces animations ont été demandées et validées par la cliente sur la maquette. Elles font partie de l'identité du site.

**Règles générales :**
- **Sens par défaut : de la droite vers la gauche.** Cela vaut pour la construction de l'en-tête, les vagues, le défilement des partenaires, le glissement du slider et l'apparition des cartes. Seule la flèche du bouton Store s'étire de la gauche vers la droite, vers le Store.
- Chaque effet est **activable séparément** dans l'admin (Page d'accueil > Animations, clés `configuration.animations.*`). Il existe aussi un interrupteur global (`apparence.animations`).
- Avec `prefers-reduced-motion: reduce`, tous les effets sont **désactivés** ou remplacés par un simple fondu. Le slider ne défile plus automatiquement, et le défilement des partenaires s'arrête et devient une liste qu'on peut faire défiler à la main.
- Sur les appareils tactiles (`hover: none`), les effets de survol sont remplacés par un affichage net immédiat.
- Seules les propriétés `transform`, `opacity`, `filter` et `clip-path` sont animées, jamais la mise en page. Les animations sont mises en pause quand l'onglet est masqué.

| # | Effet | Comportement précis | Réglage admin | Maquette |
|---|---|---|---|---|
| A1 | **Introduction du logo** | Écran noir avec le logo au centre (fondu flou → net, 0,9 s). À 1,3 s, le logo vole et se dépose à sa place dans l'en-tête (technique FLIP, 0,9 s ; sur mobile, il se fond dans le monogramme). Total ≈ 2,5 s. Un clic ou une touche passe l'introduction. Garde-fous : fin forcée à 4 s en JS, et à 6 s par un script en tête de page (si le JS échoue). | `intro_logo`, `logo_intro` (fichier), **fréquence** : à chaque chargement de l'accueil (choix actuel) ou une fois par session | `.intro`, `html.is-intro`, `js/accueil.js` « Intro » |
| A2 | **Construction de l'en-tête** | Après l'atterrissage du logo, les éléments de l'en-tête apparaissent de droite à gauche (actions, menu à rebours, burger, bandeau), avec 70 ms de décalage par élément. Les textes du hero se révèlent ensuite depuis la droite (`clip-path`). | lié à A1 | `[data-build]`, `--b` |
| A3 | **Slider du hero** | Commence par **Entête2**, puis Entête1. **5 s** par image, puis fondu lent de **2,2 s** : l'image entrante passe de flou (14 px) à net en glissant légèrement de la droite vers la gauche ; l'image sortante se floute. Pause au survol et quand l'onglet est masqué. | `slider.duree`, `slider.transition`, `slider.type` (`flou \| fondu \| aucune`), `slider.sens`, `slider.auto`, `slider.pause_survol` | `[data-hero-slider]` |
| A4 | **Vague** | Le titre est découpé en lettres, avec un `aria-label` lisible sur le conteneur et `aria-hidden` sur les lettres. Une vague d'amplitude 0,07 em le parcourt de la droite vers la gauche toutes les 5,5 s. Elle s'applique à la devise du hero et à tous les titres de section. | `vague` | `[data-wave]`, `.wave-char` |
| A5 | **Titres de section** | À l'entrée dans l'écran (IntersectionObserver) : zoom jusqu'à ×2 puis retour à la taille normale (1,1 s), puis la vague démarre. Un titre déjà dépassé lors d'un défilement rapide s'affiche directement. | `zoom_titres` | `[data-zoom-title]` |
| A6 | **Survol des photos produits** | Transition flou → net avec un léger zoom (×1,04). Sur mobile, l'affichage est net immédiatement. | `survol_photos` | `.ltdd-hover-focus` |
| A7 | **Bouton « Commander »** | Au survol ou au focus clavier : le bouton saute, retombe et vibre comme une pièce posée sur une table, puis se stabilise (0,95 s). S'applique aux cartes, à la modale et au panier. | `piece_commander` | `@keyframes ltdd-coin-drop` |
| A8 | **Flèche « Découvrir le Store »** | Toutes les 2,2 s, la tige s'étire vers la droite et la pointe avance ; plus vite au survol. | `fleche_store` | `.cta-call` |
| A9 | **Prix d'or (récompenses)** | Sur la photo d'une récompense : reflet doré qui balaie l'image, paillettes qui scintillent, médaille « Lauréat {année} » qui tombe et se pose à l'apparition de la photo, halo qui pulse. La médaille oscille au survol. Utilise `--ltdd-or-cadran`. | `prix_or` | `.award-fx` |
| A10 | **Défilement des partenaires** | Bande continue de la droite vers la gauche, un tour en **38 s**. Au survol d'un logo : pause, et zoom ×1,12 du logo. Le contenu est dupliqué pour boucler sans saut (le doublon est `aria-hidden`). | `partenaires.vitesse`, `partenaires.sens` | `.partners` |
| A11 | **Apparition des cartes (Store)** | Les cartes glissent légèrement de la droite vers la gauche en apparaissant, avec un décalage progressif. Quand on filtre, la grille se recompose avec un fondu flou → net. | global | `catalogue.css` |
| A12 | **Changement de couleur (modale)** | Quand on choisit une autre couleur, la galerie passe de flou à net. | global | modale |
| A13 | **Motif de série** | Le visuel de la série flotte doucement sur la page de la série. | global | `serie.html` |
| A14 | **Apparitions au défilement** | Les blocs `[data-reveal]` des pages de contenu apparaissent en fondu et en léger glissement. | global | `js/pages.js` |
| A15 | **Bandeau d'annonce** | Les messages (jusqu'à 3) se succèdent en défilant. | — | en-tête |

Dans l'administration, les animations restent sobres :
- apparition des lignes de tableau ;
- ouverture du tiroir d'édition (400 ms) ;
- compteurs du tableau de bord (900 ms) ;
- toasts.

Elles respectent aussi `prefers-reduced-motion`.

**Tests attendus** : pour chaque effet, un test de bout en bout (ex. Playwright) avec `reducedMotion: 'reduce'` vérifie l'absence d'animation, et un autre test sans réduction vérifie la présence de la classe d'état.
