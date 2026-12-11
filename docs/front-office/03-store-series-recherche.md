# FO-03 · Store, séries, marques et recherche (CDC 6)

Maquette : `store.html`, `series.html`, `serie.html?s=…`, `marque.html?m=ltdd` (page Marque), `js/catalogue.js`, `css/catalogue.css`.

## 1. Store (`/store`)

**En-tête** : titre « Store », nombre de résultats. Sur une page de catégorie (`/store/{type}/{categorie}`), on affiche à la place la bannière, le nom, la description et le fil d'Ariane de la catégorie, avec son SEO.

**Filtres** (générés automatiquement à partir des données, jamais codés en dur) :
- un filtre par **type de catégorie** avec `filtre=true` (Public, Type d'article, et tout nouveau type créé dans l'admin) ;
- marque (affiché seulement s'il y a plus d'une marque) ;
- série ;
- taille (union des tailles des produits listés) ;
- couleur (pastilles) ;
- prix (tranches ou curseur min/max) ;
- « En stock » ;
- « En promotion ».

Chaque option affiche le **nombre d'articles** correspondant compte tenu des autres filtres. Une option à 0 est grisée.

Les filtres sont **combinables** : ET entre types, OU au sein d'un même type. Les filtres actifs s'affichent en **puces** supprimables, avec un bouton « Tout effacer ».

**L'état complet est dans l'URL**, partageable et compatible avec le bouton Retour : `?public=hommes,femmes&article=t-shirts&serie=bandeau&taille=M&couleur=noir&prix=0-15000&stock=1&promo=1&tri=prix-asc&q=hoodie`.

Sur mobile, les filtres s'ouvrent dans un **tiroir** (bouton « Filtrer (n) »), avec « Voir les N articles ».

**Tri** :
- pertinence (par défaut avec une recherche) ;
- nouveautés (par défaut sinon) ;
- prix croissant, prix décroissant, calculés sur le prix affiché ;
- popularité (nombre d'articles dans les commandes confirmées, si des données existent).

**Grille** :
- 2, 3 ou 4 colonnes selon la largeur ;
- `ProductCard` (FO-04 §1) ;
- **12 articles, puis un bouton « Voir plus »** (chargement progressif, l'URL garde `?page=`) ;
- apparition animée (A11).

**État vide** : « Aucun article ne correspond à ces filtres », bouton « Effacer les filtres », puis une suggestion de best-sellers.

## 2. Recherche

- Recherche plein texte côté serveur : `unaccent` et `lower` sur le nom, la référence, la marque, la série, les catégories et la description courte. Les correspondances sur le nom passent en premier.
- Suggestions dans l'en-tête (FO-01 §2). La page de résultats est le Store avec `?q=` : les filtres restent disponibles.
- Sans résultat : un message explicite, une suggestion d'orthographe si elle est simple, et les best-sellers.

## 3. Séries (`/series`, `/series/[slug]`)

- **Liste** : une carte par série publiée, avec le visuel (motif) intact sur son fond neutre, le nom, la description et le nombre d'articles.
- **Page d'une série** :
  - bandeau avec le visuel qui flotte doucement (A13), le nom, la description et la marque ;
  - puis la grille des produits de la série, avec les filtres du Store (le filtre série est verrouillé) ;
  - bouton de partage ;
  - SEO de la série.

## 4. Marques (`/marques/[slug]`)

Bannière, logo (version adaptée au thème), description, séries de la marque, produits. Tant que LTDD est la seule marque, la page existe mais n'est pas mise en avant (pas de section, pas de filtre marque).

## 5. Carte produit (rappel)

La carte affiche :
- l'image 4:5 de la première couleur, avec survol A6 ;
- les badges : « Nouveau », « -30 % » (badge de la campagne), « Coup de cœur », « Best-seller », « Bientôt », « Épuisé » ;
- un bouton de partage sur l'image ;
- la série en surtitre ;
- le nom ;
- le prix affiché, avec le prix barré en cas de remise.

Elle porte deux boutons : **« Commander »** (vert WhatsApp, animation pièce A7, ouvre la modale compacte) et **« Détails »** (contour, ouvre la modale complète). Toute la carte est cliquable vers la modale complète.

## 6. Critères d'acceptation

- [FO-03.1] Le visiteur filtre par chaque type de catégorie, par série, par taille, par couleur, par prix, par stock et par promotion. Les filtres se combinent et les compteurs sont justes.
- [FO-03.2] Un nouveau type de catégorie créé dans l'admin avec `filtre=true` apparaît comme filtre sans développement.
- [FO-03.3] L'URL reflète l'état des filtres. La recharger ou la partager restaure le même résultat, et Retour annule le dernier filtre.
- [FO-03.4] La recherche « hoodie », « HOODIE » ou « hoodié » donne les mêmes résultats ; « LTDD-TS-001 » trouve le produit.
- [FO-03.5] Les cartes affichent au minimum l'image, le nom et le prix ; une promotion est identifiée par un badge et un prix barré.
- [FO-03.6] Sur mobile, les filtres sont dans un tiroir et la grille a 2 colonnes, sans débordement horizontal.
