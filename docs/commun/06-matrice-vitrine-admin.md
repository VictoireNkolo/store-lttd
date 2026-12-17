# 06 · Matrice vitrine ↔ administration (CDC ch. 20)

Chaque élément visible sur la vitrine est rattaché à un module de l'administration. **Un élément absent de cette matrice ne doit pas être codé en dur sans validation.** Chaque ligne sert de cas de recette ([BO-MAT]) : on modifie l'élément depuis le module indiqué, puis on vérifie le changement sur la vitrine.

Rôles : SA Super administrateur, AB Administrateur boutique, ED Éditeur de contenu, GC Gestionnaire des commandes.

| Élément de la vitrine | Page(s) | Module d'administration (écran admin) | Rôles qui gèrent |
|---|---|---|---|
| Bandeau d'annonce | Toutes | Page d'accueil > Bandeau (`accueil#bandeau`) | SA, AB, ED |
| Logo, favicon, nom de la boutique | Toutes | Paramètres > Identité | SA |
| Menu principal | Toutes | Menus et pied de page | SA, AB, ED |
| Thème sombre/clair par défaut | Toutes | Paramètres > Apparence | SA |
| Introduction du logo, vague sur la devise | Toutes (1re visite) / en-tête | Page d'accueil > Animations ; Paramètres > Apparence | SA, AB, ED |
| Pied de page : textes et liens | Toutes | Menus et pied de page ; Paramètres > Coordonnées | SA, AB, ED |
| Cadenas « Espace équipe » (affichage) | Toutes (pied de page) | Menus et pied de page | SA, AB, ED |
| Crédit « Made by Crina Studio » | Toutes (pied de page) | Menus et pied de page (champ réservé au SA) | SA |
| Icônes des réseaux de la marque | Pied de page, Contact, menu mobile | Réseaux sociaux > Comptes | SA, AB |
| Boutons de partage et texte partagé | Produit, catégorie, marque, série, Soldes, pages | Réseaux sociaux > Partage | SA, AB, ED |
| Aperçu des liens partagés (image, titre) | Toutes | SEO de chaque module ; Réseaux sociaux > Partage | SA, AB, ED |
| Bloc « Suivez-nous » | Accueil | Réseaux sociaux ; Page d'accueil > Sections | SA, AB, ED |
| Publications de la marque renvoyant vers le site | Réseaux externes | Réseaux sociaux > Publications | SA, AB, ED |
| Hero : slides, durée, transition | Accueil | Page d'accueil > Slider | SA, AB, ED |
| Ordre, activation et titres des sections | Accueil | Page d'accueil > Sections | SA, AB, ED |
| Blocs de réassurance | Accueil | Page d'accueil > Réassurance | SA, AB, ED |
| Rappel de livraison sous le total | Panier (page et tiroir) | Livraison > Textes d'information (« Rappel de livraison sous le total du panier », prérempli avec l'introduction de « Livraison et retours » ; décision du 17 déc. 2026) | SA, AB |
| Tuiles par public | Accueil, Store | Catégories (type « Public ») | SA, AB |
| Raccourcis par type d'article | Accueil | Catégories (« Afficher sur l'accueil ») | SA, AB |
| Nouveautés, best-sellers, coups de cœur | Accueil, Store | Page d'accueil > Mises en avant ; fiche produit | SA, AB, ED |
| Logos et pages des marques | Accueil, Store, Marque | Séries et marques > Marques | SA, AB |
| Séries et pages série | Accueil, Série | Séries et marques > Séries | SA, AB |
| Bannière promotionnelle, compte à rebours | Accueil, Store | Soldes (campagne) ; bannières | SA, AB, ED |
| Page Soldes et entrée de menu « Soldes » | Soldes | Soldes | SA, AB |
| Bloc et page Brand Ambassadors | Accueil, Ambassadeurs | Brand Ambassadors | SA, AB, ED |
| Sections de la page Rewards | Rewards | Rewards | SA, AB, ED |
| Titre, introduction et bannière de la page Rewards | Rewards | Rewards > Réglages de la page | SA, AB, ED |
| Bloc « Nos récompenses » | Accueil | Rewards (mise en avant) ; Page d'accueil > Sections | SA, AB, ED |
| Bloc « Nos partenaires » (défilement) | Accueil | Partenaires ; Page d'accueil > Mises en avant (réglages du bloc) | SA, AB, ED |
| Page Nos partenaires et entrée de menu | Partenaires | Partenaires ; Menus | SA, AB, ED |
| Axes et valeurs des filtres | Store | Catégories, Séries et marques, Couleurs et tailles | SA, AB |
| Cartes produits : image, nom, prix, badge | Accueil, Store | Produits ; Soldes | SA, AB |
| Effet de survol des photos | Accueil, Store | Page d'accueil > Animations | SA, AB, ED |
| Galerie, description, caractéristiques | Fiche produit | Produits (fiche) | SA, AB |
| Couleurs, tailles, disponibilité | Fiche produit, panier | Produits (variantes et stock) ; Couleurs et tailles | SA, AB, GC (stock) |
| Tableau des disponibilités couleurs × tailles | Fiche produit | Produits (variantes et stock) | SA, AB, GC |
| Guide des tailles | Fiche produit, page Guide | Couleurs et tailles > Grilles | SA, AB |
| Prix, prix barré, remise | Toutes | Produits ; Soldes | SA, AB |
| Produits suggérés, « Porté par » | Fiche produit | Produits ; Brand Ambassadors | SA, AB |
| Page À propos | À propos | Pages > À propos (éditeur par blocs) | SA, AB, ED |
| Pages légales et FAQ | Pied de page | Pages | SA, AB, ED |
| Textes de la page Contact | Contact | Pages > Contact | SA, AB, ED |
| Coordonnées et horaires | Contact, pied de page | Paramètres > Coordonnées | SA |
| Messages du formulaire de contact | Contact | Messages de contact | SA, AB, GC |
| Modes de réception, zones et frais | Panier, tunnel | Livraison | SA, AB |
| Numéro et formules du message WhatsApp | Tunnel, Contact, bouton flottant | Paramètres > WhatsApp | SA |
| Référence et suivi des commandes | Récapitulatif | Commandes | SA, AB, GC |
| Titres, descriptions, images de partage | Toutes | SEO du module concerné | SA, AB, ED |
| Page de maintenance | Toutes | Paramètres > Maintenance | SA |
