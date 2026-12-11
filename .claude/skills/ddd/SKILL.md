---
name: ddd
description: Conventions DDD de LTDD-STORE (e-commerce streetwear, commande par WhatsApp). À charger avant d'écrire ou modifier du code métier — entités, value objects, énumérations, ports de repository, erreurs métier, événements — ou pour situer un concept dans le bon module. Donne le langage ubiquitaire, les modules, les invariants métier (prix affiché, stock, commande, consentement) et les anti-patterns.
---

# DDD : Domain-Driven Design (LTDD-STORE)

> Réf : `docs/commun/00-vue-ensemble.md` (glossaire), `docs/commun/02-modele-de-donnees.md`
> (entités, champs, règles de calcul), `docs/commun/07-decisions-et-arbitrages.md`. Le code est
> en anglais : glossaire dans le skill `clean-code`.

## Principes

1. **Modules métier, pas modules techniques.** Un module par concept (`catalog`, `campaigns`,
   `orders`, `content`…, liste dans le skill `code-structure`). Chaque module possède ses entités
   et ses tables ; un autre module n'y accède que **par un port**.
2. **Le métier ne dépend de rien.** La couche application d'un module (entités, value objects,
   règles, cas d'usage) est du **TypeScript pur** : ni `next`, ni `react`, ni `@prisma/client`,
   ni HTTP, ni horloge système. Les dépendances entrent par des **ports** injectés ; les types
   Prisma sont convertis par `toDomain` / `toPrisma` dans l'adaptateur. Dans `docs/`,
   « `domain/` » désigne cette couche.
3. **Entités et invariants.** L'état est modifié par des méthodes métier intentionnelles
   (`publish()`, `confirm()`, `cancel()`), pas par des setters. Un invariant est garanti à la
   construction ou dans la méthode qui mute, jamais « par l'appelant ».
4. **Références par identité** entre modules (`productId`, `variantId`), jamais d'objet d'un autre
   module embarqué.
5. **Value Objects** immuables et auto-validés : `Money` (entier FCFA), `Slug`, `PhoneNumber`
   (format camerounais `237…`), `OrderReference` (`{prefix}-{YYMMDD}-{NNNN}`), `DateRange`.
   Cherche dans `shared/` avant d'en créer un.
6. **Erreurs métier nommées par intention** : `InsufficientStock`, `MissingConsent`,
   `SlugAlreadyTaken`, `CampaignNotActive`, `ProductNotFound`. Règle métier attendue → résultat
   ou erreur typée ; situation anormale → exception.
7. **Statuts calculés, jamais saisis** quand la spec le dit : statut d'une campagne
   (`disabled | scheduled | active | ended`), `isNew`, disponibilité d'une variante.

## Langage ubiquitaire

*Vitrine* (site public, sans compte client ni paiement en ligne), *administration* (`/admin`),
**produit** et **variante** (produit × couleur × taille), **prix de référence** et **prix
affiché**, **campagne** (soldes, promotion, vente flash), *série*, *marque*, *catégorie* (types :
public, article), **commande transmise par WhatsApp**, *référence de commande*, *zone de
livraison*, *retrait*, **ambassadeur** et son *accord de droit à l'image*, *récompense*,
*partenaire*, *page à blocs*, *médiathèque*, *corbeille*, *journal*, les quatre **rôles** (SA, AB,
ED, GC).

## Invariants métier : à garantir dans la couche application, avec tests

1. **Prix affiché** (`ComputeDisplayPrice`, module `campaigns`, docs/commun/02 §6) :
   `base = variant.price ?? product.basePrice` ; campagnes actives à l'instant `t` qui ciblent le
   produit, sans exclusion ; **une seule remise** : priorité la plus haute, à égalité le prix le
   plus bas ; `percentage` arrondi à 100 FCFA, `amount` plancher 0, `fixedPrice` saisi. **Jamais
   stocké**, identique sur carte, modale, panier, récapitulatif et message WhatsApp.
2. **Commande** (`SubmitOrder`, module `orders`) : prix et stock **revérifiés par le serveur** ;
   prix **figés** dans `OrderLine.unitPrice` ; commande **enregistrée avant** l'ouverture de
   WhatsApp, avec la **même référence** que dans le message ; le site ne suppose jamais que le
   message est parti. Statuts : `submitted → confirmed → preparing → delivered`, ou `cancelled`,
   ou `expired` (tâche planifiée).
3. **Stock** : quantité commandable ≤ `stock` ; décrément par défaut à la **confirmation**
   (`ConfirmOrder` → `ReserveStock`), en transaction, refus `InsufficientStock` (point « à
   arbitrer », paramétrable).
4. **Message de contact** enregistré avant la redirection WhatsApp (3 s).
5. **Ambassadeur** : publication refusée sans `consentDate` et `consentDocumentId`
   (`MissingConsent`) ; masqué après `consentEndDate`.
6. **Récompense** : organisateur, catégorie, photo du trophée, attestation et au moins une photo
   de cérémonie obligatoires.
7. **Slug** : unique dans son périmètre ; changer un slug crée une `Redirect` ; les slugs réservés
   des routes publiques sont refusés.
8. **Suppression** : logique (`deletedAt`, corbeille 30 jours) ; bloquée si l'élément est
   référencé (marque avec séries, couleur utilisée, média utilisé…).
9. **Contenus** : rien d'affiché n'est en dur ; la marque LTDD, les pages système (Accueil,
   Store, Contact) ne sont pas supprimables.
10. **Devise exacte** « Le Temps De Dieu n'est pas celui des Hommes. » ; ancienne devise et
    `#ToujoursBienTravaillerEtAttendre` interdits.

## Communication entre modules

- Un module expose un **port public** (interface + types) ; les autres en dépendent, jamais de
  ses tables ni de ses fichiers internes.
- Exemples : `orders` demande le prix à `campaigns` et le stock à `catalog` par leurs ports ;
  `media` calcule les usages d'un média via les ports des modules qui le référencent.
- Un effet de bord inter-modules (journal, invalidation du cache) passe par un port explicite ou
  un événement de domaine nommé au passé (`OrderSubmitted`, `ProductPublished`), publié par le
  cas d'usage après succès. Pas de bus d'événements générique avant un besoin réel.

## Anti-patterns à refuser

- Logique métier dans une route, un contrôleur, un composant ou un modèle d'ORM.
- Prix remisé stocké en base, ou recalculé côté client.
- Commande ou message de contact non enregistré avant l'ouverture de WhatsApp.
- Un module qui lit les tables d'un autre.
- Fuite de l'ORM ou du framework dans la couche application.
- `new Date()` dans une règle métier (utilise le port `Clock`, fuseau `Africa/Douala`).
- Valeur « à arbitrer » codée en dur au lieu d'un paramètre.

## Checklist avant de valider

- [ ] Le concept est-il dans le bon module ? Identifiants en anglais (commun/02, glossaire) ?
- [ ] La couche application reste-t-elle pure ?
- [ ] Invariants garantis à la construction / dans la méthode métier, et testés ?
- [ ] Accès externes par un port, horloge injectée ?
- [ ] Un VO existant dans `shared/` aurait-il suffi ?
- [ ] Se combine avec les skills `tdd` et `hexagonal`.
