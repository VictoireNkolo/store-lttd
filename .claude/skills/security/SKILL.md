---
name: security
description: Invariants de sécurité de CALCUL-COUTS — autorisation (par module ; cloisonnement par périmètre de données appliqué à la gestion des comptes, à ACM et à la validation en masse des secrétariats seulement), injection SQL (WhereFilter et SQL interpolé), actions destructrices exposées en HTTP, escalade de privilège, secrets journalisés ou versionnés, intégrité des montants imprimés. À charger avant d'écrire ou relire du code touchant une Action, une route, l'autorisation, un compte utilisateur, une requête SQL, un import, une journalisation ou une impression d'état. Complète ddd/hexagonal côté robustesse, pas architecture.
---

# Sécurité — invariants CALCUL-COUTS

> Réf : `workflow/audit/audit-securite-2026-10.md` (SEC-01 à SEC-20), `doc/back/README.md`
> § Autorisation, `doc/back/User.md`, `doc/back/Settings.md`. Règle d'or : **ne jamais faire
> confiance à une entrée externe ni à un identifiant fourni par le client**.
>
> ⚠️ Les faiblesses listées ici sont **connues et non corrigées** à la date de l'audit. Ne les
> considère jamais résolues sans avoir lu le code réel, et ne les aggrave pas.

## Autorisation — l'état réel

1. `BaseAction::authorize($module, $permission)` lit le `module_access` du rôle de l'utilisateur
   (un seul rôle, résolu par `ReadRoleRepository::byUserId`). Toute Action l'appelle en première
   instruction, hors liste blanche de 11 (dont « Mon profil », qui ne porte que sur son propre compte) ; `EveryActionAuthorizesTest` échoue sinon. Un
   `FormRequest` invalide répond 422 avant le 403.
2. Modules : `App\ACL\Domain\ModuleCatalog` (table dans `doc/back/ACL.md`), actions `read`,
   `write`, `delete`, `print`. Seul `super-admin` passe tout ; `admin` est un rôle ordinaire.
   Compte suspendu → 403 `ACCOUNT_SUSPENDED` ; changement de mot de passe exigé → 403
   `PASSWORD_CHANGE_REQUIRED`.
3. Octroi, gestion et attribution de rôle : **inclusion stricte** (`AccessGrantPolicy`) — on ne
   donne, gère ou attribue qu'un rôle strictement moins puissant que le sien.
4. **Pour une Action neuve** : étends `BaseAction`, appelle `authorize()` en **première
   instruction** avec le module du catalogue ; module absent → **signale**, n'en invente pas.
5. **Cloisonnement par objet : périmètre de données, gestion des comptes, ACM et validation en masse des secrétariats seulement pour l'instant.** Chaque compte non
   exempté (`SystemRoleKey::DATA_ACCESS_EXEMPT` = `super-admin`, `admin`, `directeur`) a des examens et des
   régions ; `BaseAction` expose `authorizeExam…`, `allowedExamGroups()`, `allowedRegionCodes()` ; un Handler refuse par
   `DataAccessDeniedException` (403 `DATA_ACCESS_DENIED`). Il n'est appliqué qu'à la gestion des comptes (`User`), à `WrittenPhase/ACM/Participant` et à `secretariat-split/validate-defaults` (à l'examen, sans région) : toute
   autre route `/{reportId}`, `/{sessionId}`, `/{…Id}` répond encore pour n'importe quel identifiant (IDOR),
   ne prétends pas la protéger. Gabarit (écriture sur identifiant dérivé : charger l'objet existant et
   vérifier groupe et région avant d'écrire) → `doc/back/ACL.md`.
6. Les E2E jouent les permissions réelles : acteur créé par `createUserWithRole($key, null,
   $moduleAccess)`, `createAdminUser()` (rôle `admin` complet) ou `createSuperAdminUser()`
   (`src/tests/TestCase.php`). Un refus se prouve par un 403, un accès par
   `assertOk()` — pas par « différent de 403 ».

## Comptes et authentification

- **Escalade de privilège** (SEC-03) : un compte qui édite le sien ne change jamais rôle,
  statuts ni parent ; changer son e-mail exige le mot de passe actuel. Sur le compte d'un autre :
  inclusion stricte et critère unique `VisibleUsers` (super-admin invisible). Toute nouvelle voie
  de modification d'un compte doit respecter ces règles.
- **Mots de passe** : initial et réinitialisé aléatoires (port `InitialPasswordGenerator`),
  renvoyés une seule fois (`no-store`), jamais dans une Command ni un journal ;
  `must_change_password` levé. Règle unique `PasswordPolicy`.
- Login : 5 tentatives, session régénérée, compte suspendu refusé (`User::isActiveAccount()`,
  middleware `LogoutInactiveAccount`) ; `forgot-password` à réponse uniforme et limitée.

## Actions destructrices exposées

🔴 `POST /app/settings/epim-exam-data/import` traduit `importType` en `Artisan::call()` : `1` →
`sync-cc:init-db` (**troncature** d'une cinquantaine de tables), `16` → `db:seed` (SEC-02). Toute
nouvelle commande destructive ou de masse : **jamais exposée en HTTP sans autorisation explicite**,
`--dry-run` ou confirmation, sauvegarde et préproduction d'abord.

## Injection & entrées

- 🔴 **`WhereFilter` concatène les valeurs dans le SQL** (SEC-01, ~46 fichiers) et une vingtaine de
  requêtes interpolent `'$sessionId'` ou `LIKE '$query'`. **Aucun nouvel usage, aucune nouvelle
  interpolation** : paramètres liés uniquement, liste blanche pour un nom de colonne ou un tri.
- Entrées validées par un `FormRequest` (`authorize()` du request à `true` partout, cf.
  `HttpDataRequest` : la validation ne remplace pas l'autorisation). La validation front (Zod) ne
  compte pas.
- Modèles Eloquent en `$guarded = []` (SEC-20) : ne passe jamais `$request->all()` à
  `create()` / `update()`.
- Import de fichiers côté front avec `xlsx` 0.18.5 (vulnérable, SEC-13) : borne la taille, ne fais
  pas confiance au contenu.

## Secrets & journalisation

- 🔴 `TransactionalCommandHandler` sérialise **chaque Command** dans `log_messages` et beaucoup
  d'Actions y envoient `$request->all()`. `SensitiveDataRedactor` masque les clés sensibles **par
  nom** dans ces puits (SEC-08) ; il ne voit ni un secret sous un autre nom, ni un message
  d'exception (une `QueryException` embarque les valeurs liées), ni les données personnelles.
- 🔴 **Secrets versionnés** (SEC-06, SEC-07) : mot de passe Redis par défaut dans
  `config/calcul-couts.php`, webhooks Discord dans `config/discord-alerts-config.php` et
  `DiscordChannelNotifier`, comptes nominatifs et mots de passe dans `UserTableSeeder` /
  `PFUserSeeder`, identifiants admin dans `README.md`. **N'en ajoute jamais** ; ne recopie jamais
  leur valeur dans un rapport, un commit ou une doc — cite le fichier et la ligne.
- 🔴 Un `dd()` renvoie au navigateur la trace complète (SQL, valeurs, chemins) (SEC-05, supprimé
  de `TransactionalCommandHandler` ; reste un `dd` dans le job non dispatché
  `UpdateMoPracticalEpsStatisticsAfterSaveGridItem`). **N'introduis aucun `dd()`,
  `var_dump()`, `dump()` ou `console.log`.**
- Pas de secret dans une URL, un log, ou un message d'erreur renvoyé au client.

## Intégrité des montants — spécifique à ce produit

Les états imprimés servent à **payer des intervenants**. Trois invariants :

1. **Un montant imprimé vient des `stats_*` recalculées par la voie normale** : un correctif SQL
   direct est intraçable et désynchronise les états.
2. **Authenticité** : le QR code (`GET /app/report/authenticate`, public) authentifie l'état, pas
   son contenu (SEC-18) — ne prétends pas qu'il garantit les montants.
3. **Arrondis** : n'utilise que les traits d'arrondi partagés ; un écart d'arrondi est un écart de
   paiement.

## Intégrations

- EPIM-EXAM : connexion `epim-exam` **en lecture** ; n'y écris jamais.
- Tout nouvel appel HTTP sortant : HTTPS, délai d'expiration, aucune donnée sensible dans l'URL
  (SEC-16 ; l'appel OSRM qui l'avait motivé est supprimé).

## Front — ce qui n'est pas une protection

- `routes/AccessRoute.tsx` et `manageAccess` produisent un **booléen d'affichage** ; ils ne
  protègent rien. Toute protection réelle est côté serveur.
- Tout le store Redux est persisté en **`localStorage`** et `devTools: true` en production
  (SEC-17) : aucune donnée sensible dans le store.

## Déploiement

`StrictHostKeyChecking=no`, lockfiles ignorés, aucun test en CI, `main.yml` → `deploy_preprod.sh`
(SEC-12). Un push sur `develop` ou `main` déploie : **demande avant de pousser**.

## Checklist avant de valider

- [ ] Route sensible : `authorize()` appelé, ou absence de contrôle explicitement signalée ?
- [ ] Modification de son propre compte : rôle / statut / parent ignorés ?
- [ ] SQL : paramètres liés, aucun `WhereFilter` ni interpolation ajoutés ?
- [ ] Aucune action destructrice exposée en HTTP ; `--dry-run` sur toute commande de masse ?
- [ ] Aucun secret ni mot de passe dans une Command, un log, une alerte, un commit ?
- [ ] Aucun `dd()` / `var_dump()` / `console.log` ajouté ?
- [ ] `$request->all()` jamais passé à `create()` / `update()` ?
- [ ] Montants : recalcul `stats_*` par la voie normale, arrondis partagés ?
