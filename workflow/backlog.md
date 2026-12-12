# Backlog LTDD-STORE · plan d'action global

Plan de réalisation de toute la plateforme, établi à partir du **CDC v2.11** (`docs/CDC.pdf`) et
de ses traductions en spécifications (`docs/`). Ce fichier garde **ce qui reste à faire** : on coche
au fil de l'eau, on ajoute ce qu'on découvre, on ne supprime pas une ligne sans la cocher ou la
barrer avec une raison.

**Légende** : `[x]` fait (testé) · `[~]` partiel (voir la note) · `[ ]` à faire · `⚠` décision ou
information attendue de Victoire.

**Règle de fin d'un élément** : code en anglais, critères `[FO-x.y]` / `[BO-x.y]` couverts par des
tests, vérifié à 390 px et 1440 px, lint, typecheck et tests verts (CLAUDE.md, skill `tdd`).

**Ordre** : on commence par l'administration (décision du 12 déc. 2026), puis la vitrine
module par module, en suivant CLAUDE.md §6 pour le reste.

---

## Décisions et informations attendues

| # | Sujet | Défaut appliqué en développement | Statut |
|---|---|---|---|
| D1 | ⚠ **Version de PostgreSQL** : `stack/backend.md` fixe 16, Laragon fournit **19** | Développement local sur le PostgreSQL 19 de Laragon (migrations et tests verts) ; le serveur 16 intégré (`pnpm db:start`) reste disponible | À trancher avant la préproduction (la production doit avoir la même version) |
| D2 | Moment du décrément du stock (CDC 24) | À la confirmation de la commande, paramétrable | commun/07 §2 |
| D3 | Format de la référence de commande | `CMD-AAMMJJ-NNNN`, préfixe paramétrable | commun/07 §2 |
| D4 | Libellé « Démembrés » | Conservé, modifiable | commun/07 §2 |
| D5 | Zones et tarifs de livraison définitifs | 4 zones de `produits.json` | commun/07 §2 |
| D6 | Numéro WhatsApp professionnel | `237679175746`, paramétrable | commun/07 §2 |
| D7 | Best-sellers manuels ou calculés | Manuel, mode automatique disponible | commun/07 §2 |
| D8 | Import CSV des produits | Non développé en V1 | commun/07 §2 |
| D9 | CAPTCHA après 3 échecs de connexion : service (Turnstile ou hCaptcha) et clés | Limitation de débit par IP en attendant | BO-01 §2 |
| D10 | Hébergement, domaine, adresse d'envoi des e-mails | Mailpit en développement | CDC 24 |
| D11 | Comptes officiels des réseaux, application Meta, API X | Mode manuel | commun/07 §2 |
| D12 | Durées de conservation | Commandes 3 ans, messages 12 mois, journal 12 mois | commun/05 §5 |

---

## Lot 0 · Socle technique — fait

- [x] Next.js 15, TypeScript strict, Tailwind 3.4 + preset et jetons de la charte, ESLint (frontières, valeurs arbitraires)
- [x] Prisma 6 multi-fichiers, PostgreSQL (extensions `unaccent`, `pg_trgm`), migration initiale
- [x] Noyau partagé (prix FCFA, slug, horloge, UnitOfWork), logger pino
- [x] Module `identity` : matrice des droits (BO-02.1, BO-02.2 en unitaire), règle de mot de passe, `admin:create`
- [x] Module `audit` : port public `AuditLog`, adaptateur Prisma avec masquage des secrets
- [x] Vitest (unitaire, intégration) et Playwright (390 px, 1440 px)
- [x] Base de développement sur le PostgreSQL de Laragon (rôle `ltdd`, bases `ltdd_store` et `ltdd_store_test`)

## Lot 1 · Administration : accès et sécurité (CDC 12, 13 · BO-01, BO-02)

- [x] Connexion e-mail + mot de passe, message générique, temps de réponse constant (BO-01.2)
- [x] Verrouillage 15 min après 5 échecs consécutifs ; limitation de débit par IP (20 échecs / 15 min) (BO-01.2)
- [x] Sessions serveur : jeton 256 bits (seul le hash est stocké), cookie `HttpOnly` / `Secure` / `SameSite=Lax`, régénéré à la connexion, expiration après 30 min d'inactivité (BO-01.4)
- [x] Garde de session sur toutes les pages `/admin/*` avec retour vers la page demandée (`next` validé, pas de redirection ouverte) (BO-01.1)
- [x] Déconnexion ; compte désactivé = sessions supprimées (BO-01.5)
- [x] Mot de passe oublié : lien à usage unique 1 h, haché, réponse uniforme ; sessions fermées après réinitialisation (BO-01.3)
- [x] Changement de mot de passe obligatoire à la première connexion (`admin:create`, BO-11 §4)
- [~] `requireAdminPermission(key, level)` côté serveur, 403 (`forbidden()`) + journal ; écran « Accès refusé » (BO-02.1). Reste : E2E du 403 avec le premier module protégé (lot 3), bandeau de lecture seule (BO-02.4, lot 2)
- [x] Journal : connexions réussies et échouées (IP), verrouillages, déconnexions, accès refusés, réinitialisations (BO-10 §3)
- [x] E2E : redirection sans session → connexion → retour ; verrouillage ; changement obligatoire ; déconnexion ; réinitialisation via Mailpit (ignoré sans Mailpit)
- [x] Avertissement 2 min avant l'expiration avec « Rester connecté » (BO-01 §3)
- [ ] ⚠ CAPTCHA après 3 échecs depuis une IP (D9)
- [ ] Refus des 1 000 mots de passe les plus courants (BO-01 §2)
- [ ] Production : faire écraser `X-Forwarded-For` par le proxy (sinon la limite par IP se contourne en changeant cet en-tête)

## Lot 2 · Administration : coquille et composants communs (CDC 14 · BO-03, BO-04)

- [x] `AdminShell` : menu latéral par groupes dans l'ordre du CDC 14.1, filtré par permissions (les écrans pas encore construits sont masqués), tiroir à 390 px (BO-03.1)
- [x] Barre haute : titre du module, « Voir la vitrine », thème de l'admin (cookie séparé), utilisateur et rôle, déconnexion. Reste : compteurs Commandes et Messages (lot 10)
- [ ] Bandeau « Consultation seule » et écran « Accès refusé » (BO-02.4)
- [ ] Composants de la charte : bouton (variantes), champ, interrupteur, badge de statut, boîte de confirmation, tiroir d'édition, toasts (`ToastContext`)
- [ ] `DataTable` : recherche (250 ms, état dans l'URL), filtres en puces, tri, pagination 25, actions de ligne, état vide (BO-03.2)
- [ ] Ordre par glisser-déposer (`@dnd-kit`) avec alternative clavier (BO-03.2)
- [ ] Actions groupées : publier, masquer, archiver, supprimer (BO-03.2)
- [ ] Corbeille 30 jours : restaurer, supprimer définitivement ; dépendances bloquantes expliquées (BO-03.4)
- [ ] Alerte de sortie d'un formulaire modifié (BO-03.3)
- [ ] Duplication (BO-03.6) et aperçu signé 15 min (BO-03.5) → avec les modules concernés
- [ ] Tableau de bord : squelette, puis cartes au fil des modules (BO-04.1 à BO-04.5)

## Lot 3 · Administration : catalogue (CDC 15 · BO-05)

- [ ] Modèle Prisma `catalog` : types de catégories, catégories, marques, séries, couleurs, grilles de tailles, caractéristiques, produits, couleurs de produit, variantes
- [ ] Référentiels : couleurs (pastille), grilles de tailles et guide, caractéristiques (BO-05 §4)
- [ ] Types de catégories : affectation unique / multiple, obligatoire, affichage filtre / menu / accueil (BO-05.1)
- [ ] Catégories : 2 niveaux, même type que le parent, grille par défaut ; suppression avec réaffectation ou masquage (BO-05.2, BO-05.7)
- [ ] Marques et séries : série liée à sa marque, LTDD non supprimable, dépendances bloquantes (BO-05.3, BO-05.7)
- [ ] Produits : liste (filtres, stock, statut), éditeur (informations, classement, prix, mises en avant, publication, SEO)
- [ ] Contrôle avant publication côté serveur : image, prix, catégorie par type obligatoire, variante disponible (BO-05.4)
- [ ] Variantes : génération du produit cartésien sans écraser l'existant, grille couleurs × tailles, SKU, prix spécifique (BO-05.5)
- [ ] Mise à jour rapide du stock depuis la liste, droit `stock` pour le GC (BO-02.2, BO-05.6)
- [ ] Slug modifié → redirection 301 (BO-05.2) → module `seo`
- [ ] Seed du catalogue depuis `maquette/data/produits.json` (référentiels, 26 produits, variantes et stock)
- [ ] Médias du produit (galerie, images par couleur) → lot 4

## Lot 4 · Médiathèque (CDC 16.8 · BO-07 §5)

- [ ] Port `Storage` (disque local en dev, S3 en production), téléversement contrôlé (signature, 5 Mo, renommage)
- [ ] sharp : WebP 480, 768, 1200, 1920 ; OG 1200 × 630 ; point focal ; SVG assaini ; PDF
- [ ] Texte alternatif obligatoire, dossiers, recherche, usages calculés par les ports des modules, suppression bloquée si utilisé
- [ ] `MediaPicker` (modale) dans les formulaires ; galerie et images par couleur dans l'éditeur produit
- [ ] Seed : import de `maquette/assets/images/` et des logos de `graphic_charter/01_Logos/`

## Lot 5 · Paramètres, utilisateurs et journal (CDC 19 · BO-10)

- [ ] Paramètres par groupes (identité, coordonnées, WhatsApp SA, commerce, apparence, notifications, maintenance SA), valeurs avant / après au journal (BO-10.1, BO-10.4)
- [ ] Mode maintenance : 503 pour les visiteurs, site visible pour l'équipe connectée (BO-10.2)
- [ ] Utilisateurs : création avec lien d'activation, désactivation, réinitialisation ; pas de changement de son propre rôle ; au moins un SA actif (BO-10.3)
- [ ] Rôles : matrice éditable (SA verrouillé), création d'un rôle
- [ ] Journal : filtres (utilisateur, module, action, période), recherche, export CSV, ajout seul (BO-10.5)

## Lot 6 · Soldes, promotions et prix affiché (CDC 8, 16.1 · BO-06 §1, FO-05)

- [ ] `ComputeDisplayPrice` (priorité, égalité → prix le plus bas, arrondi 100 FCFA), statut calculé, chevauchements
- [ ] Admin des campagnes : cibles, exclusions, prix fixes, badge, page, bannières, compte à rebours, duplication
- [ ] Page de campagne `/soldes`, badges et prix barrés partout (FO-05.1, BO-06.1)

## Lot 7 · Vitrine : gabarit et navigation (CDC 4 · FO-01, BO-07 §4)

- [ ] Menus et pied de page administrables (module `content`), crédit Crina Studio (SA)
- [ ] En-tête collant, méga-menus Store et Séries, tiroir mobile, recherche, panier en tiroir
- [ ] Bandeau d'annonce, pied de page étendu, cadenas « Espace équipe », WhatsApp flottant, bascule de thème
- [ ] Pages 404 et maintenance

## Lot 8 · Store, séries, marques, recherche et fiche produit (CDC 6, 7 · FO-03, FO-04)

- [ ] Store : filtres générés depuis les types, tri, « Voir plus », URL propres, en-têtes de catégorie
- [ ] Séries, page série, page marque ; recherche avec suggestions (`unaccent`, `pg_trgm`)
- [ ] Modale produit unique (Détails / Commander), `/store/produit/[slug]` rendu serveur (OG, JSON-LD), Retour ferme la modale
- [ ] Couleurs, tailles, tableau des disponibilités, zoom, « Porté par », guide des tailles

## Lot 9 · Panier et commande WhatsApp (CDC 10 · FO-06, BO-09 §3)

- [ ] `CartContext` (`ltdd-panier`), `POST /api/cart/verify`
- [ ] Informations client, livraison ou retrait, zones et frais (module `delivery`)
- [ ] `SubmitOrder` : prix recalculés et figés, stock vérifié, référence, enregistrement **avant** WhatsApp, message exact
- [ ] Cas « numéro non configuré », limitation de débit, anti-spam

## Lot 10 · Commandes, messages et tableau de bord (CDC 14.3, 18 · BO-09, BO-04)

- [ ] Commandes : états et transitions, historique, frais, confirmation avec décrément du stock, annulation, expiration planifiée
- [ ] Messages de contact : traitement, archivage
- [ ] Tableau de bord complet (commandes à confirmer, messages, stocks faibles, campagnes, contenus, réseaux, top produits)

## Lot 11 · Accueil et marketing (CDC 5, 16.2, 16.3 · FO-02, BO-06 §2-3)

- [ ] Sections ordonnables, slider, bannières, réassurance, mises en avant, nouveautés et best-sellers
- [ ] Animations A1 à A15, réglables, `prefers-reduced-motion`

## Lot 12 · Pages de contenu (CDC 9, 16.4 à 16.7, 16.10 · FO-07, BO-06 §4-6, BO-07)

- [ ] Pages à blocs (éditeur Tiptap, versions), pages institutionnelles et légales, FAQ
- [ ] À propos, Contact (enregistrement puis WhatsApp après 3 s), Partenaires, Ambassadeurs (consentement), Rewards (champs obligatoires, galerie)

## Lot 13 · SEO, partage et réseaux sociaux (CDC 11, 16.9, 17 · FO-08, BO-08)

- [ ] Métadonnées, OG, JSON-LD, sitemap, robots, redirections
- [ ] Boutons de partage, UTM, compteur
- [ ] Comptes sociaux (OAuth, jetons chiffrés), publications programmées, statistiques

## Lot 14 · Exploitation (commun/01 §7, commun/05 §7)

- [ ] Tâches planifiées protégées par `CRON_SECRET` (commandes, campagnes, consentements, partenaires, publications, corbeille, sessions, journal)
- [ ] En-têtes de sécurité complets (CSP), sauvegardes, supervision, préproduction

## Lot 15 · Recette et mise en ligne (FO-09, BO-11)

- [ ] Parcours de bout en bout BO-11 §2 et FO-09, à 390 px et 1440 px
- [ ] Matrice vitrine ↔ admin (commun/06) cochée ligne par ligne
- [ ] Contrôles avant mise en ligne (BO-11 §4), contenus provisoires remplacés (commun/07 §3)
