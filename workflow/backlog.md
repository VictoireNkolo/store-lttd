# Backlog LTDD-STORE · plan d'action global

Plan de réalisation de toute la plateforme, établi à partir du **CDC v2.11** (`docs/CDC.pdf`) et
de ses traductions en spécifications (`docs/`). Ce fichier garde **ce qui reste à faire** : on coche
au fil de l'eau, on ajoute ce qu'on découvre, on ne supprime pas une ligne sans la cocher ou la
barrer avec une raison.

**Légende** : `[x]` fait (testé) · `[~]` partiel (voir la note) · `[ ]` à faire · `🔄` en cours
(branche indiquée ; coché dans la branche, visible ici après la fusion dans `develop`) · `⚠` décision ou
information attendue de Victoire.

**Règle de fin d'un élément** : code en anglais, critères `[FO-x.y]` / `[BO-x.y]` couverts par des
tests, vérifié à 390 px et 1440 px, lint, typecheck et tests verts (CLAUDE.md, skill `tdd`).

**Ordre** : on commence par l'administration (décision du 12 déc. 2026), puis la vitrine
module par module, en suivant CLAUDE.md §6 pour le reste.


<!-- summary:start -->
## Résumé de l'avancement

**Réalisation globale : 86 %** (130 éléments faits, 7 partiels, 18 à faire, dont 1 en cours). Un élément partiel compte pour moitié.

| Lot | État | Faits | Partiels | À faire | En cours | Réalisation |
|---|---|---|---|---|---|---|
| Lot 0 · Socle technique | ✅ Terminé | 8 | 0 | 0 | 0 | ██████████ 100 % |
| Lot 1 · Administration : accès et sécurité | 🟨 À terminer | 13 | 0 | 1 | 0 | █████████░ 93 % |
| Lot 2 · Administration : coquille et composants communs | 🔄 En cours | 17 | 1 | 1 | 1 | █████████░ 92 % |
| Lot 3 · Administration : catalogue | 🟨 À terminer | 10 | 2 | 0 | 0 | █████████░ 92 % |
| Lot 4 · Médiathèque | 🟨 À terminer | 11 | 0 | 1 | 0 | █████████░ 92 % |
| Lot 5 · Paramètres, utilisateurs et journal | ✅ Terminé | 7 | 0 | 0 | 0 | ██████████ 100 % |
| Lot 6 · Soldes, promotions et prix affiché | 🟨 À terminer | 10 | 0 | 1 | 0 | █████████░ 91 % |
| Lot 7 · Vitrine : gabarit et navigation | ✅ Terminé | 5 | 0 | 0 | 0 | ██████████ 100 % |
| Lot 8 · Store, séries, marques, recherche et fiche produit | ✅ Terminé | 5 | 0 | 0 | 0 | ██████████ 100 % |
| Lot 9 · Panier et commande WhatsApp | 🟨 À terminer | 7 | 0 | 2 | 0 | ████████░░ 78 % |
| Lot 10 · Commandes, messages et tableau de bord | 🟨 À terminer | 8 | 0 | 1 | 0 | █████████░ 89 % |
| Lot 11 · Accueil et marketing | ✅ Terminé | 8 | 0 | 0 | 0 | ██████████ 100 % |
| Lot 12 · Pages de contenu | 🟨 À terminer | 0 | 2 | 0 | 0 | █████░░░░░ 50 % |
| Lot 13 · SEO, partage et réseaux sociaux | 🟨 À terminer | 13 | 2 | 1 | 0 | █████████░ 88 % |
| Lot 14 · Exploitation | 🟨 À terminer | 8 | 0 | 7 | 0 | █████░░░░░ 53 % |
| Lot 15 · Recette et mise en ligne | ⬜ À faire | 0 | 0 | 3 | 0 | ░░░░░░░░░░ 0 % |

Calculé par `pnpm backlog:summary` à partir des cases ci-dessous ; relancé à chaque fusion dans `develop`.
<!-- summary:end -->

---

## Décisions et informations attendues

| # | Sujet | Défaut appliqué en développement | Statut |
|---|---|---|---|
| D1 | **Version de PostgreSQL** | **Tranché le 12 déc. 2026 : PostgreSQL 19** en développement et en production (`stack/backend.md` mis à jour) | Décidé · reste le serveur intégré `pnpm db:start` (encore en 16, lot 0) |
| D2 | Moment du décrément du stock (CDC 24) | À la confirmation de la commande, paramétrable | **Validé le 12 déc. 2026** |
| D3 | Format de la référence de commande | `CMD-AAMMJJ-NNNN`, préfixe paramétrable | **Validé le 12 déc. 2026** |
| D4 | Libellé « Démembrés » | Conservé, modifiable | commun/07 §2 |
| D5 | Zones et tarifs de livraison définitifs | 4 zones de `produits.json`, modifiables dans l'admin | **Validé le 12 déc. 2026** |
| D6 | Numéro WhatsApp professionnel | `237679175746`, paramétrable | **Validé le 12 déc. 2026** |
| D7 | Best-sellers manuels ou calculés | **Manuel** (sélection par l'admin) ; le mode automatique n'est pas développé en V1 | **Décidé le 12 déc. 2026** |
| D8 | Import CSV des produits | Non développé en V1 | commun/07 §2 |
| D9 | ~~CAPTCHA après 3 échecs de connexion~~ | **Abandonné le 12 déc. 2026** : e-mail + mot de passe, verrouillage et limitation par IP suffisent | Décidé (BO-01 §2 mis à jour) |
| D10 | ⚠ Hébergement, domaine, adresse d'envoi des e-mails | Mailpit en développement | **En attente** : défini une fois l'hébergeur choisi |
| D11 | Comptes officiels des réseaux, application Meta ; **pas d'API X** (décision du 12 déc. 2026) | Mode manuel ; **tout est saisi dans l'admin** (décision du 12 déc. 2026) : identifiants des applications et clés d'API dans Paramètres › Intégrations (SA, chiffrés), comptes dans Réseaux sociaux | commun/07 §2 (saisie faite au lot 5 ; restent le retrait de X et les comptes, lot 13) |
| D13 | Stockage des médias en production | **Disque du serveur**, pas de S3 (décision du 12 déc. 2026, pas de frais externes) | Décidé (`stack/backend.md` mis à jour) |
| D12 | Durées de conservation | Commandes supprimées après 12 mois (décision du 15 déc. 2026, remplace « 3 ans » et l'anonymisation), messages 12 mois, journal 12 mois ; administrables dans Paramètres > Conservation | commun/05 §5 |

---

## Lot 0 · Socle technique — fait

- [x] Next.js 15, TypeScript strict, Tailwind 3.4 + preset et jetons de la charte, ESLint (frontières, valeurs arbitraires)
- [x] Prisma 6 multi-fichiers, PostgreSQL (extensions `unaccent`, `pg_trgm`), migration initiale
- [x] Noyau partagé (prix FCFA, slug, horloge, UnitOfWork), logger pino
- [x] Module `identity` : matrice des droits (BO-02.1, BO-02.2 en unitaire), règle de mot de passe, `admin:create`
- [x] Module `audit` : port public `AuditLog`, adaptateur Prisma avec masquage des secrets
- [x] Vitest (unitaire, intégration) et Playwright (390 px, 1440 px)
- [x] Base de développement sur le PostgreSQL de Laragon (rôle `ltdd`, bases `ltdd_store` et `ltdd_store_test`)
- [x] D1 (PostgreSQL 19) : passer le serveur intégré `pnpm db:start` (`embedded-postgres` 16, `scripts/dev-database.mjs`, `.data/pg16`) en 19 s'il existe une version 19, sinon le retirer ; mettre à jour README, `.env.example` et le skill `code-structure` **Fait (14 déc. 2026)** : `embedded-postgres` 19.0.0-beta.20 (PostgreSQL 19.0 démarré et vérifié), données dans `.data/pg19`, README, `.env.example` et skill `code-structure` à jour.

## Lot 1 · Administration : accès et sécurité (CDC 12, 13 · BO-01, BO-02)

- [x] Connexion e-mail + mot de passe, message générique, temps de réponse constant (BO-01.2)
- [x] Verrouillage 15 min après 5 échecs consécutifs ; limitation de débit par IP (20 échecs / 15 min) (BO-01.2)
- [x] Sessions serveur : jeton 256 bits (seul le hash est stocké), cookie `HttpOnly` / `Secure` / `SameSite=Lax`, régénéré à la connexion, expiration après 30 min d'inactivité (BO-01.4)
- [x] Garde de session sur toutes les pages `/admin/*` avec retour vers la page demandée (`next` validé, pas de redirection ouverte) (BO-01.1)
- [x] Déconnexion ; compte désactivé = sessions supprimées (BO-01.5)
- [x] Mot de passe oublié : lien à usage unique 1 h, haché, réponse uniforme ; sessions fermées après réinitialisation (BO-01.3)
- [x] Changement de mot de passe obligatoire à la première connexion (`admin:create`, BO-11 §4)
- [x] `requireAdminPermission(key, level)` côté serveur sur chaque page et chaque action, 403 (`forbidden()`) + journal ; écran « Accès refusé » ; E2E du 403 et de la lecture seule (BO-02.1, BO-02.4)
- [x] Journal : connexions réussies et échouées (IP), verrouillages, déconnexions, accès refusés, réinitialisations (BO-10 §3)
- [x] E2E : redirection sans session → connexion → retour ; verrouillage ; changement obligatoire ; déconnexion ; réinitialisation via Mailpit (ignoré sans Mailpit)
- [x] Avertissement 2 min avant l'expiration avec « Rester connecté » (BO-01 §3)
- ~~CAPTCHA après 3 échecs depuis une IP (D9)~~ : abandonné (décision du 12 déc. 2026)
- [x] Délai d'inactivité de la session modifiable dans Paramètres (décision du 12 déc. 2026) : nouveau paramètre lu par `identity` via `SettingsReader` (30 min par défaut, bornes à fixer, par ex. 5 à 240 min), `SESSION_IDLE_MINUTES` devient la valeur initiale du seed ; l'avertissement 2 min avant l'expiration suit la nouvelle valeur **Fait (14 déc. 2026)** : groupe `security` (SA uniquement, onglet Sécurité), `sessionIdleMinutes` de 5 à 240 (30 par défaut) lu par `identity` via `settings.reader` à chaque requête ; `SESSION_IDLE_MINUTES` = valeur initiale du seed ; avertissement 2 min avant suit la valeur.
- [x] Refus des 1 000 mots de passe les plus courants (BO-01 §2) — fait le 15 déc. 2026 : liste SecLists `xato-net-10-million-passwords-1000` (997 entrées uniques en minuscules) + termes de la marque, règle pure `checkPasswordPolicy` (violation `tooCommon`, message français dédié), unitaires et E2E sur l'écran de changement.
- [ ] Production : faire écraser `X-Forwarded-For` par le proxy (sinon la limite par IP se contourne en changeant cet en-tête)

## Lot 2 · Administration : coquille et composants communs (CDC 14 · BO-03, BO-04)

- [x] `AdminShell` : menu latéral par groupes dans l'ordre du CDC 14.1, filtré par permissions (les écrans pas encore construits sont masqués), tiroir à 390 px (BO-03.1)
- [x] Barre haute : titre du module, « Voir la vitrine », thème de l'admin (cookie séparé), utilisateur et rôle, déconnexion. Compteurs Commandes (lot 10) et Messages non lus par le port `ContactInboxCounter` (15 déc. 2026)
- [x] Bandeau « Consultation seule » et écran « Accès refusé » en 403 (BO-02.4)
- [x] Composants de la charte : bouton (variantes), champ, mot de passe, liste, case, zone de texte, badge de statut, boîte de confirmation (`alertdialog`), onglets, pagination, panneau dépliable, **interrupteur** (`SwitchField`), **tiroir d'édition** (`EditDrawer` : focus piégé, Échap, retour du focus, de droite à gauche ; types, catégories, marques, séries, couleurs, grilles et caractéristiques s'y éditent) et **toasts** (`ToastContext`, 4 s, `role="status"`) (15 déc. 2026). Les erreurs de formulaire restent à côté du formulaire
- [x] Listes : recherche (délai de 250 ms) et filtres dans l'URL, **tri par colonne** dans l'URL, **filtres en puces** avec « Effacer », pagination 25, état vide (BO-03.2, 15 déc. 2026). Briques réutilisables dans `src/shared/ui/` (`ListSearch`, `SortHeader`, `FilterChips`, `Selection`) et `src/shared/http/list-params.ts`, appliquées à la liste des produits ; les autres listes de l'admin (commandes, messages, journal, etc.) gardent leurs filtres actuels et pourront les reprendre
- [x] Ordre par glisser-déposer (`@dnd-kit`) avec alternative clavier (poignée Espace + flèches, boutons monter / descendre) et annonces pour lecteurs d'écran (BO-03.2, 15 déc. 2026) : couleurs, grilles, caractéristiques, types et catégories, marques, séries (enregistré tout de suite, toast « Ordre enregistré ») et blocs des pages (état du formulaire). Les slides, bandeaux, menus et partenaires gardent leurs flèches (`MoveButtons`)
- [x] Actions groupées sur les produits : publier, masquer, archiver, supprimer, avec confirmation, droit `products` en gestion vérifié à chaque requête, règles d'une action seule pour chaque produit (contrôle de publication, journal) et compte rendu des produits refusés (BO-03.2, 15 déc. 2026). À étendre aux autres listes avec leur module
- [x] Corbeille du catalogue : suppression logique des types, catégories, marques, séries **et produits**, écran `/admin/corbeille` (restaurer, date de purge), restauration refusée avec les dépendances expliquées (série, marque, catégorie, type ou parent encore dans la corbeille) (BO-03.4, 15 déc. 2026). **Purge définitive à 30 jours faite (15 déc. 2026, lot 14)** : `POST /api/cron/trash`. Les corbeilles des autres modules sont branchées à l'écran (voir la ligne `feature/decisions-2026-12-16` plus bas)
- [x] **Guide des tailles = tableau + texte libre** (décision du 16 déc. 2026, BO-05 §4, FO-07 §8) : texte riche facultatif par grille (`SizeChart.guideText`, Tiptap, assaini par le serveur comme la description produit), saisi dans `/admin/referentiels`, affiché au-dessus du tableau dans la modale produit et sur `/guide-des-tailles` ; un guide peut n'avoir que le texte (« Taille unique ») ; migration, Zod, journal avant / après, tests unitaires, d'intégration et E2E **(16 déc. 2026)**
- [x] **Aperçu d'un produit = la modale de la vitrine** (décision du 16 déc. 2026, BO-03.5) : `/apercu/produit/<jeton>` rend le même composant que `/store/produit/[slug]`, construit par `StorefrontCatalog.previewProduct` (prix affiché calculé par le serveur, y compris brouillon, masqué ou programmé), sans moyen de commander, d'ajouter au panier, de partager ni de fermer (bandeau « Aperçu non publié ») ; le serveur refuse de toute façon un produit non publié **(16 déc. 2026)**
- [x] **Corbeille de tous les modules** (décision du 16 déc. 2026, BO-03.4) : `/admin/corbeille` couvre aussi campagnes, zones de livraison, pages, partenaires, ambassadeurs et récompenses ; chaque module expose son port public `TrashBin`, listage filtré par le droit `read`, restauration avec `manage` (vérifié côté serveur), dépendances expliquées, contrôle de restauration (campagne désactivée, élément masqué, page jamais remise en ligne seule), journal avant / après, `revalidateTag` du module ; purge à 30 jours inchangée **(16 déc. 2026)**
- [x] Page restaurée avec le statut qu'elle avait avant sa suppression (décision du 16 déc. 2026) : colonne `Page.statusBeforeDeletion`, remplie à la suppression, rendue à la restauration ; contenu publié disparu = masquée ; pages supprimées avant la décision : ancienne règle. **Fait (16 déc. 2026)**
- [x] **Variante déjà commandée = jamais supprimable** et **toasts de toutes les confirmations en haut à droite** (décisions du 16 déc. 2026) : aucun changement de code, specs BO-03 §5 et BO-05 alignées **(16 déc. 2026)**
- [x] Corrections après relecture **(16 déc. 2026)** : les catégories de partenaires et de récompenses comptent aussi les éléments en corbeille et refusent la suppression avec « dont N dans la corbeille » (plus d'erreur de clé étrangère, plus de récompense qui perd sa catégorie) ; une constante `RefreshTargets` par module (tags et chemins), utilisée par ses actions et par la corbeille (la restauration d'un partenaire ou d'une récompense invalide aussi `home`) ; politique de la corbeille dans `TrashRegistry` (testée, libellé français exigé pour chaque type enregistré), logique de restauration dans `src/shared/trash/adapters/in/next`, bouton dans `shared/ui` ; hook `blocks` retiré ; stock envoyé au client plafonné à 99 (FO-04 : la quantité maximale d'une ligne de panier est 99) ; `guideText` typé `RichDoc | null` dans les ports
- [x] Fiabilisation de deux E2E instables sous charge (`admin-catalog-editor` : attente de l'éditeur Tiptap et des champs hydratés ; `storefront-store` : Échap pressé après le passage de la modale au conteneur hydraté) **(16 déc. 2026)**
- [x] Alerte de sortie d'un formulaire modifié : fermeture et rechargement de l'onglet, clics sur les liens de l'admin (menu compris) et fermeture d'un tiroir modifié (`LeaveGuardProvider`, BO-03.3, 15 déc. 2026). Le bouton Retour du navigateur n'est pas intercepté
- [~] 🔄 `feature/admin-tools-modules` Duplication (BO-03.6) et aperçu signé 15 min (BO-03.5) : **produits faits** (15 déc. 2026) : copie en brouillon « (copie) » avec référence et adresse uniques, couleurs, images et variantes sans stock ; aperçu par lien signé de 15 minutes (`/apercu/produit/<jeton>`, clé dérivée de `ENCRYPTION_KEY`, bandeau « Aperçu non publié »). Restent : dupliquer campagnes, bannières, slides et pages ; aperçu signé des autres contenus (l'aperçu produit est la modale de la vitrine depuis le 16 déc. 2026)
- [ ] 🔄 `feature/admin-tools-modules` À étendre aux autres modules après `feature/admin-shell` (15 déc. 2026) : briques de liste (recherche 250 ms, tri, puces) aux listes des commandes, messages, journal, campagnes, pages, partenaires, ambassadeurs et récompenses ; actions groupées hors produits ; duplication des campagnes, bannières, slides et pages ; aperçu signé des autres contenus (le jeton est générique) ; glisser-déposer des slides, bandeaux, menus et partenaires (aujourd'hui `MoveButtons`) ; interception du bouton Retour du navigateur par l'alerte de sortie. Tranché par Victoire le 16 déc. 2026 : toasts pour tous les formulaires (déjà en place), aperçu en fiche modale et corbeille de tous les modules (faits dans `feature/decisions-2026-12-16`)
- [x] Tableau de bord : animation de comptage (coupée en mouvement réduit), indicateurs, commandes à confirmer, messages non lus (nom, objet, extrait, date), stock, campagnes, plus commandés, **vitrine en un coup d'œil** et **à surveiller** (brouillons, programmés, publications sociales programmées ou en échec, consentements d'ambassadeurs sous 30 jours, partenaires sans logo ou sans lien, commandes qui expirent), chaque carte lisant son module par un port public et masquée sans le droit de lecture (BO-04.1 à BO-04.5, 15 déc. 2026). Le raccourci « Publier une bannière » est ajouté. Reste : « comptes sociaux à reconnecter », qui attend la connexion OAuth (décision D11)

## Lot 3 · Administration : catalogue (CDC 15 · BO-05)

- [x] Modèle Prisma `catalog` (types, catégories, marques, séries, couleurs, grilles, caractéristiques, produits, couleurs de produit, variantes) et migration
- [x] Seed du catalogue depuis `maquette/data/produits.json` (12 couleurs, 4 grilles, 15 catégories, 5 séries, 26 produits avec variantes et stock), idempotent
- [x] Référentiels (`/admin/referentiels`) : couleurs (pastille), grilles de tailles, caractéristiques ; suppression bloquée si utilisé. **Guide des tailles fait (15 déc. 2026)** : tableau de mesures par grille (JSON `{columns, rows}` de commun/02 §1 ; un texte riche facultatif s'y ajoute depuis le 16 déc. 2026, voir plus bas) éditable dans la grille (lignes et colonnes, colonnes = tailles par défaut), validé par le serveur (libellé et une valeur par colonne, lignes vides ignorées), journal avant / après ; affiché dans la modale produit et sur `/guide-des-tailles` (titre, chapeau et SEO = page module « guide-des-tailles » de `/admin/pages`, ajoutée au seed)
- [x] Types de catégories : affectation unique / multiple, obligatoire, filtre / menu / accueil, suppression bloquée (BO-05.1 côté admin ; le filtre sur la vitrine viendra au lot 8)
- [~] Catégories : 2 niveaux, même type que le parent, slug unique par type, grille par défaut, suppression bloquée si produits ou sous-catégories (BO-05.7). **Réaffectation faite (15 déc. 2026)** : une catégorie qui a des produits propose de les déplacer vers une autre catégorie du même type (jamais elle-même ni une de ses sous-catégories) puis de la supprimer, ou de la masquer ; déplacement, suppression et journal dans une seule transaction. Ordre par glisser-déposer fait (15 déc. 2026, lot 2). Image et bannière faites (15 déc. 2026, lot 4)
- [x] Marques et séries : série liée à sa marque, LTDD non supprimable, dépendances bloquantes (BO-05.3, BO-05.7). Logos, bannière et visuel faits (15 déc. 2026, lot 4) ; pages et filtres vitrine faits (lot 8)
- [~] Produits : liste (recherche nom / référence, filtres statut, catégorie, série, stock faible, pagination), éditeur (informations, caractéristiques, classement par type, prix, mises en avant, disponibilité, SEO, publication programmée), journal avant / après. **Faits (15 déc. 2026)** : description longue en texte riche Tiptap (document assaini par `SaveProduct` : liste blanche de nœuds, marques et liens ; HTML produit par le serveur pour la modale), seuil « Dernières pièces » par produit (vide = paramètre Commerce ; appliqué à la vitrine, au filtre « stock faible » de la liste et au tableau de bord), prix affiché en direct calculé par le serveur (`DisplayPricing.previewPrices`, lecture seule, campagne qui s'applique). Reste : aperçu et duplication faits (15 déc. 2026, lot 2)
- [x] Contrôle avant publication côté serveur, liste de contrôle affichée (BO-05.4)
- [x] Variantes : génération du produit cartésien sans écraser l'existant (BO-05.5), grille couleurs × tailles (stock, proposée ou non). **Faits (15 déc. 2026)** : SKU (unique, format contrôlé) et prix spécifique éditables par variante avec le prix affiché (droit `products`, jamais `stock`), suppression d'une combinaison refusée tant qu'une commande la référence (port public `OrderedVariants` du module `orders`, index `OrderLine.variantId`) : les commandes gardent leurs lignes figées, désactiver reste possible ; journal avant / après
- Note (relecture architecture, 15 déc. 2026) : `catalog` et `orders` dépendent maintenant l'un de l'autre par leurs ports publics (`OrderCatalog` / `StockLedger` d'un côté, `OrderedVariants` de l'autre) : cycle de types à surveiller, sans import d'adaptateur ; à revoir si un troisième lien apparaît
- [x] Mise à jour rapide du stock depuis la liste et la fiche, droit `stock` (GC) (BO-02.2, BO-05.6 côté admin)
- [x] Slug modifié → redirection 301 (BO-05.2) : port public `SlugRedirects` du module `seo`, appelé à la création et au changement de slug des produits, catégories (et types de catégorie), séries, marques, pages et campagnes ; 301 rendue par le middleware avec la query string conservée (UTM) ; ni chaîne ni boucle (voir lot 13a)
- [x] Médias du produit : photos par couleur (la première de la première couleur est l'image principale) dans l'éditeur produit, lot 4 ; un produit créé dans l'admin peut être publié dès qu'il a une image
- Note : le seuil de stock faible est le paramètre Commerce (défaut 2, lot 5), remplaçable par produit (fait le 15 déc. 2026)

## Lot 4 · Médiathèque (CDC 16.8 · BO-07 §5)

- [x] Port `Storage` et adaptateur disque local (`STORAGE_LOCAL_DIR`), accès confiné au dossier ; téléversement contrôlé : type lu dans le contenu (octets de signature, jamais l'extension), 5 Mo, renommage serveur (`<id>/<révision>/<fichier>`), types par dossier (SVG : Marque et Partenaires ; PDF : Autres) (BO-07.6)
- ~~Adaptateur S3~~ : abandonné (D13, décision du 12 déc. 2026) ; l'adaptateur disque sert aussi en production
- [x] Stockage disque en production : retirer `STORAGE_DRIVER` et les mentions S3 (`.env.example`, README, commentaires de `composition-root.ts` et `ports/storage.ts`) ; documenter le dossier persistant hors du dossier de déploiement et sa sauvegarde (lot 14) **Fait (14 déc. 2026)** : `STORAGE_DRIVER` et mentions S3 retirés ; README : `STORAGE_LOCAL_DIR` = dossier persistant hors du dossier de déploiement, inclus dans les sauvegardes.
- [x] sharp (ajouté à `package.json`, il figure dans `stack/`) : WebP 480, 768, 1200, 1920 sans agrandissement, OG 1200 × 630 recadrée autour du point focal, orientation EXIF, métadonnées retirées, plafond de pixels ; l'original raster reste privé ; SVG assaini par liste blanche (scripts, événements, `foreignObject`, liens externes, entités refusés ou retirés) ; PDF accepté et servi dans un bac à sable
- [x] Texte alternatif exigé pour utiliser un média (le serveur refuse d'associer à un produit un média sans texte alternatif), dossiers (onglets), recherche nom / texte alternatif (index trigram), filtre par type, pagination 25, fiche : dimensions, poids, date, copie de l'adresse, point focal cliquable ou au clavier avec aperçu des recadrages 4:5, 1:1, 16:9 et 1200 × 630, remplacement du fichier avec les mêmes références, « Utilisé par » ; suppression bloquée si utilisé, avec la liste des utilisations (BO-07.6)
- [x] Usages calculés par le port `MediaUsageSource` du module `media`, implémenté par le catalogue (photos par couleur, images des catégories, marques et séries, images de partage) ; chaque futur module qui référence des médias (pages, partenaires, campagnes, accueil…) ajoute sa source dans `composition-root.ts`
- [x] `MediaPicker` (modale, recherche, dossier, téléversement avec texte alternatif obligatoire, ordre au clavier) réutilisable dans les formulaires ; photos par couleur dans l'éditeur produit : un produit créé dans l'admin peut maintenant être publié (BO-05.4)
- [x] Seed : `prisma/seed/media.ts` importe les 74 images de `maquette/assets/images/` et 10 logos de `graphic_charter/01_Logos/`, rattache les 56 couleurs de produit à leurs photos, les visuels de série et les logos de la marque LTDD ; idempotent. Textes alternatifs **indicatifs** : l'équipe les corrige dans la fiche du média (champ déjà disponible, décision du 12 déc. 2026)
- [x] **Images des catégories (tuile, bannière), logos et bannière des marques, visuel des séries** dans les formulaires de `/admin/categories` et `/admin/series` : les colonnes existent, le seed rattache déjà le logo LTDD et les visuels de série, et `PrismaCatalogMediaUsage` compte déjà ces usages ; reste à brancher `MediaPicker` (une image) dans `TaxonomyForm`, à étendre `TaxonomyAdmin` (contrôle `MediaReader` : média existant avec texte alternatif) et les schémas Zod. Écarté de ce lot pour le garder borné **Fait (15 déc. 2026)** : `MediaPicker` (une image, retrait sans flèches d'ordre) pour la tuile et la bannière des catégories, les logos clair et sombre et la bannière des marques, le visuel des séries ; `TaxonomyAdmin` refuse un média inexistant ou sans texte alternatif (`assertUsableMedia`) ; schémas Zod : champ absent = image retirée ; la vitrine (page catégorie, page marque, page série, tuiles d'accueil) suit le changement par les tags `categories` / `brands` / `series`. Type de média vérifié par le serveur (images ; logos : images et SVG), y compris logos des partenaires et photos produit, et journal avant / après (relecture sécurité, 15 déc. 2026).
- [x] Type de média vérifié par le serveur dans les autres modules : ambassadeurs (portrait, galerie, SEO), récompenses (photos, SEO), pages (blocs, bannière, SEO, restauration d'une version), image SEO par défaut, galerie et publications des réseaux, campagnes (bannières, SEO) ; `{ kinds: ["image"] }` (découvert le 15 déc. 2026) **Fait (15 déc. 2026)** : `assertUsableMedia(..., { kinds: ["image"] })` partout (les campagnes n'appellent plus `usabilityOf` directement), accord de droit à l'image et attestation sans filtre de type ; message `MEDIA_WRONG_KIND` dans chaque module par `errorMessageCode` (noyau) ; les sélecteurs filtraient déjà sur `kind="image"`. Tests unitaires par module
- [ ] ⚠ Recadrage manuel (au-delà du point focal) : utile en V1 ?
- [x] Limite de débit sur le téléversement ; corps de requête sans `Content-Length` non plafonné avant lecture **Fait (15 déc. 2026)** : `POST /api/media` et `PUT /api/media/[id]/file` limités par membre de l'équipe (`MEDIA_UPLOAD_RATE_LIMIT`, défaut 120 par 10 min, 429 avec `Retry-After`) ; le corps est lu en flux plafonné (5 Mo + enveloppe) et coupé au-delà, avec ou sans `Content-Length` (`shared/http/limited-body.ts`), 413 `MEDIA_TOO_LARGE`
- [x] Purge des médias orphelins avec la corbeille à 30 jours **Fait (15 déc. 2026, lot 14, corrigé après relecture)** : jamais selon `createdAt`. Candidats = médias lus avant suppression sur les éléments que la passe `trash` supprime ; médias détachés = suivi `Media.lastSeenUsedAt` / `orphanedSince` (marqué à la première passe qui le voit inutilisé après l'avoir vu utilisé, remis à `null` s'il est réutilisé, supprimé après le délai de Paramètres > Conservation). Un média jamais attaché n'est jamais supprimé automatiquement. Usage revérifié dans la transaction de suppression (comme `DeleteMedia`). Les versions de pages comptent comme usages (`PageVersion.content`), lues en JSON brut sans le schéma de blocs actuel (un contenu devenu invalide protège toujours ses médias), et la restauration d'une version vérifie ses médias. Image de partage SEO des fiches : fait au lot 13a

## Lot 5 · Paramètres, utilisateurs et journal (CDC 19 · BO-10) — fait

- [x] Paramètres par groupes (identité, coordonnées, WhatsApp SA, commerce, apparence, notifications, maintenance SA), valeurs avant / après au journal ; **port public `SettingsReader`** (`settings.reader`) lu par les autres modules, cache de 5 s invalidé à l'enregistrement ; le seuil de stock faible du catalogue en dépend (BO-10.1, BO-10.4). Valeurs de départ : `contenus.json` (seed), `LOW_STOCK_THRESHOLD` et `WHATSAPP_NUMBER` (`.env`, valeur initiale seulement). Restent : logos et favicon par `MediaPicker` (lot 4, champs texte pour l'instant), délai d'inactivité de session (`SESSION_IDLE_MINUTES`, absent de CDC 19.1), consommation des paramètres par la vitrine au fil des lots 7 à 12 (tag `settings` déjà invalidé)
- [x] Mode maintenance : page `/maintenance` en **503** avec `Retry-After` pour les visiteurs, site visible pour l'équipe connectée, bandeau d'avertissement dans tout l'admin, confirmation à l'activation (middleware Node.js ; les changements atteignent le middleware en 5 s au plus) (BO-10.2). `POST /api/orders` bloqué pendant la maintenance (lot 9) ; reste : `/api/contact`
- [x] Utilisateurs : création avec lien d'activation (72 h, usage unique, haché), désactivation (sessions supprimées) et réactivation, lien de réinitialisation envoyé par le SA ; pas de changement de son propre rôle ni d'auto-désactivation ; au moins un SA actif, y compris deux actions simultanées (verrou de lignes) (BO-10.3). E-mail d'activation : texte classique actuel validé (12 déc. 2026)
- [x] Rôles : matrice éditable (SA verrouillé), création d'un rôle ; réservés au SA côté serveur, quelle que soit la matrice. Restent : renommer et supprimer un rôle
- [x] Retirer X des intégrations (pas d'API X, décision du 12 déc. 2026) : champs, schéma Zod, seed, `.env.example`, messages ; secrets X déjà enregistrés supprimés par une migration de données. X reste en mode manuel et en bouton de partage **Fait (14 déc. 2026)** : champs, schéma, messages retirés ; migration de données `20261214090000_remove_x_integration` supprimant les secrets X ; X reste en manuel et en partage.
- [x] Intégrations des réseaux (D11, SA) : identifiants Meta et TikTok saisis dans l'admin, secrets chiffrés AES-256-GCM (`ENCRYPTION_KEY`, port `SecretCipher`), jamais réaffichés en clair ni écrits au journal ; `.env` = valeur initiale importée par le seed ; **port public `IntegrationCredentialsReader`** pour le module `social` (lot 13). Les URL des comptes officiels relèvent du module `social` (lot 13)
- [x] Journal : filtres (utilisateur, module, action, période en jours de Douala), recherche, pagination de 50, comparaison avant / après, export CSV (plafonné à 10 000 lignes, formules neutralisées, exporté = journalisé), **ajout seul** garanti par un déclencheur PostgreSQL qui refuse tout `UPDATE` (BO-10.5). **Purge à 12 mois faite (15 déc. 2026, lot 14)** : `POST /api/cron/audit-retention` (le déclencheur autorise `DELETE`, la purge s'inscrit elle-même au journal)

## Lot 6 · Soldes, promotions et prix affiché (CDC 8, 16.1 · BO-06 §1, FO-05)

- [x] `ComputeDisplayPrice` derrière le port public `DisplayPricing` (`pricing.display`, adaptateur provisoire supprimé) : `variant.price ?? basePrice`, campagne active de priorité la plus haute, égalité → prix le plus bas, une seule remise, `percentage` arrondi à 100 FCFA, `amount` plancher 0, `fixedPrice` par produit ou variante (jamais au-dessus du prix de référence), bornes incluses, horloge injectée (FO-05.1, FO-05.2, FO-05.3 en unitaire et intégration)
- [x] Statut calculé (`disabled | scheduled | active | ended`), chevauchements avec le gagnant, aperçu avant activation (produits, prix de référence, prix remisé, économie)
- [x] Port public `CampaignShowcase` (`campaigns.showcase`) : campagnes actives et à venir, produits réellement remisés d'une campagne, `secondsUntilNextChange` pour borner `revalidate` ; tag `CAMPAIGNS_CACHE_TAG = "campaigns"` invalidé à chaque écriture et par `POST /api/cron/campaigns` (`CRON_SECRET`)
- [x] Admin `/admin/soldes` : liste (statut, dates, nombre de produits), création, modification, cibles (catégories avec leurs sous-catégories, marques, séries, produits, variantes), exclusions, prix saisis par produit, badge, page (slug, introduction), bannières ordinateur et mobile (`MediaPicker`, texte alternatif exigé), menu, compte à rebours, bandeau, SEO, duplication (copie désactivée), suppression logique ; journal avant / après ; usages des bannières déclarés à la médiathèque (BO-06.1)
- [x] Page `/soldes` (et `/soldes/[slug]` s'il y a plusieurs campagnes) : bannière, titre, introduction, compte à rebours sur l'heure du serveur, uniquement les produits remisés avec prix barrés ; 404 hors période avec lien vers le Store
- [x] Prix saisis **par variante** dans le formulaire (le domaine et la base les gèrent déjà ; l'écran ne propose que le prix par produit) **Fait (15 déc. 2026)** : sous chaque produit, un panneau « Prix par variante » (ouvert si un prix est déjà saisi) ; le prix de la variante l'emporte sur celui du produit
- [x] Vitrine des soldes (`feature/home-sales-display`) : vérifié par E2E (`home-slots.serial.spec.ts`, 390 et 1440 px) puis complété. Badges et prix barrés identiques sur la carte et la modale (FO-05.1), filtre « En promotion » du Store (déjà branché sur `pricing.display`), entrée de menu « Soldes » (déjà branchée, cache invalidé par le tag `campaigns`), tout disparaît hors période sans intervention (FO-05.1)
- [x] Bandeau d'annonce : le message de la campagne en cours (option « Bandeau d'annonce », texte saisi) passe en premier, en rouge, dans la limite de 3 messages ; lien `/soldes` (port `ContentAvailability.campaignAnnouncements`, ajouté ; l'ancien bandeau saisi à la main reste possible)
- [x] Page `/soldes` : la grille provisoire est remplacée par la carte produit du Store (`StorefrontCatalog.cardsByIds`, mêmes badges, prix barrés, « Commander » et « Détails », ouverture de la modale)
- [ ] ⚠ Page `/soldes` : « avec les filtres du Store » (FO-05 §page dédiée) : la page ne propose pas encore de filtres ; à décider (lien vers `/store?promo=1` ou filtres sur la page)
- [x] Prix affiché en direct dans l'éditeur produit (lot 3) **Fait (15 déc. 2026)** : à chaque saisie du prix de référence, l'éditeur appelle une lecture serveur (`previewDisplayPriceAction`, droit `products` en lecture) qui passe par `DisplayPricing.previewPrices` : mêmes règles que `pricesFor`, rien n'est stocké

## Lot 7 · Vitrine : gabarit et navigation (CDC 4 · FO-01, BO-07 §4) — fait (branche feature/storefront)

- [x] Menus (5 emplacements, 2 niveaux, règles d'affichage « Soldes / Rewards / Partenaires / Ambassadeurs ») et pied de page administrables (`/admin/menus`, module `content`), crédit Crina Studio réservé au SA (droit `credit` + rôle), cadenas « Espace équipe » activable. Ordre par boutons Monter / Descendre (alternative clavier ; `@dnd-kit` non ajouté : glisser-déposer à faire, lot 2)
- [x] En-tête collant, méga-menus Store (types « menu », sélections, bannières `menu`) et Séries, tiroir mobile, recherche avec suggestions, bouton panier avec compteur (`useCart`), bandeau d'annonce (3 messages max, périodes), pied de page étendu, WhatsApp flottant (numéro des paramètres), retour en haut, bascule de thème, page 404
- [x] Branchés à la fusion : tiroir panier dans `(storefront)/layout.tsx` ; faits d'affichage des menus (`contentAvailability`) lus dans les ports publics des campagnes, récompenses, partenaires et ambassadeurs
- [x] Icônes des réseaux et bloc « La chaîne LTDD » du pied de page : fait au lot 13b (`feature/social-sharing`) : icônes du module `social` dans le pied de page, Contact, menu mobile et accueil IX ; bloc vert « Rejoindre la chaîne » quand la chaîne WhatsApp a une adresse (E2E à 390 px et 1440 px)
- [x] Recherches populaires saisies dans l'admin (décision du 12 déc. 2026) : module `content`, onglet « Recherche » de `/admin/menus` (droit `menus`), table `PopularSearch`, 8 termes au plus de 40 caractères, doublons refusés sans casse ni accents, ordre par Monter / Descendre, tag `popular-searches`, journal avant / après (BO-07.8, FO-01.8). Seed : les 4 termes de la maquette (Hoodie, Bandeau, Casquette, Sacoche), car `contenus.json` n'en contient pas
- Reste : filigrane du logo dans le pied de page, glisser-déposer des menus

## Lot 8 · Store, séries, marques, recherche et fiche produit (CDC 6, 7 · FO-03, FO-04) — fait (branche feature/storefront)

- [x] Store : filtres générés (types `filtre`, marque si plus d'une, série, taille, couleur, prix, stock, promotion) avec compteurs, tri, « Voir plus » (`?page=`), URL propres, tiroir mobile, puces, pages de catégorie `/store/{type}/{catégorie}`
- [x] Séries, page série (visuel flottant A13), page marque, recherche `unaccent` + `pg_trgm` (nom, référence, marque, série, catégories, description courte) et suggestions
- [x] Modale produit unique (Détails / Commander), `ModalContext` lié à l'historique, `/store/produit/[slug]` rendu serveur (titre, OG, Twitter, JSON-LD, `product:price:*`), couleurs, tailles, quantité plafonnée au stock, tableau des disponibilités, zoom, guide des tailles (tableau et texte libre, édités dans `/admin/referentiels`), « Me prévenir sur WhatsApp »
- Prix : uniquement par le port `pricing.display` ; filtre et tri par prix = lecture de tout l'index publié puis tarification en lot (suffisant pour quelques centaines d'articles ; au-delà, mettre le prix affiché en cache par produit)
- [x] « Porté par » branché à la fusion sur `ambassadors.published.wearingProduct` (ambassadeurs affichables seulement)
- [x] Produits suggérés choisis à la main dans l'éditeur produit (décision du 12 déc. 2026) : modèle `ProductSuggestion` (ordre, 8 au maximum, pas d'auto-suggestion ni de doublon, contrainte `CHECK`), section « Produits suggérés » de l'éditeur (ajout parmi les produits publiés, Monter / Descendre / Retirer, droit `products`), journal avant / après, tag `products` ; la modale affiche les 4 premiers choisis encore visibles puis complète par le repli (même série puis catégories communes). Un produit dépublié après coup reste dans la liste (signalé « Non publié ») et la vitrine l'ignore
- « Commander » depuis la modale : comportement actuel conservé (ajout au panier puis tiroir) ; la confirmation se fait dans le tunnel (lot 9, décision du 12 déc. 2026)
- ~~Tri par popularité et best-sellers automatiques~~ : hors V1 (D7, sélection manuelle, décision du 12 déc. 2026)
- Reste / à brancher : bouton de partage des cartes et de la série (lot 13), suggestion d'orthographe, texte « Livraison » de la modale (en dur dans `messages/storefront.fr.json` en attendant la page Livraison). Penser à `revalidateTag("products")` au décrément du stock

## Lot 11 · Accueil et marketing (CDC 5, 16.2, 16.3 · FO-02, BO-06 §2-3) — fait sauf les contenus des autres lots

- [x] `/admin/accueil` : sections (titre, surtitre, activation, ordre), slides, réglages du slider, bandeau, bannières, réassurance, mises en avant (nouveautés N jours, nombre d'articles, best-sellers manuels uniquement : D7, décision du 12 déc. 2026 ; le choix « automatique », la période et le port de classement sont retirés, les données existantes en mode automatique se comportent comme du manuel), animations, bloc Partenaires (réglages)
- [x] Accueil : hero (slider A3, vague A4, flèche A8), réassurance, publics, catégories, sélection en onglets, séries, marques ; section sans contenu masquée, numérotation romaine continue ; introduction du logo A1 (fréquence par cookie, ne bloque jamais, coupée en mouvement réduit) ; animations A4 à A8 et A10 à A15 en CSS, réglables
- [x] Emplacement V soldes : bannière de la campagne en cours (visuels ordinateur et mobile, badge, introduction, compte à rebours sur l'heure du serveur, bouton « Voir les soldes »), masquée hors période, numérotation continue (FO-02.1, FO-02.4)
- [x] Emplacement VII ambassadeurs : mur de looks (portrait 4:5, nom ou pseudo, légende), seulement les ambassadeurs au consentement valide, lien vers leur profil (FO-02.1, FO-07.2)
- [x] Emplacement VIII histoire et récompenses : photo, légende et extrait du premier bloc « section » de la page À propos, devise des réglages, lien « Lire notre histoire » ; « Nos récompenses » (`accueil = true`) avec `RewardMedia` (filtre sombre neutre `--reward-dark-filter`) et A9 prix d'or (réglable, coupé en mouvement réduit) ; la page Rewards utilise aussi `RewardMedia`
- [x] Emplacement X partenaires : bande A10 de droite à gauche (vitesse et sens des réglages du bloc), pause et zoom ×1,12 au survol et au focus, pause onglet masqué, clic dans un nouvel onglet (sans lien : `/partenaires#slug`), mouvement réduit = liste défilable à la main (FO-02.5)
- [x] Emplacement IX réseaux : galerie de 6 photos et liens des comptes (fait au lot 13b, 14 déc. 2026)
- [x] `WaveText` : les lettres sont regroupées par mot, un titre ne se coupe plus au milieu d'un mot (« CONFIAN / CE » à 390 px)
- Simplifications : l'introduction A1 se fond sans vol FLIP vers l'en-tête et la construction A2 de l'en-tête n'est pas animée ; le hero n'a qu'un bouton (un second bouton demanderait un champ de plus : décision)

## Lot 9 · Panier et commande WhatsApp (CDC 10 · FO-06, BO-09 §3)

- [x] `CartContext` (`ltdd-panier`, lot 7) ; tiroir panier (`CartDrawer`, monté dans le gabarit de la vitrine) et page `/panier` (`noindex`) ; `POST /api/cart/verify` : prix (via `DisplayPricing`), stock, publication, devis de livraison ; ligne signalée « Plus que N disponible(s) » / « plus disponible », suite bloquée tant qu'une ligne est invalide (FO-06.1, FO-06.2, FO-06.5)
- [x] Module `delivery` : zones (tarif vide = « à confirmer »), modes livraison / retrait activables (au moins un actif), e-mail et adresse obligatoires ou non, texte d'information ; seed des 4 zones de `produits.json` (BO-09.7)
- [x] `SubmitOrder` (`POST /api/orders`) : prix recalculés par le serveur et figés, stock vérifié, référence `{prefixe}-{AAMMJJ}-{NNNN}` (compteur du jour en Africa/Douala, verrou de ligne, testé en concurrence), enregistrement et historique **avant** le message, message exact (version compacte au-delà de 1 800 caractères), WhatsApp ouvert seulement après la réponse, écran final (Rouvrir, WhatsApp Web, Copier, numéro), panier vidé ; e-mail interne après la transaction (FO-06.3, FO-06.4, BO-09.1)
- [x] Numéro non configuré (bouton désactivé, numéro à appeler, 503 de l'API), contrôle d'`Origin`, limitation de débit par IP (`ORDER_RATE_LIMIT`), champ piège, délai minimal de 3 s, clé d'idempotence (double clic), maintenance bloque `POST /api/orders`
- [x] Décision D2 paramétrable : `STOCK_DECREMENT_AT=confirmation|submission`
- [x] Modale de confirmation avant l'envoi (décision du 12 déc. 2026, FO-06 §4, [FO-06.7]) : case « Je confirme ma commande » obligatoire, texte « commande transmise au manager, qui vous recontactera sous peu », Annuler / Échap sans appel au serveur, focus piégé puis rendu au bouton ; textes administrables (titre, case, texte : /admin/livraison, à côté du texte d'information du panier, colonnes de `DeliveryOptions`) ; E2E à 390 px et 1440 px
- [x] UTM : conservés depuis la page d'arrivée (`sessionStorage` `ltdd-utm`, `UtmTracker`) et joints à la commande (`Order.utmSource`, `POST /api/orders` inchangé, validation serveur `pickUtm`) : fait au lot 13b [FO-08.4], E2E `social-sharing.spec.ts`
- [ ] Réassurance sous le total avec le texte de la page Livraison (lot 12) ; best-sellers sur le panier vide (lot 11)
- [ ] Limiteur de débit en mémoire : un magasin partagé sera nécessaire avec plusieurs instances

## Lot 10 · Commandes, messages et tableau de bord (CDC 14.3, 18 · BO-09, BO-04)

- [x] `/admin/commandes` : liste « À confirmer » par défaut (plus anciennes en tête), filtres (état, période, mode, montant), recherche par référence, nom ou téléphone quel que soit le format, pagination, export CSV journalisé (BO-09.5, BO-09.8)
- [x] Détail : client avec « Ouvrir la conversation WhatsApp », réception, lignes aux prix figés, montants, message exact copiable, commentaire, note interne, historique avec auteur ; transitions du cycle de vie confirmées ; confirmation = décrément atomique (`ReserveStock`, refus `InsufficientStock` avec les lignes), annulation d'une commande confirmée = stock restitué ; ajustement des frais et quantités avant confirmation ; bon de commande imprimable A4 (BO-09.1 à BO-09.4, BO-09.8)
- [x] Expiration planifiée : cas d'usage `ExpireOrders`, `POST /api/cron/orders-expiry` protégé par `CRON_SECRET` (BO-09.3)
- [x] `/admin/livraison` (modes, règles du formulaire, zones) ; droits : GC en lecture
- [x] Tableau de bord : indicateurs (commandes du jour et 7 jours, à confirmer, chiffre confirmé par période, variantes épuisées et stock faible, produits publiés), commandes à confirmer, résumé par état, stock faible avec modification rapide (droit `stock`), campagnes en cours et à venir, top 5 sur 30 jours, commandes qui expirent sous 24 h ; chaque bloc selon les droits (BO-04.1 à BO-04.4)
- [x] Compteur « Commandes à confirmer » dans la barre haute et le menu
- [x] Messages de contact : traitement (Traité), archivage, filtres objet et statut (lot 12) ; compteur `contact.inbox` branché sur la barre haute et la carte du tableau de bord
- [x] Tableau de bord : animation de comptage, vitrine en un coup d'œil, contenus, réseaux et consentements à surveiller (lots 11 à 13) (15 déc. 2026, voir lot 2)
- [ ] E-mail d'alerte au passage sous le seuil de stock (BO-09 §4)

## Lot 12 · Pages de contenu (CDC 9, 16.4 à 16.7, 16.10 · FO-07, BO-06 §4-6, BO-07)

- [~] Pages à blocs (éditeur Tiptap, HTML assaini, versions, aperçu), pages institutionnelles et légales, FAQ. Restent : glisser-déposer des blocs (flèches pour l'instant), zones de livraison dans « Livraison et retours » (module delivery), guide des tailles
- [~] À propos, Contact (enregistrement puis WhatsApp après 3 s), Partenaires, Ambassadeurs (consentement), Rewards (champs obligatoires, galerie). Restent : document de consentement dans un dossier média privé (aujourd'hui un média ordinaire). Bouton de partage fait (lot 13b) ; purge des messages après 12 mois **faite (15 déc. 2026, lot 14)** : `POST /api/cron/messages-retention`

## Lot 13 · SEO, partage et réseaux sociaux (CDC 11, 16.9, 17 · FO-08, BO-08)

Lancé le 14 déc. 2026 en deux branches parallèles, **13a** `feature/seo` (référencement) et **13b**
`feature/social-sharing` (partage et réseaux), **fusionnées dans `develop` le 14 déc. 2026**.

### 13a · Référencement (module `seo`, BO-07 §6, FO-08 §4, commun/05 §2) · fusionné

- [x] Réglages globaux dans Paramètres › Référencement (groupe `seo`, droit `seo`) : titre par défaut (60), modèle de titre (`%s | LTDD`), description (160), image de partage par défaut (`MediaPicker`, déclarée comme usage de média), interrupteur « Autoriser l'indexation » (maquette) ; compteurs et aperçu du résultat de recherche ; valeurs avant / après au journal. Le basculement noindex / `Disallow: /` sert à la préproduction
- [x] Métadonnées, Open Graph et Twitter Card rendus serveur sur toutes les pages publiques (accueil, Store, catégories, séries, marques, fiche produit, soldes, pages) par `seoMetadata` : SEO propre, sinon valeurs générées, sinon réglages globaux ; `canonical` et `og:url` construits du chemin seul, sans UTM [FO-08.3] [FO-08.4]. Reste : image générée « nom + prix + logo » (`opengraph-image`) pour une fiche sans image, voir plus bas
- [x] JSON-LD : `Organization` (accueil, depuis identité et coordonnées), `Product`/`Offer` (fiche), `BreadcrumbList` (Store, catégories, séries, marques). `sameAs` de l'`Organization` = comptes de la marque affichés sur la vitrine (branché à la fusion 13a / 13b, E2E `seo-public`)
- [x] `sitemap.xml` et `robots.txt` générés à chaque requête depuis les contenus publiés (port `SitemapSource` implémenté par catalogue, pages et soldes ; produit programmé listé à sa date), domaine `APP_URL` (provisoire tant que D10 est ouvert) ; `/admin`, `/panier`, `/api/` exclus
- [x] Redirections 301 : écran `/admin/referencement` (droit `seo`, accessible à l'éditeur) repris en onglet Référencement de `/admin/parametres` (liste, création manuelle, suppression, journal ; suppression réservée au Super administrateur, création au droit `seo`) et redirection automatique au changement de slug [BO-05.2] [BO-07.7]. Boucles et chaînes refusées ou aplaties ; une seule redirection par ancienne adresse. Les redirections 302 de la maquette ne sont pas reprises (301 seulement)
- [x] Image de partage SEO par fiche (produit, catégorie, série, marque, page, campagne), bloc `SeoFields` (compteurs, aperçu, `MediaPicker`), recadrée 1200 × 630 par le pipeline média, texte alternatif exigé, usage déclaré à la médiathèque (reste du lot 4)
- [ ] Image de partage générée pour une fiche sans image (`opengraph-image` / `ImageResponse` : fond noir, photo, nom, prix, logo, coin jaune) et aperçu de la carte de partage dans le bloc SEO (FO-08 §4, BO-07 §6), découvert au lot 13a

### 13b · Partage et réseaux sociaux (module `social`, FO-08, BO-08) · fusionné

- [x] Comptes de la marque : réseau, nom, URL, ordre (Monter / Descendre), « Afficher sur la vitrine » ; un compte sans URL n'apparaît pas [BO-08.5]. Un compte par réseau (Facebook, Instagram, TikTok, YouTube, X, chaîne WhatsApp), seul Facebook a une adresse au seed ; droit `socialAccounts` (SA modifie, AB lit, ED n'a pas l'onglet), journal avant / après, tag `social`. Pas de jeton ni d'état « connecté » tant que D11 est ouvert
- [x] Icônes des réseaux dans le pied de page, Contact et le menu mobile ; bloc « La chaîne LTDD » du pied de page (lot 7) ; emplacement IX « Réseaux » de l'accueil (lot 11) : galerie de 6 photos choisies dans l'admin (onglet Partage) et liens ; section masquée sans photo ni compte. Dernières publications Instagram : à brancher avec D11
- [x] Réglages du partage : canaux (natif, WhatsApp, Facebook, X, Telegram, copier), position, modèle de texte par type de contenu (8 types), hashtags (`#LTDD #LeTempsDeDieu`), image par défaut, aperçu en direct ; l'ancien hashtag est refusé dans les hashtags et dans les modèles [BO-08.4] [FO-08.6] ; seed : natif, WhatsApp, Facebook, copier (BO-08 §2 ; FO-08 §1 dit « X et Telegram activés dans le seed » : BO-08 prévaut, tout se règle dans l'admin)
- [x] `ShareButton` : feuille native (appareil tactile avec `navigator.share`), menu des canaux sinon (Échap, focus rendu, `aria-label` « Partager {nom} »), « Copier le lien » confirmé (repli `execCommand`), sur les cartes, la modale, les séries, les marques, les Soldes et les pages ; jamais dans le tunnel de commande [FO-08.1] [FO-08.2] [FO-08.5]. Reste : le choix « Autres options » depuis la feuille native, boutons des profils d'ambassadeurs et des récompenses (pages seulement)
- [x] UTM : liens partagés porteurs d'UTM (`utm_source` = canal, `utm_medium=partage`, `utm_campaign` = type de contenu), mémorisés à l'arrivée et repris dans la commande [FO-08.4] ; compteur de partages (`POST /api/partages`, limité en débit, sans donnée personnelle) et de visites (`POST /api/visites`). `canonical` et `og:url` restent sans UTM (lot 13a)
- [~] Publications en mode manuel : création (depuis un produit ou libre), texte commun et par réseau, texte prêt à copier avec le lien et ses UTM, visuels carré, portrait et story en JPEG autour du point focal, calendrier mensuel et hebdomadaire filtrable par réseau, « Publiée » avec lien facultatif, alerte si le produit est masqué [BO-08.3]. Reste : alerte « épuisé » et alerte du tableau de bord, bouton « Publier sur les réseaux » dans les fiches produit, campagne et page
- [x] Statistiques : visites et commandes transmises par réseau d'origine (UTM), partages par canal, contenus les plus partagés, filtre 7 / 30 / 90 jours (BO-08 §4)
- [~] Connexion OAuth Facebook / Instagram puis TikTok, publication automatique à l'heure prévue [BO-08.1] [BO-08.2] : bouton « Connecter » affiché (Facebook, Instagram, TikTok, SA seulement) avec le message « Fonctionnalité en attente… » (décision du 14 déc. 2026, D11), sans appel OAuth ni jeton, E2E ; **reste en attente de D11** : l'OAuth réel, le chiffrement des jetons, la publication automatique et l'état connecté / expiré. Le mode manuel couvre tous les réseaux
- [x] Doublon découvert à la fusion 13a / 13b : l'« image de partage par défaut » existe dans Paramètres › Référencement (13a) et dans Réseaux sociaux › Partage (`ShareSettings.defaultImageId`, 13b). Garder une seule source (celle du SEO, qui rend les balises Open Graph) et retirer l'autre champ — fait le 15 déc. 2026 : colonne `ShareSettings.defaultImageId` supprimée (migration `20261215100000_social_drop_default_image`), champ retiré du domaine, du formulaire, de Zod et des usages de média ; `social` ne lisait pas cette image (aucun port `seo` nécessaire).
- ~~Catalogue Meta (BO-08 §5)~~ : option hors V1

## Lot 14 · Exploitation (commun/01 §7, commun/05 §7)

Fait le 15 déc. 2026, sans attendre D10 (voir la section « Exploitation » du README) :

- [x] Tâches planifiées protégées par `CRON_SECRET` (comparaison à temps constant, 401 sinon), une route par tâche sous `/api/cron/<tâche>`, un service applicatif par tâche, idempotentes, journalisées (ligne `pino` avec compteurs et durée ; entrée du journal d'activité pour chaque suppression ou anonymisation, compteurs seulement) : `campaigns`, `orders-expiry` (déjà là, passées sur la fabrique commune `cronRoute`), `orders-retention` (suppression), `messages-retention`, `audit-retention`, `sessions`, `consents` et `partners` (rafraîchissent chaque jour les caches), `trash` (une transaction et une entrée de journal par module, un module en échec n'arrête pas les suivants ; puis les médias). Secret de 32 caractères minimum, avertissement au démarrage
- [x] Durées de conservation (D12, 12 / 12 / 12 mois) administrables : groupe `retention` (Paramètres > Conservation, Super administrateur, journal avant / après), lu à chaque exécution ; plancher de 1 ; journal ≤ commandes ; `RETENTION_*` = valeurs initiales du seed seulement. Valeur choisie, non fixée par les docs : médias détachés supprimés 30 jours après le marquage
- [x] Commandes : **suppression définitive après 12 mois** (décision de Victoire du 15 déc. 2026, remplace l'anonymisation à 3 ans ; migration et colonne d'anonymisation retirées). Service `PurgeOldOrders`, lignes et historique supprimés en cascade, une entrée de journal (compteur seulement), durée dans Paramètres > Conservation. **Conséquence** : les statistiques (tableau de bord, commandes par réseau d'origine UTM) ne couvrent plus que les 12 derniers mois ; aucune lecture ne dépend d'une commande ancienne (toutes filtrent par période), la page Réseaux sociaux et le journal ne perdent que leurs compteurs anciens. `docs/commun/05` §5 et `07` §2 disent encore « 3 ans » : à aligner
- [x] Planificateur documenté dans le README (crontab neutre vis-à-vis de l'hébergeur, fréquence de chaque tâche) et `pnpm cron:run <tâche>`
- [x] En-têtes de sécurité : CSP à nonce par requête (middleware), `frame-ancestors 'none'`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`, HSTS en production seulement, sans `preload` tant que le domaine n'est pas choisi ; frontières ESLint étendues à `src/app/**` (pas de Prisma) et à `src/shared/kernel/**` (pur) ; E2E : en-têtes présents et aucune violation sur l'accueil, le Store, la modale produit, le contact et l'administration (dont l'éditeur Tiptap). Les styles gardent `unsafe-inline`
- [x] Supervision : `GET /api/health` (base joignable via la racine de composition, sans donnée, 503 sinon, 60 appels par minute et par adresse) ; logs `pino` structurés vérifiés (masquage des champs sensibles, compteurs et durée de chaque tâche)
- [x] Sauvegardes : `pnpm backup` (`pg_dump` + archive de `STORAGE_LOCAL_DIR`, rotation à 30 jours) et procédure de restauration dans le README, sans hypothèse d'hébergeur
- [x] Préproduction : `FORCE_NOINDEX=true|1|yes` (impose `noindex` et `robots.txt` fermé même si la base restaurée autorise l'indexation) en plus du réglage Paramètres > Référencement ; `.env.example` mis à jour
- [ ] **Reste, dépend de D10** : domaine et `APP_URL` en HTTPS ; SMTP de production, adresse `SMTP_FROM`, SPF et DKIM ; proxy qui écrase `X-Forwarded-For` (limitation de débit) ; planificateur réel et sonde sur `/api/health` ; copie des sauvegardes hors du serveur ; restauration à tester chaque trimestre
- [ ] **Reste, dépend de D11** : tâche « publications sociales » (publier à l'heure prévue, enregistrer le motif d'un échec, BO-08.1 et BO-08.2) ; en mode manuel il n'y a rien à publier automatiquement et aucun changement d'état ne serait honnête, le tableau de bord signale déjà les publications programmées
- [ ] **Dette** : les cibles de campagne (`CampaignTarget`, `CampaignExclusion`, `CampaignPrice`, identifiants scalaires) ne sont pas nettoyées quand un produit, une catégorie, une marque ou une série est purgé, **ni quand une variante est supprimée** (BO-05 §7, ajout du 15 déc. 2026 : son identifiant reste dans les cibles et les prix saisis) : une cible morte reste sans effet mais encombre la campagne ; à nettoyer à la purge ou à signaler dans l'admin
- [ ] **Dette M1** : pas de verrou `FOR UPDATE` entre l'attachement d'un média et sa purge ; même fenêtre de course que `DeleteMedia` (l'usage est revérifié dans la transaction, mais un attachement concurrent peut passer entre la vérification et le `DELETE`)
- [ ] **Dette M2** : un média ré-attaché puis détaché entre deux passes ne relance pas le délai (`orphanedSince` garde la date de la première observation tant qu'aucune passe ne l'a vu utilisé)
- [ ] **Dette (D10)** : `X-Forwarded-For` n'est fiable que derrière un proxy de confiance qui l'écrase ; sans lui, la limitation de débit (commande, contact, `/api/health`) est contournable
- [ ] Alerte par e-mail 30 jours avant la fin d'un consentement d'ambassadeur : la tâche `consents` compte seulement, l'alerte reste celle du tableau de bord (docs/back-office/04) ; à ajouter si la cliente le demande

## Lot 15 · Recette et mise en ligne (FO-09, BO-11)

- [ ] Parcours de bout en bout BO-11 §2 et FO-09, à 390 px et 1440 px
- [ ] Matrice vitrine ↔ admin (commun/06) cochée ligne par ligne
- [ ] Contrôles avant mise en ligne (BO-11 §4), contenus provisoires remplacés (commun/07 §3)
