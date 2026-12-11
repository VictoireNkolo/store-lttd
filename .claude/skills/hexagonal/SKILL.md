---
name: hexagonal
description: Architecture hexagonale (ports & adaptateurs) du projet CALCUL-COUTS, back-end Laravel et front-end React/Vite. À charger pour structurer un cas d'usage, ajouter une Action et sa route, câbler un module ou un nouvel état de calcul, ou décider où placer un fichier. Impose les couches Domain/Application/Infrastructure, la chaîne Action → CommandFactory → TransactionalCommandHandler → Response, et les trois niveaux d'enregistrement d'un module.
---

# Architecture hexagonale (CALCUL-COUTS)

> Réf : `doc/back/README.md`, `doc/front/README.md`, et `doc/back/<Module>.md` du contexte
> travaillé.

## Back-end — trois couches par sous-module

```
src/<Contexte>/<SousModule>/
├── Domain/          agrégat, Dtos/, Enums/, Events/, Exception/, SnapShots/, repository/ (ports)
├── Application/
│   ├── Command/<Sujet>/<UseCase>/   <UseCase>Command + <UseCase>Handler + <UseCase>Response
│   └── Query/<Sujet>/<UseCase>/     <UseCase>QueryHandler + Response (+ Print/ pour l'impression)
└── Infrastructure/
    ├── Http/Controllers/    Actions invokables — une classe = une route
    ├── Http/Requests/       FormRequests de validation
    ├── Factories/           construction des Commands depuis la Request
    ├── Repository/          Eloquent<X>Repository — implémentation des ports
    ├── Models/              Eloquent (dont les Stats<X>)
    ├── Observer/ Jobs/ ViewModels/
    ├── Provider/<X>ServiceProvider.php
    ├── routes/web.php
    └── database/{migrations,factories}/
```

Les noms de dossiers varient d'un module à l'autre (`repository`/`Repositories`,
`Repository`/`Repositories`, `Job`/`Jobs`, `Observer`/`Observers`, `Factory`/`Factories`) :
**reproduis la convention du module touché**.

**Sens des dépendances : `Infrastructure → Application → Domain`.**

## Le chemin d'une écriture — patron obligatoire

```
Route → Action invokable → CommandFactory → TransactionalCommandHandler(Handler) → Response → JSON
```

```php
class ConfigureACMParticipantAction
{
    public function __invoke(
        ConfigureACMParticipantHandler $handler,
        ConfigureACMParticipantRequest $request,
        ModuleLogger                   $logger,
        ChannelNotifier                $notifier,
        TransactionSession             $transactionSession,
    ): JsonResponse {
        $logger->changeAction(self::class);                                          // 1
        $command = ConfigureACMParticipantCommandFactory::fromRequest($request);     // 2
        $httpJson = ['status' => false, 'isConfigured' => false];                    // 3

        $response = (new TransactionalCommandHandler(                                // 4
            handler:  $handler,
            session:  $transactionSession,
            notifier: $notifier,
            logging:  $logger,
        ))->handle($command);

        $httpJson['message'] = $response->message;
        if ($response instanceof ConfigureACMParticipantResponse) {                  // 5
            $httpJson['status'] = true;
            $httpJson['isConfigured'] = $response->isConfigured;
        }
        return new JsonResponse($httpJson);
    }
}
```

1. `changeAction(self::class)` nomme l'Action dans les lignes de `log_messages`.
2. La Command est construite par une **CommandFactory**, pas assemblée dans l'Action.
3. Réponse initialisée **en échec** (`status: false`).
4. **Sans `TransactionalCommandHandler`, on perd transaction, journalisation et alerte
   Discord.** La Command y est journalisée **en JSON intégral** : aucun secret ne doit y
   transiter.
5. Succès seulement si la réponse est **du type attendu** : un échec transactionnel renvoie un
   `TransactionalResponse` générique.

> **Autorisation** : toute Action étend `BaseAction` et appelle
> `$this->authorize(<module>, <read|write|delete|print>)` en première instruction, le module
> venant de `App\ACL\Domain\ModuleCatalog` (table dans `doc/back/ACL.md`). Module absent du
> catalogue : signale-le plutôt que d'en inventer un. Voir skill `security`.

> Un échec transactionnel renvoie un `TransactionalResponse` (log `critical` + alerte Discord) :
> l'Action doit rester en `status: false` si la réponse n'est pas du type attendu.

## Les lectures

Elles ne passent **pas** par le décorateur : un `<UseCase>QueryHandler` dans `Application/Query/`
appelle un port `Read<X>Repository` implémenté en Eloquent. Les impressions (`Print…Action`,
`Download…ReportAction`, route `/print` ou `/export`) lisent les tables `stats_*` et renvoient du
**JSON** (`data`, `title`, `fileName`) mis en forme par un `…ViewModel` ; le PDF est composé côté
front. `action = CHECK` ne renvoie que `isEmpty`. Le SQL brut passe par `PdoConnection`
(`getPdo()` local, `getEpimExamPdo()` EPIM-EXAM). Voir skill `sql-query`.

## Le recalcul des statistiques — la moitié invisible d'une écriture

Une écriture qui change l'assiette d'un état doit recalculer ses `stats_*` :

- **voie cible** : l'agrégat racine publie un événement de domaine ; l'abonné du sous-module de
  `Statistics/<Phase>/<État>/` (enregistré dans le `boot()` de son provider) recalcule en SQL ;
- voie historique : un job `Update…Statistics…` dispatché par l'Action ou par un observer
  Eloquent (`#[ObservedBy]`) — encore la seule voie pour certains modules de `CorrectionPhase`
  (`NumericalReliever`, `MovedPracticalOne/Two`).

Ne crée pas une troisième voie, et ne double pas une voie existante. Détails :
`doc/back/Statistics.md`.

**Règle absolue : le handler n'injecte jamais `DomainEventPublisher`.** C'est l'agrégat racine
qui publie les événements de domaine, depuis ses méthodes métier. `AggregateRoot` résout
`DomainEventPublisher` via `app()` dans son constructeur — le handler n'a rien à y faire.
Si un handler publie un événement directement, il faut refactoriser : l'agrégat doit étendre
`AggregateRoot` et publier depuis ses méthodes métier. Le handler ne fait que déclencher la
mutation, puis persister l'agrégat — c'est l'agrégat qui décide qu'un événement s'est produit.
Voir skill `ddd` § Événements de domaine.

## Enregistrement d'un module — le piège principal

**Trois niveaux, tous obligatoires :**

1. Le sous-module a un `ServiceProvider` dans `Infrastructure/Provider/`.
2. Le **provider de contexte** (`<Contexte>/Config/…ServiceProvider.php` ou `<Contexte>/config/…`)
   l'enregistre.
3. `AppServiceProvider::registerModuleServiceProviders()` enregistre le provider de contexte.

**Un provider non enregistré rend le module totalement inerte** — pas de bindings, pas de routes,
pas de migrations, **aucune erreur au démarrage**. Même chose pour un sous-module de
`Statistics` : son abonné n'est jamais branché et les `stats_*` ne bougent plus.

```php
public function register(): void
{
    $this->registerRoutes();           // Route::group($this->routeConfig(), ...)
    $this->bindModuleRepositories();   // ports Domain → Eloquent*
    $this->loadMigrationsFrom(base_path('/src/<…>/Infrastructure/database/migrations'));
}
```

⚠️ **Casse** : `Config/` et `config/` coexistent (`PracticalPhase/config`, `Statistics/config`,
`WrittenPhase/ACM/config`…). Windows ne détecte pas l'erreur dans un `use`, le serveur Linux si.

**Nouveau dossier de commandes artisan → le déclarer dans `->withCommands([...])` de
`back-app/bootstrap/app.php`** : pas d'auto-découverte.

**Nouveau type d'état → un subscriber de `ReportHasBeenCreatedEvent`/`ReportHasBeenDeletedEvent`
dans le module** (patron dans `doc/back/Settings.md` ; `EveryReportNameHasItsStateSubscriberTest`
échoue sinon).

## Routage

`bootstrap/app.php` ne charge que `src/Bootstrap/Infrastructure/routes/web.php` : réinitialisation
de mot de passe, `GET /app/report/authenticate` (public) et le catch-all `/{any}` qui rend la SPA.
Les routes métier sont montées par chaque provider :

```php
return ['prefix' => 'app' . '/written-phase/supervision', 'middleware' => ['web', 'auth']];
```

Préfixe toujours `app/…`, middleware `['web', 'auth']` — sauf `Auth` (`['web']`). Authentification
**par session web** (cookie + CSRF). Un non-authentifié reçoit un **403 `"Unauthorized"`**
(middleware `Authenticate` surchargé), que le front intercepte.

## Deux registres d'erreur

| Cas | Mécanisme | Transaction |
|---|---|---|
| Règle métier attendue | `Response` portant le message (`isCreated: false`…) | validée |
| Situation anormale | Exception métier (`NotFound…Exception`, `ErrorOnSave…Exception`) | annulée |

## Front-end — une seule organisation, par phase

```
front-app/lib/<phase>/<feature>/
├── models/      entité, port Gateway (gateway/…gateway.ts), Commands
├── usecase/     un thunk par fichier (createAppAsyncThunk)
├── slice/       slice + sélecteurs
└── infra/       Gateway HTTP (étend HttpProvider), fake gateway, factories, routes d'API
front-app/ui/dashboard/<phase>/{grids,grid-state,grid-configuration-item}/   écrans
```

**DI sans conteneur** : chaque phase exporte depuis son `index.ts` un objet `…Http` de Gateways et
un type `…Dependencies`. Le type global est `store/dependencies/store-dependencies.ts`,
l'instance `appStore` dans `store/create-store.ts`. Ajouter une Gateway = type de la phase +
objet `…Http` de la phase + thunk ; un oubli donne `undefined` au runtime, pas une erreur de
build. Détails → skill `front-stack`.

## Checklist avant de valider

- [ ] Chaque fichier est-il dans la bonne couche, avec la convention de nommage du module ?
- [ ] Écriture décorée par `TransactionalCommandHandler`, Command construite par une Factory ?
- [ ] Réponse initialisée en échec, succès conditionné à l'`instanceof` ?
- [ ] Assiette d'état modifiée → recalcul `stats_*` déclenché par la voie du module ?
- [ ] Nouveau module → provider enregistré aux niveaux 2 **et** 3 ?
- [ ] Nouveau type d'état → `ReportNameEnum` + subscriber du module + `ReportRubricUnionBuilder` ?
- [ ] Nouveau dossier de commandes → `withCommands()` de `bootstrap/app.php` ?
- [ ] Autorisation traitée ou explicitement signalée absente ?
- [ ] Se combine avec les skills [ddd] et [tdd].
