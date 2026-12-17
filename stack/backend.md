# Stack Backend

## 1. Pile

| Rôle | Choix | Remarques |
|---|---|---|
| Langage | **TypeScript** 5.x, `strict: true`, `noUncheckedIndexedAccess` | Aucun `any` sans commentaire justifié |
| Exécution | **Node.js 22 LTS** | Runtime Node pour toutes les routes (pas d'Edge : Prisma, Argon2 et sharp en ont besoin) |
| Framework (infra) | **Next.js 15**, App Router | Server Components, Server Actions, Route Handlers, cache par tags |
| Base de données | **PostgreSQL 19** (décision du 12 déc. 2026, développement et production) | Extensions `unaccent` et `pg_trgm` pour la recherche |
| ORM (infra) | **Prisma 6**, schéma multi-fichiers (`prisma/schema/`) | Utilisé **uniquement dans les adaptateurs de droite** |
| Validation | **Zod** | Schémas d'entrée |
| Mots de passe | **Argon2id** (`@node-rs/argon2`) | Pas de double authentification (décision du 1er déc. 2026) |
| Images | **sharp** | WebP 480, 768, 1200, 1920 px ; OG 1200 × 630 ; point focal |
| Stockage des fichiers | **Disque du serveur** (`STORAGE_LOCAL_DIR`), en développement et en production ; pas de S3 (décision du 12 déc. 2026 : pas de frais de stockage externe) | Derrière un port `Storage` ; le dossier doit être persistant et inclus dans les sauvegardes. Les documents privés (consentements signés des ambassadeurs, décision du 16 déc. 2026) vont dans un second dossier, **`STORAGE_PRIVATE_DIR`**, hors du dossier servi, jamais exposé publiquement (chemin absolu en production, distinct de `STORAGE_LOCAL_DIR`), sauvegardé à part |
| E-mails | **Nodemailer** (SMTP) ; **Mailpit** en développement | Derrière un port `Mailer` |
| Texte riche | **Tiptap** (JSON) assaini côté serveur, rendu HTML contrôlé | — |
| Journalisation technique | **pino** | Distincte du journal métier (module `audit`) |

Les services applicatifs sont du **TypeScript pur** : ils n'importent ni `next`, ni `react`, ni `@prisma/client`.

## 2. Anatomie d'un module côté serveur

Le mapping entre le modèle Prisma et l'entité du domaine est **explicite** (`toPrisma`, `toDomain`) : le service ne manipule jamais un type généré par Prisma.

## 3. Prisma

- Schéma découpé : `prisma/schema/base.prisma` (générateur, datasource) puis un fichier par module (`catalog.prisma`, `orders.prisma`…). Le modèle de données de référence est `docs/commun/02-modele-de-donnees.md`.
- **Pas de relation Prisma entre modèles de deux modules** : identifiants scalaires seulement (skill `hexagonal`).
- Montants en **entiers** (FCFA, pas de décimales) : type `Int`. Dates en `DateTime` UTC ; affichage en `Africa/Douala`.
- Toutes les tables administrables ont `createdAt`, `updatedAt`, `createdBy`, `updatedBy`, et `deletedAt` si elles passent par la corbeille.
- Migrations versionnées (`prisma migrate`). Les index (recherche, slugs uniques, statut + date) et les extensions (`unaccent`, `pg_trgm`) sont dans les migrations SQL.
- Un **seul** `PrismaClient` (singleton dans `shared/persistence`), injecté dans les adaptateurs.
- **Transactions** : port `UnitOfWork` (`run(fn)`), implémenté avec `prisma.$transaction`. Les repositories acceptent un client transactionnel. Utilisé pour la confirmation des commandes avec la sortie de stock, la réorganisation des listes et les publications en lot.


