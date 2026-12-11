---
name: tdd
description: "Flow TDD et organisation des tests de CALCUL-COUTS (back Laravel/PHPUnit, front React/Vitest). À charger avant d'écrire tout code applicatif (back ou front) et avant d'écrire/modifier des tests. Impose : test d'abord, doubles en mémoire (jamais de mock) en unitaire, vraie base MySQL en E2E/Feature, et lecture lucide de ce que la suite ne prouve pas."
---

# TDD — Développement piloté par les tests (CALCUL-COUTS)

> Réf : `doc/back/README.md` § Tests, `doc/front/README.md` § Tests. Cycle **Red → Green →
> Refactor** : le test qui échoue s'écrit avant le code de production.

## État réel du projet — à connaître avant de juger une couverture

Back : ~640 fichiers `*Test.php`, **1 017 tests** collectés par `phpunit.local.xml`. Répartition
inégale : `WrittenPhase` (259 fichiers), `PreparatoryPhase` (118), `Settings` (113) ;
**`Statistics` : 0**, `PreparatoryPhase/Functioning` : 0, `DeliberationPhase` : 8.

Front : **12 fichiers de test** pour ~4 600 fichiers.

**Aucune vérification n'est jouée en CI** : `develop.yml` et `main.yml` déploient sur push.

⚠️ **Pièges de mesure, à connaître avant de conclure :**

1. 🔴 **En `testing`, les abonnés de `Statistics` sont remplacés par `SpyDomainEventSubscriber`** :
   un E2E vert ne prouve rien sur le recalcul des `stats_*`, ni donc sur un montant imprimé.
   `authorize()` n'a pas de court-circuit `testing` : l'acteur d'un E2E se crée avec
   `createUserWithRole($key, null, $moduleAccess)`, `createAdminUser()` (rôle `admin` complet) ou
   `createSuperAdminUser()` (`src/tests/TestCase.php`). Le groupe `slow` (test de migration ACL)
   est exclu par défaut : `--group slow` à la main avant de déployer.
2. 🔴 **La base de test `test-calcul-couts` doit exister** sur `127.0.0.1` (root, sans mot de
   passe, cf. `phpunit.local.xml`). Elle n'existe pas forcément sur le poste : sans elle, tout
   test `RefreshDatabase` échoue à la connexion — ce n'est pas ta régression. Création :
   ``mysql -uroot -e "CREATE DATABASE IF NOT EXISTS `test-calcul-couts`"``.
3. 🔴 **Front : `store/__test__/creste-test-store.ts` importe
   `lib/grid-state/operation-one/…`, qui n'existe plus.** Tout test qui passe par
   `createTestStore` échoue à l'import. Et `node_modules` peut être absent (`npm install` d'abord,
   sans lockfile versionné).

**Cet état n'est pas un précédent** : toute logique nouvelle reste soumise au test écrit en
premier, même si le fichier voisin n'en a aucun.

## L'organisation des tests (back)

```
src/<Contexte>/<SousModule>/Tests/
├── Unit/ ou Units/        Handlers et domaine, isolés — doubles InMemory<Port>
├── Feature/ ou Features/  repositories et SQL contre la vraie base
└── E2E/                   requête HTTP complète (actingAs + postJson/getJson)
```

Les deux orthographes coexistent : suis celle du module.

### 1. Unit — isolation complète, doubles en mémoire (jamais de mock)

- Convention : `InMemory<NomDuPort>` (209 existent déjà), dans le `Tests/Unit(s)/` du module.
- **Créer un port sans son double en mémoire rend le Handler intestable** — crée les deux.
- Pour une entité à beaucoup de champs : un builder fluide `<Domaine>SUT::asSUT()->with…()->build()`
  (ex. `SupervisionSUT`) plutôt qu'un `setUp()` de cinquante lignes.
- `DomainEventPublisher` : injecte-le et vérifie l'événement publié avec un abonné espion — c'est
  la seule preuve unitaire que le recalcul sera déclenché.

### 2. Feature — vraie base

Repositories Eloquent et surtout **SQL brut** (`Sql…Repository` de `Statistics`, requêtes
construites avec `WhereFilter`) : jamais via un stub de PDO. **Le recalcul d'un `stats_*` se
teste ici**, en appelant le handler `UpdateStats…` contre une base remplie par les factories, puis
en lisant la table.

### 3. E2E — parcours HTTP complet

`RefreshDatabase` + `User::factory()` + `actingAs()`. Réserve-le aux chaînes complètes : création
d'un `Report` (et de ses entités par les subscribers de `Report`), configuration d'une grille, impression.

## Exécution des tests back

```bash
cd back-app
php vendor/bin/phpunit -c phpunit.local.xml                         # toute la suite
php vendor/bin/phpunit -c phpunit.local.xml --filter Supervision    # ciblé
php vendor/bin/phpunit -c phpunit.local.xml src/WrittenPhase/Supervision
```

Ne conclus jamais à une suite verte sans regarder **le nombre de tests exécutés**.

## Front — Vitest, mêmes principes

La **logique** (thunk / slice / sélecteur / listener) se teste avec une **fake gateway** injectée
(convention du dépôt : `infra/fake-gateway(s)/fake-…-gateway.ts`, ex. `FakeSessionGatewayHttp`),
jamais un mock, aucun appel réseau.

```ts
const store = createTestStore({ sessionGateway: new FakeSessionGatewayHttp() }, preloadedState);
await store.dispatch(GetAllSessions());
expect(selectAllSessions(store.getState())).toEqual(expected);
```

- États préchargés : `store/builder/state-builder.ts` (`stateBuilderProvider`).
- Style given / when / then (`givenWhenUserIsLogged`, `whenRetrieveSession`,
  `thenSessionsStateShouldUpdate`) : suis-le.
- `nock` est disponible pour simuler l'API quand une fake gateway ne suffit pas.
- Projets Vitest (`vitest.workspace.ts`) : `unit` (`lib/**/*.spec.ts|test.ts`, env node),
  `jsdom-ui` (`ui/**/*.test.tsx`), `e2e` (`__e2e__/**`).

```bash
npm run test:unit   # unit + jsdom-ui
npm run teste2e     # e2e
```

⚠️ **Le typage n'est jamais vérifié** (`tsconfig.json` vise `resources/js/**`, inexistant ;
`build` = `vite build`) et **il n'y a pas de script lint**. Le test est le seul filet côté front.

## Ce qu'il faut tester en priorité (par risque décroissant)

1. **Recalcul des `stats_*`** (Feature, vraie base) — c'est ce qui finit imprimé et payé, et
   `Statistics` n'a aucun test.
2. **Handlers d'écriture** (Unit, doubles en mémoire) + **événement publié**.
3. **Arrondis** (`RoundAmountToTheThousandthActionTrait`, `roundToTheNearestThousandth`) et
   montants en lettres — une erreur change un paiement.
4. **Cas d'usage front** (thunk + slice) — la couche la moins couverte.

## Checklist avant de valider

- [ ] Le test a-t-il été écrit **avant** le code ?
- [ ] Unitaire = double en mémoire (aucun mock, aucune I/O) ; nouveau port → son `InMemory…` ?
- [ ] Événement de recalcul vérifié en unitaire ; recalcul `stats_*` vérifié en Feature ?
- [ ] SQL brut testé contre la vraie base `test-calcul-couts` ?
- [ ] Nombre de tests exécutés vérifié, pas seulement la couleur ?
- [ ] Front : logique couverte via `createTestStore` + fake gateway ?
- [ ] Se combine avec les skills [ddd] et [hexagonal].
