# BO-03 · Ergonomie et composants de l'administration (CDC 14.1, 14.2, 3.2)

Maquette : `admin/*.html`, `css/admin.css`, `js/admin.js` (`renderCrud`, `renderForm`, tiroir, confirmation, toasts, bouton « Corbeille » de chaque liste avec Restaurer et Supprimer définitivement).

## 1. Coquille (`AdminShell`)

**Menu latéral** (fond noir dégradé, logo, groupes repliables). Ordre imposé par le CDC 14.1 :

| Groupe | Entrées (route) |
|---|---|
| — | Tableau de bord (`/admin`) |
| Catalogue | Produits (`/admin/produits`), Catégories (`/admin/categories`), Séries et marques (`/admin/series`), Couleurs et tailles (`/admin/referentiels`) |
| Marketing | Soldes (`/admin/soldes`), Page d'accueil (`/admin/accueil`), Partenaires, Brand Ambassadors, Rewards |
| Contenus | Pages (`/admin/pages`, `/admin/pages/[slug]`), Menus et pied de page, Médiathèque |
| Réseaux sociaux | Réseaux sociaux (`/admin/reseaux`) |
| Commandes | Commandes, Messages de contact, Livraison |
| Paramètres | Paramètres, Utilisateurs et rôles, Journal |

- Les entrées non autorisées sont masquées, et un groupe vide aussi (BO-02 §3).
- Des **compteurs** s'affichent sur Commandes (à confirmer) et Messages (non lus).
- Sur mobile, le menu s'ouvre **en tiroir** depuis le bouton menu de la barre haute.

**Barre haute** :
- surtitre du groupe et titre du module ;
- bouton « Voir la vitrine » (nouvel onglet) ;
- bascule de thème de l'admin, clair ou sombre, mémorisée séparément de la vitrine ;
- avatar avec les initiales, le nom et le rôle ;
- bouton **Déconnexion**.

L'interface est en français, **utilisable sur smartphone** pour les tâches courantes : traiter une commande, changer une disponibilité, publier une bannière. Tout est vérifié à 390 px, sans défilement horizontal de la page : seuls les tableaux défilent dans leur cadre.

Le design suit les jetons de la charte (commun/03) : surfaces sombres, **une seule action jaune par écran** (l'action principale), danger en rouge, succès en vert.

## 2. Écran de liste (`DataTable`)

| Fonction | Comportement |
|---|---|
| En-tête | Titre, texte d'introduction du module (rappel de la règle du CDC), bouton principal « Ajouter … » (jaune), actions secondaires (export, réglages de la page) |
| Onglets | Quand un module regroupe plusieurs listes (ex. Séries et marques ; Couleurs / Grilles / Caractéristiques) |
| Tableau | Vignette, nom, informations du module, **statut** (pastille), date de modification, actions de ligne. Paginé (25 par page). Sur mobile, les colonnes secondaires sont masquées. |
| Recherche | Par nom ou référence, avec un délai de 250 ms et l'état dans l'URL |
| Filtres | Selon le module : statut, catégorie, marque, série, période, état… Filtres en puces, avec « Effacer » |
| Tri | Clic sur l'en-tête de colonne |
| Ordre vitrine | **Glisser-déposer** (poignée, plus les flèches haut et bas pour le clavier) quand le module a un ordre. Enregistré immédiatement, avec le toast « Ordre enregistré : il s'applique sur la vitrine ». |
| Actions groupées | Cases à cocher, puis Publier, Masquer, Archiver ou Supprimer |
| Actions de ligne | Modifier, Dupliquer, Masquer / Publier (bascule rapide), Aperçu, Supprimer |
| État vide | Illustration, texte, bouton « Ajouter » |

## 3. Formulaire d'édition (`EditDrawer`)

- Les éléments simples s'éditent dans un **tiroir latéral** (pleine largeur sur mobile) ; les éléments riches (produit, page) ont une **page dédiée** avec des onglets.
- Les champs sont regroupés en sections titrées. Les champs obligatoires sont marqués d'un astérisque. La **validation se fait à la saisie** (schémas partagés entre client et serveur) et le message est rattaché au champ (`aria-describedby`).
- **Pied du tiroir** : « Annuler », « Enregistrer en brouillon » et **« Publier »** (jaune). Pour un élément déjà publié, le bouton devient « Enregistrer et publier ».
- **Alerte de sortie** sans enregistrement : sur fermeture du tiroir, navigation ou fermeture de l'onglet.
- **Aperçu** : ouvre un nouvel onglet en mode prévisualisation (jeton signé de 15 min, `noindex`, `no-store`). Pour un produit, c'est **la modale produit de la vitrine** telle qu'elle apparaîtrait (même composant que `/store/produit/[slug]`, prix affiché calculé par le serveur, disponible / épuisé), y compris pour un brouillon, un produit masqué ou programmé (décision du 16 déc. 2026). Le bandeau « Aperçu non publié » remplace tout moyen d'acheter, de partager ou de fermer : **rien ne peut être ajouté au panier ni commandé**. Les brouillons sont rendus **sans être publiés**.
- **Duplication** : produit, campagne, bannière, slide ou page. La copie est en brouillon, avec le suffixe « (copie) » et un slug unique.
- Le sélecteur de média (`MediaPicker`) ouvre la médiathèque en modale : choix, téléversement, texte alternatif obligatoire.

Types de champs utilisés : texte, zone de texte, **texte riche** (éditeur riche, ex. Tiptap), nombre, prix FCFA, date et heure (fuseau Africa/Douala), interrupteur, liste, choix multiple, couleur, image, galerie, lien, slug (généré depuis le nom, modifiable, avec redirection), relation (recherche d'éléments).

## 4. Conventions communes (CDC 3.2)

| Convention | Règle |
|---|---|
| Statuts | `brouillon`, `publie`, `masque`, plus `archive` pour les produits et `programme` (date de publication future). Seul `publie` dans sa période est visible sur la vitrine. |
| Dates d'affichage | Début et fin facultatifs sur les slides, bannières, bandeaux et partenaires. Masquage automatique à la fin. |
| Ordre | Champ `ordre`, réglé par glisser-déposer |
| Suppression | Toujours avec **confirmation** (boîte `alertdialog` qui rappelle l'élément). L'élément part dans une **corbeille de 30 jours** (`supprimeLe`), restaurable depuis la **corbeille de l'administration** (`/admin/corbeille`, tous les modules à suppression logique : catalogue, campagnes, zones de livraison, pages, partenaires, ambassadeurs, récompenses ; décision du 16 déc. 2026), puis il est purgé par une tâche planifiée. |
| Dépendances | Suppression **bloquée** avec un message explicite quand l'élément est utilisé : type avec des catégories, catégorie avec des produits (réaffectation proposée), marque avec des séries, média utilisé… |
| « Masquer » | Toujours proposé comme alternative à la suppression |
| Journal | Toute écriture est journalisée (BO-10 §3) |
| Cache vitrine | Toute publication invalide les pages concernées : la modification est visible **immédiatement** |

## 5. Retours utilisateur

- **Toasts** (**en haut à droite, sous la barre haute**, 4 s, `role="status"`) : toutes les confirmations de formulaire passent par un toast (décision du 16 déc. 2026) : « Enregistré », « Publié sur la vitrine », « Retiré de la vitrine (masqué) », « Ordre enregistré… », ainsi que les erreurs.
- **Bandeau de lecture seule** (BO-02 §3) et écran **« Accès refusé »**.
- Les états de chargement utilisent des squelettes, jamais un écran blanc.

## 6. Critères d'acceptation

- [BO-03.1] Le menu suit l'ordre du CDC 14.1 et s'ouvre en tiroir à 390 px. Aucune page admin ne déborde horizontalement.
- [BO-03.2] Chaque liste offre la recherche, les filtres, le tri, la pagination et les actions groupées. L'ordre par glisser-déposer se reflète sur la vitrine.
- [BO-03.3] Quitter un formulaire modifié affiche une alerte.
- [BO-03.4] La suppression demande une confirmation, place l'élément dans la corbeille et peut être annulée pendant 30 jours. Une suppression bloquée par une dépendance explique pourquoi. La corbeille couvre tous les modules (campagnes, zones de livraison, pages, partenaires, ambassadeurs, récompenses, catalogue) : chaque type est listé selon le droit de lecture de son module, restauré avec le droit de gestion, refusé avec ses dépendances expliquées si un élément dont il dépend est encore supprimé, et un contenu restauré qui ne passe plus le contrôle de son module revient masqué (campagne : désactivée). Une variante déjà commandée ne se supprime jamais.
- [BO-03.5] L'aperçu montre un brouillon sur la vitrine sans le publier ; pour un produit, c'est la modale de la vitrine, sans possibilité de l'ajouter au panier ni de le commander.
- [BO-03.6] Produits, campagnes, bannières et pages peuvent être dupliqués.
