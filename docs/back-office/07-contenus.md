# BO-07 · Contenus : pages, menus, médiathèque et SEO (CDC 16.6 à 16.9)

Maquette : `admin/pages.html`, `admin/page.html?slug=…` (éditeur par blocs), `admin/menus.html`, `admin/medias.html` (fiche d'un média : point focal cliquable et aperçu des recadrages 4:5, 1:1, 16:9 et 1200 × 630).

## 1. Pages et éditeur par blocs (`/admin/pages`, module `pages`, CDC 16.6)

**Liste** : titre, adresse, type (Système, Institutionnelle, Module), statut, date de mise à jour. Recherche, aperçu, duplication.

| Type | Pages | Règles |
|---|---|---|
| Système | Accueil, Store, Contact | **Non supprimables**, slug verrouillé. Seuls leurs textes sont modifiables. L'accueil renvoie vers Page d'accueil (BO-06 §3), Contact vers §2. |
| Module | Ambassadeurs, Rewards, Partenaires | Le contenu vient du module ; seuls l'en-tête, l'introduction, la bannière et le SEO s'éditent ici, ou dans les réglages du module |
| Institutionnelle | À propos, FAQ, Comment commander, Livraison et retours, CGV, Confidentialité, Mentions légales, et **toute nouvelle page** | Éditeur par blocs complet |

**Éditeur par blocs** (`BlockEditor`, page `/admin/pages/[slug]`) :
- en-tête : titre*, slug (refus des slugs réservés : `store`, `admin`, `panier`, `series`…), chapeau, statut, SEO ;
- une **liste de blocs** à ajouter (« + Ajouter un bloc » avec le choix du type), **réordonner** (glisser-déposer et flèches), dupliquer, replier ou supprimer.

| Bloc | Champs |
|---|---|
| Image et texte (`section`) | Surtitre, nom de section, titre affiché, texte riche, illustration, légende, position de l'image |
| Frise | Étapes : année, titre, texte court, image facultative |
| Valeurs | Cartes : icône, titre, texte |
| Citation | Texte, auteur |
| Bouton | Libellé, lien (page, catégorie, externe…), style (principal, secondaire) |
| Texte | Titre, texte riche |
| FAQ | Titre du groupe ; questions et réponses (réponse en texte riche) |
| Galerie | Images ordonnées |
| Vidéo | URL YouTube ou Facebook, légende |

- **Aperçu** côte à côte sur ordinateur, ou dans un nouvel onglet en mode prévisualisation.
- **Historique des versions** : chaque publication crée une `PageVersion` (auteur, date). La liste permet de **voir** et de **restaurer** une version (la restauration crée un brouillon).
- La page **À propos** est livrée avec ses 3 sections, sa frise, ses valeurs, sa citation et ses boutons (seed). Les textes en latin sont à remplacer.
- Une nouvelle page est servie par `/[slug]` et peut être ajoutée aux menus (§4).

## 2. Page Contact (`/admin/pages/contact`)

Formulaire dédié (champ `Page.contact`) :

| Champ | Seed |
|---|---|
| Titre, chapeau | « Contact » / « Chez LTDD, on se parle sur WhatsApp… » |
| Titre et texte de l'encadré WhatsApp | « Vous serez redirigé vers WhatsApp » / … |
| **Objets proposés** (liste ordonnée) | Question sur un produit, Suivi de ma commande, Livraison ou retour, **Devenir partenaire**, **Devenir ambassadeur**, Autre demande |
| Libellé du bouton | « Continuer sur WhatsApp » |
| Délai de redirection | 3 s (de 0 à 10) |
| Mention d'information | ⚠️ À corriger : le message est enregistré côté serveur (FO-07 §6) |
| Afficher le plan | Oui |

Le numéro WhatsApp, l'adresse et les horaires **restent dans Paramètres** (BO-10 §1). Un rappel en lecture seule avec un lien est affiché. Les objets « Devenir partenaire » et « Devenir ambassadeur » ne peuvent pas être supprimés tant que les boutons correspondants les utilisent (avertissement).

## 3. Règles de rédaction rappelées dans l'éditeur

- **Vouvoiement** sur la vitrine ; devise exacte : « Le Temps De Dieu n'est pas celui des Hommes. » ; pas d'ancien slogan ni d'ancien hashtag.
- Prix au format `12 000 FCFA` (espace insécable).
- Pas de texte incrusté dans les images.
- Texte alternatif obligatoire.

## 4. Menus et pied de page (`/admin/menus`, modules `menus` et `credit`, CDC 16.7)

**Menu principal** :
- arbre des entrées et sous-entrées (2 niveaux), avec libellé, **cible** (catégorie, marque, série, page, campagne, Store, URL externe) et ordre par glisser-déposer ;
- l'entrée « Soldes » liée à une campagne n'apparaît que pendant la campagne ;
- le méga-menu « Store » est généré à partir des types de catégories avec « menu » actif ; on peut le compléter.

**Pied de page** :
- colonnes de liens (Boutique, Aide, La marque) : entrées éditables comme le menu ;
- texte de présentation et mention de copyright ;
- **« Afficher l'accès Espace équipe (cadenas) »** (`acces_admin`, activé par défaut, BO-01 §1) ;
- les icônes des réseaux viennent de Réseaux sociaux (BO-08 §1) ;
- **crédit de réalisation** : texte (« Made by Crina Studio »), lien (`https://crinastudio.com/`), nouvel onglet. **Modifiable par le SA uniquement** (module `credit`) ; les autres rôles le voient en lecture seule.

**Menu mobile** : afficher ou non les icônes des réseaux.

**Recherches populaires** (onglet « Recherche », droit `menus`, décision du 12 déc. 2026) : liste ordonnée de termes proposés dans la recherche de la vitrine avant la saisie. Ajout, modification, suppression, ordre par boutons Monter / Descendre. Termes nettoyés (espaces), 40 caractères au plus, doublons refusés sans tenir compte des majuscules ni des accents, 8 termes au plus (constantes `POPULAR_SEARCH_MAX` et `POPULAR_SEARCH_MAX_LENGTH`). Chaque écriture est journalisée (avant / après).

## 5. Médiathèque (`/admin/medias`, module `medias`, CDC 16.8)

- Grille de vignettes avec **dossiers** (Produits, Séries, Marque, Partenaires, Pages, Autres), recherche par nom ou texte alternatif, filtre par type.
- **Téléversement multiple** par glisser-déposer : JPEG, PNG, WebP (et SVG pour les logos, assaini ; PDF pour les attestations), **5 Mo au maximum** par fichier. Barre de progression et refus explicite par fichier.
- Génération automatique des tailles (480, 768, 1200 et 1920 px, WebP) et de l'OG 1200 × 630 (commun/01).
- Panneau de détail :
  - aperçu, dimensions, poids, date ;
  - **texte alternatif** (obligatoire pour l'utilisation) ;
  - **point focal** et **recadrage manuel au rectangle** (décision du 17 déc. 2026) : zone choisie à la souris, au doigt ou au clavier (flèches : déplacer ; Maj + flèches : redimensionner ; ou saisie des valeurs), proportions libres ou imposées par l'usage (4:5 par défaut pour les photos produits, 1:1, 16:9, 1200 × 630). Les tailles WebP et l'OG sont produits à partir de la zone retenue (nouvelle révision), l'original est conservé et le recadrage est annulable ; journal `media.cropped` / `media.cropReset` avec la zone avant / après ;
  - remplacement du fichier en gardant les références ;
  - copie de l'URL ;
  - **« Utilisé par »** : liste des contenus qui l'utilisent, avec des liens.
- **Suppression impossible d'un média utilisé** : le message liste les utilisations.
- Le GC a un accès en lecture.

## 6. Référencement (module `seo`, CDC 16.9)

- Un bloc **SEO** (titre, description, image de partage) existe dans le formulaire de chaque produit, catégorie, marque, série, page, campagne, récompense et ambassadeur. Les **valeurs par défaut sont générées** (nom + « | LTDD », description courte, image principale) et affichées en texte indicatif. Des compteurs signalent les longueurs recommandées (60 et 155 caractères), avec un aperçu du résultat Google et de la carte de partage.
- **Slug modifiable**, avec création automatique d'une `Redirection` 301 depuis l'ancienne adresse. La liste des redirections est consultable et supprimable par le SA.
- **Plan du site** généré automatiquement (`/sitemap.xml`) : contenus publiés uniquement, sans `/admin` ni `/panier`.

## 7. Critères d'acceptation

- [BO-07.1] Les modifications des pages, des menus et du pied de page sont visibles après publication et prévisualisables avant.
- [BO-07.2] Une nouvelle page créée, puis ajoutée au menu, est accessible sur la vitrine sans développement.
- [BO-07.3] Les pages système ne peuvent pas être supprimées. Une version antérieure d'une page peut être restaurée.
- [BO-07.4] Changer les objets ou le délai de la page Contact se reflète sur le formulaire de la vitrine.
- [BO-07.5] Le crédit Crina Studio n'est modifiable que par le SA. Désactiver le cadenas le retire du pied de page.
- [BO-07.6] Un média utilisé ne peut pas être supprimé. Un fichier de plus de 5 Mo ou d'un type non autorisé est refusé.
- [BO-07.7] Changer un slug crée une redirection 301 fonctionnelle.
- [BO-07.9] Le recadrage manuel d'une image (souris, toucher ou clavier) régénère les tailles et l'OG à partir de la zone retenue, conserve l'original, s'annule, et il est journalisé avant / après ; il est réservé au droit `media` en gestion.
- [BO-07.8] Les recherches populaires s'ajoutent, se modifient, se suppriment et se réordonnent dans l'admin ; les doublons (casse, accents) et les listes de plus de 8 termes sont refusés ; le changement est visible dans la recherche de la vitrine et journalisé.
