---
name: code-structure
description: Conventions d'organisation du dépôt LTDD-STORE — application Next.js 15 unique en monolithe modulaire (src/app mince, src/modules/<module>/{ports,application,adapters}, src/shared, prisma/schema multi-fichiers), liste des modules métier, emplacement de chaque type de fichier, dossiers de référence en lecture seule. À charger avant de commencer à travailler ou de créer un fichier.
---

# Organisation du dépôt LTDD-STORE

> Pile : `stack/backend.md` et `stack/frontend.md` (Next.js 15 App Router, TypeScript strict,
> Prisma 6 / PostgreSQL 19, React 19 + Context, Tailwind CSS 3.4, Zod). **Une seule application
> Next.js** porte la vitrine, l'administration et l'API : pas de dépôt back / front séparé.

## Racine

```
store-lttd/
├── CLAUDE.md, README.md
├── .claude/                 skills (conventions), agents, hooks
├── stack/                   pile technique retenue (backend.md, frontend.md) : RÉFÉRENCE
├── docs/                    spécifications (commun, front-office, back-office) + CDC.pdf (v2.11)
├── graphic_charter/         charte graphique v1.2 : logos, couleurs, typographies, 04_Tokens_dev/ : RÉFÉRENCE
├── maquette/                maquette HTML validée + maquette/data/*.json (seed) : LECTURE SEULE
├── prisma/
│   ├── schema/              base.prisma (générateur, datasource, extensions) + un fichier par module
│   │   └── migrations/      migrations versionnées (Prisma les place à côté du schéma multi-fichiers)
│   └── seed/                index.ts + un seeder par module (identity.ts…), lit maquette/data/*.json
├── messages/fr.json         textes d'interface (anglais prévu : en.json)
├── public/brand/            logos copiés depuis graphic_charter/01_Logos/ (favicons dans src/app/)
├── scripts/                 dev-database.mjs (PostgreSQL 16 local), install-playwright-browsers.mjs
├── tests/
│   ├── e2e/                 parcours Playwright (projets mobile-390 et desktop-1440)
│   └── integration/         global-setup.ts (migrations sur DATABASE_URL_TEST)
├── src/
│   ├── app/                 routes Next.js MINCES (adaptateurs de gauche) : vitrine, /admin, /api
│   ├── modules/<module>/
│   │   ├── ports/           interfaces : port public du module + ports de droite
│   │   ├── application/     entités, value objects, règles pures, cas d'usage (TypeScript pur)
│   │   └── adapters/
│   │       ├── in/          Server Actions, Route Handlers, tâches planifiées, schémas Zod d'entrée
│   │       ├── out/         repositories Prisma (toDomain / toPrisma), stockage disque, Mailer…
│   │       └── ui/          composants React propres au module (vitrine ou admin)
│   │   └── testing/         doubles en mémoire du module (InMemory…, Fake…), utilisés par les tests unitaires
│   ├── shared/
│   │   ├── kernel/          fcfa / formatPrice, slugify, Clock, DomainError, UnitOfWork (port)
│   │   ├── persistence/     PrismaClient unique (singleton), PrismaUnitOfWork
│   │   ├── logging/         logger pino (logs techniques, avec redaction)
│   │   ├── i18n/            getMessages() sur messages/fr.json
│   │   ├── theme/           Theme, THEME_COOKIE, parseTheme (utilisable côté serveur)
│   │   ├── ui/              composants de la charte (Price, TricolorBand, cn…)
│   │   └── contexts/        ThemeContext ; à venir : CartContext, ToastContext, ModalContext, SessionAdminContext
│   ├── composition-root.ts  instancie les adaptateurs et les injecte dans les cas d'usage
│   └── styles/              tokens.css et ltdd-tailwind-preset.cjs copiés depuis graphic_charter/04_Tokens_dev/
├── tailwind.config.ts       étend le preset de la charte + couleurs sémantiques
├── eslint.config.mjs        frontières entre modules et couches, interdiction des valeurs arbitraires Tailwind
├── vitest.config.ts         tests unitaires (*.test.ts) ; vitest.integration.config.ts : *.int.test.ts
└── .env.example             toutes les variables, aucun secret
```

Conventions de fichiers de test : `*.test.ts` (unitaire, à côté du code), `*.int.test.ts`
(intégration, à côté de l'adaptateur), `tests/e2e/*.spec.ts`. Un module dont un fichier
`"use client"` exporte aussi des fonctions utiles au serveur doit les déplacer dans un fichier
neutre (exemple : `shared/theme/theme.ts`).

## Principes

1. `src/app/` ne contient **aucune logique** : une page lit un cas d'usage via la racine de
   composition et passe les données en props ; une Server Action ou un Route Handler délègue à
   l'adaptateur de gauche du module.
2. Chaque module est **indépendant** : il n'importe d'un autre module que son **port public**
   (`modules/<other>/ports/`). Pas de relation Prisma entre modèles de deux modules (identifiants
   scalaires). Frontières vérifiées par ESLint.
3. `application/` est du **TypeScript pur** : n'importe ni `next`, ni `react`, ni
   `@prisma/client`.
4. `shared/` ne contient pas de logique propre à un module.
5. Tout est **en anglais** : dossiers, fichiers, modules, modèles, colonnes.
6. Lecture seule : `maquette/` (comportements, `data/*.json` du seed ; `data/*.js` ignorés),
   `graphic_charter/` (on **copie** les jetons et logos, on ne les modifie pas sur place),
   `stack/` et `docs/CDC.pdf` (modifiés seulement sur décision de Victoire).

## Modules métier (noms de code)

| Module | Contenu (docs/commun/02) |
|---|---|
| `catalog` | types de catégories, catégories, marques, séries, couleurs, grilles de tailles, caractéristiques, produits, variantes, stock et disponibilité |
| `campaigns` | soldes, promotions, ventes flash, **calcul du prix affiché** |
| `content` | accueil (sections, slides, bannières, bandeau, réassurance), pages et blocs, menus, pied de page |
| `ambassadors` | Brand Ambassadors |
| `rewards` | récompenses |
| `partners` | partenaires |
| `media` | médiathèque, formats d'images (sharp), point focal |
| `seo` | référencement, redirections, sitemap |
| `social` | comptes, publications, partages |
| `orders` | commandes WhatsApp, référence, message, statuts |
| `contact` | messages de contact |
| `delivery` | zones de livraison |
| `identity` | utilisateurs, rôles, permissions, sessions, authentification |
| `audit` | journal d'activité (distinct des logs techniques pino) |
| `settings` | paramètres généraux |

Un nouveau module se justifie par un nouveau concept métier, pas par un découpage technique.

## Où mettre quoi

| Quoi | Où |
|---|---|
| Règle métier (prix, stock, statut de campagne, permissions, message WhatsApp, slug) | `modules/<m>/application/` + test unitaire |
| Schéma Zod d'entrée (partagé avec le formulaire) | `modules/<m>/adapters/in/` |
| Accès Prisma, stockage disque, SMTP | `modules/<m>/adapters/out/`, derrière un port |
| Page, layout, route | `src/app/`, mince |
| Composant de la charte | `src/shared/ui/` ; composant métier : `modules/<m>/adapters/ui/` |
| Texte d'interface | `messages/fr.json` |
| Seed | `prisma/seed/<module>.ts` |
