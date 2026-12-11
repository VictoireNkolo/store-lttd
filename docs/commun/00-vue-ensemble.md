# 00 · Vue d'ensemble

## 1. Le client et la marque

| Élément | Valeur |
|---|---|
| Marque | Le Temps De Dieu, acronyme **LTDD** : streetwear camerounais (vêtements, chaussures, accessoires) |
| Promoteur | Tchatcho Mballa |
| Adresse | Nouvelle route Tam-tam, Yaoundé, région du Centre, Cameroun. Biyem Assi, qui figure sur l'affiche, n'est **pas** l'adresse. |
| Devise et slogan (une seule phrase) | « Le Temps De Dieu n'est pas celui des Hommes. » ⏰. L'ancienne devise « Toujours bien travailler et attendre » est **abandonnée** et ne doit apparaître nulle part. |
| WhatsApp commandes | 679 175 746, soit `237679175746` au format international (paramétrable) |
| Facebook officiel | https://www.facebook.com/p/Le-Temps-De-Dieu-Officiel-100063871787584/ |
| Devise monétaire | FCFA (XAF), sans décimales, affichée `15 000 FCFA` |
| Langue | Français, vouvoiement. L'anglais est demandé à terme (voir commun/07). |
| Réalisation | Crina Studio : crédit « Made by Crina Studio » dans le pied de page |

## 2. Principe de la plateforme

Deux applications partagent une seule base de données.

- **Vitrine (front-office)** : publique, sans compte client. Le visiteur découvre la marque, parcourt le catalogue, compose un panier, puis **transmet sa commande sur WhatsApp** à l'administrateur.
- **Administration (back-office)** : réservée à l'équipe, sous `/admin`. Elle gère **tout** ce que la vitrine affiche, ainsi que le suivi des commandes et des messages.

Règles directrices :
- **Tout ce qui est affiché est administrable** (CDC 3.1). Aucun texte, aucune image, aucun prix ni aucune coordonnée ne doit être codé en dur. Les seules exceptions sont les libellés d'interface fixes (« Ajouter au panier ») et les éléments du design system.
- Le site **ne peut pas envoyer de message WhatsApp à la place du client**. Il prépare le message et ouvre WhatsApp. C'est le client qui appuie sur Envoyer.
- Une commande est **enregistrée sur le serveur avant** l'ouverture de WhatsApp, avec la même référence que celle du message. Elle a alors l'état « Transmise ».
- Pas de paiement en ligne en V1 : le règlement se fait hors site.

## 3. Périmètre V1

Inclus :
- **Vitrine** : accueil, Store (filtres, tri, recherche), séries, marques, soldes, fiche produit en modale, panier, commande WhatsApp, À propos, Brand Ambassadors, Rewards, Nos partenaires, Contact (par WhatsApp), FAQ, Comment commander, Livraison et retours, CGV, Confidentialité, Mentions légales, Guide des tailles, 404, maintenance. S'y ajoutent le partage, le thème clair/sombre et les animations.
- **Administration** : connexion, rôles, tableau de bord, catalogue, soldes, accueil, partenaires, ambassadeurs, Rewards, pages, menus et pied de page, médiathèque, SEO, réseaux sociaux, commandes, messages, livraison, paramètres, utilisateurs, journal.

Hors périmètre V1 :
- paiement en ligne ;
- comptes clients et fidélité ;
- logistique avancée ;
- application native.

Points en option, à arbitrer :
- import/export CSV des produits ;
- catalogue Meta ;
- publication automatique sur X.

## 4. Glossaire

| Terme | Définition |
|---|---|
| Type de catégorie | Axe de classement : « Public », « Type d'article »… Il pilote les filtres, les menus et les tuiles de l'accueil. |
| Catégorie | Valeur d'un type : Hommes, T-shirts… Deux niveaux au maximum. |
| Marque | LTDD au lancement. D'autres marques sont possibles. |
| Série | Collection d'une marque, construite autour d'un visuel : Les Horloges, Bandeau, Cadran d'or, Le Temps Coule, Main du Temps. Les noms restent à valider. |
| Variante | Produit × couleur × taille, avec son propre stock. |
| Campagne | Soldes, promotion ponctuelle ou vente flash : une remise, une portée et une période. |
| Prix de référence | Prix normal saisi. Le prix remisé est **calculé**, jamais stocké. |
| Dernières pièces | Stock d'une variante > 0 et ≤ seuil (2 par défaut). |
| Commande transmise | Commande enregistrée au moment de l'ouverture de WhatsApp. L'envoi effectif n'est pas prouvé. |
| Section | Bloc ordonnable de la page d'accueil. |
| Bloc | Élément de contenu d'une page institutionnelle : image et texte, frise, valeurs… |
| SA / AB / ED / GC | Rôles : Super administrateur, Administrateur boutique, Éditeur de contenu, Gestionnaire des commandes. |

## 5. Conventions communes aux contenus administrables (CDC 3.2)

| Convention | Règle |
|---|---|
| Statut | `brouillon` (invisible), `publie`, `masque` (retiré sans suppression), `archive` (historique) |
| Ordre | Entier `ordre`, réglable par glisser-déposer dans l'admin |
| Planification | `debut` / `fin` facultatifs (date et heure). Hors période, l'élément n'est pas affiché. |
| Slug | Généré depuis le nom (minuscules, sans accents, tirets), modifiable. Un changement crée une **redirection 301** depuis l'ancien slug. |
| SEO | `seo.titre` (60 caractères), `seo.description` (160 caractères), `seo.image`, avec valeurs par défaut calculées |
| Aperçu | Tout contenu se prévisualise sur la vitrine avant publication (jeton d'aperçu) |
| Traçabilité | `cree_le`, `cree_par`, `modifie_le`, `modifie_par` |
| Suppression | Confirmation, puis **corbeille 30 jours**, puis purge. Elle est bloquée si l'élément est utilisé, et l'admin affiche les dépendances. |
| Publication | Une modification publiée est visible **immédiatement** (invalidation du cache), sauf si une date de publication est programmée |
