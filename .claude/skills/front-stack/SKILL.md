---
name: front-stack
description: Idiomes du front-end CALCUL-COUTS (React 18 + TypeScript + Vite + Redux Toolkit, SPA React Router 6 servie par Laravel). À charger avant d'écrire ou modifier du code dans front-app/ — organisation lib/<phase>/<feature>, correspondance des noms front/back, Gateway/DI par extraArgument, thunks, HttpProvider/CSRF, persistance du store en localStorage, routing et gardes, formulaires (react-hook-form + Zod), impressions pdfmake. Complète la partie front du skill hexagonal.
---

# Front-stack — React 18 + Vite + Redux Toolkit (CALCUL-COUTS)

> Réf : `doc/front/README.md` et `doc/front/<module>.md`. Le front est piloté depuis la **racine
> du monorepo** (`package.json`, `vite.config.ts`, `tailwind.config.js`, `tsconfig.json`,
> `vitest.workspace.ts`). Alias `@/*` → `front-app/*`.

## Organisation — une seule génération, découpée par phase

```
front-app/
├── lib/<phase>/<feature>/      models/ (entité + port gateway) · usecase/ · slice/ · infra/
├── ui/dashboard/<phase>/       grids/ (liste des états) · grid-state/ (un écran par état, print/)
│                               · grid-configuration-item/
├── ui/generics/  ui/layouts/   design system maison, DashboardLayout
├── routes/                     Router.tsx, AccessRoute.tsx, routes.ts, dashboard/<phase>/, print/
├── store/                      create-store.ts, root-reducer/, dependencies/, create-app-thunk.ts
└── shared/                     gateways/HttpProvider.ts, exceptions/, helpers/, lib/pdfMake/, lib/toast/
```

Phases côté `lib/` : `administration/settings`, `grid-state` (**phase préparatoire**, plus
`correction` et `secretariat`), `writting-phase`, `practical-phase`, `correction-phase`,
`deliberation-phase`, `auth`.

🔴 **Les noms ne correspondent pas au back** (`supervisory-indemnities` = `Supervision`,
`conveyor-*` = `Convoyage*`, `project-manager-grid` = `MissionManager`, `pedagogic-inspector-grid`
= `IpnPermanence`…) et la configuration d'un état vit souvent dans
`lib/administration/settings/report/configurations/`. Cherche par l'**URL d'API**, et consulte la
table `doc/front/README.md` § Correspondance.

Le nommage des sous-dossiers varie (`infra`/`infrastructure`, `models`/`model`, `slice`/`slices`,
`usecase`/`usecases`/`use-case`, `usescases` dans `auth`) : suis la convention **de la feature**.

## Injection de dépendances — sans conteneur IoC

| Fichier | Rôle |
|---|---|
| `lib/<phase>/index.ts` | exporte `…Http` (objet de Gateways), `…Dependencies` (type), le reducer |
| `store/dependencies/store-dependencies.ts` | `StoreDependencies` = intersection des types de phase + `authGatewayHttp` |
| `store/create-store.ts` | `appStore = createStore({ authGatewayHttp, ...gridGatewayHttp, ...writingPhaseHttp, ... })` |
| `store/create-app-thunk.ts` | `createAppAsyncThunk` typé sur `RootState`, `AppDispatch`, `StoreDependencies` |
| `store/__test__/creste-test-store.ts` | `createTestStore` avec fake gateways |

```ts
export const GetAllAcmAsync = createAppAsyncThunk(
  "acm/get-all",
  async (command: GetAllAcmCommand, { extra: { acmGatewayHttp }, rejectWithValue }) => {
    try {
      return await acmGatewayHttp.getAll(command);
    } catch (e) {
      return rejectWithValue("Impossible de récupérer les ACM");
    }
  }
);
```

🔴 **Ajouter une Gateway = trois endroits** : le type `…Dependencies` de la phase, l'objet `…Http`
de la phase, et le thunk. Un oubli donne `undefined` au runtime, pas une erreur de build. Les
objets étant fusionnés par *spread*, **deux phases qui exportent la même clé s'écrasent** :
choisis une clé unique. Pense aussi à la fake gateway de `createTestStore`.

**Interdit** : importer une Gateway HTTP concrète dans un slice ou un composant.

## État Redux

- `rootReducer` dans **`store/root-reducer/root-reducer.ts`** ; `gridRootReducer` y est étalé à
  plat.
- 🔴 **Tout l'état est persisté** par `redux-persist` dans **`localStorage`**
  (`redux-persist/lib/storage`), clé `root`, sans whitelist ni migration. Conséquences : quota
  ~5 Mo (le préchargement au login le menace, PERF-07), aucune donnée sensible dans le store,
  renommer une clé de reducer casse la persistance des utilisateurs existants.
- `handleCleanStoreAndNavigateToLogin()` vide `localStorage` et purge le persistor.
- `logActionsMiddleware` garde toutes les actions en mémoire et `devTools: true` : ne t'en sers
  pas en production, ne les étends pas.
- Sélecteurs dans le fichier `…-selectors.ts` / du slice, mémoïsés (`createSelector`) dès qu'ils
  dérivent.

## Couche HTTP — `HttpProvider` (session Laravel)

`shared/gateways/HttpProvider.ts` : classe abstraite dont héritent les Gateways HTTP, sur `fetch`.
Méthodes `get` (avec `AbortSignal`), `post`, `postFile`, `download`, `getWithResult`,
`postWithResult`.

- **CSRF** lu dans `<meta name="csrf-token">` à chaque appel ; pas de jeton porteur.
- 403 ou corps `"Unauthorized"` → retour au login ; 419 / 502 → `window.location.reload()` ;
  500 → `InternalServerException` ; réseau → `InternetErrorException`.
- URL d'API : `BASE_URL` (`shared/gateways/base.apiRoutes.ts` = `VITE_API_BASE_URL + "/app"`) +
  le fichier de routes d'API de la feature (`infra/route-api/route-api.ts`, `…api-routes.ts`,
  `…ApiRoutes.ts` selon la feature ; `auth.apiRoutes.ts` pour l'auth). Jamais d'URL en dur dans
  un composant.
- Recherches / filtres : passe un `AbortSignal` à `get`.

## Routing — React Router 6

`routes/Router.tsx` : routes d'auth, `/` → `DashboardLayout` avec les routes de phase
(`routes/dashboard/<phase>/`, chemins `phase-preparatoire`, `phase-ecrite`, `phase-pratique`,
`phase-correction`, `phase-deliberation`, `administration/settings`), routes d'impression
(`routes/print/grid/…`) **hors layout**. Constantes dans `routes/routes.ts`.

🔴 `AccessRoute` reçoit un **booléen** (`manageAccess.checkAccessAndReadAllOption(...)` ou
`true`) : c'est une garde d'**affichage**, pas de sécurité — le back ne vérifie presque aucune
permission.

## Formulaires

**React Hook Form + Zod** (`@hookform/resolvers`). Messages de validation en français. La
validation front ne dispense jamais d'un `FormRequest` côté back.

## Impressions — l'aboutissement de chaque état

Le back renvoie le JSON de l'état ; le front compose le PDF avec **pdfmake**
(`shared/lib/pdfMake/`, vues `…PDFMakerView` / `pdf-make/` dans
`ui/dashboard/<phase>/grid-state/print/<état>/`). Les montants en lettres viennent du back.
Respecte la mise en page de l'état voisin : ce sont des pièces de paiement officielles de l'OBC.
Exports Excel : `xlsx`. `vite-plugin-comlink` est configuré mais **aucun Web Worker n'existe** :
n'en introduis un que sur un besoin mesuré.

## UI

Tailwind CSS 3, Headless UI, Framer Motion, Heroicons, Lucide ; `react-window` pour les longues
listes. **`ui/generics/`** (`forms/`, `components/`, `icons/`, `loader/`, `alertes/`) : cherche ici
avant de créer un composant. Notifications : `react-toastify` + système maison
(`shared/lib/toast/ToastContext`, `Notify`) — suis celui du module, n'en ajoute pas un troisième.

## Ce qui ne te rattrapera pas

- 🔴 `tsconfig.json` vise `resources/js/**/*` (inexistant) et `npm run build` = `vite build` :
  **aucune erreur de type ne fait échouer un build**.
- 🔴 **Pas de script `lint`** ; `.eslintrc.cjs` désactive `no-explicit-any`.
- 🔴 Aucune vérification en CI.
- 🔴 `createTestStore` importe un module disparu (`lib/grid-state/operation-one`) : répare
  l'import avant de t'appuyer sur la suite.

## Commandes

```bash
npm install          # node_modules peut manquer ; aucun lockfile versionné
npm run dev          # Vite + HMR
npm run build        # vite build → back-app/public
npm run test:unit    # Vitest : unit + jsdom-ui
npm run teste2e      # Vitest : e2e
npx tsc --noEmit -p tsconfig.json   # ne vérifie rien tant que "include" n'est pas corrigé
npx eslint front-app                # lint manuel
```

## Checklist avant de valider

- [ ] Bonne phase, bonne feature, convention de nommage de la feature respectée ?
- [ ] Nouvelle Gateway → type de phase **et** objet `…Http` **et** thunk **et** fake gateway ?
- [ ] Clé de Gateway unique entre phases ; aucune Gateway concrète dans un slice ou un composant ?
- [ ] Thunk via `createAppAsyncThunk`, erreurs via `rejectWithValue`, message en français ?
- [ ] Aucune URL en dur ; recherche annulable par `AbortSignal` ?
- [ ] Aucune donnée sensible ou volumineuse ajoutée au store persisté ?
- [ ] `ui/generics/` consulté ; impression conforme à l'état voisin ?
- [ ] Logique couverte par un test Vitest écrit avant le code ?
