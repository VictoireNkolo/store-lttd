# FO-09 · Critères d'acceptation de la vitrine (CDC 23.1)

Ce document est la **grille de recette** de la vitrine. Chaque ligne du CDC 23.1 est reliée aux critères détaillés des autres fichiers. Une fonctionnalité est terminée quand :
1. tous ses critères `[FO-x.y]` sont couverts par un test automatisé (tests de bout en bout pour les parcours, tests unitaires pour les règles métier) ;
2. elle a été vérifiée à **390 px** (mobile) et à **1440 px** (ordinateur), en thème sombre et en thème clair.

## 1. Correspondance CDC 23.1 → critères

| Domaine (CDC 23.1) | Accepté si… | Critères détaillés |
|---|---|---|
| Structure commune | Toutes les pages affichent l'en-tête, le contenu, le pied de page, la bascule de thème et le retour en haut | FO-01.1 à FO-01.7 |
| Accueil | Sections et raccourcis redirigent correctement ; slider Entête2 d'abord, 5 s, flou → net 2,2 s ; introduction selon la fréquence et passable | FO-02.1 à FO-02.6 |
| Navigation Store | Filtre par chaque type de catégorie, marque et série | FO-03.1, FO-03.2, FO-03.3 |
| Listing | Cartes avec au minimum image, nom et prix ; promotions identifiées | FO-03.5, FO-03.6 |
| Fiche produit | Modale depuis « Détails » (complète) et « Commander » (compacte) ; tailles épuisées désactivées ; tableau couleurs × tailles ; adresse directe et partage avec image, nom et prix | FO-04.1 à FO-04.7, FO-08.3 |
| Rewards | Une section par récompense publiée ; lisible sur mobile ; masquée s'il n'y en a aucune | FO-07.3 |
| Contact | Validation, aperçu, écran de 3 s, WhatsApp au bon numéro avec le message ; objet prérempli par « Devenir partenaire » et « Devenir ambassadeur » | FO-07.5 |
| Pages d'information | À propos (3 sections et frise) ; pages du pied de page ; sommaire des pages légales ; 404 | FO-07.1, FO-07.6, FO-07.7 |
| Partenaires | Défilement de droite à gauche, zoom et pause au survol, nouvel onglet ; page listant les partenaires publiés | FO-02.5, FO-07.4 |
| Crédit et animations | Crina Studio dans un nouvel onglet ; photos flou → net et zoom au survol ; titres zoom puis vague ; « Commander » réagit au survol ; rien ne bouge en mode « réduire les animations » | FO-01.5, commun/04 (A1 à A15) |
| Soldes | Badges, prix barrés et page apparaissent et disparaissent aux dates | FO-05.1 à FO-05.3, FO-02.4 |
| Partage | Feuille native sur mobile ; WhatsApp et Facebook sur ordinateur ; aperçu avec image, nom et prix | FO-08.1 à FO-08.6 |
| Panier | Quantités modifiables et totaux justes ; rappel de livraison administrable sous le total | FO-06.1, FO-06.2, FO-06.8 |
| Récapitulatif | Articles, variantes, coordonnées et montants vérifiables avant transfert | FO-06 §4 |
| WhatsApp | WhatsApp s'ouvre avec le numéro et le message ; l'utilisateur confirme l'envoi | FO-06.3, FO-06.4 |
| Responsive | Parcours essentiels sur mobile, tablette et ordinateur | FO-03.6, FO-06.6, commun/05 §1 |
| Erreurs | Panier vide, variante indisponible, numéro absent, échec d'ouverture | FO-06.5 |

## 2. Parcours de bout en bout (outil au choix, ex. Playwright)

À exécuter sur un mobile de 390 px et un ordinateur de 1440 px, sur une base issue du seed :

1. **Découverte** : accueil → tuile « Hommes » → Store filtré → filtre « M » + « Noir » → carte → modale complète → changement de couleur (les photos et les tailles suivent).
2. **Commande directe** : carte → « Commander » → modale compacte → taille → « Commander sur WhatsApp » → la requête `POST /api/commandes` réussit → l'URL `wa.me/237679175746?text=` contient la référence → la commande existe dans l'admin à l'état `transmise`.
3. **Panier** : ajout de 2 produits (dont un remisé) → `/panier` → quantité +1 → zone « Yaoundé centre » → récapitulatif → envoi → le message est conforme à FO-06 §5 et les montants sont identiques à l'écran.
4. **Lien partagé** : ouverture directe de `/store/produit/{slug}` → modale ouverte → Retour → Store.
5. **Contact** : `/contact?objet=Devenir partenaire` → objet présélectionné → message → aperçu → écran de 3 s → « Annuler » → formulaire conservé → « Ouvrir maintenant » → le message est enregistré.
6. **Soldes** : avec l'horloge simulée avant, pendant et après la campagne de démonstration, vérifier les badges, la page `/soldes` (200 ou 404), l'entrée de menu et le prix.
7. **Accessibilité** : `axe-core` sur l'accueil, le Store, la modale, le panier, Contact et une page légale, sans violation « serious » ni « critical ». Parcours 1 entièrement au clavier.
8. **Animations réduites** : avec `prefers-reduced-motion: reduce`, l'introduction ne se joue pas, la bande des partenaires est statique et le slider passe sans fondu.

## 3. Tests unitaires obligatoires (logique métier)

- Prix affiché : base de la variante ou du produit, 3 modes de remise, arrondi, priorité, égalité, exclusion, bornes de dates.
- Disponibilité : seuil « Dernières pièces », épuisé, `bientot`.
- Message WhatsApp de commande : format exact, livraison « à confirmer », retrait, commentaire vide (« - »), version compacte au-delà de la limite.
- Message de contact : format exact, encodage des caractères spéciaux (accents, `&`, retours à la ligne, emoji).
- Référence de commande : format, compteur par jour, concurrence (2 commandes simultanées → 2 références distinctes).
- Numéro de téléphone camerounais : normalisation.
- Texte de partage : variables et UTM, absence de l'ancien hashtag.

## 4. Contrôles avant mise en ligne

- Lighthouse mobile sur l'accueil, le Store et un produit : Performance ≥ 80, Accessibilité ≥ 95, SEO ≥ 95 (commun/05 §2).
- Débogueur de partage Facebook et aperçu WhatsApp vérifiés sur un produit, une série et la page Soldes.
- `sitemap.xml` sans `/admin` ni `/panier` ; `robots.txt` correct.
- Tous les contenus provisoires listés dans commun/07 §3 sont remplacés ou validés par la cliente.
