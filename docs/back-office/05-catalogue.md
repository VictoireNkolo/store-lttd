# BO-05 · Catalogue (CDC 15)

Maquette : `admin/produits.html`, `admin/produit.html?ref=…` (éditeur), `admin/categories.html`, `admin/series.html`, `admin/referentiels.html`.

Le modèle de données est décrit dans commun/02 §1.

Modules : `categories`, `series` et `produits` pour la gestion ; `stock` pour le stock et la disponibilité (BO-02).

## 1. Types de catégories (`/admin/categories`, onglet Types, CDC 15.1)

| Champ | Règle |
|---|---|
| Nom, slug | ex. « Public » / `public`, « Type d'article » / `article`. Le slug est unique et sert de **paramètre de filtre** (`?public=…`) et de segment d'URL (`/store/public/hommes`). |
| Mode d'affectation | `unique` ou `multiple` catégories de ce type par produit |
| Obligatoire | Si actif, un produit doit avoir au moins une catégorie de ce type pour être publié |
| Affichage | Interrupteurs **filtre Store**, **menu principal**, **tuiles accueil** |
| Ordre, statut | Glisser-déposer ; actif ou masqué |
| Suppression | Bloquée tant que des catégories y sont rattachées |

**Règle clé** : créer un type (par exemple « Occasion ») avec « filtre Store » actif le fait apparaître comme filtre dans le Store **sans développement**. Le Store génère ses filtres à partir des types (FO-03.2).

## 2. Catégories (onglet Catégories, CDC 15.2)

- **Champs** : nom, slug, description (introduction de la page catégorie), **type** (obligatoire), parent (2 niveaux au maximum, avec un parent du même type), image de tuile, bannière, texte alternatif, **grille de tailles par défaut** (types d'article), interrupteurs accueil et menu, ordre, statut, SEO.
- **Liste** : regroupée par type, avec l'arborescence, le nombre de produits et l'ordre par glisser-déposer au sein du type.
- **Suppression d'une catégorie qui a des produits** : la boîte de dialogue propose de **réaffecter** ces produits (choix d'une catégorie du même type) ou de **masquer** la catégorie.
- Seed : Public (Hommes, Femmes, Enfants, Cross) et Type d'article (T-shirts, Hoodies, Polos, Chemises, Démembrés, Pantalons, Shorts, Ensembles, Casquettes, Accessoires…), d'après `data/produits.json`.

## 3. Marques et séries (`/admin/series`, CDC 15.3)

Deux onglets.

| Élément | Champs et règles |
|---|---|
| Marque | Nom, slug, logo **clair** et logo **sombre**, bannière, description, liens externes, ordre, statut, « Afficher sur l'accueil ». LTDD est la marque principale et ne peut pas être supprimée. |
| Série | Nom, slug, **marque parente obligatoire**, description, **visuel** (motif), **fond du visuel** (clair ou sombre, pour un visuel toujours affiché intact), collection ou saison, ordre, statut, « Mettre en avant » |
| Suppression | Bloquée tant que des produits ou des séries y sont rattachés |

Une marque ou une série publiée a sa page et son filtre sur la vitrine (critère CDC 23.2). Les noms de séries de la maquette sont **provisoires** (commun/07 §3).

## 4. Référentiels (`/admin/referentiels`, CDC 15.6)

| Onglet | Contenu |
|---|---|
| Couleurs | Nom, code hexadécimal de la pastille (aperçu en direct), ordre. Elles sont partagées par tous les produits et alimentent le filtre couleur. Suppression bloquée si une couleur est utilisée. |
| Grilles de tailles | Nom, liste ordonnée des tailles (Adultes **XS, S, M, L, XL, XXL, XXXL** ; Enfants en âges ; Pointures ; Taille unique), **guide des tailles** (décision du 16 déc. 2026 : un **tableau de mesures** et/ou un **texte riche facultatif**, par exemple « Comment mesurer » ou « Taille unique », assaini par le serveur comme la description produit ; le texte s'affiche au-dessus du tableau, sur la modale et sur `/guide-des-tailles` ; un guide peut n'avoir que le texte) |
| Caractéristiques | Attributs réutilisables : Matière, Coupe, Composition, Impression ou broderie, Entretien, Origine… |

## 5. Liste des produits (`/admin/produits`)

- **Colonnes** : vignette, nom et référence, série, catégories, prix (avec le **prix affiché** en rouge si une campagne s'applique), stock total, nombre de variantes épuisées, statut, date de modification.
- **Filtres** : statut, catégorie (par type), marque, série, disponibilité, `?stock=faible` (lien du tableau de bord), en promotion.
- **Actions** : publier, masquer, archiver, dupliquer, aperçu ; actions groupées.
- **Mise à jour rapide du stock** depuis la liste : en dépliant une ligne, on obtient la grille couleurs × tailles, éditable avec le droit `stock`. C'est **utilisable sur mobile** (CDC 15.5).
- Import et export CSV : **option à arbitrer**, non développée en V1.

## 6. Éditeur de produit (`/admin/produits/[ref]`, CDC 15.4)

Page dédiée, organisée en cartes ou onglets.

| Bloc | Champs |
|---|---|
| Informations | Nom*, slug (généré, modifiable, avec redirection), **référence*** (`LTDD-XX-000`, unique), description courte, description longue (texte riche), caractéristiques (clé/valeur depuis le référentiel) |
| Classement | Pour **chaque type de catégorie actif**, le sélecteur respecte le mode unique ou multiple (ex. « Public (plusieurs choix) ») ; marque* ; série (**liste filtrée selon la marque**) ; grille de tailles (proposée par la catégorie d'article) |
| Médias | Galerie par glisser-déposer, **images par couleur** (chaque couleur a ses photos), image principale, texte alternatif obligatoire, ordre |
| Prix | **Prix de référence*** en FCFA, et prix propre à une variante (facultatif). Le **prix affiché calculé** s'affiche en direct, avec la campagne qui s'applique (lecture seule). |
| Couleurs, variantes et stock | Voir §7 |
| Mises en avant | Nouveauté (auto / forcée / retirée), Best-seller, Coup de cœur ; produits suggérés (manuels, sinon automatiques) |
| Porté par | Ambassadeurs associés (facultatif) |
| Publication | Statut (brouillon, publié, masqué, archivé), **publication programmée** (date et heure), disponibilité globale (disponible, bientôt disponible, indisponible) |
| SEO | Titre, description, image de partage (par défaut : générés) |
| Actions | Enregistrer, Publier, **Aperçu sur la vitrine**, Dupliquer, **« Publier sur les réseaux »** (BO-08 §3) |

**Contrôle avant publication** (CDC 15.4). La publication est **refusée** et une liste de contrôle s'affiche tant qu'il manque :
- ☐ au moins une image ;
- ☐ un prix de référence ;
- ☐ une catégorie pour chaque type obligatoire (avec la liste des types) ;
- ☐ au moins une variante disponible.

Le contrôle est fait **côté serveur** ; la liste est affichée en direct dans l'éditeur.

## 7. Variantes, stock et disponibilité (CDC 15.5)

- Choisir les **couleurs proposées** (pastilles du référentiel) et la **grille de tailles**, puis cliquer sur **« Générer les variantes »** : le produit cartésien est créé, et les variantes existantes sont conservées. Une combinaison inexistante peut être supprimée ou désactivée ; **une variante déjà commandée ne peut jamais être supprimée** (décision du 16 déc. 2026), seulement désactivée.
- **Grille couleurs × tailles** éditable. Chaque cellule contient la quantité en stock, le statut (actif, inactif) et, dans un panneau, le SKU (généré : `{ref}-{COULEUR}-{TAILLE}`) et le prix spécifique facultatif.
- **Seuil de stock faible** : global (Paramètres > Commerce, défaut 2), avec un remplacement possible par produit. Le dépassement du seuil est signalé sur le tableau de bord.
- **Décrément du stock** (à arbitrer, commun/07) : par défaut **à la confirmation** de la commande (BO-09 §1), dans une transaction ; ajustement manuel toujours possible et journalisé.
- Une variante rendue indisponible apparaît **grisée** sur la modale produit (critère CDC 23.2).
- Le GC ne peut modifier que cette grille (stock et statut) : BO-02 §2.

## 8. Critères d'acceptation

- [BO-05.1] Un nouveau type de catégorie avec « filtre Store » apparaît comme filtre sur la vitrine sans développement.
- [BO-05.2] Créer, renommer, réordonner ou masquer une catégorie se reflète immédiatement sur la vitrine. Un renommage de slug crée une redirection 301.
- [BO-05.3] Une marque ou une série créée dispose de sa page et de son filtre.
- [BO-05.4] Un produit publié est visible, un produit masqué ne l'est plus, et un produit incomplet ne peut pas être publié (même en forçant l'API).
- [BO-05.5] « Générer les variantes » crée toutes les combinaisons sans écraser les stocks existants.
- [BO-05.6] Une variante passée à 0 ou désactivée est grisée sur la modale ; le tableau des disponibilités de la vitrine correspond à la grille.
- [BO-05.7] Un type, une marque, une série, une couleur ou une catégorie encore utilisés ne peuvent pas être supprimés.
