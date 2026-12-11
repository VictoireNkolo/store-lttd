---
name: clean-code
description: "Qualité du code au niveau classe/fonction pour LTDD-STORE (vitrine e-commerce + administration) : SOLID comme détecteurs de smells, patterns seulement sur une force nommée, garde-fous anti-sur-ingénierie (YAGNI/KISS/règle de trois), nommage en anglais et GLOSSAIRE MÉTIER français → anglais, règle dure sur les commentaires. À charger avant d'écrire ou refactorer du code, en complément de ddd/hexagonal (macro) : ce skill couvre le micro. Biais assumé : la simplicité par défaut."
---

# Clean code : SOLID, patterns, anti-sur-ingénierie (LTDD-STORE)

> Complète `ddd` et `hexagonal` (structure) au niveau **classe / fonction**. Fil rouge : **la chose
> la plus simple qui fait passer le test**. On n'ajoute une abstraction que pour un besoin
> **présent et nommé**.

## Langue : tout le code est en anglais

**Règle générale du projet** : code, noms de fichiers, modules, tables, colonnes, routes d'API,
clés de permission, énumérations, messages de commit et commentaires sont **en anglais**, termes
métier compris (`Order`, `Variant`, `displayPrice`, `SubmitOrder`).

Restent **en français** : le texte affiché (dans les fichiers de messages, jamais en dur dans un
composant), les contenus administrables, les **URL publiques** (`/store/produit/[slug]`,
`/admin/commandes`) et les clés des fichiers `maquette/data/*.json` (le seed les traduit).

Les specs (`docs/`) sont en français : quand elles citent un identifiant français, traduis-le
avec le glossaire ci-dessous. Les noms de modèles et de champs font foi dans
`docs/commun/02-modele-de-donnees.md`.

## Glossaire métier français → anglais

| Français (specs, interface) | Code |
|---|---|
| produit, référence, prix de référence | `Product`, `ref`, `basePrice` |
| variante (produit × couleur × taille) | `Variant` (`sku`, `stock`, `price`, `enabled`) |
| prix affiché (calculé, jamais stocké) | `displayPrice` (`ComputeDisplayPrice`) |
| disponibilité, épuisée, dernières pièces, bientôt | `availability`, `soldOut`, `lowStock`, `comingSoon` |
| nouveauté, coup de cœur, best-seller | `isNew` / `newOverride`, `staffPick`, `bestSeller` |
| type de catégorie, catégorie | `CategoryType`, `Category` |
| marque, série | `Brand`, `Series` |
| couleur, grille de tailles, caractéristique | `Color`, `SizeChart`, `Attribute` |
| soldes, promotion, vente flash | `Campaign` (`kind`: `sale`, `promotion`, `flash`) |
| remise, priorité, période | `discount` / `discountType`, `priority`, `startsAt` / `endsAt` |
| mise en avant | `featured` |
| commande, ligne de commande, référence de commande | `Order`, `OrderLine`, `reference` |
| transmise, confirmée, en préparation, livrée, annulée, expirée | `submitted`, `confirmed`, `preparing`, `delivered`, `cancelled`, `expired` |
| transmettre une commande, confirmer, réserver le stock | `SubmitOrder`, `ConfirmOrder`, `ReserveStock` |
| client | `customer` |
| livraison, retrait, mode de réception | `delivery`, `pickup`, `fulfillment` |
| zone de livraison, frais de livraison | `DeliveryZone`, `deliveryFee` |
| message de contact (traité) | `ContactMessage` (`handled`) |
| ambassadeur, accord de droit à l'image | `Ambassador`, `consentDate` / `consentDocumentId` |
| récompense (Rewards) | `Award`, `AwardCategory` |
| partenaire | `Partner`, `PartnerCategory` |
| page, bloc, frise, valeurs | `Page`, `block`, `timeline`, `values` |
| menu, pied de page | `MenuItem` (`location`: `main`, `footerShop`…), `footer` |
| médiathèque, point focal | `Media`, `focalPoint` |
| bandeau d'annonce, slide, bannière, réassurance | `AnnouncementBar`, `HeroSlide`, `Banner`, `TrustItem` |
| section de l'accueil | `HomeSection` |
| redirection, référencement | `Redirect`, `seo` |
| réseaux sociaux, publication, partage | `SocialAccount`, `SocialPost`, `Share` |
| utilisateur, rôle, permission | `User`, `Role`, `permissions` |
| gérer, lire | `manage`, `read` |
| journal d'activité | `AuditLogEntry` (module `audit`) |
| paramètres | `Setting` (module `settings`) |
| brouillon, publié, masqué, archivé | `draft`, `published`, `hidden`, `archived` |
| corbeille | `deletedAt` (suppression logique) |
| Super administrateur, Administrateur boutique, Éditeur, Gestionnaire des commandes | `SUPER_ADMIN`, `SHOP_ADMIN`, `EDITOR`, `ORDER_MANAGER` |

Terme absent : choisis l'anglais le plus courant en e-commerce, reste cohérent, et **ajoute-le à
ce tableau** dans le même lot.

## Commentaires : par défaut, on n'en écrit pas

Le **code** dit ce qu'il fait, **git** dit ce qui a changé, **`docs/`** dit pourquoi. Il ne reste
au commentaire qu'une chose : **l'invariant non déductible du code, dont l'ignorance casse
quelque chose**. Test : « qu'est-ce qui casse si le prochain lecteur ne lit pas ça ? ». Pas de
réponse concrète, pas de commentaire.

**Interdits** (à supprimer dans l'existant qu'on touche) : journal des modifications, paraphrase,
pédagogie sur le framework, docblock qui reformule la signature, code commenté, mise en scène.

**Bornes** : ≤ 3 lignes par commentaire, aucun bloc > 5 lignes, fichier > ~15 % de commentaires
suspect. Un commentaire qui mérite d'exister ici : « le prix est arrondi à 100 FCFA (docs/commun/02
§6) », « décrément du stock à la confirmation, pas à la transmission ». Un renvoi `[FO-x.y]` ou
`[BO-x.y]` vers un critère d'acceptation est bienvenu.

## SOLID = détecteurs de smells (pas une cérémonie)

L'architecture hexagonale en donne déjà : **DIP** = ports injectés ; **SRP** = un service par cas
d'usage ; **ISP** = ports étroits ; **LSP** = l'adaptateur réel et le double en mémoire respectent
le même contrat. Traque ce qui reste :

- **SRP** : un cas d'usage qui valide + calcule le prix + écrit + journalise + envoie WhatsApp.
- **DIP** : un service applicatif qui instancie `PrismaClient`, lit l'horloge système
  (`new Date()`) ou un `process.env` au lieu d'un port injecté (`Clock`, repository,
  configuration).
- **OCP** : un `switch` sur `discountType` à trois bras est acceptable ; n'introduis pas de
  Strategy sans un quatrième cas réel.
- **LSP** : un adaptateur qui ignore un paramètre du port → le contrat est mauvais.

## Patterns : seulement sur une force nommée

- **Adapter** : implémentation d'un port (repository, passerelle WhatsApp, stockage de médias).
- **Factory / builder de test** : construire un `Product` ou une `Order` valide en test.
- **Value Object** : `Money` (FCFA, entier), `Slug`, `PhoneNumber`, `OrderReference`. Cherche dans
  le noyau partagé avant d'en créer un.

**Un pattern non justifié EST un smell.**

## Garde-fous anti-sur-ingénierie

- **YAGNI / KISS** : code le critère d'acceptation, pas un futur imaginé (pas de multi-devise, pas
  de paiement en ligne, pas de comptes clients : hors périmètre V1).
- **Règle de trois** : pas d'abstraction avant la 3ᵉ occurrence réelle.
- **Interfaces** : un **port** garde son interface même avec une seule implémentation (c'est la
  couture du double en mémoire) ; une classe interne sans besoin de substitution, non.
- **Paramétrable ≠ générique** : un point « à arbitrer » (docs/commun/07 §2) devient un
  **paramètre** (`Setting`), pas un framework de règles.

## Nommage

- Types et composants en `PascalCase`, fonctions et variables en `camelCase`, constantes en
  `UPPER_SNAKE_CASE`. Fichiers et dossiers en `kebab-case` (`submit-order.ts`,
  `product-card.tsx`), sauf les fichiers imposés par Next.js (`page.tsx`, `layout.tsx`,
  `route.ts`) et Prisma (`catalog.prisma`).
- **TypeScript strict** (`strict`, `noUncheckedIndexedAccess`) : aucun `any` sans commentaire
  qui le justifie ; préfère `unknown` + validation Zod à la frontière.
- Cas d'usage nommés par un **verbe métier** : `SubmitOrder`, `PublishProduct`, `ConfirmOrder`.
- Ports nommés par le rôle : `ProductRepository`, `OrderRepository`, `Clock`, `MediaStorage`.
- Booléens en `is…` / `has…` / `can…`.

## Limites concrètes

- Fonctions courtes, peu de paramètres (objet nommé au-delà de deux).
- Pas de paramètre booléen opaque.
- Early-return plutôt qu'imbrication (≤ 2-3 niveaux).
- Immutabilité par défaut (`readonly`, `const`).
- **Montants** : entiers en FCFA, jamais de flottant ; formatage `12 000 FCFA` (espace
  insécable) par une seule fonction partagée.
- **Dates** : fuseau `Africa/Douala`, horloge injectée.
- **Aucun `console.log`, `debugger`, `dd()` ou `var_dump()` laissé dans le code.**
- **Aucune chaîne d'interface en dur** : elle va dans les fichiers de messages (i18n prévu,
  docs/commun/05 §6) ou vient de l'administration.

## Avant de conclure

- [ ] Tout identifiant est-il en anglais, conforme à commun/02 et au glossaire ?
- [ ] Chaque abstraction répond-elle à un besoin **présent et nommé** ?
- [ ] Chaque commentaire porte-t-il un invariant non déductible du code ?
- [ ] Aurais-tu pu faire **plus simple** à couverture de test égale ?
