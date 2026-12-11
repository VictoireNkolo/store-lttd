# CLAUDE.md · Développement de la plateforme LTDD

Tu développes la plateforme e-commerce de **LTDD (Le Temps De Dieu)**, une marque de streetwear camerounaise basée à Yaoundé (Nouvelle route Tam-tam). Elle comprend :
- une **vitrine** publique, sans compte client et sans paiement en ligne. Les commandes sont **transmises par WhatsApp** ;
- une **administration** (`/admin`) réservée à l'équipe.

Ce dossier contient la **maquette HTML validée** (v2.0) et les **spécifications** (`docs/`). La maquette montre le rendu et les comportements attendus. **Ce n'est pas du code de production** : ne copie pas son JavaScript, réimplémente-le proprement.

## 1. Avant d'écrire du code

1. Lis `docs/README.md`, puis **tout `docs/commun/`**.
2. Pour chaque fonctionnalité, lis sa spécification (`docs/front-office/` ou `docs/back-office/`), ouvre l'écran correspondant de la maquette, puis développe.
3. Chaque critère `[FO-x.y]` ou `[BO-x.y]` doit être couvert par un test.

**Ordre de priorité en cas de contradiction** :
1. `docs/commun/07-decisions-et-arbitrages.md` (décisions datées de la cliente) ;
2. `../tech/` pour les choix techniques (pile, architecture, code, tests) ;
3. le CDC v2.10 (`../Cahier_des_charges_ecommerce_LTDD.docx`) ;
4. `docs/` ;
5. la maquette.

Si un point reste ambigu ou « à arbitrer », applique la valeur « par défaut en développement » de commun/07 §2, rends-la **paramétrable**, et signale-la.

## 2. Pile technique et architecture : **dossier `../tech/`**

Décision de Victoire (1er déc. 2026) : **Next.js**. Les spécifications techniques sont dans **`../tech/`** (à la racine du projet LTDD) et **font foi** sur tout point technique. Lis-les avant d'initialiser le projet :

| Fichier | Contenu |
|---|---|
| [`../tech/archi.md`](../tech/archi.md) | Architecture **clean (hexagonale)** en **monolithe modulaire** : modules, couches **Ports / Application / Adapters**, communication entre modules **uniquement par ports**, racine de composition |
| [`../tech/backend.md`](../tech/backend.md) | **Next.js** (App Router) et **Prisma** (PostgreSQL) pour l'infrastructure, **TypeScript** pour les services applicatifs (cas d'usage), sessions, permissions, cache, cron, médias, seed |
| [`../tech/frontend.md`](../tech/frontend.md) | **TypeScript**, **React**, **React Context**, **Tailwind CSS** (preset de la charte), **Zod** |
| [`../tech/clean_code.md`](../tech/clean_code.md) | **SOLID**, design patterns seulement quand ils sont nécessaires, **pas de sur-ingénierie**, nommage et **glossaire métier français → anglais** (§5) |
| [`../tech/tests.md`](../tech/tests.md) | **Unitaires** sur les services applicatifs, **intégration** sur les adaptateurs de droite (repositories, API), **E2E** Playwright sur les adaptateurs de gauche |

**Le code est en anglais**, termes métier compris (décision du 1er déc. 2026) : `Order`, `Product`, `Variant`, `displayPrice`, `SubmitOrder`… Les noms de modèles et de champs sont ceux de `docs/commun/02`, les autres termes suivent le glossaire de `../tech/clean_code.md` §5. Les specs restent rédigées en français : quand elles citent un identifiant français (`statut`, `transmise`…), utilise sa traduction du glossaire. Restent en français : le texte affiché, les contenus administrables, les URL publiques (`/store/produit/[slug]`, `/admin/commandes`) et les clés des fichiers `data/*.json` (le seed les traduit).

Rappels qui découlent des specs fonctionnelles :
- rendu serveur du SEO et de l'Open Graph (y compris `/store/produit/[slug]`) ;
- PostgreSQL transactionnel ;
- validation (Zod) et droits côté serveur ;
- mots de passe hachés en Argon2id (pas de double authentification : décision du 1er déc. 2026) ;
- tâches planifiées ;
- traitement d'images (sharp) ;
- tests unitaires, d'intégration et de bout en bout.

Commandes du projet (pnpm, détail dans `../tech/backend.md` §12), documentées dans son README :

| Commande | Rôle |
|---|---|
| `dev` | Serveur de développement |
| `db:migrate` | Migrations Prisma |
| `db:seed` | Seed depuis `Maquette_Site_Web/data/*.json` |
| `admin:create` | Création du premier Super administrateur (CLI, interactif) |
| `lint`, `typecheck` | Qualité du code (dont les frontières entre modules) |
| `test` | Tests unitaires des services applicatifs |
| `test:integration` | Tests d'intégration des adaptateurs de droite |
| `test:e2e` | Parcours de bout en bout, à 390 px et à 1440 px |

## 3. Design system

- **Source de vérité : `../Charte_graphique/04_Tokens_dev/`** (`tokens.css`, `components.css`, `tokens.json`, `tailwind.config.js`, `README_Claude_Code.md`). Copie `tokens.css` dans `src/styles/` et utilise `tailwind.config.js` comme **preset Tailwind**, étendu avec des couleurs sémantiques reliées aux variables (`../tech/frontend.md` §3). **N'utilise pas `css/tokens.css` de la maquette**, qui est une copie plus ancienne.
- Seuls les jetons de la charte sont autorisés (classes Tailwind du preset ou variables de `tokens.css`) : pas de couleur, de taille ni d'espacement en dur, pas de valeur arbitraire Tailwind.
- Polices : **Anton** (titres), **Montserrat** (900 pour les chiffres et les prix), **Inter** (texte).
- Icônes : Lucide, trait de 2 px.
- Le thème sombre est le thème par défaut ; le thème clair ne redéfinit que les couleurs.
- Détails dans `docs/commun/03-design-system.md` et `docs/commun/04-animations.md`.

## 4. Règles impératives

1. **Tout ce qui est affiché est administrable** (CDC 3.1) : aucun texte, menu, prix, lien, numéro ou visuel en dur dans les composants. L'attribut `data-admin` de la maquette indique la source de chaque bloc. La correspondance complète est dans `docs/commun/06-matrice-vitrine-admin.md`.
2. **Une seule action jaune par écran.** Le **vert est réservé à WhatsApp** : « Commander » est vert, « Détails » est en contour.
3. **Devise exacte** : « Le Temps De Dieu n'est pas celui des Hommes. ». L'ancienne devise et le hashtag `#ToujoursBienTravaillerEtAttendre` sont **interdits**. Hashtags : `#LTDD #LeTempsDeDieu`.
4. **Vouvoiement** sur la vitrine (le texte affiché est en français ; le code est en anglais). Prix au format `12 000 FCFA` (espace insécable).
5. **Le prix affiché est calculé par le serveur** (prix de référence et campagne active, une seule remise par article). Il n'est **jamais stocké**, et il est identique sur la carte, la modale, le panier, le récapitulatif et le message WhatsApp. Les prix sont **figés** dans la commande au moment de la transmission.
6. **La commande et le message de contact sont enregistrés côté serveur avant l'ouverture de WhatsApp**, avec la même référence que dans le message. Le site ne suppose jamais que le message a été envoyé.
7. **Droits vérifiés côté serveur à chaque requête** (matrice `docs/back-office/02`). Masquer un bouton ne suffit pas.
8. **`prefers-reduced-motion`** coupe toutes les animations. Toutes les transitions vont de la droite vers la gauche (sauf la flèche du bouton Store).
9. **Accessibilité** WCAG 2.1 AA : focus visible, clavier, Échap, `aria-*`, cibles ≥ 44 px, textes alternatifs.
10. **Mobile d'abord.** Tout parcours est vérifié à **390 px** et à **1440 px**, sans défilement horizontal.
11. Le **SEO et l'Open Graph** sont rendus côté serveur, y compris `/store/produit/[slug]`, qui ouvre la modale produit.
12. Les fonctions **« Voir en tant que »** et le **compte de démonstration** `promoteur@ltdd.cm` n'existent que dans la maquette : **ne les crée jamais**.

## 5. Données de départ

Le script de seed lit `Maquette_Site_Web/data/` :

| Fichier | Contenu | Seed |
|---|---|---|
| `produits.json` | Référentiels et 26 produits | Prix, stocks et descriptions **indicatifs** |
| `partenaires.json` | 9 partenaires | Liens à saisir plus tard |
| `contenus.json` | Pages, accueil, menus, pied de page, paramètres | Textes en latin à remplacer |
| `demo-admin.json` | Commandes, messages, utilisateurs, journal | **Fictifs** : uniquement en développement, jamais en production |

Les fichiers `data/*.js` sont des copies destinées à la maquette : ignore-les.

Le seul numéro réel est le WhatsApp `237679175746`, et le seul lien réseau réel est Facebook. La liste des contenus provisoires est dans commun/07 §3.

## 6. Organisation du travail

Ordre de développement conseillé :
1. socle (projet Next.js selon `../tech/`, noyau partagé, racine de composition, règles de frontières ESLint, jetons et Tailwind, gabarit, module `identite` : authentification et permissions, module `journal`) ;
2. catalogue (modèle et admin) ;
3. Store et modale ;
4. panier et commande WhatsApp ;
5. commandes (admin) ;
6. accueil et ses modules ;
7. pages de contenu ;
8. réseaux sociaux ;
9. recette FO-09 et BO-11.

- La logique métier va dans la couche **Application** de son module (`modules/<module>/application/`, services et règles pures : prix, stock, campagnes, permissions, messages WhatsApp, slugs), **avec des tests unitaires**. Les mentions de `domain/` dans `docs/` désignent cette couche (`../tech/archi.md`).
- Tout le texte de l'interface est en français. Prévois l'anglais plus tard (`docs/commun/05` §6) : pas de chaîne d'interface dispersée hors des fichiers de messages.
- Aucun secret dans le dépôt : documente-les dans `.env.example`.
- Le dossier `Maquette_Site_Web/` reste en lecture seule : ne le modifie pas pendant le développement.
