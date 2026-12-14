# BO-02 · Rôles et permissions (CDC 13)

Maquette : `admin/utilisateurs.html` (onglet Rôles), la matrice `PERM` de `js/admin.js`, et le sélecteur de démonstration « Voir en tant que ».

## 1. Rôles livrés

| Code | Rôle | Profil type | Périmètre |
|---|---|---|---|
| SA | Super administrateur | Promoteur ou responsable technique | Tout, y compris les utilisateurs, les rôles, les paramètres sensibles (WhatsApp, maintenance), le journal et le crédit Crina Studio |
| AB | Administrateur boutique | Gérant | Catalogue, marketing, contenus, commandes et messages ; paramètres en lecture |
| ED | Éditeur de contenu | Community manager | Accueil, mises en avant, ambassadeurs, Rewards, partenaires, pages, menus, médiathèque, SEO, publications sociales ; catalogue en lecture |
| GC | Gestionnaire des commandes | Vendeur, service client | Commandes, messages, **stock et disponibilité** ; catalogue en lecture |

Codes dans le code : `SUPER_ADMIN` (SA), `SHOP_ADMIN` (AB), `EDITOR` (ED), `ORDER_MANAGER` (GC). La liste des rôles et leurs droits sont **modifiables par le SA** (`Role.permissions`). Les 4 rôles ci-dessus sont créés par le seed.

## 2. Matrice (CDC 13.1)

`G` = gérer (créer, modifier, publier, masquer, supprimer), `'manage'` dans le code · `L` = lire seulement, `'read'` dans le code · `—` = aucun accès, module masqué dans le menu. Les clés sont des identifiants de code, en anglais (glossaire du skill `clean-code`).

| Clé (code) | Module | SA | AB | ED | GC |
|---|---|---|---|---|---|
| `dashboard` | Tableau de bord | L | L | L | L |
| `categories` | Types de catégories et catégories | G | G | L | L |
| `series` | Marques et séries | G | G | L | L |
| `products` | Produits, variantes et référentiels | G | G | L | L |
| `stock` | Stock et disponibilité | G | G | L | **G** |
| `campaigns` | Soldes et promotions | G | G | L | — |
| `featured` | Mises en avant | G | G | G | — |
| `home` | Page d'accueil, slider, bannières, bandeau | G | G | G | — |
| `ambassadors` | Brand Ambassadors | G | G | G | — |
| `rewards` | Rewards | G | G | G | — |
| `partners` | Partenaires | G | G | G | — |
| `pages` | Pages institutionnelles | G | G | G | — |
| `menus` | Menus et pied de page | G | G | G | — |
| `credit` | Crédit « Made by Crina Studio » | **G** | L | L | — |
| `media` | Médiathèque | G | G | G | L |
| `seo` | Référencement | G | G | G | — |
| `socialAccounts` | Réseaux sociaux : comptes connectés | G | L | — | — |
| `socialPosts` | Réseaux sociaux : partage et publications | G | G | G | — |
| `orders` | Commandes | G | G | — | G |
| `messages` | Messages de contact | G | G | — | G |
| `delivery` | Livraison et modes de réception | G | G | — | L |
| `settings` | Paramètres généraux | G | L | — | — |
| `users` | Utilisateurs et rôles | G | — | — | — |
| `auditLog` | Journal d'activité | L | — | — | — |

Cas particuliers :
- **GC sur les produits** : il lit les fiches mais **peut modifier le stock et la disponibilité des variantes** (permission `stock`). Dans l'éditeur produit, seul l'onglet Variantes est éditable pour lui, et uniquement les colonnes stock et statut.
- **ED sur le catalogue** : lecture seule, mais il peut lancer « Publier sur les réseaux » depuis un produit (permission `socialPosts`).
- **Crédit Crina Studio** : dans Menus et pied de page, les champs du crédit sont en lecture seule pour tout rôle autre que SA, même quand le reste du module est en `G`.
- **Paramètres sensibles** (numéro WhatsApp, maintenance, délai d'inactivité de la session) : SA uniquement.

## 3. Mise en œuvre

- `modules/identity/application/domain/permissions.ts` exporte `can(user, key, 'read' | 'manage')`, couvert par des tests unitaires sur **chaque cellule de la matrice**.
- **Côté serveur** : chaque page admin appelle `requirePermission(actor, key, 'read')` ; chaque action d'écriture appelle `requirePermission(actor, key, 'manage')`. Un refus renvoie 403 et s'inscrit au journal.
- **Côté interface**, uniquement pour le confort :
  - les modules sans accès sont masqués du menu, et un groupe vide est masqué ;
  - en lecture seule, un bandeau « Consultation seule : votre rôle ne permet pas de modifier ce module » s'affiche, les boutons d'écriture sont masqués et les champs désactivés. Le tableau de bord n'affiche pas ce bandeau.
- Les raccourcis (tableau de bord, barre haute) ne s'affichent que si l'utilisateur a `G` sur le module cible.
- Les données renvoyées sont **filtrées selon le rôle** : par exemple, un ED ne reçoit jamais les coordonnées des clients.

## 4. « Voir en tant que » (maquette uniquement)

La maquette propose un sélecteur de rôle dans la barre haute pour démontrer la matrice. **Il n'existe pas en production.** Pour vérifier les droits, le SA utilise des comptes de test en préproduction.

## 5. Critères d'acceptation

- [BO-02.1] Pour chaque rôle et chaque module, le menu, l'accès par URL directe et l'appel API respectent la matrice (test paramétré sur les 4 × 24 cellules).
- [BO-02.2] Un GC peut modifier le stock d'une variante mais pas son prix ni sa description.
- [BO-02.3] Seul le SA peut modifier le crédit « Made by Crina Studio », le numéro WhatsApp et la maintenance.
- [BO-02.4] Un utilisateur en lecture seule voit le bandeau de consultation et ne peut rien enregistrer, y compris en forçant la requête.
