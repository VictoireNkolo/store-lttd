---
name: ddd
description: Conventions DDD (Domain-Driven Design) du projet CALCUL-COUTS. À charger avant d'écrire ou modifier du code de domaine — agrégats, value objects, enums métier, ports de repository, exceptions, événements de domaine — ou pour découper un nouveau contexte ou un nouvel état de calcul. S'applique au back-end Laravel (`back-app/src/`).
---

# DDD — Domain-Driven Design (CALCUL-COUTS)

> Réf : `doc/back/README.md`, `doc/back/Shared.md`, et le fichier du module travaillé
> (`doc/back/<Module>.md`). Langue du projet : **français**.

## Principes à respecter

1. **Contextes, pas modules techniques.** `back-app/bootstrap/app.php` remappe le chemin
   applicatif (`useAppPath(base_path() . '/src')`) et `composer.json` mappe `App\` sur `src/`. Le
   **premier segment après `App\` est un contexte métier** : `App\WrittenPhase\Supervision\…` vit
   dans `src/WrittenPhase/Supervision/…`. Les contextes suivent le cycle d'un examen :
   `Settings` (import EPIM-EXAM et paramétrage), les cinq phases (`PreparatoryPhase`,
   `WrittenPhase`, `PracticalPhase`, `CorrectionPhase`, `DeliberationPhase`), `Statistics`, et le
   transverse (`Auth`, `ACL`, `User`, `Shared`, `Bootstrap`). Une phase se subdivise en
   **un sous-module par type d'état de calcul** (`WrittenPhase/Supervision`,
   `WrittenPhase/ConvoyageOne`…), chacun avec ses trois couches.
2. **Le domaine ne dépend de rien.** `Domain/` ne connaît ni Laravel, ni Eloquent, ni PDO, ni
   HTTP. Aucun `use Illuminate\...` dans `Domain/`. Les dépendances externes entrent par des
   **ports** : interfaces `Read<X>Repository` / `Write<X>Repository` dans `Domain/repository/` ou
   `Domain/Repositories/` (les deux casses existent : suis celle du module), et
   `Domain/Service(s)/`.
3. **Agrégats.** Étendent `App\Shared\Domain\AggregateRoot` dès qu'ils publient un événement.
   État encapsulé ; mutation par méthodes métier intentionnelles (`updateIsRoundedAmount()`), pas
   par setters. Persistance par un **snapshot** (`Domain/SnapShots/`) — c'est lui que le
   repository écrit. La racine est le seul point d'entrée ; référence les autres agrégats **par
   identité** ; une Command ne modifie qu'un agrégat, dans la transaction de
   `TransactionalCommandHandler`.
4. **Événements de domaine.** `DomainEventPublisher` est un **singleton du conteneur** (bindé dans
   `AppServiceProvider`, résolu par `AggregateRoot` via `app()`). Le statique
   `instance()` existe mais n'est pas utilisé : ne t'en sers pas. `PersistDomainEventSubscriber`
   écrit chaque événement dans `event_store` — **piste d'audit, pas event sourcing**. Les abonnés
   métier sont surtout ceux de `Statistics/` : **un événement de domaine est ce qui déclenche le
   recalcul des tables `stats_*`** (voir `doc/back/Statistics.md`). Publication **synchrone**,
   dans la transaction. En `testing`, les abonnés sont remplacés par `SpyDomainEventSubscriber`.

   **Règle absolue : c'est l'agrégat racine qui publie les événements de domaine, jamais le
   handler.** Le handler n'injecte **pas** `DomainEventPublisher`. Si un handler publie un
   événement directement, c'est un anti-pattern à refactoriser : l'agrégat doit étendre
   `AggregateRoot` et publier l'événement depuis ses méthodes métier. Le handler ne fait que
   déclencher la mutation, puis persister l'agrégat — c'est l'agrégat qui décide qu'un
   événement s'est produit.
5. **Value Objects** — `App\Shared\VO` porte `Id` (UUID), `Amount`, `DateVo`, `Password`,
   `PhoneVO`. **Cherche dans `src/Shared/` avant d'en créer un.** Immuables, auto-validés à la
   construction.
6. **Repositories** — interface dans le Domain, implémentation `Eloquent<X>Repository` dans
   `Infrastructure/Repository/` (ou `Repositories/`), `Sql<X>Repository` pour les statistiques. Le
   repository parle en objets de domaine ou en DTO, pas en modèles Eloquent. Séparation
   `Read…` / `Write…` : c'est la norme, ne la fusionne pas.
7. **Exceptions métier** — dans `Domain/Exception(s)/`, nommées par intention :
   `NotFound<Nom>Exception` (absence), `ErrorOnSave<Nom>Exception` (échec de persistance).
8. **Enums métier** — dans `Domain/Enum(s)/` du module ; les transverses dans
   `App\Shared\Enums` (`ReportNameEnum`, `PhaseNameEnum`, `PrintActionEnum`).
   **La valeur de `ReportNameEnum` (libellé français) est stockée en base** (`reports.name`) : la
   modifier casse les états existants.
9. **Langage ubiquitaire — celui du calcul des coûts de l'OBC.** *session* (année d'examen),
   **état de calcul** (`Report` : un poste de dépense d'une session, d'un type
   `ReportNameEnum`), *phase* (préparatoire, écrite, pratique, correction, délibération),
   **grille de dotation** (montant ou nombre par tranche / catégorie), *vacation*, **participant**
   / intervenant (personne rémunérée, annuaire `Settings/Participant`), *sous-centre* (lieu de
   composition), *centre de regroupement*, *centre de tri*, *centre de ventilation*,
   **centre de paiement** (regroupement de sous-centres pour le paiement d'un état),
   *groupe d'examen* (`exam_group`), *nature géographique* et *nature de risque* d'un sous-centre,
   **arrondi** (`is_rounded_amount`), *rubrique* (ligne de coût), *secrétariat*, *convoyage*,
   *matière d'œuvre* (MO), *chargé de mission* (CM), *ACM*, *déplacés*. ⚠️ Faux amis : un
   `Report` est un **état de calcul**, pas un rapport d'activité ; `Supervision` est la
   **surveillance** des épreuves.
10. **Données importées** — sessions, examens, spécialités, établissements, sous-centres et
    effectifs viennent d'**EPIM-EXAM** ; ils gardent leur identifiant d'origine dans
    `external_…_id`. On ne les crée pas ici : on les importe (`sync-cc:*`).
11. **Services de domaine** — logique métier sans état qui n'appartient ni à un agrégat ni à un
    VO (ex. `CheckIfACMParticipantNotExistInOtherSubCenterForTheSameExamGroupService`). À
    distinguer du Handler, qui orchestre.

## Chaîne d'identité — pour situer un nouveau concept

```
EPIM-EXAM ─▶ Session ─▶ Examen / Spécialité ─▶ Sous-centre ─▶ Effectifs
Session ─▶ État de calcul (Report, ReportNameEnum)
        ─▶ Entité racine du module (Supervision, ConvoyageOne…)   ← créée par le subscriber du module
        ─▶ Grilles de dotation / vacations / participants / arrondi
        ─▶ Centres de paiement, regroupements d'examens            (Settings/ReportConfiguration)
        ─▶ stats_<état>                                            (Statistics, ou jobs)
        ─▶ Impression (JSON → PDF côté front, QR code d'authenticité)
```

**Ajouter un type d'état**, c'est : un cas dans `ReportNameEnum` (+ `phase()`), un subscriber de
`ReportHasBeenCreatedEvent`/`ReportHasBeenDeletedEvent` dans le module, le sous-module de phase, sa table `stats_*` et son recalcul, et
l'entrée dans `ReportRubricUnionBuilder`. Voir `doc/back/Settings.md`.

## Fautes d'orthographe figées — ne pas les corriger isolément

`MOPracticalOneComercial`, `SECRETARIAl_ALLOWANCE`, `CM_PRATIQUE_SERIE_E`, `writting-phase`
(front), `usescases` (front), `numeric-reliver`, `mo-pratical-two-advance`,
`transcritption-visual-deficiency`. Elles sont dans des noms de dossiers, de namespaces, d'enums
et de routes ; front et back doivent changer ensemble. Reproduis-les en étendant l'existant,
signale-les, ne les corrige pas au passage.

## Anti-patterns à refuser

- Logique métier dans une Action, dans un observer Eloquent, ou dans un modèle Eloquent.
  (La création d'un état passe par les subscribers de `Report`, pas par un observer.)
- Un handler qui publie un événement de domaine directement via `DomainEventPublisher`.
  C'est l'agrégat racine qui publie, depuis ses méthodes métier.
- Fuite d'Eloquent, de PDO ou de `Illuminate\...` dans `Domain/` ou `Application/`.
- Écriture d'une assiette d'état (grille, participant, centre de paiement, arrondi) **sans
  publier l'événement** qui recalcule les `stats_*` : l'impression resterait fausse.
- Écriture directe en SQL hors d'une Command : ni événement, ni observer, donc `stats_*`
  désynchronisées.
- Un secret dans une Command sous un nom que `SensitiveDataRedactor` ne reconnaît pas :
  `TransactionalCommandHandler` la journalise dans `log_messages` et l'envoie à Discord.

## Checklist avant de valider

- [ ] Le concept est-il dans le bon contexte et le bon sous-module (le bon type d'état) ?
- [ ] `Domain/` reste-t-il pur ?
- [ ] Les invariants sont-ils garantis à la construction (VO/agrégat) ?
- [ ] Les accès externes passent-ils par un port `Read…`/`Write…` ?
- [ ] L'écriture change-t-elle une assiette d'état ? → événement publié, abonné `Statistics` à jour.
- [ ] Un VO existant dans `src/Shared/VO` aurait-il suffi ?
- [ ] Se combine avec les skills [tdd] et [hexagonal].
