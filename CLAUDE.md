# CLAUDE.md · Développement de LTDD-STORE

Tu développes la plateforme e-commerce de **LTDD (Le Temps De Dieu)**, une marque de streetwear camerounaise basée à Yaoundé (Nouvelle route Tam-tam). Elle comprend :
- une **vitrine** publique, sans compte client et sans paiement en ligne. Les commandes sont **transmises par WhatsApp** ;
- une **administration** (`/admin`) réservée à l'équipe.

Ce dépôt contient la **maquette HTML validée** (v2.0, `maquette/`), les **spécifications** et le CDC (`docs/`), la **pile technique** (`stack/`), la **charte graphique** (`graphic_charter/`) et les règles techniques (`.claude/`). La maquette montre le rendu et les comportements attendus. **Ce n'est pas du code de production** : ne copie pas son JavaScript, réimplémente-le proprement.

## 1. Avant d'écrire du code

1. Lis `docs/README.md`, puis **tout `docs/commun/`**, puis `stack/backend.md` et `stack/frontend.md`.
2. Charge les **skills** de `.claude/skills/` utiles à la tâche (au minimum `code-structure`, `ddd`, `hexagonal`, `tdd`, `clean-code`).
3. Pour chaque fonctionnalité, lis sa spécification (`docs/front-office/` ou `docs/back-office/`), ouvre l'écran correspondant de `maquette/`, puis développe.
4. Chaque critère `[FO-x.y]` ou `[BO-x.y]` doit être couvert par un test.

**Ordre de priorité en cas de contradiction** :
1. `docs/commun/07-decisions-et-arbitrages.md` (décisions datées de la cliente) ;
2. `stack/` (pile) puis `.claude/skills/` pour les choix techniques (architecture, code, tests, nommage) ;
3. le CDC v2.11 (`docs/CDC.pdf`) ;
4. `docs/` ;
5. la maquette.

Si un point reste ambigu ou « à arbitrer », applique la valeur « par défaut en développement » de commun/07 §2, rends-la **paramétrable**, et signale-la.

## 2. Règles techniques : dossier **`.claude/`**

L'ancien dossier `tech/` est remplacé par les **skills** et les **agents** de `.claude/`. Ils **font foi** sur tout point technique.

| Skill (`.claude/skills/`) | Contenu |
|---|---|
| `code-structure` | Organisation du dépôt (application Next.js unique : `src/app`, `src/modules/<module>`, `src/shared`, `prisma/schema`), liste des modules métier, dossiers en lecture seule |
| `ddd` | Langage ubiquitaire, modules, **invariants métier** (prix affiché, commande, stock, consentement), anti-patterns |
| `hexagonal` | Couches **Ports / Application / Adapters** par module, **monolithe modulaire**, communication **uniquement par ports**, racine de composition, chemin d'une écriture d'administration |
| `clean-code` | **SOLID**, patterns seulement quand ils sont nécessaires, **pas de sur-ingénierie**, commentaires, nommage et **glossaire métier français → anglais** |
| `tdd` | Test d'abord ; **unitaires** sur les services applicatifs, **intégration** sur les adaptateurs de droite, **E2E** sur les adaptateurs de gauche, à 390 px et à 1440 px |
| `security` | Authentification, permissions côté serveur, CSRF, téléversements, secrets, intégrité des prix et des commandes |
| `sql-query` | Schéma, transactions, lectures, pagination, index, cache, seed |
| `front-stack` | Charte, contenus administrables, commande WhatsApp, modale produit, animations, accessibilité |
| `refactoring`, `git` | Refactoring sous tests ; branches et commits |

| Agent (`.claude/agents/`) | Rôle |
|---|---|
| `commerce-core` | Cœur commerce : `catalog`, `campaigns` (prix affiché), `orders`, `delivery` |
| `builder-back` | Autres modules back : contenus, médias, SEO, réseaux, contact, identité, journal, paramètres |
| `builder-front` / `front-ui` | Logique front / présentation et charte |
| `query-perf` | Lectures, cache et performance |
| `reviewer-architecture`, `reviewer-front`, `reviewer-security` | Relectures adverses, sans modification du code |

### Langue : on développe **en anglais**

**Règle générale** : code, noms de fichiers, modules, tables, colonnes, routes d'API, clés de permission, énumérations, commits et commentaires sont **en anglais**, termes métier compris : `Order`, `Product`, `Variant`, `displayPrice`, `SubmitOrder`… Les noms de modèles et de champs sont ceux de `docs/commun/02`, les autres termes suivent le glossaire du skill `clean-code`. Les specs restent rédigées en français : quand elles citent un identifiant français (`statut`, `transmise`…), utilise sa traduction du glossaire. Restent en français : le texte affiché, les contenus administrables, les URL publiques (`/store/produit/[slug]`, `/admin/commandes`) et les clés des fichiers `maquette/data/*.json` (le seed les traduit).

### Pile technique : dossier **`stack/`**

Décision de Victoire (1er déc. 2026, CDC v2.11 §22.7), détaillée dans **`stack/backend.md`** et **`stack/frontend.md`**, qui font foi. **Une seule application Next.js** porte la vitrine, l'administration et l'API.

| Partie | Pile |
|---|---|
| Back-end | **TypeScript 5** strict, **Node.js 22 LTS** (runtime Node, pas d'Edge), **Next.js 15** App Router (Server Components, Server Actions, Route Handlers, cache par tags), **PostgreSQL 19** (`unaccent`, `pg_trgm`), **Prisma 6** (schéma multi-fichiers, adaptateurs de droite uniquement), **Zod**, **Argon2id** (`@node-rs/argon2`), **sharp**, stockage sur le **disque du serveur** (pas de S3), **Nodemailer** (Mailpit en dev), **Tiptap**, **pino** |
| Front-end | **React 19** (Server Components par défaut), **React Context** (pas de Redux), **Tailwind CSS 3.4** avec le preset de la charte, `react-hook-form` + Zod, `lucide-react`, `next/image`, `next/font`, Tiptap, `@dnd-kit`, `clsx` + `tailwind-merge` |
| Tests | **Vitest** (unitaires, intégration) et **Playwright** (E2E), d'après `docs/commun/01` §1 |

Les services applicatifs sont du **TypeScript pur** : ils n'importent ni `next`, ni `react`, ni `@prisma/client`. Toute dépendance hors de `stack/` doit être signalée avant d'être ajoutée.

Exigences rappelées :
- rendu serveur du SEO et de l'Open Graph (y compris `/store/produit/[slug]`) ;
- base relationnelle transactionnelle ;
- validation par schéma et droits côté serveur ;
- mots de passe hachés en Argon2id (pas de double authentification : décision du 1er déc. 2026) ;
- tâches planifiées ;
- traitement d'images ;
- tests unitaires, d'intégration et de bout en bout.

Commandes du projet (**pnpm**), à documenter dans le README à l'initialisation :

| Commande | Rôle |
|---|---|
| `dev` | Serveur de développement |
| `db:migrate` | Migrations Prisma |
| `db:seed` | Seed depuis `maquette/data/*.json` |
| `admin:create` | Création du premier Super administrateur (CLI, interactif) |
| `lint`, `typecheck` | Qualité du code (dont les frontières entre modules) |
| `test` | Tests unitaires des services applicatifs |
| `test:integration` | Tests d'intégration des adaptateurs de droite |
| `test:e2e` | Parcours de bout en bout, à 390 px et à 1440 px |

## 3. Design system

- **Source de vérité : `graphic_charter/04_Tokens_dev/`** (charte v1.2 : `tokens.css`, `components.css`, `tokens.json`, `tailwind.config.js`, `README_Claude_Code.md`). Copie `tokens.css` dans `src/styles/` et utilise `tailwind.config.js` comme **preset Tailwind**, étendu avec des **couleurs sémantiques** reliées aux variables (`stack/frontend.md` §3). `components.css` est traduit en composants React (`src/shared/ui/`). **N'utilise pas `maquette/css/tokens.css`**, qui est une copie plus ancienne (v1.0).
- Référence visuelle : `graphic_charter/Charte_graphique_LTDD.html` ; logos et favicons : `graphic_charter/01_Logos/` (SVG) ; palette : `graphic_charter/02_Couleurs/` ; polices : `graphic_charter/03_Typographies/`.
- Seuls les jetons de la charte sont autorisés (classes Tailwind sémantiques ou du preset, variables de `tokens.css`) : pas de couleur, de taille ni d'espacement en dur, **pas de valeur arbitraire Tailwind** (vérifié par ESLint).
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

Le script de seed lit `maquette/data/` :

| Fichier | Contenu | Seed |
|---|---|---|
| `produits.json` | Référentiels et 26 produits | Prix, stocks et descriptions **indicatifs** |
| `partenaires.json` | 9 partenaires | Liens à saisir plus tard |
| `contenus.json` | Pages, accueil, menus, pied de page, paramètres | Textes en latin à remplacer |
| `demo-admin.json` | Commandes, messages, utilisateurs, journal | **Fictifs** : uniquement en développement, jamais en production |

Les fichiers `data/*.js` sont des copies destinées à la maquette : ignore-les. Les images sont dans `maquette/assets/images/`.

Le seul numéro réel est le WhatsApp `237679175746`, et le seul lien réseau réel est Facebook. La liste des contenus provisoires est dans commun/07 §3.

## 6. Organisation du travail

Ordre de développement conseillé :
1. socle (projet Next.js selon `stack/` et le skill `code-structure`, noyau partagé, racine de composition, règles de frontières ESLint, jetons et preset Tailwind, gabarit, module `identity` : authentification et permissions, module `audit` : journal) ;
2. catalogue (modèle et admin) ;
3. Store et modale ;
4. panier et commande WhatsApp ;
5. commandes (admin) ;
6. accueil et ses modules ;
7. pages de contenu ;
8. réseaux sociaux ;
9. recette FO-09 et BO-11.

- La logique métier va dans la couche **Application** de son module (`modules/<module>/application/`, services et règles pures : prix, stock, campagnes, permissions, messages WhatsApp, slugs), **avec des tests unitaires**. Les mentions de `domain/` dans `docs/` désignent cette couche (skill `hexagonal`).
- Tout le texte de l'interface est en français. Prévois l'anglais plus tard (`docs/commun/05` §6) : pas de chaîne d'interface dispersée hors des fichiers de messages.
- Aucun secret dans le dépôt : documente-les dans `.env.example`.
- Le dossier `maquette/` reste en lecture seule : ne le modifie pas pendant le développement. `graphic_charter/`, `stack/` et `docs/CDC.pdf` sont des références : on copie les jetons et les logos, on ne les modifie pas sans décision de Victoire.
- Git (skill `git`) : **`develop` est la branche principale de travail**. Une branche par fonctionnalité, créée depuis `develop` ; commits en anglais au format `[module-feature] Work done`. `main` ne reçoit que les versions validées.
