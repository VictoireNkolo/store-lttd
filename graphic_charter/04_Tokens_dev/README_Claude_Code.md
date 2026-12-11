# LTDD — consignes de développement (charte graphique v1.2)

Devise et slogan à afficher (hero, pied de page, À propos) : « Le Temps De Dieu n'est pas celui des Hommes. »

À lire par Claude Code avant de développer la maquette ou le site LTDD (vitrine + administration, voir le CDC `../../docs/CDC.pdf`).

## Fichiers
- `tokens.css` : **source de vérité** (variables CSS). À importer en premier.
- `components.css` : boutons, badges, champs, carte produit, loader horloge.
- `tailwind.config.js` : même palette en preset Tailwind, si le projet utilise Tailwind.
- `tokens.json` : mêmes valeurs pour tout autre outil.
- Logos : `../01_Logos/` (utiliser les **SVG**). Sur le site : `LTDD_logo_blanc.svg`. Favicon : `LTDD_favicon.svg` + `favicon.ico` (16/32/48) + PNG 180 (apple-touch-icon), 192 et 512 (manifest). `LTDD_favicon_horloge.svg` = icône de chargement animée (aiguilles), plus le favicon.
- Référence visuelle complète : `../Charte_graphique_LTDD.html`.

## Polices (Google Fonts)
```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Montserrat:wght@700;800;900&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
```
- Anton : grands titres, toujours en MAJUSCULES, 2 lignes max.
- Montserrat 700–900 : sous-titres, boutons, prix, logotype tricolore.
- Inter : texte courant, formulaires, tout le back-office.

## Règles impératives
1. Thème **sombre** par défaut (vitrine et admin) : fond `--color-bg` #0B0B0C, surfaces #141416 / #1E1E22. **Thème clair** (CDC 1.2) : bouton flottant à gauche qui pose `data-theme="light"` sur `<html>` ; les variables sont déjà dans `tokens.css`. Logo noir en thème clair, prix en couleur de texte (pas en jaune).
2. Le **jaune** (#FCD116, texte noir dessus) = action principale. **Une seule** action jaune par écran.
3. **Vert** #1DB97E = succès, en stock, WhatsApp. **Rouge** #D7193A (texte blanc) = soldes, erreurs, suppression ; en texte sur noir utiliser #FF5468.
4. Ne jamais mettre le vert drapeau #007A5E ou le rouge drapeau #CE1126 en **texte** sur noir (contraste insuffisant) : aplats uniquement.
5. Logo : monochrome, jamais déformé, largeur min. 120 px (136 px dans l'en-tête de 96 px) ; en dessous (mobile), utiliser le monogramme « LTDD » + bande tricolore ou le favicon horloge.
5 bis. Or (`--ltdd-or-cadran`) : uniquement série Cadran d'or, page Rewards, éditions limitées ; jamais pour un bouton.
5 ter. Pastilles de variantes : variables `--swatch-*` (noir, blanc, vert, rouge, bleu, jaune, orange, rose, gris).
6. Bande tricolore (`.ltdd-tricolore`) : en haut de page et en pied de page, une seule par écran.
7. Prix : `15 000 FCFA` (espace insécable fine `&#8239;` pour les milliers).
8. Photos produits au format **4:5**, `object-fit: cover`, fond clair #EDEBE6 ou noir.
9. Angles : 2 px (vitrine), 6 px (cartes et modales de l'admin), pilules pour les badges.
10. Accessibilité : focus visible (halo jaune), cibles tactiles ≥ 44 px, `prefers-reduced-motion` respecté.
11. Icônes : Lucide (`lucide-react` ou `lucide`), trait 2 px, 20 px (UI) / 24 px (navigation).
12. Langue : français, vouvoiement.

## Mise en page
- Conteneur max 1320 px, gouttière 24 px (16 px mobile), grille 12 colonnes.
- Points de rupture : 480 / 768 / 1024 / 1280 / 1536 px. Conception mobile d'abord (la majorité des clients commandent depuis un téléphone).
- En-tête : 96 px (64 px mobile), fond graphite semi-opaque, collant.
- Grille produits : 2 colonnes mobile, 3 tablette, 4 bureau.
- Bouton WhatsApp flottant (vert) en bas à droite sur la vitrine, lien `https://wa.me/237679175746`. Sur les cartes produit : « Commander » en vert WhatsApp, « Détails » en contour (une seule action jaune par écran).
- Séries (référentiel 15.3) : Les Horloges, Bandeau, Cadran d'or, Le Temps Coule, Main du Temps. Le visuel de la série s'affiche intact sur fond neutre.
- Bande à motif (triangles noir/blanc) et coulures : décor seulement, jamais d'information portée par ces éléments.

## Statuts back-office (badges)
| Statut | Classe |
|---|---|
| À confirmer | `badge-new` (jaune) |
| Confirmée / En livraison | `badge-outline` |
| Livrée / En stock / Publié | `badge-stock` (vert) |
| Annulée / Rupture critique | `badge-sale` (rouge) |
| Brouillon / Épuisé / Archivé | `badge-out` (gris) |
