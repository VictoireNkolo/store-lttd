# FO-07 · Pages de contenu (CDC 9)

Maquette : `a-propos.html`, `ambassadeurs.html`, `rewards.html`, `partenaires.html`, `contact.html`, `faq.html`, `comment-commander.html`, `livraison-retours.html`, `cgv.html`, `confidentialite.html`, `mentions-legales.html`, `guide-des-tailles.html`, `404.html`, `js/pages.js`, `css/pages.css`. Fiche d'un ambassadeur : `ambassadeurs.html#ambassadeur-2` ; galerie plein écran et produits portés lors de la remise : `rewards.html` ; page de maintenance : `maintenance.html`.

Toutes ces pages utilisent le gabarit commun (FO-01). Leur contenu vient de l'admin :
- les pages éditables sont des `Page` composées de blocs (BO-07 §1) ;
- les pages de liste (Ambassadeurs, Rewards, Partenaires) lisent leur module et leurs réglages de page.

Pour chaque page, le serveur rend :
- le SEO de la page : titre, description, OG ;
- un bouton de partage du lien (FO-08) ;
- un **en-tête de page** : surtitre `.ltdd-caption`, titre Anton, introduction, bannière facultative.

## 1. Rendu des blocs (`/[slug]`)

Une page est une suite ordonnée de blocs. Chaque type a un composant de rendu :

| Bloc | Rendu |
|---|---|
| `section` (Image et texte) | Surtitre, nom de section, titre, texte riche, illustration et légende. L'image est à gauche ou à droite (alternance automatique, ou réglage du bloc). Les blocs s'empilent sur mobile. |
| `frise` | Frise chronologique : année en Montserrat 900 jaune, titre, texte court, image facultative. Horizontale avec défilement sur ordinateur, verticale sur mobile. |
| `valeurs` | Une carte par valeur : icône, titre, texte. Grille de 4 colonnes, 2 sur tablette, 1 sur mobile. |
| `citation` | Grande citation en Anton avec la vague A4, et son auteur |
| `bouton` | Un ou deux boutons (Store en jaune, Contact en contour) |
| `texte` | Texte riche : titres h2/h3, listes, liens, gras. **HTML assaini** côté serveur. |
| `faq` | Groupe de questions et réponses dépliables (`<details>` ou bouton `aria-expanded`), avec le titre du groupe |
| `galerie` | Grille d'images avec visionneuse plein écran (clavier, balayage) |
| `video` | Lien YouTube ou TikTok intégré **au clic** (façade légère, pas d'iframe au chargement) |

Si une page contient au moins 3 blocs `texte` dotés d'un titre, un **sommaire cliquable** est généré en tête de page à partir des h2 (ancres stables). C'est le cas des CGV, de la confidentialité et des mentions légales (CDC 9.5).

## 2. À propos (`/a-propos`, CDC 9.1)

Composition par défaut (`data/contenus.json`) :
- section **Historique**, avec sa frise (année, titre, texte, image) ;
- section **Qui sommes-nous** : positionnement streetwear, devise, puis les **valeurs** Design exclusif, Qualité premium, Confort maximal et Message fort ;
- section **Notre vision** ;
- citation de la devise ;
- boutons vers le Store et vers Contact.

Chaque section a une illustration. Les textes en latin sont provisoires.

## 3. Brand Ambassadors (`/ambassadeurs`, CDC 9.2)

- **Grille de profils** : portrait, nom ou pseudonyme, biographie courte, liens vers ses réseaux.
- Chaque profil s'ouvre en **fiche** (ancre `#slug` ou modale) : galerie de looks avec légendes, vidéos, **produits portés** (cartes produit qui ouvrent la modale FO-04), campagnes ou collaborations. Bouton de partage du profil.
- **Règle de consentement** : seuls les ambassadeurs `publie` avec un `consentement` valide (date de l'accord et document signé) sont rendus. Le filtre est appliqué **côté serveur**. Le consentement n'expire pas ; s'il est retiré, le profil disparaît (décision du 17 déc. 2026).
- Bloc final `#devenir` avec le bouton **« Devenir ambassadeur »** → `/contact?objet=Devenir%20ambassadeur`.
- Sans ambassadeur affichable, la page affiche le bloc « Devenir ambassadeur » et la section de l'accueil est masquée.

## 4. Rewards (`/rewards`, CDC 9.4)

- En-tête : bannière, titre « Rewards », introduction.
- **Chiffres clés** (si l'option est active) : nombre de récompenses, d'années et d'événements, **calculés**.
- **Filtres** par année ou par catégorie (si l'option est active ou au-delà de 6 récompenses).
- **Une section par récompense publiée**, dans l'ordre réglé (chronologique décroissant ou manuel), éventuellement regroupée par année ou par catégorie. Chaque section contient :
  - la photo principale ;
  - le nom, l'événement, l'organisateur, la catégorie, la date et le lieu ;
  - la présentation ;
  - la galerie (visionneuse plein écran) en trois emplacements, dans cet ordre : **le trophée**, **l'attestation**, **la cérémonie** (une ou plusieurs photos), avec la vidéo ou l'article. Ces photos et l'organisateur et la catégorie sont obligatoires dans l'admin : dès qu'ils sont saisis, ils s'affichent sur la vitrine sans développement. La maquette montre des emplacements vides en pointillés là où les photos manquent encore ;
  - les produits associés ;
  - l'attestation PDF, si elle est publique ;
  - un bouton de partage.
- Mise en page alternée image à gauche / à droite sur ordinateur, empilée sur mobile. Toutes les images des récompenses (photo principale et galerie) reçoivent le **filtre sombre léger** (commun/03, `RewardMedia`). L'effet « prix d'or » (A9) s'applique à la photo principale.
- Chaque récompense a une **ancre** `#slug` partageable, avec ses propres OG si une page détaillée est activée.
- Liens vers le Store et À propos en bas de page.
- **Sans récompense publiée, la page renvoie une 404**, et ses entrées de menu et le bloc de l'accueil sont masqués automatiquement.

## 5. Nos partenaires (`/partenaires`, CDC 9.7)

- En-tête, puis **filtres par type** : Tous, Technologie, Création graphique, Médias, Musique, Divertissement. Ils sont générés à partir des types publiés, avec l'état dans l'URL (`?type=medias`).
- Une carte par partenaire publié et `page=true`, dans l'ordre de l'admin, regroupée par type si l'option est active. Chaque carte affiche :
  - le logo dans la version du thème, sur plaque, ou à défaut le **sigle ou le nom en Montserrat** ;
  - le nom, le type, le rôle (« Partenaire technologique IT ») et la description ;
  - un lien externe.
- **Lien** : le logo et le nom ouvrent le site dans un **nouvel onglet** (`target="_blank" rel="noopener"`). Sans lien, la carte n'est pas cliquable.
- **Survol** : léger zoom du logo (ordinateur uniquement).
- **Ancre** `id="{slug}"` sur chaque carte. À l'arrivée sur `/partenaires#slug`, défilement doux et mise en évidence brève de la carte.
- Un partenaire avec une date de fin dépassée est masqué automatiquement.
- Bloc final **« Devenir partenaire »** → `/contact?objet=Devenir%20partenaire`.
- Sans partenaire publié : la page renvoie une 404, et l'entrée de menu et le bloc de l'accueil sont masqués.

## 6. Contact (`/contact`, CDC 9.3)

Les champs dédiés sont réglés dans l'admin (BO-07 §2). Les coordonnées viennent des Paramètres.

**Mise en page** :
- à gauche, le formulaire ;
- à droite, l'encadré WhatsApp (titre, texte, **lien WhatsApp direct**) ;
- puis les coordonnées : téléphone, WhatsApp, adresse (Nouvelle route Tam-tam, Yaoundé), e-mail, horaires, réseaux, et le plan si `afficher_carte` est actif (lien de localisation, chargé au clic).

**Formulaire** :
- **Nom** : obligatoire, 2 à 80 caractères.
- **Objet** : liste réglée dans l'admin ; « Autre demande » ouvre un champ libre.
- **Message** : obligatoire, 10 à 1 000 caractères, avec un compteur.
- Le paramètre `?objet=` présélectionne l'objet s'il fait partie de la liste, et sinon le place dans le champ libre.
- Validation à la saisie et à l'envoi.
- Protection anti-spam : un champ piège invisible et une limite de débit par IP. Pas de CAPTCHA visible.

**Parcours** :
1. Clic sur le bouton (« Continuer sur WhatsApp ») : un **aperçu du message** s'affiche ; l'utilisateur peut revenir le modifier.
2. Confirmation : `POST /api/contact` enregistre le `MessageContact` (statut `transmis`), journalise l'action et notifie l'équipe. **L'enregistrement a lieu avant l'ouverture de WhatsApp.**
3. **Écran de redirection** : « Redirection vers WhatsApp dans 3 s » (délai réglable), avec un décompte visible et annoncé, et les boutons **« Ouvrir maintenant »** et **« Annuler »**. Annuler revient au formulaire, qui reste rempli. Le message déjà enregistré garde son statut, et une nouvelle confirmation ne crée pas de doublon (clé d'idempotence).
4. Ouverture de `https://wa.me/{numero}?text=…`.

Format du message :
```
Bonjour LTDD,

Nom : {nom}
Objet : {objet}

{message}

(Message envoyé depuis la page Contact du site)
```
5. **Échec ou WhatsApp absent** : proposer « Ouvrir WhatsApp Web » (`https://web.whatsapp.com/send?phone=…&text=…`), « Copier le message » et le numéro à appeler.

Mention affichée sous le formulaire (maquette v2.0, réglable dans l'admin) : « Votre message est conservé par LTDD pour le suivi de votre demande, puis la conversation continue sur WhatsApp. » Le message est enregistré côté serveur avant la redirection (CDC 9.3 et 18.2).

**Le site n'envoie aucun e-mail au visiteur.**

## 7. Pages d'information et pages légales (CDC 9.5)

| Page | Particularité |
|---|---|
| FAQ (`/faq`) | Blocs `faq` regroupés par thème. Une seule question ouverte à la fois est autorisée mais pas imposée. JSON-LD `FAQPage`. |
| Comment commander | Étapes numérotées jusqu'à « Appuyez sur Envoyer dans WhatsApp », avec un lien vers le Store |
| Livraison et retours | Les zones et tarifs sont **lus dans les zones de livraison** (pas de copie en dur), puis viennent les textes de retour |
| CGV, Confidentialité, Mentions légales | Sommaire cliquable, date de mise à jour visible. Les textes doivent être validés juridiquement. |
| Guide des tailles (`/guide-des-tailles`) | Un tableau de mesures par grille de tailles (`GrilleTailles.guide`), avec des onglets par grille. Le même contenu s'affiche dans la modale produit. |

Ces pages sont reliées depuis le pied de page et depuis le panier (Comment commander, Livraison et retours, CGV). Toute nouvelle page créée dans l'admin est servie par `/[slug]` et peut être ajoutée aux menus.

## 8. Erreurs et maintenance (CDC 9.6)

- **404** (`not-found`) : gabarit complet, message clair aux couleurs de la marque, champ de recherche, liens vers le Store, l'accueil et Contact, et 4 best-sellers. Statut HTTP **404** réel, `noindex`.
- **Ancien slug** : si une `Redirection` existe, le serveur renvoie une **301** vers la nouvelle adresse au lieu d'une 404.
- **Maintenance** : quand `maintenance.active` vaut vrai, tout visiteur non connecté à l'admin reçoit une page simple avec le logo, le message réglé et un lien WhatsApp, avec un statut **503** et un en-tête `Retry-After`. Les membres de l'équipe connectés voient le site normalement, avec un bandeau « Mode maintenance actif ». `/admin` reste accessible.
- **Erreur serveur** (500) : page sobre avec un lien vers l'accueil et WhatsApp. Aucun détail technique n'est affiché.

## 9. Critères d'acceptation

- [FO-07.1] À propos affiche ses trois sections illustrées, la frise et les quatre valeurs. Modifier un bloc dans l'admin change la page après publication.
- [FO-07.2] Un ambassadeur dont le consentement a été retiré n'apparaît ni sur la page ni sur l'accueil.
- [FO-07.3] Rewards affiche une section par récompense publiée (photo, nom, événement, date, galerie), reste lisible à 390 px, et renvoie une 404 s'il n'y en a aucune (menu et bloc masqués).
- [FO-07.4] Partenaires : les filtres par type fonctionnent, `#slug` amène à la carte, le lien s'ouvre dans un nouvel onglet, et un partenaire sans logo s'affiche par son nom.
- [FO-07.5] Contact : les champs sont validés ; l'aperçu, puis l'écran de 3 s avec « Ouvrir maintenant » et « Annuler », s'affichent ; WhatsApp s'ouvre au numéro des Paramètres avec le message au format §6 ; le message apparaît dans l'admin (Messages) ; `?objet=Devenir partenaire` et `?objet=Devenir ambassadeur` préremplissent l'objet.
- [FO-07.6] Les pages légales ont un sommaire ; la FAQ se déplie au clavier ; toutes les pages d'information sont accessibles depuis le pied de page.
- [FO-07.7] Une adresse inconnue renvoie une 404 réelle ; un ancien slug renvoie une 301 ; la maintenance renvoie une 503 aux visiteurs mais pas à l'équipe connectée.
