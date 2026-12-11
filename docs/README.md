# Spécifications de développement · LTDD (Le Temps De Dieu)

Ces fichiers forment la **référence de développement** de la plateforme e-commerce LTDD : une vitrine publique et une administration réservée à l'équipe. Ils traduisent en consignes techniques :

- le cahier des charges fonctionnel **CDC v2.11** ([`CDC.pdf`](CDC.pdf)) ;
- la charte graphique v1.2 (`../graphic_charter/`, en particulier `04_Tokens_dev/`) ;
- la maquette HTML v2.0 (dossier `maquette/` du dépôt), validée par la cliente ;
- les décisions prises avec la cliente pendant la conception, qui sont reportées dans le CDC.

**Langue** : ces specs sont rédigées en français, mais **le code est en anglais** (décision du 1er déc. 2026). Les identifiants à utiliser sont ceux de `commun/02` et du glossaire du skill `clean-code` (`.claude/skills/clean-code/SKILL.md`).

En cas de contradiction, l'ordre de priorité est le suivant :
1. une décision datée, notée dans `commun/07-decisions-et-arbitrages.md` ;
2. pour les choix techniques (pile, architecture, code, tests, nommage) : `../stack/` puis les skills de `../.claude/skills/` ;
3. le CDC v2.11 (`CDC.pdf`) ;
4. ces spécifications ;
5. la maquette.

La maquette montre le rendu et les comportements attendus. Elle n'est pas du code à reprendre tel quel.

## Sommaire

### `commun/` : ce qui s'applique partout
| Fichier | Contenu |
|---|---|
| [00-vue-ensemble.md](commun/00-vue-ensemble.md) | Contexte, périmètre, glossaire, conventions de contenu |
| [01-architecture-technique.md](commun/01-architecture-technique.md) | Routes, API, rendu et cache, tâches planifiées, environnements. La pile est dans `../stack/`, l'architecture dans les skills de `../.claude/skills/` |
| [02-modele-de-donnees.md](commun/02-modele-de-donnees.md) | Entités, champs, relations (identifiants de code en anglais), règles de calcul (prix, stock), données de départ |
| [03-design-system.md](commun/03-design-system.md) | Jetons, typographies, composants, règles de la charte, icônes |
| [04-animations.md](commun/04-animations.md) | Catalogue des animations, réglages et `prefers-reduced-motion` |
| [05-exigences-transverses.md](commun/05-exigences-transverses.md) | Responsive, performance, SEO, accessibilité, sécurité, hébergement |
| [06-matrice-vitrine-admin.md](commun/06-matrice-vitrine-admin.md) | Pour chaque élément de la vitrine, son module d'administration (CDC ch. 20) |
| [07-decisions-et-arbitrages.md](commun/07-decisions-et-arbitrages.md) | Décisions prises, points encore ouverts, contenus provisoires |

### `front-office/` : la vitrine publique
| Fichier | Contenu |
|---|---|
| [01-structure-et-navigation.md](front-office/01-structure-et-navigation.md) | Gabarit commun : bandeau, en-tête, menus, recherche, pied de page, éléments flottants, thème |
| [02-accueil.md](front-office/02-accueil.md) | Les dix sections de l'accueil |
| [03-store-series-recherche.md](front-office/03-store-series-recherche.md) | Store, filtres, tri, recherche, séries, marques, catégories |
| [04-fiche-produit.md](front-office/04-fiche-produit.md) | Modale produit (complète et compacte), adresse directe, variantes |
| [05-soldes.md](front-office/05-soldes.md) | Campagnes vues depuis la vitrine |
| [06-panier-et-commande-whatsapp.md](front-office/06-panier-et-commande-whatsapp.md) | Panier, informations client, récapitulatif, transmission WhatsApp |
| [07-pages-de-contenu.md](front-office/07-pages-de-contenu.md) | À propos, Ambassadeurs, Rewards, Partenaires, Contact, pages d'information, 404, maintenance |
| [08-partage-et-reseaux.md](front-office/08-partage-et-reseaux.md) | Boutons de partage, Open Graph, UTM, liens vers les réseaux |
| [09-criteres-acceptation.md](front-office/09-criteres-acceptation.md) | Recette de la vitrine |

### `back-office/` : l'administration (`/admin`)
| Fichier | Contenu |
|---|---|
| [01-acces-et-authentification.md](back-office/01-acces-et-authentification.md) | Connexion, accès discret, sessions, sécurité |
| [02-roles-et-permissions.md](back-office/02-roles-et-permissions.md) | Les 4 rôles, matrice, contrôle côté serveur |
| [03-ergonomie-et-composants.md](back-office/03-ergonomie-et-composants.md) | Coquille, menu, listes, tiroirs d'édition, statuts, corbeille, journal |
| [04-tableau-de-bord.md](back-office/04-tableau-de-bord.md) | Le résumé de la plateforme |
| [05-catalogue.md](back-office/05-catalogue.md) | Types de catégories, catégories, marques, séries, produits, variantes, référentiels |
| [06-marketing.md](back-office/06-marketing.md) | Soldes, mises en avant, page d'accueil, partenaires, ambassadeurs, Rewards |
| [07-contenus.md](back-office/07-contenus.md) | Pages et éditeur par blocs, page Contact, menus et pied de page, médiathèque, SEO |
| [08-reseaux-sociaux.md](back-office/08-reseaux-sociaux.md) | Comptes, partage, publications |
| [09-commandes-messages-livraison.md](back-office/09-commandes-messages-livraison.md) | Commandes WhatsApp, messages de contact, zones de livraison |
| [10-parametres-utilisateurs-journal.md](back-office/10-parametres-utilisateurs-journal.md) | Paramètres généraux, utilisateurs, journal d'activité |
| [11-criteres-acceptation.md](back-office/11-criteres-acceptation.md) | Recette de l'administration |

## Correspondance maquette ↔ spécification

| Maquette (`maquette/`) | Spécification |
|---|---|
| `index.html`, `css/accueil.css`, `js/accueil.js` | front-office/01, 02 ; commun/04 |
| `store.html`, `series.html`, `serie.html`, `soldes.html`, `js/catalogue.js` | front-office/03, 04, 05 |
| `panier.html` | front-office/06 |
| `a-propos.html`, `contact.html`, `partenaires.html`, `ambassadeurs.html`, `rewards.html`, pages d'information, `js/pages.js` | front-office/07, 08 |
| `admin/*.html`, `css/admin.css`, `js/admin.js` | back-office/* |
| `data/*.json` | commun/02 |

## Comment utiliser ces documents

1. Lire `../CLAUDE.md` et les skills de `../.claude/skills/`, puis `commun/` en entier.
2. Pour chaque fonctionnalité, lire la spécification correspondante, ouvrir l'écran de la maquette, puis développer. Chaque critère numéroté `[FO-x]` ou `[BO-x]` doit être couvert par un test.
3. Les renvois « CDC 9.3 » désignent les chapitres du cahier des charges.
