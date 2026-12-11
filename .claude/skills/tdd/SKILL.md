---
name: tdd
description: "Flow TDD et stratégie de tests de LTDD-STORE. À charger avant d'écrire tout code applicatif (back ou front) et avant d'écrire ou modifier des tests. Impose : test d'abord ; unitaires sur les services applicatifs avec doubles en mémoire (jamais de mock) ; intégration sur les adaptateurs de droite contre une vraie base ; E2E sur les adaptateurs de gauche à 390 px et 1440 px ; chaque critère [FO-x.y] / [BO-x.y] couvert par un test."
---

# TDD : développement piloté par les tests (LTDD-STORE)

> Cycle **Red → Green → Refactor** : le test qui échoue s'écrit **avant** le code de production.
> Outils (docs/commun/01 §1) : **Vitest** (unitaires et intégration) et **Playwright** (E2E),
> lancés par `pnpm test`, `pnpm test:integration` et `pnpm test:e2e`. Ils ne sont pas encore
> détaillés dans `stack/` : signale-le si un autre outil devient nécessaire.

## Critères d'acceptation = tests

Chaque spec de `docs/front-office/` et `docs/back-office/` se termine par des critères numérotés
`[FO-x.y]` / `[BO-x.y]`. **Chacun doit être couvert par au moins un test**, qui cite son numéro
dans son nom :

```ts
it("[FO-06.3] saves the order before returning the WhatsApp message", ...)
```

Les recettes complètes sont `docs/front-office/09-criteres-acceptation.md` et
`docs/back-office/11-criteres-acceptation.md`.

## Trois niveaux

### 1. Unitaires : services applicatifs (couche application)

- Isolation complète : **doubles en mémoire** des ports (`InMemoryProductRepository`,
  `FixedClock`), **jamais de mock** de bibliothèque, aucune I/O.
- **Créer un port sans son double en mémoire rend le cas d'usage intestable** : crée les deux.
- Builders de test pour les entités riches (`aProduct().withVariant(...).build()`).
- Cibles prioritaires (règles de docs/commun/02 §6) :
  - `ComputeDisplayPrice` : chaque `discountType`, priorité, égalité → prix le plus bas,
    exclusions, bornes `startsAt` / `endsAt` (fuseau `Africa/Douala`), arrondi à 100 FCFA ;
  - statut de campagne, `isNew`, disponibilité (`soldOut`, `lowStock`, `comingSoon`) ;
  - `SubmitOrder` : prix recalculés et figés, stock vérifié, référence
    `{prefix}-{YYMMDD}-{NNNN}`, message WhatsApp exact ;
  - `ConfirmOrder` / `ReserveStock` : refus `InsufficientStock` ;
  - `can(user, key, level)` : **les 24 clés × 4 rôles** ;
  - consentement des ambassadeurs, champs obligatoires des récompenses, slugs et redirections ;
  - formatage du prix `12 000 FCFA`.

### 2. Intégration : adaptateurs de droite

Repositories Prisma (mapping `toDomain` / `toPrisma`), `UnitOfWork`, compteur de référence,
décrément de stock concurrent, recherche `unaccent` / `pg_trgm`, stockage de médias (disque
local) : **contre une vraie base PostgreSQL de test** (jamais un stub de Prisma). La base est
`DATABASE_URL_TEST` (refusée si elle est égale à `DATABASE_URL`) ; `tests/integration/global-setup.ts`
y applique les migrations (`prisma migrate deploy`) et **chaque test nettoie ses tables** dans un
`beforeEach`. Ne lance pas `prisma migrate reset` toi-même : Prisma l'interdit à un agent sans
accord explicite de Victoire. Route Handlers
et Server Actions testés avec leurs permissions réelles : un accès se prouve par un 200, un refus par un **403**
(ou 401 sans session), pas par « différent de 403 ».

### 3. E2E : adaptateurs de gauche

Parcours navigateur complets, **à 390 px et à 1440 px**, sans défilement horizontal :
Store → modale → panier → transmission WhatsApp (commande enregistrée, référence identique),
contact, connexion admin, matrice des droits par URL directe, publication qui invalide la vitrine,
`prefers-reduced-motion`, navigation clavier. L'ouverture de WhatsApp est interceptée, jamais
réellement envoyée.

## Front

La logique client (reducers et hooks des contextes `CartContext`, `ModalContext`…, appels
d'API, formatage) se teste avec une **fausse implémentation** injectée, aucun appel réseau. Les
schémas Zod partagés se testent une fois, côté serveur. Les composants de présentation pure n'ont pas besoin de test
unitaire ; leur comportement est couvert en E2E.

## Lucidité sur la mesure

- Ne conclus jamais à une suite verte sans regarder **le nombre de tests exécutés**.
- Un E2E vert ne prouve pas une règle métier : elle se prouve en unitaire.
- Un test qui n'a pas pu tourner (base absente, dépendances manquantes) : **dis-le**, ne le
  présente pas comme passé.
- Données de test : jamais le compte de démonstration de la maquette.

## Checklist avant de valider

- [ ] Le test a-t-il été écrit **avant** le code ?
- [ ] Chaque critère `[FO-x.y]` / `[BO-x.y]` touché est-il couvert et cité ?
- [ ] Unitaire = doubles en mémoire, aucun mock, aucune I/O ; nouveau port → son double ?
- [ ] Adaptateur de droite testé contre une vraie base ?
- [ ] Parcours vérifié à 390 px et 1440 px ?
- [ ] Commande exacte et nombre de tests exécutés rapportés ?
