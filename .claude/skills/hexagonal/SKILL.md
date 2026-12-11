---
name: hexagonal
description: Architecture hexagonale (ports & adaptateurs) en monolithe modulaire Next.js 15 pour LTDD-STORE. À charger pour structurer un cas d'usage, ajouter une page, une Server Action ou un Route Handler, câbler un module dans la racine de composition, ou décider où placer un fichier. Impose les couches Ports / Application / Adapters par module, la communication entre modules par ports uniquement, Prisma cantonné aux adaptateurs de droite, le port UnitOfWork, et le chemin d'une écriture d'administration (session → permission → validation Zod → transaction → journal → revalidateTag).
---

# Architecture hexagonale (LTDD-STORE)

> Réf : `stack/backend.md` (fait foi), `docs/commun/01-architecture-technique.md` (routes, API,
> rendu, cache, tâches planifiées), `docs/back-office/02-roles-et-permissions.md`. Arborescence
> exacte : skill `code-structure`.

## Un module = trois couches

```
src/modules/<module>/
├── ports/          port public du module (ce que les autres modules peuvent appeler)
│                   + ports de droite (ProductRepository, Clock, Storage, Mailer, UnitOfWork…)
├── application/    entités, value objects, règles pures, cas d'usage — TypeScript PUR
└── adapters/
    ├── in/         adaptateurs de gauche : Server Actions, Route Handlers, tâches planifiées, CLI,
    │               schémas Zod d'entrée
    ├── out/        adaptateurs de droite : repositories Prisma, stockage S3 / disque, SMTP
    └── ui/         composants React du module
```

**Sens des dépendances : `adapters → application → ports`.**

- `application/` n'importe ni `next`, ni `react`, ni `@prisma/client`, ni `process.env`, ni
  `new Date()` : tout entre par des ports injectés.
- **Prisma uniquement dans `adapters/out/`.** Mapping **explicite** `toDomain` / `toPrisma` : un
  service ne manipule jamais un type généré par Prisma.
- Un module n'importe d'un autre module **que son port public**. Pas de relation Prisma entre
  modèles de deux modules : identifiants scalaires.
- Frontières vérifiées par ESLint (règles d'import entre `modules/*`).

## Racine de composition

`src/composition-root.ts` instancie les adaptateurs (un seul `PrismaClient`, singleton de
`shared/persistence`) et les injecte dans les cas d'usage, par des fonctions de fabrique (pas de
conteneur IoC). Pages, Server Actions et Route Handlers obtiennent leurs cas d'usage **par là**,
jamais en instanciant un repository. Un module non câblé est inerte : vérifie-le à chaque ajout.

## Transactions : port `UnitOfWork`

`UnitOfWork.run(fn)`, implémenté avec `prisma.$transaction` ; les repositories acceptent un client
transactionnel. Obligatoire pour : confirmation d'une commande avec sortie de stock, transmission
d'une commande (lignes + référence), réorganisation de listes, publications en lot, changement de
slug avec redirection.

## Chemin d'une écriture d'administration (obligatoire)

```
Server Action ou Route Handler /api/admin/*  (runtime Node, jamais Edge)
  1. session                                 → 401 (API) / redirection connexion (page)
  2. requirePermission(actor, key, 'manage')  → 403 + entrée au journal
  3. schéma Zod                               → 422, erreurs par champ
  4. cas d'usage dans UnitOfWork.run()
  5. journal métier (module audit) : before / after, sans secret
  6. revalidateTag() des pages vitrine concernées (products, categories, home, menus, settings…)
→ réponse
```

Une lecture d'admin fait 1, 2 (`'read'`), puis lit ; les **données renvoyées sont filtrées
selon le rôle** (un ED ne reçoit jamais les coordonnées des clients). Le layout `/admin` vérifie
aussi la session, mais **chaque** action et route le refait.

## Interactions publiques (vitrine)

Route Handlers seulement pour l'interaction client : `GET /api/search?q=`,
`GET /api/products/[ref]/availability`, `POST /api/cart/verify`, `POST /api/orders`,
`POST /api/contact`, `POST /api/shares`.

```
POST /api/orders → limite de débit + contrôle d'Origin
  → Zod → SubmitOrder (prix recalculés, stock vérifié, prix figés, référence générée)
  → UnitOfWork → { reference, whatsAppMessage, whatsAppUrl }
  → le client ouvre WhatsApp SEULEMENT après la réponse
```

## Lectures de la vitrine

Server Components → cas d'usage de lecture (via la racine de composition) → props. Cache Next.js
par **tags** ; `revalidate` borné à la prochaine borne `startsAt` / `endsAt` de campagne quand un
prix en dépend. SEO, OG, JSON-LD par `generateMetadata`.

## Tâches planifiées

Adaptateurs de gauche (Route Handler protégé par `CRON_SECRET`, ou script) qui appellent un cas
d'usage, jamais Prisma directement. Liste : docs/commun/01 §7.

## Deux registres d'erreur

| Cas | Mécanisme | Transaction |
|---|---|---|
| Règle métier attendue (`InsufficientStock`, `MissingConsent`) | erreur métier typée → 409 / 422, message affichable | annulée |
| Situation anormale | exception → 500 générique ; détail dans les logs **pino** (sans données personnelles) | annulée |

Jamais de trace, de SQL ou de chemin renvoyé au client.

## Front-end

Composants = affichage ; la logique client (panier, appels d'API) est dans des hooks et contextes
testables ; aucun calcul de prix, de stock ou de droit côté client. Détails : skill `front-stack`.

## Checklist avant de valider

- [ ] Bonne couche, bon module ; `application/` sans `next` / `react` / `@prisma/client` ?
- [ ] Prisma seulement dans `adapters/out/`, mapping `toDomain` / `toPrisma` ?
- [ ] Aucun import de l'intérieur d'un autre module ; pas de relation Prisma inter-modules ?
- [ ] Écriture admin : session, permission, Zod, UnitOfWork, journal, `revalidateTag` ?
- [ ] Commande / contact enregistrés avant WhatsApp, référence identique ?
- [ ] Câblé dans `composition-root.ts` ?
- [ ] Se combine avec les skills `ddd` et `tdd`.
