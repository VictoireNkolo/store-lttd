# FO-02 · Page d'accueil (CDC 5)

Maquette : `index.html`. Chaque bloc y porte un attribut `data-admin` qui indique son module.

L'accueil **résume la marque et le catalogue**. Ses sections sont des enregistrements `SectionAccueil` :
- **ordre, activation, titre et sous-titre** se règlent dans Page d'accueil > Sections ;
- le contenu de chaque section vient de son module ;
- une **section sans contenu actif est masquée automatiquement**.

Les titres de section ont :
- un numéro en chiffres romains (I à X), calculé selon l'ordre des sections affichées ;
- un surtitre en `.ltdd-caption` ;
- un titre en Anton, avec les animations A5 (zoom) et A4 (vague) décrites dans commun/04.

## Sections, dans l'ordre par défaut

| N° | Clé | Contenu et comportement | Source des données |
|---|---|---|---|
| I | `hero` | **Slider en fond plein écran** : Entête2 puis Entête1, 5 s par image, fondu flou → net de 2,2 s (A3). Un dégradé latéral sombre à gauche garantit la lisibilité. Par-dessus : la devise animée (vague A4), le texte de la collection, et deux boutons : « Découvrir le Store » (jaune, flèche animée A8) et un bouton secondaire (contour). **Aucun texte n'est incrusté dans les images**, et l'étiquette « Porté ici » est retirée. Le titre, le texte et les boutons proviennent de la slide active ; la devise est celle des paramètres. Points de navigation et bouton pause accessibles. | `Slide` (publiées, dans leur période, triées), `configuration.slider` |
| — | `reassurance` | 4 blocs : Commande WhatsApp, Livraison partout au Cameroun, Retrait en boutique (Nouvelle route Tam-tam), Qualité. Chaque bloc a une icône, un titre et un texte. | `Reassurance` |
| II | `publics` | Tuiles Hommes, Femmes, Enfants, Cross. Image 4:5 avec survol A6 et libellé ; lien vers `/store/public/{slug}`. | Catégories du type « Public » avec `accueil=true` |
| III | `categories` | Raccourcis visuels par type d'article (8 dans la maquette), avec lien vers le Store préfiltré | Catégories avec `accueil=true` |
| IV | `selection` | **Onglets** Nouveautés / Best-sellers / Coups de cœur, avec `configuration.misesEnAvant.nbArticles` cartes par onglet (réglable dans l'admin ; valeur du seed : 4). Chaque carte est une `ProductCard` avec « Commander » et « Détails » (FO-04). Un lien « Voir tout » mène au Store trié. Les onglets se pilotent au clavier (flèches). | Mises en avant (commun/02 §6) |
| V | `soldes` | **Bannière promotionnelle** de la campagne en cours : visuels (ordinateur et mobile), badge, texte, **compte à rebours** jusqu'à `fin` (jours, heures, minutes, secondes ; `aria-live` désactivé, texte accessible mis à jour à la minute) et bouton vers la page Soldes. Masquée hors campagne. | `Campagne` en cours avec `banniere` |
| VI | `series` | Les séries publiées : visuel intact sur fond neutre (clair ou sombre selon `serie.fond`), nom, accroche et lien « Voir la série → » | `Serie` (`avant=true` en premier) |
| — | `marques` | Logos des marques cliquables. **Masquée tant qu'il n'existe qu'une seule marque** (cas actuel : LTDD). | `Marque` avec `accueil=true` |
| VII | `ambassadeurs` | Mur de looks : portrait, nom ou pseudo, légende du look, lien vers la page Ambassadeurs. Seuls les ambassadeurs avec un consentement valide et `accueil=true` sont affichés. | `Ambassadeur` |
| VIII | `histoire` | « Notre histoire » : photo du promoteur, extrait de la page À propos, citation de la devise, lien « Lire notre histoire ». Puis **« Nos récompenses »** : les récompenses `accueil=true`, avec leur photo sous **filtre sombre léger** (commun/03, `RewardMedia`) et l'effet « prix d'or » (A9), et un lien vers la page Rewards. La partie récompenses est masquée s'il n'y en a aucune. | Page À propos (premier bloc section), `Recompense` |
| IX | `social` | « Suivez-nous » : galerie de 6 photos (choisies dans l'admin ; à terme, les dernières publications Instagram si le compte est connecté) et liens vers les réseaux | `CompteSocial`, galerie de la section |
| X | `partenaires` | « Nos partenaires » : bande qui **défile en continu de la droite vers la gauche** (un tour en 38 s), pause et zoom ×1,12 au survol (A10). Pour chaque partenaire `accueil=true` : le logo sur plaque blanche s'il en a un, sinon une carte avec le sigle ou le nom en Montserrat. Un clic ouvre le **site du partenaire dans un nouvel onglet** ; sans lien, la carte mène à `/partenaires#{slug}`. Un lien mène à la page Partenaires. | `Partenaire`, `configuration.partenairesBloc` |

## Introduction du logo

Elle se joue au chargement de l'accueil selon la fréquence réglée (A1 et A2). Elle ne bloque jamais l'accès au contenu : elle se passe d'un clic, elle est coupée par `prefers-reduced-motion`, et des garde-fous la terminent au bout de 4 s et de 6 s.

## Critères d'acceptation

- [FO-02.1] Les sections s'affichent dans l'ordre et avec les titres définis dans l'admin. Une section désactivée ou vide n'apparaît pas, et la numérotation romaine reste continue.
- [FO-02.2] Le slider commence par Entête2, change d'image toutes les 5 s avec un fondu flou → net de 2,2 s, et se met en pause au survol. Modifier la durée dans l'admin change le rythme.
- [FO-02.3] Chaque tuile, catégorie, série ou carte mène à la bonne destination : Store préfiltré, série ou modale.
- [FO-02.4] La bannière Soldes et son compte à rebours n'existent que pendant la campagne.
- [FO-02.5] Les partenaires défilent de droite à gauche ; le survol met la bande en pause et zoome le logo ; un clic ouvre un nouvel onglet.
- [FO-02.6] L'introduction se joue selon la fréquence réglée, se passe d'un clic et ne se joue pas en mode « réduire les animations ».
