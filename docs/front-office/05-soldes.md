# FO-05 · Soldes et promotions sur la vitrine (CDC 8)

Maquette : `soldes.html`, bannière V de `index.html`, badges des cartes.

Les campagnes sont gérées dans le back-office (BO-06 §1). Le **prix affiché est calculé par le serveur** (commun/02 §6). Une seule remise s'applique par article. À la date de fin, les prix redeviennent normaux automatiquement.

Pendant une campagne `en_cours`, la vitrine affiche :

| Élément | Détail |
|---|---|
| Badge | Sur les cartes et dans la modale : le libellé de la campagne (« -30 % ») en badge rouge |
| Prix | Prix barré (prix de référence) et prix remisé, **identiques** sur les cartes, dans la modale, le panier, le récapitulatif et le message WhatsApp |
| Menu | Entrée « Soldes » si `menu=true` |
| Page dédiée | `/soldes`, ou `/soldes/[slug]` s'il y a plusieurs campagnes. Contenu : bandeau avec la bannière (ordinateur et mobile), le titre, le texte d'introduction et le **compte à rebours** si l'option est active ; puis **uniquement les produits remisés**, avec les filtres du Store. Hors période, la page renvoie une 404 avec des liens vers le Store. |
| Accueil | Section V : bannière avec le compte à rebours |
| Bandeau d'annonce | Message de la campagne si `bandeau=true` |
| Store | Filtre « En promotion » |

Le **compte à rebours** affiche jours, heures, minutes et secondes, avec des chiffres en Montserrat 900. Quand il atteint 0, la page se recharge (ou affiche « Campagne terminée » avec un lien vers le Store). Le calcul part de l'heure du serveur, pour ne pas dépendre de l'horloge du téléphone : `fin` est fourni en ISO avec le fuseau `Africa/Douala`.

## Critères d'acceptation

- [FO-05.1] Une campagne programmée fait apparaître ses badges, ses prix barrés, sa page, son entrée de menu et sa bannière **à l'heure de début**, et les fait disparaître à l'heure de fin, sans intervention.
- [FO-05.2] Si deux campagnes se chevauchent sur un produit, seule celle de priorité la plus haute s'applique (puis la plus avantageuse).
- [FO-05.3] Un produit exclu d'une campagne n'est jamais remisé.
