---
name: sql-query
description: Accès aux données et performance sur LTDD-STORE avec Prisma 6 (schéma multi-fichiers) et PostgreSQL 16 (unaccent, pg_trgm). À charger avant d'écrire un modèle Prisma, une migration, un repository, une lecture de liste (Store filtré, recherche, listes de l'admin), une écriture transactionnelle (commande, stock) via UnitOfWork, le seed, ou un index. Couvre nommage anglais, suppression logique, mapping toDomain/toPrisma, requêtes paramétrées, pagination, N+1, cache par tags.
---

# Accès aux données et performance (LTDD-STORE)

> Réf : `stack/backend.md` §3 (fait foi), `docs/commun/02-modele-de-donnees.md` (entités et
> champs : **font foi**), `docs/commun/01-architecture-technique.md` §6 (cache) et §7 (tâches).

## Prisma et schéma

- **Prisma 6**, schéma découpé : `prisma/schema/base.prisma` (générateur, datasource) + **un
  fichier par module** (`catalog.prisma`, `orders.prisma`…).
- Modèles et champs **en anglais**, noms de `docs/commun/02` (modèles `PascalCase`, champs
  `camelCase`).
- **Pas de relation Prisma entre modèles de deux modules** : identifiants scalaires seulement.
- Montants en `Int` (FCFA, sans décimales) ; dates `DateTime` UTC, affichées en `Africa/Douala`.
- Tables administrables : `createdAt`, `updatedAt`, `createdBy`, `updatedBy`, et `deletedAt` si
  elles passent par la corbeille ; `[seo]` : `seoTitle`, `seoDescription`, `seoImageId`.
- **Le prix affiché n'est jamais une colonne.**
- Contraintes en base : unicité (`ref`, `sku`, slugs par périmètre, `(productId, colorId, size)`,
  `Order.reference`), `stock >= 0`.
- Migrations versionnées (`prisma migrate`), jamais modifiées après fusion. Index (recherche,
  slugs uniques, statut + date) et extensions **`unaccent`** et **`pg_trgm`** dans les migrations
  SQL.

## Repositories (adaptateurs de droite)

- Un **seul** `PrismaClient` (singleton `src/shared/persistence`), injecté par la racine de
  composition.
- Mapping **explicite** `toDomain` / `toPrisma` : aucun type Prisma ne sort de l'adaptateur.
- Ils acceptent un **client transactionnel** fourni par `UnitOfWork`.

## Lectures

- **Suppression logique** : filtre `deletedAt: null` (sauf corbeille) ; la vitrine ne lit que
  `status = published` et respecte les dates de publication / masquage.
- **Projection minimale** (`select`), pas d'objet complet pour une liste.
- **Pas de N+1** : `include` / `select` imbriqués ou `in: [...]` en lot pour variantes, couleurs,
  médias d'une liste de produits ; aucune requête dans une boucle.
- **Pagination réelle** (Store « Voir plus », listes admin) : `take` / `skip` ou curseur, `count`
  en base.
- Filtres du Store (`public`, `article`, `serie`, `taille`, `couleur`, `prix`, `stock`, `promo`,
  `tri`, `q`) validés par Zod ; tri par **liste blanche**. Le filtre et le tri par prix portent
  sur le prix **affiché**, calculé via le port de `campaigns`, jamais stocké.
- **Recherche** (`/api/search`) : `unaccent` + `pg_trgm`, requête paramétrée.
- `$queryRaw` uniquement en template tagué (paramètres liés) ; **jamais** `$queryRawUnsafe` avec
  une entrée utilisateur.
- Index sur toute colonne filtrée ou jointe (`slug`, `status`, `deletedAt`, identifiants,
  `startsAt` / `endsAt`, `Order.status` + `createdAt`), justifiés par `EXPLAIN`.

## Écritures

- **`UnitOfWork.run()`** (`prisma.$transaction`) par cas d'usage.
- Transmission : lignes + référence `{prefix}-{YYMMDD}-{NNNN}` (compteur par jour **sans
  doublon** sous concurrence : ligne de compteur verrouillée ou upsert atomique, testé).
- Confirmation : décrément **atomique** et conditionnel (`updateMany` avec `stock >= quantity`,
  vérification du nombre de lignes modifiées) → `InsufficientStock` sinon.
- Changement de slug → `Redirect` dans la même transaction.
- **Pas d'I/O externe dans une transaction** (SMTP, S3, réseaux sociaux).
- Écritures en masse (seed, purges) par lots (`createMany`, `deleteMany` bornés).

## Cache

Pages vitrine en cache par **tags** (`products`, `categories`, `home`, `menus`, `settings`…),
`revalidateTag` après chaque écriture admin ; expiration à la prochaine borne de campagne quand un
prix en dépend.

## Seed

`prisma/seed/`, un seeder par module, idempotent (upsert), lit `maquette/data/*.json` et traduit
les clés françaises vers les identifiants anglais ; images de `maquette/assets/images/` et logos
de `graphic_charter/01_Logos/` importés dans la médiathèque. `demo-admin.json` : développement
uniquement. Le premier Super administrateur : **commande `admin:create`**, jamais le seed.

## Anti-patterns à refuser

- Type Prisma qui sort d'un adaptateur ; `@prisma/client` importé hors `adapters/out/`.
- Relation Prisma entre deux modules ; lecture des tables d'un autre module.
- Prix remisé stocké ; filtre prix sur `basePrice` alors que la vitrine affiche le prix remisé.
- `$queryRawUnsafe` avec une entrée ; tri libre venu du client.
- Lecture qui oublie `deletedAt` ou `status` ; liste non paginée ; requête dans une boucle.
- Décrément de stock lecture-puis-écriture sans condition.

## Checklist avant de valider

- [ ] Modèle dans le fichier `.prisma` de son module, noms conformes à commun/02 ?
- [ ] Mapping `toDomain` / `toPrisma`, aucune relation inter-modules ?
- [ ] `deletedAt` / `status` filtrés, `select` minimal, pagination, pas de N+1 ?
- [ ] UnitOfWork, stock décrémenté atomiquement, référence sans doublon ?
- [ ] Index et extensions en migration ; `revalidateTag` des bons tags ?
- [ ] Test d'intégration contre une vraie base PostgreSQL ?
