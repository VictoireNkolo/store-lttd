# FO-04 · Fiche produit en modale (CDC 7)

Maquette : la modale `#fiche-produit` de `store.html`, avec le lien direct `store.html#produit=LTDD-TS-010`. Exemple avec « Porté par » : `store.html#produit=LTDD-HD-011`. La marque s'affiche à côté de la série, la photo principale se zoome au clic, et le bouton Retour du navigateur ferme la modale.

## 1. Principe

- Il n'y a **pas de page produit séparée** : la fiche est une **modale unique**, avec le même gabarit pour tous les produits, ouverte au-dessus de la page en cours (Store, accueil, série, soldes…).
- Deux modes :
  - **complet**, ouvert par « Détails » ou par un clic sur la carte ;
  - **compact**, ouvert par « Commander » : photo, nom, prix, couleur, taille, quantité, « Commander sur WhatsApp », « Ajouter au panier », et un lien « Voir tous les détails ».
- **Adresse directe** `/store/produit/[slug]` :
  - en ouvrant la modale, l'URL devient cette adresse (`history.pushState`) ;
  - en la fermant (croix, Échap, clic à l'extérieur, **bouton Retour**), on revient à l'URL précédente, avec les filtres et la position de défilement conservés ;
  - ouverte directement (lien partagé, moteur de recherche), elle affiche le Store avec la modale ouverte.
- Le **serveur rend cette adresse** avec le `<title>` du produit, la meta description, l'OG (`og:type=product`, `product:price:amount`, `product:price:currency=XAF`), la Twitter Card et le JSON-LD `Product`/`Offer`, **sans dépendre du JavaScript** (CDC 7.2, 11.3).
- Accessibilité :
  - `role="dialog"`, `aria-modal`, `aria-labelledby` sur le nom ;
  - focus placé dans la modale et maintenu à l'intérieur ;
  - à la fermeture, le focus revient sur le bouton d'origine ;
  - le défilement de la page est bloqué.

## 2. Contenu de la modale complète

| Zone | Détail |
|---|---|
| Galerie | Photos **de la couleur sélectionnée** (4:5). Miniatures, balayage tactile, zoom au clic ou au pincement. Au changement de couleur, transition flou → net (A12). |
| En-tête | Série (lien vers la série), nom (titre), référence, badges |
| Prix | Prix affiché. En cas de remise : prix barré, pourcentage, libellé et date de fin de la campagne (« jusqu'au 31 décembre »). Le prix spécifique de la variante est pris en compte dès qu'une variante est choisie. |
| Disponibilité | « En stock », « Dernières pièces », « Bientôt disponible » ou « Indisponible » |
| Description | Texte riche |
| Couleurs | Pastilles avec le nom au survol et en texte caché. Une couleur dont toutes les tailles sont épuisées est barrée mais reste consultable (photos). |
| Tailles | Puces dans l'ordre de la grille du produit (XS → XXXL pour les adultes). Tailles **épuisées pour la couleur choisie** : barrées et non sélectionnables. « Dernières pièces » quand le stock est ≤ au seuil. Lien « Guide des tailles » qui ouvre le tableau de mesures de la grille. |
| Quantité | Pas de 1, **maximum = stock de la variante** |
| Actions | **« Commander sur WhatsApp »** (vert) et **« Ajouter au panier »** (jaune : la seule action jaune de l'écran). Les deux sont désactivées tant que la couleur et la taille ne sont pas choisies, avec un message « Choisissez une taille ». Si le produit est `bientot` ou `indisponible` : un bouton « Me prévenir sur WhatsApp », qui envoie le message « Bonjour, pouvez-vous me prévenir quand « {nom} » ({ref}) sera disponible ? Merci. ». |
| Tableau des disponibilités | Grille couleurs × tailles. Chaque cellule indique disponible (✓), dernières pièces (!) ou épuisée (—), **avec un libellé** et pas seulement une couleur. |
| Caractéristiques | Liste clé/valeur : matière, coupe, impression, entretien, origine… |
| Livraison | Rappel des modes de réception et des délais (texte de Livraison) |
| Porté par | Ambassadeurs associés au produit (portrait, nom, lien) |
| Partage | Boutons de partage (FO-08) |
| Suggestions | 4 produits : la sélection manuelle, sinon la même série, puis la même catégorie d'article |

Une couleur et une taille sont **présélectionnées** quand il n'existe qu'une seule option (taille unique, couleur unique).

## 3. « Commander sur WhatsApp » depuis la modale

Le bouton passe par le même enregistrement serveur que le panier (FO-06 §4) :
1. `POST /api/commandes` avec une seule ligne ;
2. le serveur contrôle le stock et le prix, puis renvoie la référence et le message ;
3. ouverture de `https://wa.me/{numero}?text=…` ;
4. écran de confirmation « Appuyez sur Envoyer dans WhatsApp ».

Le format du message est celui de FO-06 §5. Sans informations client, la commande est enregistrée avec le client « à compléter dans WhatsApp » ; sinon, le mode compact peut demander le nom et le téléphone.

## 4. Ajout au panier (CDC 7.1)

- La disponibilité de la variante est **vérifiée côté serveur** au moment de l'ajout (`GET /api/produits/[ref]/disponibilite`).
- Une confirmation visuelle s'affiche : le tiroir panier s'ouvre avec la ligne ajoutée, et les boutons « Continuer mes achats » et « Voir le panier ».
- Le prix et la remise appliqués sont visibles avant la validation.

## 5. Critères d'acceptation

- [FO-04.1] « Détails » ouvre la modale complète, et « Commander » la version compacte, pour n'importe quel produit, avec le même gabarit.
- [FO-04.2] Les tailles épuisées pour la couleur choisie sont désactivées ; « Dernières pièces » apparaît quand le stock est ≤ au seuil ; la quantité ne dépasse pas le stock.
- [FO-04.3] Le tableau couleurs × tailles correspond exactement aux stocks saisis dans l'admin.
- [FO-04.4] `/store/produit/[slug]` ouvert directement affiche la modale. Le HTML reçu sans JavaScript contient le titre, `og:image`, le prix et le JSON-LD.
- [FO-04.5] La fermeture par Échap, par la croix, par un clic à l'extérieur ou par Retour ramène à la liste, avec les filtres et la position conservés.
- [FO-04.6] Le prix remisé est identique sur la carte, dans la modale, dans le panier et dans le message WhatsApp.
- [FO-04.7] Une variante rendue indisponible dans l'admin apparaît grisée dans la modale.
