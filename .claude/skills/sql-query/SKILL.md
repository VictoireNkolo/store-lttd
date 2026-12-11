---
name: sql-query
description: Conventions des lectures et de la performance SQL sur CALCUL-COUTS. À charger avant d'écrire ou d'optimiser une lecture back-end (listes paginées, impressions d'états, rubriques), le recalcul des tables `stats_*`, une commande d'import `sync-cc:*`, ou un index. Couvre Eloquent, SQL brut via PdoConnection, `WhereFilter` (à ne plus étendre), pagination, N+1 et EXPLAIN. Complète le skill hexagonal (couche Query).
---

# SQL & performance en lecture (CALCUL-COUTS)

> Réf : `doc/back/README.md` § Les lectures, `doc/back/Statistics.md`,
> `workflow/audit/audit-performance-2026-10.md` (PERF-01 à PERF-17). MySQL, connexions `mysql`
> (locale) et `epim-exam` (EPIM-EXAM, lecture seule).

## Où et comment

- **Lecture applicative** : `<UseCase>QueryHandler` dans `Application/Query/`, appuyé sur un port
  `Read<X>Repository` du Domain, implémenté par `Eloquent<X>Repository`. Renvoie un **DTO**, pas
  un modèle Eloquent remonté jusqu'au JSON.
- **SQL brut** : par `PdoConnection` (`getPdo()` pour la base locale, `getEpimExamPdo()` pour
  EPIM-EXAM), injectée — jamais `DB::getPdo()` dans un handler. `Sql<X>Repository` pour les
  statistiques.
- **Requêtes préparées uniquement.** Paramètres liés (`:sessionId`), aucune interpolation
  (`"… = '$sessionId'"`) — y compris colonne de tri ou clause `IN` (liste blanche).

### `WhereFilter` — à ne plus étendre

`App\Shared\Utils\WhereFilter` construit une clause `WHERE` **par concaténation de chaînes**
(valeurs entourées d'apostrophes, `LIKE "%…%"`) : c'est l'injection SQL SEC-01 de l'audit, utilisée
dans ~46 fichiers. **N'ajoute aucun nouvel usage.** Pour une nouvelle lecture filtrée : Eloquent
(`where()`, `whereIn()`) ou SQL préparé. Si tu touches une lecture qui l'utilise, signale-le ; ne
la migre que si c'est l'objet du lot.

## Le modèle de lecture des états : les tables `stats_*`

Une impression lit `stats_<état>`, alimentée à chaque écriture d'assiette (abonnés `Statistics`
ou jobs, voir `doc/back/Statistics.md`). Constats de l'audit à ne pas reproduire :

- **Recalcul ligne à ligne** (PERF-02) : une boucle PHP qui fait un `SELECT` + `UPDATE` par
  sous-centre → ~64 000 requêtes pour Surveillance. Cible : un `INSERT … SELECT … ON DUPLICATE KEY
  UPDATE` ou un `UPDATE … JOIN` ensembliste, **borné à la session** (et à l'état) concerné.
- **Recalcul hors périmètre** : `recomputeAllStats()`, arrondi par `UPDATE` sans `WHERE`
  (PERF-13) → toujours filtrer sur `session_id` / `report_id`.
- `composed_id` non unique dans plusieurs `stats_*` : un upsert sans index unique duplique.

## Règles de performance

1. **Projection minimale** — pas de `SELECT *` ; `->select([...])` en Eloquent.
2. **Index** — toute colonne filtrée ou jointe (`session_id`, `report_id`, `sub_center_id`,
   `payment_center_id`, `exam_group`, `external_*_id`, `is_deleted`) doit être indexée. Manques
   connus (PERF-03) : `payment_center_sub_center` (aucun index, aucune PK), `reports(session_id,
   name)`, `sub_centers(session_id)`, `specialities(abbreviation)`. Un index se livre **en
   migration** dans le module propriétaire de la table, justifié par l'`EXPLAIN`.
3. **Pas de N+1** — aucun appel SQL ni HTTP dans une boucle (`->first()` par itération,
   relation non chargée → `with()`, `whereIn()`, jointure). Vaut aussi pour les `EloquentWrite…OfReportRepository` et
   les `sync-cc:*` (lookups `external_…_id` un par un).
4. **Pagination réelle** — `->get()->count()` charge tout pour compter (24 occurrences, PERF-06) :
   utilise `->count()` en SQL ; `LIMIT/OFFSET` appliqué **aussi quand l'offset vaut 0** (piège
   `if ($limit && $offset)`). Les routes paginées passent `/{page}/{limit}` dans l'URL.
5. **Écritures en masse** — `insert([...])` par lots plutôt que des milliers de `Model::create()`
   dans une transaction (PERF-12).
6. **Pas d'I/O externe dans une transaction** — appel HTTP, mail, Discord : hors transaction, en file,
   avec délai d'expiration (PERF-01).
7. **Sargabilité** — pas de fonction sur une colonne indexée dans le `WHERE`
   (`LOWER(col) LIKE …`, `DATE(col) = …`). Un `LIKE '%…%'` ne peut pas utiliser d'index : borne la
   recherche ou accepte le scan sur une petite table.

## Volumétrie de référence (session 2026, copie EPIM-EXAM locale)

~890 sous-centres, ~2 540 établissements, ~260 spécialités, ~430 000 candidatures ; ~40 états par
session. Un traitement « par sous-centre × autre chose » se compte vite en dizaines de milliers.

## Rapport de perf (pour toute lecture ou recalcul lourd livré)

- `EXPLAIN` avant / après, sur des données représentatives (base locale `calcul-couts` remplie,
  ou `epim-exam2026` pour les volumes amont) — **la base locale peut être vide** : dis-le.
- Nombre de requêtes exécutées (avant / après) pour un recalcul.
- Diagnostic : type d'accès, index utilisé, lignes estimées, tri sur disque.

## Anti-patterns à refuser

- Nouvelle interpolation de variable dans du SQL, nouvel usage de `WhereFilter`.
- Recalcul `stats_*` sur toutes les sessions, ou ligne à ligne.
- `->get()->count()`, liste non bornée sur une session entière.
- Appel HTTP ou SQL dans une boucle ; I/O externe dans une transaction.
- Correctif SQL direct sans recalcul des `stats_*` concernées.
- Effet de bord dans une lecture.

## Checklist avant de valider

- [ ] Paramètres liés partout, aucun `WhereFilter` ajouté ?
- [ ] Projection minimale, index présents (migration fournie si manquant), `EXPLAIN` joint ?
- [ ] Pagination réelle (y compris page 1), `count()` en SQL ?
- [ ] Pas de N+1, pas d'I/O dans une boucle ni dans une transaction ?
- [ ] Recalcul `stats_*` ensembliste et borné à la session / à l'état ?
- [ ] Test Feature contre la vraie base `test-calcul-couts` ?
