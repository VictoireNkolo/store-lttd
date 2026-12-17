# 02 · Modèle de données

Ce document part du CDC ch. 21 et des fichiers de la maquette (`data/produits.json`, `data/partenaires.json`, `data/contenus.json`, `data/demo-admin.json`).

**Le code est en anglais** (décision du 1er déc. 2026) : les noms de modèles (PascalCase), de champs (camelCase) et les valeurs d'énumération ci-dessous sont **les identifiants à utiliser dans le code et dans Prisma**. Le titre de chaque entité donne aussi son nom français, celui du CDC et de l'interface. La traduction des termes suit le glossaire du skill `clean-code`. Les clés des fichiers `data/*.json` restent en français : le seed les traduit. Le module propriétaire de chaque entité est indiqué dans le skill `code-structure`.

Champs communs à la plupart des entités, notés **[common]** dans les tableaux :
- `id` (cuid) ;
- `status` (`draft | published | hidden | archived`) ;
- `position` (int, ordre d'affichage) ;
- `createdAt`, `createdBy`, `updatedAt`, `updatedBy` ;
- `deletedAt` (corbeille, null sinon).

Champs SEO, notés **[seo]** : `seoTitle` (≤ 60), `seoDescription` (≤ 160), `seoImageId`.

## 1. Catalogue (module `catalog`)

### CategoryType (type de catégorie)
| Champ | Type | Règle |
|---|---|---|
| name, slug | string | Slug unique, utilisé dans les filtres d'URL (`public`, `article`) |
| assignment | `single \| multiple` | `public` = multiple, `article` = single |
| required | bool | Requis pour publier un produit |
| showInFilters, showInMenu, showOnHome | bool | Affichage : filtre du Store, menu principal, tuiles de l'accueil |
| [common] | | Suppression impossible tant que des catégories y sont rattachées |

### Category (catégorie)
| Champ | Type | Règle |
|---|---|---|
| name, slug, description | string | Slug unique par type |
| typeId | → CategoryType | obligatoire |
| parentId | → Category ? | 2 niveaux au maximum, même type que le parent |
| imageId, bannerId | → Media ? | Tuile et bannière de page, chacune avec son texte alternatif |
| sizeChartId | → SizeChart ? | Grille par défaut des produits (types d'article) |
| showOnHome, showInMenu | bool | — |
| [common] [seo] | | Suppression : réaffectation des produits obligatoire, ou masquage |

Données initiales (seed) :
- **Public** : Hommes, Femmes, Enfants, Cross.
- **Type d'article** : T-shirts, Vestes, Chapeaux, Ensembles, Démembrés, Shorts, Joggings, Chemises, Chaussures, Chaussettes, Sacs / Sacoches. Le libellé « Démembrés » reste à confirmer.

Les **noms** sont des contenus (en français, administrables) ; seuls les identifiants de code sont en anglais.

### Brand (marque)
`name`, `slug`, `logoDarkId`, `logoLightId`, `bannerId`, `description`, `links` (string[]), `showOnHome` (bool), [common] [seo]. LTDD est la marque principale et ne peut pas être supprimée. La suppression d'une marque est bloquée tant que des séries ou des produits y sont rattachés.

### Series (série)
`name`, `slug`, `brandId` (obligatoire), `description`, `visualId`, `background` (`light | dark` : fond neutre sur lequel le visuel s'affiche intact), `collection` (saison), `featured` (mise en avant), [common] [seo]. Suppression bloquée tant que des produits y sont rattachés.

Seed : Les Horloges, Bandeau, Cadran d'or, Le Temps Coule, Main du Temps.

### Color (couleur)
`code` (slug unique), `name`, `hex` (pastille), `position`. Les pastilles reprennent les variables `--swatch-*` de la charte. Une couleur utilisée par un produit ne peut pas être supprimée.

### SizeChart (grille de tailles)
`slug`, `name`, `sizes` (string[] ordonné), `guide` (tableau de mesures : JSON `{columns: string[], rows: string[][]}`).

Seed :
- `adult` : XS, S, M, L, XL, XXL, XXXL ;
- `child` : 4A à 14A ;
- `shoe` : 38 à 45 ;
- `one-size` : Unique.

### Attribute (caractéristique, référentiel)
`key`, `label`, `position`. Seed (clés) : `material`, `fit`, `print`, `composition`, `care`, `dimensions`, `origin` (libellés en français : matière, coupe, impression…).

### Product (produit)
| Champ | Type | Règle |
|---|---|---|
| ref | string unique | Format `LTDD-{TYPE}-{NNN}` (TS, HD, CA, EN…), saisi |
| slug, name | string | — |
| shortDescription, description | string, JSON riche | — |
| brandId, seriesId? | → | La série appartient à la marque |
| categories | n-n → Category | Respecte `assignment` et `required` de chaque type |
| attributes | JSON `{key: value}` | — |
| basePrice | int (FCFA) | Prix de référence, > 0 |
| sizeChartId | → SizeChart | Par défaut, celle de la catégorie d'article |
| availability | `available \| comingSoon \| unavailable` | État commercial global |
| newOverride | `auto \| yes \| no` | Nouveauté = publiée depuis moins de N jours, sauf forçage |
| bestSeller, staffPick | bool ; `staffPickPosition` | Best-seller, coup de cœur |
| relatedProducts | n-n → Product | Suggestions ; sinon automatiques (même série, puis même catégorie) |
| ambassadors | n-n → Ambassador | « Porté par » |
| publishAt | datetime ? | Publication programmée |
| addedAt | date | Sert au calcul des nouveautés |
| [common] [seo] | | |

### ProductColor (couleur d'un produit)
`productId`, `colorId`, `position` ; **médias ordonnés** (`ProductMedia` : `mediaId`, `position`). La première image de la première couleur est l'image principale.

### Variant (variante : produit × couleur × taille)
| Champ | Type | Règle |
|---|---|---|
| productId, colorId, size | | Unique ensemble |
| sku | string unique | Par défaut `{ref}-{COLOR}-{SIZE}` |
| stock | int ≥ 0 | 0 = épuisée (taille non sélectionnable pour cette couleur) |
| price | int ? | Prix spécifique facultatif ; sinon, le `basePrice` du produit |
| enabled | bool | Faux = combinaison inexistante (cellule vide dans la maquette) |

Dans la maquette, `stock[couleur][taille]` correspond à `Variant.stock`, et une taille absente correspond à `enabled=false`.

## 2. Marketing et contenus

### Campaign (campagne, module `campaigns`)
| Champ | Type | Règle |
|---|---|---|
| name, slug | | — |
| kind | `sale \| promotion \| flash` | Soldes, promotion, vente flash |
| discountType | `percentage \| amount \| fixedPrice` | `fixedPrice` : prix saisi par produit ou variante (`CampaignPrice`) |
| value | int | % ou FCFA |
| scope | `all \| categories \| brands \| series \| products \| variants` | + tables de cibles |
| exclusions | n-n → Product | — |
| startsAt, endsAt | datetime (fuseau Africa/Douala) | obligatoires |
| priority | int | La plus haute gagne |
| enabled | bool | « Désactivée » si faux |
| badge, pageSlug, intro, bannerId, mobileBannerId | | — |
| showInMenu, showCountdown, showInAnnouncementBar | bool | — |
| [seo] | | — |

Le **statut affiché est calculé**, jamais saisi (`CampaignStatus`) :
- `disabled` si `!enabled` ;
- `scheduled` si maintenant < `startsAt` ;
- `active` si `startsAt` ≤ maintenant ≤ `endsAt` ;
- `ended` sinon.

### AnnouncementBar (bandeau, messages d'annonce, module `content`)
`text` (≤ 110), `link`, `color` (`default | red | yellow | green`), `startsAt`, `endsAt`, [common].

### HeroSlide (slide du hero)
`imageId`, `mobileImageId`, `title`, `text`, `buttonLabel`, `link`, `startsAt`, `endsAt`, [common]. Seed : Entête2 (position 1), puis Entête1.

### Banner (bannière réutilisable)
`placement` (`home | store | category`), images, textes, lien, dates, [common].

### HomeSection (section de l'accueil)
`key` (`hero | trust | audiences | categories | selection | sales | series | ambassadors | story | social | partners | brands`), `title`, `subtitle`, `enabled`, `position`. Le contenu vient des modules : la section n'a pas de contenu propre, sauf la réassurance.

### TrustItem (réassurance)
`icon` (nom Lucide), `title`, `text`, [common].

### Ambassador (ambassadeur, module `ambassadors`)
`name`, `nickname`, `slug`, `profile` (« Artiste, sportif… »), `portraitId`, `bio` (≤ 280), `instagram`, `tiktok`, `otherLinks`, `lookCaption` (légende), galerie (médias et vidéos), `products` n-n, `campaigns` (texte et période), `consentDate`, `consentDocumentId`, `showOnHome`, [common].

**Règle** : un ambassadeur n'est affiché sur la vitrine que si `consentDate` et `consentDocumentId` sont renseignés. Le consentement n'expire pas (décision du 17 déc. 2026) : retirer le document le retire et masque l'ambassadeur. La publication est refusée sans `consentDate` et `consentDocumentId` (`MissingConsent`). `consentDocumentId` désigne un **PDF** du dossier média privé `consents` (`ConsentDocumentNotPdf` sinon ; décision du 16 déc. 2026) ; un ancien document qui n'est pas dans ce cas reste en place et l'ambassadeur est signalé « à régulariser ».

### Award (récompense, module `rewards`)
`name`, `slug`, `event` (obligatoire), `organizer` (obligatoire), `categoryId` (→ AwardCategory, obligatoire), `year` (int, obligatoire), `month` (int, facultatif), `location`, `laureate` (`brand | founder | ambassador | collection`), `presentation` (riche), `photoId` (obligatoire), `trophyPhotoId` (obligatoire), `certificateId` (image ou PDF, obligatoire), `ceremonyPhotos` (médias ordonnés, au moins un), `externalLink`, `products` n-n, `showOnHome`, [common] [seo].

`AwardCategory` (catégorie de récompense) : `name`, [common]. Seed : Trophée, Prix, Attestation, Nomination, Distinction.

Seed des récompenses : SGBC Awards 2020 (décembre 2020, lauréat : promoteur, `founder`).

### Partner (partenaire, module `partners`)
| Champ | Règle |
|---|---|
| name, slug, acronym | Le slug sert d'ancre `#slug`. Le sigle s'affiche à la place du logo s'il n'y en a pas. |
| categoryId | → PartnerCategory |
| role | Texte libre, ex. « Partenaire technologique IT » |
| description | ≤ 240 caractères, affichée sur la carte |
| logoDarkId, logoLightId | Facultatifs (SVG ou PNG transparent) |
| link, openInNewTab (défaut vrai) | Lien facultatif, saisi plus tard ; **sans lien, la carte n'est pas cliquable** |
| showOnHome, showOnPage | Affichage dans le bloc défilant et sur la page |
| startsAt, endsAt | Masquage automatique à `endsAt` |
| [common] | La `position` est celle du défilement |

`PartnerCategory` : `slug`, `name`, [common]. Seed : `tech` / Technologie, `graphic-design` / Création graphique, `media` / Médias, `music` / Musique, `entertainment` / Divertissement.

Seed des partenaires : `data/partenaires.json` (9 partenaires, logos reçus pour Crina Studio, CRTV, Canal 2, Trace Mboa et Bex Company).

### Page et blocs (module `content`)
`Page` : `title`, `slug`, `kind` (`system | institutional | module`), `lead` (chapeau), `blocks` (JSON ordonné, voir ci-dessous), `contact` (JSON, page Contact uniquement), [common] [seo]. `PageVersion` : `pageId`, `content` (instantané JSON), `authorId`, `createdAt`.

Types de blocs (`blockType`, back-office/07) :
- `section` : surtitre, titre, accroche, texte riche, image, légende ;
- `text` : titre, texte riche ;
- `faq` : titre du groupe, items `[question, answer]` ;
- `quote` : texte ;
- `button` : libellé, lien, style ;
- `timeline` (frise) : items `[year, title, text, image?]` ;
- `values` : items `[icon, title, text]` ;
- `gallery` : images ;
- `video` : URL YouTube ou Facebook, légende.

Pages système non supprimables : Accueil, Store, Contact. Pages de module (contenu géré par leur module) : Ambassadeurs, Rewards, Partenaires. Les **slugs** des pages restent en français (URL publiques).

### Menu
`MenuItem` : `location` (`main | footerShop | footerHelp | footerBrand`), `label`, `targetType` (`page | category | brand | series | campaign | store | external`), `targetId`, `url` (si externe), `parentId`, `position`, `status`.

### Media (module `media`)
`storageKey`, `folder` (`products | series | brand | partners | pages | other`), `mime`, `sizeKb`, `width`, `height`, `alt`, `focalPoint` (x, y), `crop` (recadrage manuel au rectangle : `cropLeft`, `cropTop`, `cropWidth`, `cropHeight` en dix-millièmes de l'original, tous ou aucun ; décision du 17 déc. 2026 ; les tailles générées viennent de cette zone, `width` et `height` sont alors ceux de la zone), `formats` (JSON des tailles générées). Les **utilisations** sont calculées par les références des autres entités (via les ports des modules) : le média ne peut pas être supprimé s'il est utilisé.

### Redirect (redirection, module `seo`)
`fromPath` (unique), `toPath`, `origin` (`automatic | manual`), `createdBy`, `createdAt`. Créée automatiquement à chaque changement de slug (produit, catégorie et son type, série, marque, page, campagne) ou à la main dans Référencement. Toujours une 301, vers une adresse **finale** : jamais de chaîne (A→B→C devient A→C) ni de boucle (revenir à l'ancien slug supprime la redirection qui partait de cette adresse).

## 3. Réseaux sociaux (module `social`)

- `SocialAccount` : `network` (`facebook | instagram | tiktok | youtube | x | whatsappChannel`), `name`, `url`, `showOnSite` (bool), `state` (`connected | expired | disconnected | manual`), `encryptedToken`, `expiresAt`, `position`.
- `SocialPost` (publication) : `contentType` / `contentId` ou `link`, `accounts` (n-n), `texts` (JSON par réseau), `visuals`, `scheduledAt`, `statusByNetwork` (JSON : `draft | scheduled | published | failed`, `publishedUrl`, `failureReason`), `authorId`.
- `Share` (partage, statistiques) : `channel`, `contentType`, `contentId`, `createdAt`.

## 4. Commandes et relation client

### Order (commande, module `orders`)
| Champ | Type | Règle |
|---|---|---|
| reference | string unique | `{prefix}-{YYMMDD}-{NNNN}`, compteur par jour, ex. `CMD-261201-0007`. Préfixe paramétrable (défaut `CMD`). |
| customer | name, phone, email? | — |
| fulfillment | `delivery \| pickup` ; zoneId?, city/district, address/landmark | Livraison ou retrait |
| lines | `OrderLine` : variantId, productRef, productName, color, size, quantity, **unitPrice figé**, basePrice, campaignId? | Les prix sont figés à la transmission |
| subtotal, discount, deliveryFee (int ?), total | int | `deliveryFee` null = « à confirmer » |
| customerNote, internalNote | text | — |
| whatsAppMessage | text | Message exact généré |
| status | `submitted \| confirmed \| preparing \| delivered \| cancelled \| expired` | Transmise, confirmée, en préparation, livrée, annulée, expirée |
| history | `OrderStatusHistory` : status, changedAt, authorId | — |
| utmSource | JSON | Statistiques par réseau |

### ContactMessage (message de contact, module `contact`)
`name`, `phone?`, `subject`, `message`, `source` (page ou bouton ayant prérempli l'objet), `status` (`submitted | handled | archived`), `createdAt`.

### DeliveryZone (zone de livraison, module `delivery`)
`name`, `fee` (int ? : null = à confirmer), `leadTime`, [common]. Seed :
| Zone | Tarif | Délai |
|---|---|---|
| Yaoundé centre | 1 000 FCFA | 24 h |
| Yaoundé périphérie | 1 500 FCFA | 24 à 48 h |
| Douala | 2 500 FCFA | 48 à 72 h |
| Autre ville | à confirmer | à confirmer |

## 5. Administration (modules `identity`, `audit`, `settings`)

- `User` (utilisateur) : `name`, `email` unique, `passwordHash` (Argon2id), `roleId`, `status` (`active | disabled`), `lastLoginAt`, `failedAttempts`, `lockedUntil`, `mustChangePassword`.
- `Role` : `code` (`SUPER_ADMIN`, `SHOP_ADMIN`, `EDITOR`, `ORDER_MANAGER` ; SA, AB, ED, GC dans les specs), `name`, `permissions` (JSON `{key: 'manage' | 'read' | null}`). Voir back-office/02.
- `Session` : `id` (aléatoire 256 bits, seul le hash est stocké), `userId`, `expiresAt`, `lastActivityAt`, `ip`, `userAgent`.
- `OneTimeToken` (jeton à usage unique) : `purpose` (`passwordReset | activation`), haché, `expiresAt` (1 h).
- `AuditLogEntry` (journal) : `userId?`, `action`, `module`, `entityType`, `entityId`, `before` (JSON), `after` (JSON), `ip`, `createdAt`.
- `AdminNotification` (notification de l'administration, module `notifications`, décision du 17 déc. 2026) : `userId` (destinataire), `kind` (`stock.lowStock`, `stock.soldOut`…), `permission` (module à lire pour la voir), `subjectKey` (élément concerné), `data` (JSON des valeurs du texte), `href`, `readAt?`, `createdAt`. Au plus une notification non lue par destinataire, type et élément (index unique partiel).
- `Setting` (configuration, clé/valeur JSON, un enregistrement par groupe) : `identity`, `contactDetails`, `whatsapp`, `commerce`, `appearance`, `animations`, `heroSlider`, `partnersBlock`, `featured`, `fulfillment`, `sharing`, `footer`, `notifications`, `maintenance`, `rewardsPage`, `partnersPage`. Valeurs de départ : `data/contenus.json` → `parametres`, `accueil.slider`, `accueil.animations`, `pied_de_page`…

## 6. Règles de calcul (couche Application des modules, testées unitairement)

### Prix affiché d'une variante à l'instant t (`ComputeDisplayPrice`, module `campaigns`)
1. `base` = `variant.price` s'il existe, sinon `product.basePrice`.
2. Campagnes candidates : `enabled`, `startsAt ≤ t ≤ endsAt`, dont le `scope` contient le produit ou la variante, sans exclusion.
3. Retenir la campagne de **priority** la plus haute. En cas d'égalité, retenir celle qui donne le prix le plus bas.
4. Calculer le prix remisé :
   - `percentage` : `round(base × (1 − v/100), 100 FCFA)` ;
   - `amount` : `max(0, base − v)` ;
   - `fixedPrice` : prix saisi.
5. Le prix remisé (`displayPrice`) n'est **jamais stocké**. Il est identique sur les cartes, la modale, le panier, le récapitulatif et le message WhatsApp.

### Disponibilité d'une variante (module `catalog`)
- `enabled=false` : non proposée.
- `stock=0` : épuisée, `soldOut` (affichée barrée, non sélectionnable).
- `0 < stock ≤ seuil` (`commerce.lowStockThreshold`, défaut 2) : « Dernières pièces », `lowStock`.
- `product.availability = comingSoon` : aucune variante commandable, bouton « Me prévenir sur WhatsApp ».

### Stock
La quantité commandable est ≤ `stock`. Le moment du décrément est **à arbitrer** (CDC 24). Par défaut : décrément à la **confirmation** de la commande dans l'admin (`ConfirmOrder` → `ReserveStock`), dans une transaction, avec un refus si le stock est devenu insuffisant (`InsufficientStock`).

### Nouveauté (`isNew`)
`newOverride = yes`, ou bien (`auto` et `publishAt` > maintenant − N jours), avec N = `featured.newDays`.

## 7. Données de départ (seed)

Le seed (`prisma/seed/`, un seeder par module, voir le skill `sql-query`) lit les fichiers de la maquette et **traduit leurs clés françaises** vers les identifiants ci-dessus.

| Fichier | Contenu | En production ? |
|---|---|---|
| `data/produits.json` | Référentiels (marques, types, catégories, séries, couleurs, grilles, seuil, campagnes, livraison) et 26 produits avec stock | Référentiels : oui. Produits, prix et stocks : **indicatifs**, à remplacer. |
| `data/partenaires.json` | 5 catégories et 9 partenaires | Oui (liens à saisir) |
| `data/contenus.json` | Pages et blocs (À propos, Contact, pages d'information), accueil (sections, slides, bandeau, réglages), menus, pied de page, paramètres, réseaux, liste des médias, ambassadeurs, Rewards | Oui comme point de départ. Les textes en latin sont à remplacer. |
| `data/demo-admin.json` | Commandes, messages, utilisateurs et journal **fictifs** | **Non**, uniquement pour le développement et la démonstration |

Les images sont dans `maquette/assets/images/` (`produits`, `series`, `marque`, `partenaires`) et les logos dans `graphic_charter/01_Logos/`. Le seed les importe dans la médiathèque.
