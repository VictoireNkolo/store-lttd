---
name: git
description: Conventions Git de LTDD-STORE (branches, messages de commit en anglais, règles de push). À charger avant de créer une branche, de faire un commit ou d'ouvrir une pull request.
---

# Conventions Git (LTDD-STORE)

## .gitignore

Ce fichier doit contenir tout ce qui est local et environnemental au projet

## Branches

- **`develop`** : branche principale de travail. Toute fonctionnalité part de `develop` et y
  revient.
- **`main`** : version stable / de production. On n'y travaille pas directement ; elle reçoit
  `develop` quand une version est validée.
- Branches de travail créées depuis `develop` :
  - `feature/<module>-<short-description>` (ex. `feature/orders-submit-order`) ;
  - `fix/<module>-<short-description>` ;
  - `refactor/<module>-<short-description>` ;
  - `docs/<short-description>`, `chore/<short-description>`.
- Pull request vers `develop`, jamais directement vers `main`.

## Commits

1. Les messages de commit sont **en anglais**.
2. Format : `[module-feature] Work done`, à l'impératif.
   - `[orders-submit] Save order before opening WhatsApp`
   - `[campaigns-pricing] Compute display price with single discount`
   - `[identity-permissions] Enforce manage permission on product writes`
3. Un commit = un changement cohérent ; ne mélange pas refactoring et fonctionnalité.
4. Cite le critère d'acceptation quand il y en a un : `Covers [FO-06.3]`.

## Règles

- Ne commite jamais de secret (`.env`, clés, mots de passe, jetons) ; seul `.env.example` est
  versionné.
- Ne modifie pas `maquette/` (lecture seule).
- **Ne pousse pas et ne fusionne pas sans demande explicite** de Victoire.
- Pas de `--no-verify`, pas de réécriture d'historique sur `develop` ou `main`.
