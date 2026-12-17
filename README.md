# LTDD-STORE · Site e-commerce avec une vitrine et une administration

Plateforme e-commerce de **LTDD (Le Temps De Dieu)**, marque de streetwear camerounaise (Yaoundé, Nouvelle route Tam-tam) : une **vitrine** publique où les commandes sont transmises par WhatsApp, sans compte client ni paiement en ligne, et une **administration** (`/admin`) réservée à l'équipe.

Ce dépôt réunit :
1. la **maquette HTML/CSS/JS** validée par la cliente (`maquette/`) : la vitrine (accueil, Store, fiche produit en modale, panier et commande WhatsApp, pages de contenu) et l'administration (`maquette/admin/`) ;
2. les **spécifications de développement** et le **cahier des charges CDC v2.11** (`docs/`, `docs/CDC.pdf`) ;
3. la **pile technique** (`stack/backend.md`, `stack/frontend.md`) ;
4. la **charte graphique v1.2** (`graphic_charter/` : logos, couleurs, typographies, jetons de développement dans `04_Tokens_dev/`) ;
5. les **règles techniques** pour Claude Code : `CLAUDE.md` et `.claude/` (skills et agents, qui remplacent l'ancien dossier `tech/`) ;
6. le code de la plateforme : une application **Next.js** unique (`src/`, `prisma/`), construite lot par lot ;
7. le **plan d’action global et le backlog** : [`workflow/backlog.md`](workflow/backlog.md) (ce qui est fait, ce qui reste à faire, les décisions attendues).

**Source hors dépôt** : `Contexte LTDD.txt`.

Les décisions prises avec la cliente sont reportées dans `docs/commun/07-decisions-et-arbitrages.md`.

## Règle générale : on développe en anglais

Code, fichiers, modules, tables, colonnes, routes d'API, commits : **en anglais**, termes métier compris (`Order`, `Product`, `Variant`, `displayPrice`). Restent en français : le texte affiché, les contenus administrables, les URL publiques et les clés de `maquette/data/*.json`. Glossaire : skill `clean-code`.

## Pour développer (Claude Code)

1. Lire **[`CLAUDE.md`](CLAUDE.md)** : règles impératives, pile, commandes, seed. Puis **[`stack/backend.md`](stack/backend.md)** et **[`stack/frontend.md`](stack/frontend.md)**.
2. Charger les skills de **[`.claude/skills/`](.claude/skills/)** : `code-structure`, `ddd`, `hexagonal`, `clean-code`, `tdd`, `security`, `sql-query`, `front-stack`, `refactoring`, `git`. Les agents spécialisés sont dans [`.claude/agents/`](.claude/agents/).
3. Lire **[`docs/README.md`](docs/README.md)** : sommaire, ordre de priorité des sources, correspondance maquette ↔ spécification.
4. Suivre les spécifications :
   - `docs/commun/` : vue d'ensemble, architecture, modèle de données, design system, animations, exigences transverses, matrice vitrine ↔ admin, décisions ;
   - `docs/front-office/` : la vitrine, en 9 fichiers ;
   - `docs/back-office/` : l'administration, en 11 fichiers.

   Chaque fichier se termine par des critères d'acceptation numérotés (`[FO-x.y]`, `[BO-x.y]`).

**Architecture** : hexagonale (Ports / Application / Adapters) en monolithe modulaire, modules indépendants qui communiquent par ports.

**Pile technique** (décision du 1er déc. 2026, CDC v2.11 §22.7, détail dans `stack/`) : **Next.js 15** (App Router, runtime Node 22), **TypeScript** strict, **PostgreSQL 19** avec **Prisma 6**, **React 19** et **React Context**, **Tailwind CSS 3.4** avec le preset de la charte, **Zod**, Argon2id, sharp, stockage sur le disque du serveur, Nodemailer, Tiptap, pino ; tests **Vitest** et **Playwright**. Gestionnaire de paquets : **pnpm**.

## Lancer le projet

### Prérequis

- **Node.js 22** (fourni par Laragon : `C:\laragon\bin\nodejs\node-v22`, à mettre dans le `PATH`).
- **pnpm**, activé par Corepack (une seule fois, dans un terminal administrateur si besoin) :
  ```bash
  corepack enable
  ```
  Sans `corepack enable`, remplacer `pnpm` par `corepack pnpm` dans toutes les commandes.
- **PostgreSQL** (extensions `unaccent` et `pg_trgm`), au choix :
  - le **PostgreSQL de Laragon** (port 5432, utilisé en développement) : démarrer PostgreSQL dans Laragon, puis créer une fois le rôle et les bases :
    ```bash
    psql -h localhost -U postgres -c "CREATE ROLE ltdd LOGIN PASSWORD 'ltdd' CREATEDB;"
    psql -h localhost -U postgres -c "CREATE DATABASE ltdd_store OWNER ltdd ENCODING 'UTF8' TEMPLATE template0;"
    psql -h localhost -U postgres -c "CREATE DATABASE ltdd_store_test OWNER ltdd ENCODING 'UTF8' TEMPLATE template0;"
    ```
    (`psql` se trouve dans `C:\laragon\bin\postgresql\postgresql\bin`). Laragon fournit PostgreSQL 19, la version retenue (décision D1) ;
  - ou le serveur **PostgreSQL 19 intégré au projet** (`pnpm db:start`, aucune installation, port 5433, données dans `.data/pg19`) : mettre le port 5433 dans `DATABASE_URL` et `DATABASE_URL_TEST`. Les données d'un ancien serveur intégré en 16 (`.data/pg16`) ne sont pas lisibles par le 19 : supprimer `.data/pg16`, relancer `pnpm db:start`, puis `pnpm db:migrate` et `pnpm db:seed`.
- **Mailpit** pour les e-mails en développement (fourni par Laragon, SMTP 1025, interface sur http://localhost:8025) : les liens de réinitialisation du mot de passe y arrivent.

### Première installation

```bash
pnpm install                 # dépendances (génère aussi le client Prisma)
cp .env.example .env         # puis remplir les secrets (SESSION_SECRET, ENCRYPTION_KEY, CRON_SECRET)
pnpm db:migrate              # applique les migrations Prisma sur ltdd_store
pnpm db:seed                 # données de départ : rôles, catalogue (26 produits indicatifs), paramètres généraux depuis maquette/data/
pnpm admin:create            # premier Super administrateur (interactif, mot de passe masqué, à changer à la 1re connexion)
pnpm test:e2e:install        # une fois : Chromium pour Playwright, installé dans node_modules
```

### Au quotidien

```bash
pnpm dev                     # vitrine sur http://localhost:3000, administration sur http://localhost:3000/admin
```

Avec le serveur intégré, lancer d'abord `pnpm db:start` dans un terminal dédié (Ctrl+C pour l'arrêter).

**Médiathèque** (`/admin/medias`) : les fichiers téléversés sont écrits sur le disque dans `STORAGE_LOCAL_DIR` (défaut `.data/uploads`, ignoré par git) et servis par `/medias/<id>/<révision>/<fichier>`. `pnpm db:seed` y importe les images de la maquette et les logos de la charte (idempotent) et rattache les produits à leurs photos. Le stockage est le disque du serveur, en développement comme en production (décision D13 : pas de S3, donc pas de frais externes). **Fichiers privés** (PDF de consentement des ambassadeurs, décision du 16 déc. 2026) : écrits dans `STORAGE_PRIVATE_DIR` (défaut `.data/private-uploads`), un dossier distinct que la route `/medias` ne lit jamais, ni listé ni proposé par les sélecteurs, téléchargeable seulement depuis l'admin (`/api/media/private/consents/<id>`, droit `ambassadors`). `pnpm media:privatize-consents` déplace dans ce dossier les documents déjà rattachés aux ambassadeurs (idempotent, corbeille comprise, il supprime aussi une copie publique restée après une exécution interrompue ; un document qui n'est pas un PDF n'est jamais supprimé, il est listé et l'ambassadeur est signalé « consentement à régulariser »). Les deux dossiers font partie de `pnpm backup`. **Après la migration, purger le cache du proxy / du CDN pour les anciennes adresses publiques de ces PDF** (`/medias/<id>/<révision>/original.pdf`) : un fichier déjà mis en cache y resterait lisible. `STORAGE_PRIVATE_DIR` doit être distinct de `STORAGE_LOCAL_DIR` (et non imbriqué), et absolu en production : sinon l'application ne démarre pas. **En production, `STORAGE_LOCAL_DIR` doit être un chemin absolu vers un dossier persistant, situé hors du dossier de déploiement** (sinon chaque déploiement efface les médias) **et inclus dans les sauvegardes**.

**Administration** : `/admin` (ou le cadenas « Espace équipe » du pied de page, quand la vitrine sera construite). Connexion avec le compte créé par `pnpm admin:create` ; le mot de passe provisoire doit être changé à la première connexion. Écrans disponibles : tableau de bord, Produits (liste, fiche, variantes, stock et photos par couleur), Catégories, Séries et marques, Couleurs et tailles, Médiathèque. Le reste arrive lot par lot (`workflow/backlog.md`).

**Tests** : `pnpm test:integration` et `pnpm test:e2e` utilisent la base `DATABASE_URL_TEST` (jamais la base de développement) ; les tests E2E y créent leurs propres comptes `@ltdd.test`. Le parcours de réinitialisation du mot de passe est testé via Mailpit quand il tourne (sinon il est ignoré).

### Toutes les commandes

| Commande | Rôle |
|---|---|
| `pnpm dev` | Serveur de développement Next.js (http://localhost:3000) |
| `pnpm build` / `pnpm start` | Build de production / serveur de production |
| `pnpm db:start` | PostgreSQL 19 local intégré au projet (port 5433, utilisateur `ltdd`) |
| `pnpm db:migrate` | Crée et applique une migration en développement (`prisma migrate dev`) |
| `pnpm db:deploy` | Applique les migrations existantes (préproduction, production) |
| `pnpm db:seed` | Seed depuis `maquette/data/*.json` (un seeder par module dans `prisma/seed/`) |
| `pnpm db:studio` | Prisma Studio, pour consulter la base |
| `pnpm admin:create` | Création du premier Super administrateur (CLI interactif) |
| `pnpm lint` | ESLint : règles Next.js, frontières entre modules et couches, pas de valeur arbitraire Tailwind |
| `pnpm typecheck` | TypeScript strict (`tsc --noEmit`) |
| `pnpm test` | Tests unitaires des services applicatifs (Vitest, `*.test.ts`) |
| `pnpm test:watch` | Tests unitaires en continu |
| `pnpm test:integration` | Tests d'intégration contre `DATABASE_URL_TEST` (Vitest, `*.int.test.ts`) ; la base doit tourner |
| `pnpm test:e2e` | Parcours Playwright à 390 px et à 1440 px (build puis serveur sur le port 3100) |
| `pnpm test:e2e:install` | Installe Chromium pour Playwright dans `node_modules` |

`maquette/` reste en **lecture seule** : c'est la référence du rendu et des comportements, pas du code à reprendre.

## Git

- **`develop`** : branche principale de travail ; chaque fonctionnalité part de `develop` (`feature/<module>-<description>`) et y revient par pull request.
- **`main`** : versions validées.
- Commits en anglais : `[module-feature] Work done` (skill `git`).

## Ouvrir la maquette

- **Vitrine** : ouvrir `maquette/index.html` dans un navigateur. Aucune installation n'est nécessaire, mais il faut une connexion Internet pour les polices Google Fonts.
- **Administration** : cliquer sur le petit cadenas « Espace équipe » dans le pied de page, à droite de « Made by Crina Studio », ou ouvrir `maquette/admin/index.html`. Compte de démonstration : `promoteur@ltdd.cm` / `LTDD2026demo` (**maquette uniquement**, jamais en production). Le sélecteur « Voir en tant que » montre les droits de chaque rôle (**maquette uniquement**).
- Avec un petit serveur local lancé dans `maquette/` (`python3 -m http.server`), la maquette lit directement `data/*.json`. Ouverte par double-clic, elle lit les copies `data/*.js`.
- Les modifications faites dans l'admin de la maquette sont gardées dans le navigateur, pour la démonstration. Elles ne changent pas la vitrine.
- `maquette/` est en **lecture seule** pendant le développement.

## Arborescence

```
store-lttd/
├── CLAUDE.md               guide de développement pour Claude Code
├── README.md               ce fichier
├── .claude/
│   ├── skills/             conventions techniques (remplacent l'ancien tech/) : code-structure, ddd, hexagonal,
│   │                       clean-code (glossaire FR → EN), tdd, security, sql-query, front-stack, refactoring, git
│   ├── agents/             commerce-core, builder-back, builder-front, front-ui, query-perf,
│   │                       reviewer-architecture, reviewer-front, reviewer-security
│   └── hooks/              création et nettoyage des worktrees
├── src/                    APPLICATION NEXT.JS : app/ (routes minces), modules/<module>/{ports,application,adapters},
│                           shared/ (kernel, persistence, ui, contexts…), composition-root.ts, styles/ (jetons de la charte)
├── prisma/                 schema/ (un fichier par module + migrations/), seed/
├── messages/               textes d'interface (fr.json)
├── tests/                  e2e/ (Playwright), integration/ (préparation de la base de test)
├── scripts/                PostgreSQL local, installation de Chromium
├── workflow/               PLAN D'ACTION GLOBAL ET BACKLOG (backlog.md)
├── stack/                  PILE TECHNIQUE : backend.md, frontend.md
├── graphic_charter/        CHARTE GRAPHIQUE v1.2
│   ├── 01_Logos/           logos SVG / PNG (blanc, noir, jaune), monogramme, logotype tricolore, favicons
│   ├── 02_Couleurs/        planche de la palette
│   ├── 03_Typographies/    Anton, Montserrat, Inter
│   ├── 04_Tokens_dev/      tokens.css, components.css, tokens.json, tailwind.config.js (preset), consignes
│   └── Charte_graphique_LTDD.html   référence visuelle complète
├── docs/                   SPÉCIFICATIONS DE DÉVELOPPEMENT (v2.0)
│   ├── CDC.pdf             cahier des charges fonctionnel v2.11
│   ├── README.md           sommaire, ordre de priorité, correspondance maquette ↔ spec
│   ├── commun/             00 vue d'ensemble · 01 architecture · 02 modèle de données · 03 design system
│   │                       04 animations · 05 exigences transverses · 06 matrice vitrine ↔ admin · 07 décisions
│   ├── front-office/       01 structure et navigation · 02 accueil · 03 Store, séries, recherche · 04 fiche produit
│   │                       05 soldes · 06 panier et commande WhatsApp · 07 pages de contenu · 08 partage · 09 recette
│   └── back-office/        01 accès · 02 rôles · 03 ergonomie · 04 tableau de bord · 05 catalogue · 06 marketing
│                           07 contenus · 08 réseaux sociaux · 09 commandes · 10 paramètres · 11 recette
└── maquette/               MAQUETTE VALIDÉE (v2.0, lecture seule)
    ├── index.html          accueil (10 sections, slider, introduction du logo)
    ├── store.html          Store : filtres, tri, recherche (?q=), modale produit (#produit=REF)
    ├── series.html, serie.html?s=…, marque.html?m=ltdd, soldes.html, panier.html (?demo=sans-numero),
    │   guide-des-tailles.html
    ├── a-propos.html, contact.html, partenaires.html, ambassadeurs.html (#ambassadeur-N), rewards.html
    ├── maintenance.html, faq.html, comment-commander.html, livraison-retours.html, cgv.html,
    │   confidentialite.html, mentions-legales.html, 404.html, sitemap.xml, robots.txt (exemples)
    ├── admin/              administration : 23 pages (connexion, tableau de bord, catalogue, marketing, contenus,
    │                       réseaux sociaux, commandes, messages, livraison, paramètres, utilisateurs, journal)
    ├── data/               produits.json, partenaires.json, contenus.json, demo-admin.json (+ copies .js à ignorer)
    ├── css/                tokens.css et components.css (copies anciennes : la source est la charte), accueil.css,
    │                       catalogue.css, pages.css, admin.css
    ├── js/                 accueil.js, catalogue.js, pages.js, admin.js (à ne pas copier)
    ├── apercus/            captures d'écran
    └── assets/             logos, favicons, photos produits, séries, marque, partenaires
```

## Ce que montre la maquette

| Partie | Pages | Spécification |
|---|---|---|
| Gabarit commun | Bandeau, en-tête avec méga-menus, recherche, panier en tiroir, pied de page, thème clair ou sombre, WhatsApp flottant | front-office/01 |
| Accueil | Slider Entête2 → Entête1 (5 s, flou → net 2,2 s), publics, catégories, sélection en onglets, soldes avec compte à rebours, séries, ambassadeurs, histoire et récompenses, réseaux, partenaires défilants | front-office/02 |
| Store | Filtres générés depuis les données, tri, « Voir plus », séries, page Marque, soldes | front-office/03, 05 |
| Fiche produit | Modale unique : complète (« Détails ») ou compacte (« Commander ») ; marque et série, zoom au clic, couleurs, tailles XS à XXXL, tableau des disponibilités, « Porté par », partage (WhatsApp, Facebook, X, Telegram) ; le bouton Retour du navigateur la ferme | front-office/04, 08 |
| Commande | Panier, informations client, récapitulatif, message WhatsApp avec référence `CMD-AAMMJJ-NNNN`, cas « numéro non configuré » | front-office/06 |
| Pages de contenu | À propos (3 sections et frise), Contact (WhatsApp, redirection 3 s), Partenaires, Ambassadeurs (fiche détaillée : galerie de looks, produits portés, campagnes), Rewards (photos sous filtre sombre léger, galerie plein écran, produits portés lors de la remise), pages d'information, maintenance, 404 | front-office/07, 08 |
| Administration | Tous les modules du CDC partie B, avec la matrice des rôles ; bannières et réassurance de l'accueil, calendrier et statistiques des réseaux, corbeille avec restauration, point focal des médias, référencement et redirections. Pas de double authentification. | back-office/* |

Les animations (A1 à A15) sont décrites dans `docs/commun/04-animations.md`. Les contenus provisoires à remplacer avant la mise en ligne sont listés dans `docs/commun/07` §3.

## Historique

- v1.1 (1er déc. 2026) : mise à jour selon le nouveau `Contexte LTDD.txt`. Devise et slogan unifiés : « Le Temps De Dieu n'est pas celui des Hommes. » (hero, citation de la section Histoire, pied de page). L'ancienne devise « Toujours bien travailler et attendre » est retirée partout.
- v1.2 (1er déc. 2026) : favicons recréés à partir de `LTDD_logo_blanc` (logo blanc sur carré noir minuit arrondi) et remplacement du favicon horloge ; image d'entête passée en fond avec dégradé latéral (inspiration twisted-generation.com) ; logo blanc en filigrane dans le pied de page.
- v1.3 (1er déc. 2026) : retrait de la carte « Porté ici » ; slider Entête1/Entête2 (2 s, flou → net) ; intro logo → en-tête qui se construit de gauche à droite ; vague sur la devise ; survol flou → net avec zoom ; section Nos partenaires défilante ; mention « Made by Crina Studio ».
- v1.4 (1er déc. 2026) : transitions de la droite vers la gauche ; titres de section zoom ×2 puis dézoom, puis vague ; bouton Commander « pièce qui tombe » ; slider 5 s, fondu plus lent, départ sur Entête2 ; effet prix d'or sur la récompense ; flèche du bouton Store qui s'étire ; logos des partenaires.
- v1.5 (1er déc. 2026) : partie Store : Store avec filtres et tri, recherche avec suggestions, séries, série, soldes, modale produit unique (Détails / Commander) avec couleurs, tailles XS à XXXL et disponibilités, panier mémorisé, tunnel de commande WhatsApp, guide des tailles, pages d'attente pour les autres liens ; catalogue `data/produits.json` ; cartes de l'accueil générées depuis ce catalogue.
- v1.6 (1er déc. 2026) : pages À propos, Contact (WhatsApp avec redirection), Partenaires, Brand Ambassadors, Rewards, FAQ, Comment commander, Livraison et retours, CGV, Confidentialité, Mentions légales, 404. Plus aucune page d'attente.
- v1.6.1 (1er déc. 2026) : Bex Music devient Bex Company (logo) ; Bex Company, Zero Mata et Money Bami Gang Music en Musique ; Le QG du Général Mballé = partenaire divertissement ; liens des partenaires à saisir dans l'administration ; `data/partenaires.json`. Adresse confirmée : Nouvelle route Tam-tam.
- v1.7 (1er déc. 2026) : administration complète (`admin/`, 23 pages) : connexion, tableau de bord, produits et fiche produit, catégories, séries et marques, couleurs et tailles, soldes, page d'accueil, partenaires, ambassadeurs, rewards, pages (À propos, Contact, pages d'information), menus, médiathèque, réseaux sociaux, commandes, messages, livraison, paramètres, utilisateurs et rôles, journal. Accès discret par le cadenas du pied de page. `data/contenus.json` et `data/demo-admin.json`.
- v1.8 (1er déc. 2026) : spécifications de développement pour Claude Code : `docs/` (commun, front-office, back-office ; 28 fichiers avec critères d'acceptation), `CLAUDE.md` et ce README. La maquette elle-même est inchangée.
- v1.9 (1er déc. 2026) : **filtre sombre léger et neutre** sur les cartes images des Rewards (page Rewards et bloc « Nos récompenses » de l'accueil), décrit dans `docs/commun/03` (`RewardMedia`). Un filtre or, essayé avant, a été écarté parce qu'il dénaturait l'image. La pile technique n'est plus proposée par défaut : Victoire la choisira avec Claude Code (CLAUDE.md, `docs/commun/01`).
- v2.0 (1er déc. 2026) : **manques de l'audit comblés** (`Audit_conformite_CDC.md`).
  - Vitrine : le bouton Retour du navigateur ferme la modale produit ; dans la modale, marque, zoom au clic, bloc « Porté par » et partage X et Telegram ; fiche détaillée de chaque ambassadeur (`ambassadeurs.html#ambassadeur-N`) ; galerie plein écran et produits associés sur Rewards ; page Marque ; page de maintenance ; cas « numéro WhatsApp non configuré » (`panier.html?demo=sans-numero`) ; mention de la page Contact corrigée ; `sitemap.xml` et `robots.txt` d'exemple.
  - Administration : onglets Bannières et Réassurance (accueil), Calendrier et Statistiques (réseaux), Référencement avec les redirections (paramètres) ; corbeille avec Restaurer et Supprimer définitivement dans chaque liste ; point focal et aperçu des recadrages dans la médiathèque ; galerie, Facebook et campagnes des ambassadeurs.
  - **Double authentification abandonnée** : retirée de la maquette, des specs et du CDC (v2.10).
- v2.0.1 (1er déc. 2026) : réponses de Victoire. Libellés « Vestes » et « Cross ». Récompenses : organisateur, catégorie, photo du trophée, attestation et photos de la cérémonie **obligatoires** dans l'admin (colonne « Fiche » : éléments à compléter) ; sur la vitrine, galerie en trois emplacements (trophée, attestation, cérémonie). Ambassadeurs : publication refusée sans la date et le document de l'accord. CDC v2.10 complété.
- v2.1 (1er déc. 2026) : **pile technique décidée** : Next.js, Prisma, TypeScript, React (Context), Tailwind CSS, Zod ; architecture hexagonale en monolithe modulaire. Nouveau dossier **`../tech/`** (`archi.md`, `backend.md`, `frontend.md`, `clean_code.md`, `tests.md`). `CLAUDE.md`, `docs/commun/01` et `docs/commun/07` renvoient vers ce dossier. La maquette est inchangée.
- v2.1.1 (1er déc. 2026) : **code en anglais**, termes métier compris (décision de Victoire). Glossaire français → anglais dans `../tech/clean_code.md` §5 ; `docs/commun/02` donne les noms de modèles et de champs en anglais ; clés de permission (back-office/02) et routes API (`docs/commun/01`) en anglais. Les URL publiques, le texte affiché et les clés des `data/*.json` restent en français.
- v2.2 (11 déc. 2026) : **dépôt LTDD-STORE**. La maquette passe dans `maquette/`, l'ancien dossier `tech/` est remplacé par les **skills** et les **agents** de `.claude/` (réécrits pour LTDD-STORE ; glossaire français → anglais dans le skill `clean-code`). Règle générale : **on développe en anglais** (code, tables…). Branche de travail **`develop`**. Ajout de `stack/` (pile technique), `graphic_charter/` (charte v1.2) et `docs/CDC.pdf` (CDC v2.11) ; skills et agents alignés sur la pile Next.js.
- v2.3 (12 déc. 2026) : **plan d'action global** (`workflow/backlog.md`, 16 lots tirés du CDC v2.11). Administration : connexion, sessions, verrouillage, réinitialisation du mot de passe, droits côté serveur, coquille (lot 1) ; composants communs (lot 2, en partie) ; catalogue : produits, variantes, stock, catégories, séries et marques, couleurs et tailles, seed des 26 produits (lot 3, en partie). Développement sur le PostgreSQL de Laragon.
- v2.4 (12 déc. 2026) : **paramètres, utilisateurs et journal** (lot 5). Paramètres par groupes avec valeurs avant / après au journal, mode maintenance (503 pour les visiteurs, site visible pour l'équipe), intégrations des réseaux saisies dans l'admin et chiffrées (`ENCRYPTION_KEY`, décision D11), utilisateurs avec lien d'activation, rôles et matrice de droits éditable, journal filtrable avec export CSV, en ajout seul. Les specs `*.serial.spec.ts` (état global : maintenance, numéro WhatsApp) tournent seules, après les autres, dans les projets Playwright `serial-390` puis `serial-1440`.

## Exploitation (lot 14)

Rien ici ne suppose un hébergeur : l'hébergeur, le domaine, l'adresse d'envoi des e-mails et le proxy sont encore à décider (D10). Ce qui en dépend est listé en fin de section.

### Tâches planifiées

Chaque tâche est une route `POST /api/cron/<tâche>` protégée par `Authorization: Bearer <CRON_SECRET>` (32 caractères au moins, comparaison à temps constant, `401` sinon ; un avertissement est écrit au démarrage si le secret manque ou est trop court). Elle appelle un service applicatif de son module, peut être relancée sans effet de bord (idempotente), écrit une ligne de journal technique (`task`, compteurs, `durationMs`) et répond avec les compteurs en JSON. Les suppressions sont aussi inscrites dans le journal d'activité (compteurs seulement, jamais de donnée client).

| Route | Fréquence | Effet |
|---|---|---|
| `campaigns` | 5 min | Invalide le cache des pages qui affichent un prix aux bornes des campagnes (le prix reste calculé à la volée) |
| `orders-expiry` | 15 min | Commandes transmises non confirmées après `commerce.requestExpirationDays` → expirées (stock restitué s'il était réservé) |
| `sessions` | horaire | Supprime les sessions expirées ou inactives au-delà du délai d'inactivité, et les liens de réinitialisation ou d'activation expirés ou déjà utilisés |
| `partners` | quotidien | Partenaires : le masquage à la date de fin est calculé à chaque lecture ; la tâche rafraîchit chaque jour les pages en cache qui montrent les partenaires |
| `trash` | quotidien | Supprime définitivement, avec leurs dépendances, les éléments en corbeille depuis plus de 30 jours (catalogue, campagnes, zones de livraison, pages et leurs versions, partenaires, ambassadeurs, récompenses), **chaque module dans sa propre transaction avec sa propre entrée de journal** : un module en échec n'empêche pas les suivants (la tâche répond alors `500`, les autres sont faits). Un élément dont dépend encore un élément vivant reste en corbeille. Puis supprime les **médias orphelins** : ceux des éléments qui viennent d'être supprimés s'ils ne servent plus nulle part, et les médias qui ont été utilisés puis ne le sont plus depuis plus de 30 jours (suivi `orphanedSince`). **Un média jamais utilisé n'est jamais supprimé automatiquement** ; l'usage est revérifié dans la transaction de suppression |
| `messages-retention` | quotidien | Supprime les messages de contact de plus de 12 mois |
| `notifications-retention` | quotidien | Supprime les notifications de l'administration **lues** depuis plus de 30 jours (Paramètres > Conservation) ; les non lues sont conservées |
| `orders-retention` | quotidien | Supprime définitivement les commandes de plus de 12 mois, avec leurs lignes et leur historique (décision du 15 déc. 2026). Les statistiques (tableau de bord, réseaux par UTM) ne couvrent donc que cette durée |
| `audit-retention` | mensuel | Supprime les entrées du journal de plus de 12 mois (le déclencheur PostgreSQL refuse les `UPDATE`, pas les `DELETE`) |

Pas de tâche pour les **publications sociales** : en mode manuel (décision D11 ouverte) rien ne se publie tout seul, et le tableau de bord signale déjà les publications programmées. La tâche « publie à l'heure prévue » sera ajoutée avec la connexion OAuth.

**Durées de conservation** (D12) : Paramètres > Conservation (Super administrateur, journal avant / après), lues à chaque exécution : commandes 12 mois, messages 12 mois, journal 12 mois, corbeille 30 jours, médias détachés 30 jours, notifications lues 30 jours. Plancher de 1 ; **le journal ne peut pas durer plus longtemps que les commandes**. Les variables `RETENTION_*` du `.env` ne servent que de valeurs initiales au `pnpm db:seed`.

**Planificateur.** N'importe quel planificateur capable d'envoyer une requête HTTP convient. Exemple de crontab (heure du serveur ; `<dossier>` à remplacer). **Le secret ne figure jamais sur la ligne de commande** (il apparaîtrait dans la liste des processus et dans les journaux du planificateur) : `pnpm cron:run` le lit dans le `.env` du serveur (fichier en `0600`, lisible par le seul compte de l'application).

```cron
*/5  * * * * cd <dossier> && pnpm -s cron:run campaigns
*/15 * * * * cd <dossier> && pnpm -s cron:run orders-expiry
0    * * * * cd <dossier> && pnpm -s cron:run sessions
15 3 * * *   cd <dossier> && pnpm -s cron:run partners
20 3 * * *   cd <dossier> && pnpm -s cron:run trash
30 3 * * *   cd <dossier> && pnpm -s cron:run messages-retention
35 3 * * *   cd <dossier> && pnpm -s cron:run notifications-retention
40 3 * * *   cd <dossier> && pnpm -s cron:run orders-retention
50 3 1 * *   cd <dossier> && pnpm -s cron:run audit-retention
```

Un planificateur qui ne peut pas lancer `pnpm` (service externe, tâche de l'hébergeur) appelle la route en HTTP avec un fichier d'en-tête en `0600` plutôt qu'avec le secret en clair : `curl -fsS -m 120 -X POST -H @/chemin/cron-header.txt <APP_URL>/api/cron/<tâche>`, où le fichier contient la seule ligne `Authorization: Bearer <CRON_SECRET>`.

En local ou sur le serveur : `pnpm cron:run <tâche>` appelle la même route avec `APP_URL` et `CRON_SECRET` du `.env`. Une tâche qui échoue répond `500` (détail dans le journal technique) et se rejoue au passage suivant.

### En-têtes de sécurité

Posés sur toutes les réponses (`next.config.ts`) : `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy` (caméra, micro, géolocalisation, paiement coupés), `Strict-Transport-Security` en production seulement (sans `preload` tant que le domaine n'est pas choisi, D10). La `Content-Security-Policy` est posée par le middleware avec un **nonce renouvelé à chaque requête** (`src/shared/http/content-security-policy.ts`) : scripts par nonce et `strict-dynamic` (ni `unsafe-inline` ni `unsafe-eval` en production), `frame-ancestors 'none'`, `object-src 'none'`, `base-uri` et `form-action` sur le site. La seule ressource externe autorisée est la vidéo YouTube (nocookie), chargée après un clic. Les styles gardent `unsafe-inline` (attributs `style` de React, Tiptap). `upgrade-insecure-requests` n'est ajouté que si `APP_URL` commence par `https://`. Pour autoriser une nouvelle source (par exemple un autre lecteur vidéo), modifier ce seul fichier et son test. Le test E2E `tests/e2e/security-headers.spec.ts` vérifie les en-têtes et l'absence de violation sur l'accueil, le Store, la modale produit, le contact et l'administration.

### Supervision

- `GET /api/health` : public, limité à 60 appels par minute et par adresse (`429` au-delà), sans donnée, `200 {"status":"ok","checks":{"database":"up"}}` ou `503` avec `"down"` ; réponse en 3 s au plus. À brancher sur la sonde de disponibilité de l'hébergeur ou d'un service externe. Il répond aussi pendant la maintenance.
- Journal technique : `pino`, une ligne JSON par événement sur la sortie standard, niveau `LOG_LEVEL`. Les champs `password`, `token`, `authorization`, `cookie`, `email`, `phone` sont masqués ; aucune donnée personnelle ni URL à paramètre client. Chaque tâche planifiée écrit `task`, ses compteurs et `durationMs` : une tâche qui n'écrit plus de ligne, ou dont la durée dérive, se repère dans ces lignes.
- Journal d'activité (équipe) : Administration > Journal.

### Sauvegardes et restauration

`pnpm backup` (`scripts/backup.mjs`) écrit dans `BACKUP_DIR` (droits `0700`, fichiers `0600` : le dump contient des données personnelles) un dossier `ltdd-AAAAMMJJ-HHMMSS` (UTC) avec `database.dump` (`pg_dump`, format custom) et `media.tar.gz` (le dossier `STORAGE_LOCAL_DIR`), puis supprime les sauvegardes de plus de `BACKUP_RETENTION_DAYS` jours (30, docs/commun/05 §7). Il lit `DATABASE_URL` (le `sslmode` de l'adresse est transmis à `pg_dump`) ; il faut `pg_dump` (même version majeure que le serveur) et `tar` dans le `PATH`. Quotidien, par exemple : `30 2 * * * cd <dossier-de-l-application> && pnpm backup`. **Copier `BACKUP_DIR` hors du serveur** : une sauvegarde qui vit sur le disque qu'elle protège ne protège pas.

Restauration (à répéter chaque trimestre sur la préproduction, docs/commun/05 §7) :

```sh
# 1. Arrêter l'application (ou activer la maintenance), puis choisir la sauvegarde.
B=<BACKUP_DIR>/ltdd-AAAAMMJJ-HHMMSS
# 2. Base : recrée les objets ; la base cible doit exister et porter les extensions unaccent et pg_trgm.
pg_restore --clean --if-exists --no-owner --dbname "<URL de la base, sans ?schema=public>" "$B/database.dump"
# 3. Médias : l'archive contient le dossier sous son nom (uploads) ; l'extraire dans le dossier parent de STORAGE_LOCAL_DIR.
tar -xzf "$B/media.tar.gz" -C "$(dirname <STORAGE_LOCAL_DIR>)"
# 4. Appliquer les migrations plus récentes que la sauvegarde, puis relancer.
pnpm db:deploy
```

Contrôles après restauration : `/api/health` répond `200`, la connexion à l'administration fonctionne, la médiathèque affiche les images, la dernière commande est présente.

### Préproduction

L'environnement de préproduction (obligatoire avant chaque mise en production, docs/commun/01 §8) se distingue par : sa **propre base**, remplie de données **anonymisées** (jamais une copie brute de la production) ; `APP_URL` à son adresse ; **`FORCE_NOINDEX=true`** (ou `1`, `yes`), qui impose `noindex` sur toutes les pages et un `robots.txt` qui interdit tout le site, quelle que soit la valeur de « Autoriser l'indexation » (Paramètres > Référencement, réglage du lot 13a que la base restaurée apporterait avec elle) ; un SMTP de test (Mailpit ou boîte de test) ; son propre `CRON_SECRET`, `SESSION_SECRET` et `ENCRYPTION_KEY`. En production, laisser `FORCE_NOINDEX` absent.

### Reste dépendant de la décision D10 (hébergeur, domaine, e-mails)

Non inventé ici, à renseigner une fois D10 tranchée : domaine et `APP_URL` en `https://` (active `upgrade-insecure-requests`) ; SMTP de production et adresse d'expédition `SMTP_FROM`, avec SPF et DKIM ; proxy ou répartiteur de charge qui **écrase** `X-Forwarded-For` (la limitation de débit lit l'adresse du client dans cet en-tête : tant qu'un proxy de confiance ne la fixe pas, elle est falsifiable) ; planificateur réel (crontab, tâche de l'hébergeur ou service externe) et sonde sur `/api/health` ; destination hors serveur des sauvegardes ; certificat HTTPS.
