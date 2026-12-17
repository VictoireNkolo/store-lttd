# BO-06 · Marketing (CDC 16.1 à 16.5, 16.10)

Maquette : `admin/soldes.html`, `admin/accueil.html` (onglets Sections, Slides, Bandeau, Bannières, Réassurance, Mises en avant, Animations), `admin/partenaires.html`, `admin/ambassadeurs.html`, `admin/rewards.html`.

## 1. Soldes et promotions (`/admin/soldes`, module `soldes`, CDC 16.1)

Une campagne regroupe une remise, une portée, une période et ses éléments d'affichage (modèle `Campagne`, commun/02).

| Section du formulaire | Champs |
|---|---|
| Identité | Nom*, slug, type (Soldes, Promotion ponctuelle, Vente flash) |
| Remise | Mode : **pourcentage**, **montant fixe** en FCFA, ou **prix saisi** par produit ou variante (tableau d'édition), avec sa valeur |
| Portée | Tout le catalogue, ou une sélection de catégories (tout type), marques, séries, produits ou variantes ; **exclusions** |
| Période | Début* et fin*, date et heure (Africa/Douala) ; interrupteur « Active » |
| Priorité | Entier : la priorité la plus haute gagne, puis le prix le plus bas |
| Affichage vitrine | Libellé du badge (« -30 % »), bannière ordinateur et mobile, page dédiée (slug, texte d'introduction), entrée de menu « Soldes », compte à rebours, message du bandeau d'annonce |

- **Statut calculé** (jamais saisi) : Programmée, En cours, Terminée ou Désactivée, sous forme de pastille dans la liste avec les dates et le nombre de produits concernés.
- **Contrôle avant activation** : un **aperçu** liste les produits concernés avec le prix de référence, le prix remisé et l'économie. Une **alerte** s'affiche en cas de chevauchement avec une autre campagne active sur les mêmes produits, en indiquant laquelle gagne.
- Démarrage et arrêt automatiques : le prix est calculé à la volée, et la tâche planifiée invalide le cache aux bornes (commun/01 §7).
- Les actions sont journalisées avec les valeurs avant et après. Duplication possible.

## 2. Mises en avant (Page d'accueil > Mises en avant, module `misesEnAvant`, CDC 16.2)

| Bloc | Gestion |
|---|---|
| Nouveautés | Automatique : publiés depuis moins de **N jours** (seed : 30). Forçage ou retrait par produit, dans l'éditeur produit. |
| Best-sellers | Mode **manuel** (seed) ou **automatique** : top des commandes confirmées sur une période réglable |
| Coups de cœur | Sélection manuelle **ordonnée** (glisser-déposer) |
| Nombre d'articles | Par bloc (seed : 4, minimum 2) |

## 3. Page d'accueil (`/admin/accueil`, module `accueil`, CDC 16.3)

| Onglet | Contenu |
|---|---|
| **Sections** | Liste des `SectionAccueil` : interrupteur actif, **titre**, **sous-titre**, ordre par glisser-déposer. Rappel : une section sans contenu est masquée automatiquement sur la vitrine. |
| **Slides** (hero) | Image ordinateur*, image mobile, titre, texte, bouton et lien, dates d'affichage, ordre, statut. **Réglages du slider** : durée par image (**5 s**), durée de transition (**2,2 s**), type (**flou → net**, fondu, aucune), sens (**droite → gauche**), lecture automatique, pause au survol. Rappel dans l'interface : aucun texte ne doit être incrusté dans les images. |
| **Bandeau** | Messages d'annonce : texte (110 caractères au maximum, avec un compteur), lien, couleur (standard, rouge, jaune, vert), début et fin, ordre, statut. Plusieurs messages actifs défilent. |
| Bannières | Bannières réutilisables, avec emplacement (accueil, Store, page Soldes, page catégorie ou d'information), images ordinateur et mobile, textes, bouton, lien et dates |
| Réassurance | Icône (sélecteur Lucide), titre, texte, ordre |
| **Mises en avant** | §2 |
| **Animations** | Interrupteurs séparés : introduction du logo, vague sur la devise et les titres, zoom des titres, survol des photos, pièce « Commander », prix d'or, flèche du bouton Store ; choix du **logo de l'introduction** ; **fréquence** de l'introduction (à chaque chargement ou une fois par session) ; sens par défaut. Rappel : tout est coupé pour `prefers-reduced-motion`. |
| Bloc Partenaires | Actif, titre (seed : « Ils nous font confiance »), vitesse (**38 s** par tour), sens (droite → gauche) |

Le bouton « Aperçu de l'accueil » ouvre la vitrine en mode prévisualisation.

## 4. Partenaires (`/admin/partenaires`, module `partenaires`, CDC 16.10)

- **Liste** : logo (ou sigle), nom, type, rôle, statut, interrupteurs accueil et page, présence d'un lien. Recherche, filtre par type, **glisser-déposer : l'ordre est celui du défilement**.
- **Formulaire** :
  - nom*, slug (= ancre), sigle ;
  - type (liste éditable : Technologie, Création graphique, Médias, Musique, Divertissement) ;
  - rôle libre ;
  - description (240 caractères au maximum) ;
  - **logo sombre** et **logo clair** (facultatifs, SVG ou PNG transparent, avec un aperçu dans le bloc défilant) ;
  - **lien facultatif** et « Ouvrir dans un nouvel onglet » (activé) ;
  - affichage sur l'accueil et sur la page ;
  - dates de début et de fin ;
  - statut.
- Sans lien, la carte n'est pas cliquable. Sans logo, le sigle ou le nom est affiché.
- **Réglages de la page** : titre, introduction, bannière, regroupement par type, SEO.
- Suppression avec confirmation et corbeille de 30 jours ; « Masquer » est proposé.
- **Seed** : les 9 partenaires de `data/partenaires.json`. Les liens sont à saisir plus tard. Logos reçus : Crina Studio, CRTV, Canal 2, Trace Mboa et Bex Company.

## 5. Brand Ambassadors (`/admin/ambassadeurs`, module `ambassadeurs`, CDC 16.4)

| Bloc | Champs |
|---|---|
| Profil | Nom*, pseudonyme, slug, profil (« Artiste, sportif… »), portrait*, biographie (280 caractères au maximum), Instagram, TikTok, autres liens |
| Galerie | Photos, liens vidéo, légendes ; légende du « look » pour l'accueil |
| Produits associés | Recherche de produits. Ils sont affichés sur sa fiche et dans le bloc « Porté par » de la modale produit. |
| Campagnes | Collaborations, avec texte et période |
| **Consentement** | Date de l'accord*, **document justificatif : le PDF signé par l'ambassadeur** (décision du 16 déc. 2026 ; PDF uniquement, 5 Mo au plus, téléversé depuis la fiche). **Sans consentement, l'ambassadeur ne peut pas être publié.** Le consentement **n'expire pas** : il vaut jusqu'à son retrait (décision du 17 déc. 2026). |
| Affichage | Ordre, statut, « Afficher sur l'accueil » |

- **Retrait du consentement** : supprimer le document de la fiche d'un ambassadeur publié le **masque** (statut « Masqué », journalisé `ambassador.consentWithdrawn`). Un ambassadeur publié sans consentement valide n'est jamais affiché ; la liste indique « Sans consentement » (décision du 17 déc. 2026 : plus de date de fin, d'alerte à 30 jours ni de tâche `consents`).
- Le document de consentement est conservé dans un **dossier média privé** (`STORAGE_PRIVATE_DIR`, hors du dossier servi) : il n'est **jamais** servi publiquement ni listé dans la médiathèque, les sélecteurs ou le plan du site. Il se télécharge depuis la fiche, sur une route qui vérifie le droit `ambassadors` côté serveur (chaque téléchargement est journalisé).
- Un document existant qui n'est pas un PDF n'est pas supprimé : l'ambassadeur affiche « Consentement à régulariser » et le tableau de bord le signale, jusqu'au téléversement du PDF signé. `pnpm media:privatize-consents` déplace les PDF existants dans le dossier privé (idempotent).

## 6. Rewards (`/admin/rewards`, module `rewards`, CDC 16.5)

| Champ | Règle |
|---|---|
| Nom* | ex. « Trophée du meilleur créateur streetwear » |
| Événement*, organisateur* | ex. SGBC Awards ; organisateur **obligatoire** (décision du 1er déc. 2026) |
| Catégorie* | **Obligatoire**. Liste administrable : Trophée, Prix, Attestation, Nomination, Distinction… |
| Date* | Au minimum l'année ; le mois est facultatif. Le lieu est facultatif. |
| Lauréat | Marque, promoteur, ambassadeur ou collection |
| Présentation | Texte riche |
| Médias | Tous **obligatoires** : **photo principale*** (remise du prix), **photo du trophée***, **attestation*** (image ou PDF), **photos de la cérémonie*** (au moins une). Chaque image a son texte alternatif. Lien vidéo ou article facultatif. Le formulaire refuse l'enregistrement tant qu'un champ obligatoire manque ; la liste affiche « N éléments à compléter » pour une fiche incomplète. |
| Produits associés | Facultatif |
| Affichage | Statut (brouillon, publié, masqué), ordre manuel, « Mettre en avant sur l'accueil » |
| SEO | Titre, description, image de partage |

- **Liste** : vignette, nom, année, catégorie, statut ; recherche, filtres, tri, glisser-déposer.
- **Réglages de la page** : titre, introduction, bannière, ordre (chronologique ou manuel), regroupement (aucun, par année, par catégorie), chiffres clés (on/off), SEO.
- **Catégories de récompenses** : ajouter, renommer, ordonner, masquer.
- Suppression avec confirmation, puis corbeille de 30 jours ; « Masquer » est proposé.
- Seed : **SGBC Awards 2020** (décembre 2020, lauréat : le promoteur).

## 7. Critères d'acceptation

- [BO-06.1] Une campagne programmée démarre et s'arrête aux dates prévues. Les prix remisés sont identiques partout, y compris dans le message WhatsApp. L'aperçu et l'alerte de chevauchement fonctionnent.
- [BO-06.2] Modifier l'ordre, le titre ou l'activation d'une section de l'accueil se reflète après publication. La durée par image du slider et chaque animation se règlent sans développement.
- [BO-06.3] Un bandeau programmé n'apparaît que pendant sa période.
- [BO-06.4] Un partenaire ajouté, modifié, réordonné, masqué ou supprimé est pris en compte sur la page et dans le bloc défilant. La suppression demande une confirmation.
- [BO-06.5] L'ajout, l'ordre et le masquage des ambassadeurs fonctionnent ; retirer le document du consentement masque l'ambassadeur ; la publication est impossible sans consentement (date et PDF signé) ; le PDF est refusé s'il n'en est pas un, n'est jamais servi ni listé publiquement, et ne se télécharge qu'avec le droit `ambassadors`.
- [BO-06.6] Une récompense ajoutée, modifiée, masquée ou supprimée est immédiatement prise en compte sur la page Rewards. La suppression demande une confirmation.
- [BO-06.7] Une récompense ne peut pas être enregistrée sans organisateur, catégorie, photo du trophée, attestation et au moins une photo de la cérémonie ; une fois saisis, ils apparaissent sur la page Rewards (méta et galerie) sans autre action.
