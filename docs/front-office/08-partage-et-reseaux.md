# FO-08 · Partage et réseaux sociaux (CDC 11)

Maquette : le bouton de partage des cartes, de la modale et des pages (`js/catalogue.js`, `js/pages.js`), et les icônes réseaux du pied de page.

Tout le comportement est réglé dans Réseaux sociaux > Partage (BO-08 §2).

## 1. Composant `ShareButton`

Ce composant s'utilise sur les produits (cartes et modale), les catégories, les marques, les séries, les Soldes, les profils d'ambassadeurs, les récompenses et les pages institutionnelles.

**Il est interdit sur le récapitulatif de commande et sur l'écran final** (données personnelles).

Comportement :
1. **Mobile, si `navigator.share` est disponible** : le bouton « Partager » ouvre directement la feuille native, avec `{title, text, url}`. Ce mode couvre WhatsApp, Instagram, TikTok, Messenger et les SMS.
2. **Sinon, ou si le visiteur choisit « Autres options »** : un menu (popover) liste les canaux activés, dans l'ordre réglé.

| Canal | URL |
|---|---|
| WhatsApp | `https://wa.me/?text={texte encodé}` (le texte contient le lien) |
| Facebook | `https://www.facebook.com/sharer/sharer.php?u={url encodée}` |
| X | `https://twitter.com/intent/tweet?url={url}&text={texte}` (activable ; activé dans le seed et dans la maquette v2.0) |
| Telegram | `https://t.me/share/url?url={url}&text={texte}` (activable ; activé dans le seed et dans la maquette v2.0) |
| Copier le lien | `navigator.clipboard.writeText`, avec un toast « Lien copié » (et une solution de repli `execCommand`) |

Il n'existe pas de lien web pour Instagram et TikTok : on passe par la feuille native ou par « Copier le lien ».

Règles :
- les liens s'ouvrent dans une petite fenêtre ou un nouvel onglet ;
- le menu se ferme avec Échap ;
- le bouton a un `aria-label` « Partager {nom} » ;
- sur une carte, le clic sur le bouton **ne doit pas ouvrir la modale** (arrêt de la propagation).

## 2. Texte partagé

Le texte est construit à partir du modèle réglé **pour chaque type de contenu**, avec les variables `{nom}`, `{marque}`, `{prix}`, `{prix_promo}` et `{lien}`, suivies des hashtags par défaut (`#LTDD #LeTempsDeDieu`).

**N'utilisez jamais `#ToujoursBienTravaillerEtAttendre`** : cette ancienne devise est retirée (commun/07).

Pour un produit remisé, `{prix}` affiche le prix barré et `{prix_promo}` le prix remisé, avec les mêmes valeurs que sur la carte.

Exemple : `Hoodie Les Horloges – 15 000 FCFA (au lieu de 20 000) https://…/store/produit/hoodie-les-horloges?utm_source=whatsapp&utm_medium=partage&utm_campaign=produit #LTDD #LeTempsDeDieu`

## 3. Suivi UTM (CDC 11.4)

Tout lien partagé depuis la vitrine reçoit `utm_source={canal}&utm_medium=partage&utm_campaign={type de contenu}`. Le canal vaut `natif` pour la feuille du téléphone et `copie` pour « Copier le lien ».

Chaque clic sur un canal envoie aussi un événement `POST /api/partages {type, id, canal}`, sans données personnelles et limité en débit. Ces événements alimentent les statistiques (BO-08 §4).

À l'arrivée sur le site, les paramètres UTM sont mémorisés pour la session (`sessionStorage`), puis joints à la commande (`Commande.origineUtm`) pour mesurer les commandes par réseau.

## 4. Aperçus Open Graph (CDC 11.3)

Chaque page rendue par le serveur publie :
- `og:title`, `og:description`, `og:image` (1200 × 630), `og:url` (canonique, **sans** UTM), `og:type` et `og:site_name` ;
- `twitter:card=summary_large_image` ;
- pour les produits, `og:type=product`, `product:price:amount` (prix affiché) et `product:price:currency=XAF`.

**Image de partage** :
1. celle choisie dans le SEO de l'élément ;
2. sinon, une image **générée** à partir de l'image principale : fond noir, photo, nom, prix, logo, et coin jaune selon la charte (route `opengraph-image` / `ImageResponse`) ;
3. sinon, l'image par défaut LTDD.

Les images générées sont mises en cache et invalidées à la modification du produit : leur adresse (`/partage/produit/{slug}?v=…`) porte une version calculée à partir du nom, du prix affiché et de la photo, donc toute modification donne une nouvelle adresse. Réalisé pour les **produits** ; les autres contenus sans image gardent l'image par défaut du site (point 3).

Vérification à faire : le débogueur de partage Facebook et un aperçu WhatsApp doivent afficher l'image, le nom et le prix.

## 5. Liens vers les réseaux de la marque (CDC 11.5)

- Les icônes des comptes `CompteSocial` publiés avec l'emplacement correspondant s'affichent dans le **pied de page**, sur **Contact** et dans le **menu mobile**, dans l'ordre réglé.
- Les liens s'ouvrent dans un nouvel onglet (`rel="noopener"`) ; sur mobile, le système ouvre l'application.
- Un compte sans URL n'est pas affiché. Les liens sont provisoires sauf Facebook.
- Le bloc « Suivez-nous » de l'accueil est décrit dans FO-02 (section IX).

## 6. Critères d'acceptation

- [FO-08.1] Sur mobile, « Partager » ouvre la feuille native ; sur ordinateur, les liens WhatsApp et Facebook fonctionnent, et « Copier le lien » confirme la copie.
- [FO-08.2] Désactiver un canal ou changer l'ordre dans l'admin se reflète sans développement.
- [FO-08.3] Le lien partagé d'un produit affiche une carte avec l'image, le nom et le prix (balises présentes dans le HTML serveur).
- [FO-08.4] Les liens partagés portent les UTM ; les balises `og:url` et `canonical` n'en portent pas.
- [FO-08.5] Aucun bouton de partage n'apparaît dans le tunnel de commande.
- [FO-08.6] Aucun texte partagé ne contient l'ancien hashtag.
