---
name: refactoring
description: Refactoring sûr sur LTDD-STORE — modifier la STRUCTURE sans changer le comportement, sous tests verts, par petits pas. À charger quand la tâche est « refactore / nettoie / simplifie » un module. Partage le catalogue de smells du skill clean-code (qui, lui, dit comment écrire juste du premier coup). Le propriétaire du module refactore son module.
---

# Refactoring : comportement préservé, sous tests (LTDD-STORE)

> Refactorer = changer la **structure** sans changer le **comportement observable** : ici, avant
> tout, **le prix affiché, le message WhatsApp, la référence de commande, les droits et le rendu
> de la vitrine**. La sûreté vient des tests, pas d'un agent.

## Règle d'entrée : pas de refactoring sans filet

Le code visé est-il couvert ? Oui → refactore sous couverture. Non → écris d'abord des **tests de
caractérisation** qui figent le comportement actuel (skill `tdd`). Ne présume jamais qu'un module
est couvert sans avoir lancé ses tests.

## Protocole

1. Tests verts avant de commencer.
2. **Petits pas atomiques**, jamais structure et comportement mêlés.
3. Tests après chaque pas ; au moindre rouge, retour arrière.
4. Un commit par pas : `[module-refactor] ...` (skill `git`).
5. Comportement final identique : mêmes prix, même message WhatsApp, mêmes réponses d'API, mêmes
   droits. Un changement de résultat voulu n'est PAS un refactoring.

## Quand refactorer, et quand s'abstenir

- **Oui** : un smell bloque un changement à venir, ou il est avéré et répété (règle de trois).
- **Non** : refactoring spéculatif, ou qui ajoute une abstraction sans besoin présent.

## Cibles fréquentes

- Logique métier glissée dans une route, un composant ou un adaptateur → couche application.
- Prix, remise ou disponibilité recalculés à plusieurs endroits → un seul service.
- Import de l'intérieur d'un autre module → passer par son port public.
- Chaîne d'interface en dur → fichier de messages ; valeur en dur → jeton ou paramètre.
- Requête dans une boucle → chargement en lot.

## Ne fais pas « en passant »

- Renommer une clé de permission, une valeur d'énumération stockée, une URL publique ou la clé
  `ltdd-panier` : effets sur les données existantes, les liens partagés et le SEO → lot dédié,
  avec migration ou redirection.
- Toucher à `maquette/` (lecture seule).

## Périmètre et propriété

`commerce-core` refactore `catalog` (prix, stock, variantes), `campaigns`, `orders` et
`delivery` ; `builder-back` le reste du back ; `query-perf` les refactorings de performance ;
`builder-front` la logique front ; `front-ui` la présentation. Ne mélange pas refactoring et
fonctionnalité dans le même lot.

## Avant de conclure

- [ ] Comportement inchangé, tests verts (commande et nombre de tests) ?
- [ ] Le filet existait-il vraiment, ou l'as-tu posé d'abord ?
- [ ] Chaque pas est-il atomique et commité séparément ?
- [ ] N'as-tu pas **ajouté** de complexité au nom du « propre » ?
