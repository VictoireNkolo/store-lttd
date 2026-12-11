---
name: refactoring
description: Refactoring sûr sur CALCUL-COUTS (back Laravel + front TS) — modifier la STRUCTURE sans changer le comportement, sous tests verts, par petits pas. À charger quand la tâche est « refactore / nettoie / simplifie » un module. Partage le catalogue de smells du skill clean-code (qui, lui, dit comment écrire juste du premier coup). Le propriétaire du module refactore son module.
---

# Refactoring — comportement préservé, sous tests (CALCUL-COUTS)

> Refactorer = changer la **structure** sans changer le **comportement observable** — ici, avant
> tout : **les montants imprimés**. La sûreté vient des **tests**, pas d'un agent.

## Règle d'entrée : pas de refactoring sans filet

Le code visé est-il **couvert** ? Oui → refactore sous couverture. Sinon → écris d'abord des
**tests de caractérisation** qui figent le comportement **actuel** (bugs compris : un montant
recalculé avec la grille d'une autre session, un recalcul qui ne se déclenche pas) avant de toucher la structure (skill
`tdd`).

⚠️ **Sur ce projet, le filet est troué là où ça compte** :

- **`Statistics` n'a aucun test**, et en `testing` ses abonnés sont des espions : un refactoring
  du recalcul des `stats_*` n'est couvert par rien. Pose d'abord un test Feature qui compare la
  table `stats_*` avant/après sur un jeu de données fixé.
- La base de test `test-calcul-couts` doit exister ; sinon la suite échoue à la connexion.
- Côté front, aucune erreur de type ne fait échouer un build, il n'y a pas de lint, et
  `createTestStore` importe un module disparu : un refactoring front qui « compile » ne prouve
  rien.

Ne présume jamais qu'un module est couvert sans avoir lancé les tests sur son chemin
(`php vendor/bin/phpunit -c phpunit.local.xml src/<Contexte>/<SousModule>`).

## Protocole

1. **Tests verts** avant de commencer.
2. **Petits pas atomiques** — jamais structure et comportement mêlés.
3. **Tests après chaque pas** ; au moindre rouge, retour arrière.
4. **Un commit par pas** (`refactor: …`).
5. **Comportement final identique** : mêmes entrées → mêmes `stats_*`, même JSON d'impression.
   Un changement de montant voulu n'est PAS un refactoring.

## Quand refactorer — et quand s'abstenir

- **Oui** : un smell **bloque** un changement à venir, ou est **avéré** et répété (règle de trois).
- **Non** : refactoring spéculatif, ou qui ajoute une abstraction sans besoin présent — en
  particulier une « classe d'état générique » pour les ~40 sous-modules.

## Cibles fréquentes ici

- **Back** : recalcul `stats_*` ligne à ligne → ensembliste ; jobs morts
  (~46 classes non dispatchées) à supprimer **dans un lot dédié** ; Action grasse ; `new` d'un
  service concret dans un observer ; `->get()->count()` ; `WhereFilter` → requêtes
  préparées (un lot = un module).
- **Front** : logique de montant dans un composant (→ viewmodel / hook), thunk dupliqué entre
  phases, Gateway concrète importée.

## Spécifique à ce dépôt

- **Ne corrige pas une faute figée** (`writting-phase`, `usescases`, `MOPracticalOneComercial`,
  `SECRETARIAl_ALLOWANCE`…) : front et back ensemble, dans un lot dédié.
- **Ne renomme pas une clé de reducer** sans mesurer l'effet sur `redux-persist`.
- **Ne change pas une valeur de `ReportNameEnum`** : elle est stockée en base.
- **Attention à la casse** `Config/` / `config/` : passe sur Windows, casse sur Linux.
- **Ne réactive pas un observer commenté** (`//#[ObservedBy]`) sans vérifier qu'un abonné
  `Statistics` ne fait pas déjà le recalcul.

## Anomalies connues — à ne PAS « corriger en passant »

`WhereFilter`, import HTTP destructeur, escalade de
privilège de `SaveUserAction`, secrets versionnés, `tsconfig.json` qui vise un chemin inexistant,
`main.yml` → `deploy_preprod.sh` (`CLAUDE.md` § Anomalies, `workflow/audit/`). Signale-les ;
chacune mérite son propre lot.

## Périmètre & propriété

- **`settings-module`** refactore `Settings` (import, calendrier, données pédagogiques,
  répartition des salles, configuration des états, événements de `Report`) ; **`builder-back`** le reste
  du back ; **`query-perf`** porte les refactorings
  de performance SQL et de recalcul `stats_*` ; **`builder-front`** le front ; **`front-ui`** la
  présentation pure.
- Ne mélange pas refactoring et feature dans le même lot ou le même commit.

## Avant de conclure

- [ ] Comportement inchangé (mêmes `stats_*`, même JSON d'impression, tests verts) ?
- [ ] Le filet existait-il vraiment, ou l'as-tu posé d'abord ?
- [ ] Chaque pas est-il atomique et commité séparément ?
- [ ] N'as-tu pas **ajouté** de complexité au nom du « propre » ?
- [ ] N'as-tu pas corrigé une anomalie connue hors périmètre sans le signaler ?
