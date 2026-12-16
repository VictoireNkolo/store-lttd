# 07 · Décisions, arbitrages et contenus provisoires

## 1. Décisions prises avec la cliente (ne pas remettre en cause)

| Date | Décision |
|---|---|
| 1er déc. 2026 | Devise et slogan unifiés : « Le Temps De Dieu n'est pas celui des Hommes. ». L'ancienne devise « Toujours bien travailler et attendre » est retirée partout. Le CDC 17.3 est corrigé depuis la v2.10. Hashtags par défaut : `#LTDD #LeTempsDeDieu`. |
| 1er déc. 2026 | Adresse : **Nouvelle route Tam-tam, Yaoundé** (et non Biyem Assi). |
| 1er déc. 2026 | Accueil validé (maquette v1.4). Le slider commence par Entête2, 5 s par image, fondu flou → net de 2,2 s. Toutes les transitions vont de la droite vers la gauche. |
| 1er déc. 2026 | « Commander » en **vert WhatsApp** et « Détails » en contour, parce qu'il ne peut y avoir qu'une action jaune par écran. |
| 1er déc. 2026 | La fiche produit s'affiche dans une **modale unique** : même gabarit pour tous les produits, version complète pour « Détails », compacte pour « Commander ». Chaque produit garde une adresse directe. |
| 1er déc. 2026 | Tailles des vêtements adultes : **XS à XXXL**. Tableau des disponibilités couleurs × tailles. |
| 1er déc. 2026 | Page À propos en trois sections : **Historique** (avec frise), **Qui sommes-nous** (avec les valeurs de l'affiche : Design exclusif, Qualité premium, Confort maximal, Message fort), **Notre vision**. Chaque section a une illustration. Lorem ipsum là où le texte manque. |
| 1er déc. 2026 | **Contact par WhatsApp uniquement** : le formulaire prépare le message, affiche un écran de redirection de 3 s, puis ouvre WhatsApp. Aucun e-mail n'est envoyé. |
| 1er déc. 2026 | Partenaires classés par type : Technologie (Crina Studio, partenaire technologique IT), Création graphique (Ya Graphics, infographe), Médias (CRTV, Canal 2, Trace Mboa), Musique (**Bex Company**, ex-Bex Music, Zero Mata, Money Bami Gang Music), Divertissement (le QG du Général Mballé). Les liens des partenaires seront saisis plus tard dans l'admin. |
| 1er déc. 2026 | Administration : tout ce qui est propre au site est administrable. Le tableau de bord résume la plateforme. L'accès est **discret** : un petit cadenas « Espace équipe » à droite de « Made by Crina Studio », plus `/admin`. **Pas de comptes clients** pour l'instant. |
| 1er déc. 2026 | **Filtre sombre léger et neutre**, sans teinte, sur toutes les cartes images des Rewards, sur la page Rewards comme dans le bloc de l'accueil (commun/03 `RewardMedia`). Le filtre or a été essayé puis refusé, parce qu'il dénaturait la photo. |
| 1er déc. 2026 | **Pile technique décidée par Victoire** (remplace la décision « pile non imposée » du même jour) : backend **Next.js** et **Prisma** pour l'infrastructure, **TypeScript** pour les services applicatifs ; frontend **TypeScript**, **React** (**React Context**), **Tailwind CSS**, **Zod**. Architecture **clean (hexagonale)**, couches **Ports / Application / Adapters** par module, **monolithe modulaire** sans couplage entre modules (communication par ports). **SOLID**, design patterns si nécessaire, pas de sur-ingénierie. Tests : **unitaires** (services applicatifs), **intégration** (adaptateurs de droite), **E2E** (adaptateurs de gauche). Détail dans `.claude/skills/` (anciennement `tech/`). Pile détaillée dans `stack/` (11 déc. 2026). |
| 1er déc. 2026 | **Le code est en anglais**, termes métier compris (`Order`, `Product`, `displayPrice`, `SubmitOrder`…) : modules, modèles et champs Prisma, routes API, commentaires. Glossaire de référence : skill `clean-code` ; noms des modèles et des champs : commun/02. Restent en français : le texte affiché, les contenus, les URL publiques et les clés des fichiers `data/*.json`. |
| 1er déc. 2026 | **Double authentification abandonnée** : connexion à l'administration par e-mail et mot de passe uniquement (CDC v2.10, 12.1). Aucun écran de code, aucun champ « double authentification » dans les utilisateurs. |
| 1er déc. 2026 | Mention de la page Contact : « Votre message est conservé par LTDD pour le suivi de votre demande, puis la conversation continue sur WhatsApp. » (le message est enregistré avant la redirection, CDC 9.3 et 18.2). |
| 1er déc. 2026 | Maquette v2.0 : les manques relevés par l'audit sont comblés (bouton Retour qui ferme la modale, « Porté par », zoom, marque, fiches ambassadeurs, galerie Rewards, bannières, réassurance, calendrier et statistiques des réseaux, page Marque, maintenance, corbeille, point focal, redirections et plan du site, numéro absent, partage X et Telegram). |
| 1er déc. 2026 | Libellés des catégories : **« Vestes »** (et non « Hoodies & vestes ») et **« Cross »** (et non « Cross (unisexe) »). |
| 1er déc. 2026 | **Rewards** : l'organisateur, la catégorie, la photo du trophée, l'attestation et au moins une photo de la cérémonie sont **obligatoires** dans le formulaire de l'admin. Une fois saisis, ils s'affichent sur la vitrine (galerie en trois emplacements : trophée, attestation, cérémonie). |
| 1er déc. 2026 | **Ambassadeurs** : les vrais noms, réseaux et accords de droit à l'image seront saisis par l'équipe dans l'admin. La publication est refusée sans la date et le document de l'accord (l'ambassadeur reste en brouillon). |
| 1er déc. 2026 | Le sélecteur « Voir en tant que » de la maquette admin sert **uniquement à la démonstration** : il ne doit pas exister en production. |
| 12 déc. 2026 | **PostgreSQL 19** en développement et en production (remplace la version 16 de `stack/backend.md`). |
| 12 déc. 2026 | **Pas de CAPTCHA** à la connexion de l'administration : e-mail et mot de passe, verrouillage et limitation de débit par IP suffisent. |
| 12 déc. 2026 | **Médias stockés sur le disque du serveur** (`STORAGE_LOCAL_DIR`), en production comme en développement : **pas de S3**, pour éviter des frais supplémentaires. Le dossier doit être persistant et inclus dans les sauvegardes. |
| 12 déc. 2026 | **Délai d'inactivité de la session** de l'administration modifiable dans l'admin (Paramètres), 30 min par défaut. |
| 12 déc. 2026 | **Best-sellers** : sélection **manuelle** par l'admin pour l'instant (le mode automatique n'est pas développé en V1). |
| 12 déc. 2026 | **Produits suggérés** de la fiche produit choisis **à la main** dans l'admin (éditeur produit). Sans sélection, repli sur la même série puis les catégories communes. |
| 12 déc. 2026 | **Confirmation de la commande** : au clic sur le bouton d'envoi du tunnel, une modale de confirmation s'ouvre avec une case « Je confirme ma commande » et précise que la commande sera transmise au manager, qui recontactera le client sous peu. La commande n'est enregistrée qu'après validation (FO-06 §4). |
| 12 déc. 2026 | **Recherches populaires** de la recherche de la vitrine saisies dans l'admin. |
| 12 déc. 2026 | Valeurs par défaut **validées** : stock décrémenté à la confirmation de la commande (paramétrable), référence `CMD-AAMMJJ-NNNN` (préfixe paramétrable), numéro WhatsApp `237679175746`, 4 zones de livraison de `produits.json` (modifiables dans l'admin). |
| 12 déc. 2026 | **Textes alternatifs** des images : saisis et corrigés par l'équipe dans la fiche de chaque média de la médiathèque. Les textes importés par le seed sont provisoires. |
| 12 déc. 2026 | **E-mail d'activation d'un compte** : texte d'activation classique (lien à usage unique valable 72 h). |
| 12 déc. 2026 | **Pas d'API X** : X n'est pas connecté (ni identifiants, ni publication automatique). Il reste disponible en mode manuel et comme bouton de partage. |
| 14 déc. 2026 | **Connexion OAuth des réseaux (D11)** : en attendant l'application Meta et les comptes officiels, l'admin affiche le bouton « Connecter » pour Facebook, Instagram et TikTok ; un clic affiche le message « Fonctionnalité en attente : la connexion directe sera activée dès que l'application Meta et les comptes officiels seront fournis. » (aucun appel OAuth, aucun jeton). Le mode manuel couvre tous les réseaux. |
| 14 déc. 2026 | **Adresses des comptes sociaux** : seule l'adresse Facebook est réelle ; Victoire saisira les autres (Instagram, TikTok, YouTube, X, chaîne WhatsApp) dans l'administration (Réseaux sociaux > Comptes). Un compte sans adresse reste masqué sur la vitrine. |
| 15 déc. 2026 | **Conservation des données (décision de Victoire)** : les commandes sont **supprimées après 12 mois** (et non anonymisées, ni conservées 3 ans), avec leurs lignes et leur historique ; messages de contact 12 mois ; journal 12 mois (jamais plus long que les commandes). Durées modifiables par le Super administrateur dans Paramètres › Conservation ; celle des commandes est comprise **entre 6 et 12 mois** (bornes fixées le 15 déc. 2026). Conséquence : les statistiques ne couvrent que les 12 derniers mois. |
| 16 déc. 2026 | **Guide des tailles = tableau + texte libre** : chaque guide (grille de tailles) peut porter un texte riche (Tiptap, assaini par le serveur comme la description produit), par exemple « Comment mesurer » ou « Taille unique ». Le texte est **facultatif** ; un guide peut n'avoir que le texte, que le tableau, ou les deux. Saisi dans `/admin/referentiels` avec le tableau, affiché au-dessus du tableau dans la modale produit et sur `/guide-des-tailles` ; valeurs avant / après au journal. |
| 16 déc. 2026 | **Aperçu d'un produit = la fiche dans sa modale** : l'aperçu signé (`/apercu/produit/<jeton>`, 15 min, `noindex`, `no-store`) affiche **la modale produit de la vitrine** telle qu'elle apparaîtrait (même composant que `/store/produit/[slug]`, prix affiché calculé par le serveur, disponible / épuisé), y compris pour un brouillon, un produit masqué ou programmé. **Rien ne peut être ajouté au panier ni commandé** depuis l'aperçu : boutons désactivés, bandeau « Aperçu non publié », ni partage ni fermeture ; le serveur refuse de toute façon un produit non publié. |
| 16 déc. 2026 | **Corbeille étendue à tous les modules** : `/admin/corbeille` liste et restaure, en plus du catalogue, les campagnes, zones de livraison, pages, partenaires, ambassadeurs et récompenses (toute table à suppression logique `deletedAt`). Chaque type est **listé selon le droit `read` de son module** et **restauré avec le droit `manage`** (vérifié côté serveur). Une restauration est refusée, avec ses dépendances expliquées, si un élément dont elle dépend est encore dans la corbeille. Un contenu restauré qui ne passe plus le contrôle de son module revient **masqué** (campagne : **désactivée**) : partenaire sans logo utilisable, ambassadeur sans droits à l'image, récompense incomplète, zone au tarif invalide, campagne qui échoue aux contrôles du formulaire. Une page supprimée est archivée : elle ne revient **jamais en ligne toute seule** (masquée si elle avait été publiée, brouillon sinon). Journal avant / après et `revalidateTag` du module ; la purge à 30 jours est inchangée. |
| 16 déc. 2026 | **Une page restaurée depuis la corbeille retrouve le statut qu'elle avait avant sa suppression** (publiée, masquée ou brouillon), conservé au moment de la suppression. Si elle était publiée mais que son contenu publié a disparu, elle revient masquée. Les pages supprimées avant cette décision reviennent masquées si elles avaient été publiées, sinon en brouillon. |
| 16 déc. 2026 | **Une variante déjà commandée ne peut jamais être supprimée** (elle est seulement désactivable), quel que soit l'état de la commande. Aucun changement de code. |
| 16 déc. 2026 | **Toutes les confirmations de formulaire sont des toasts, en haut à droite, sous la barre haute** (BO-03 §5). Aucun changement de code. |

## 2. Points encore à arbitrer (CDC ch. 24)

Pour chacun, la colonne « Par défaut en développement » indique quoi coder en attendant. Il faut le rendre **paramétrable** quand c'est possible.

| Sujet | Question | Par défaut en développement |
|---|---|---|
| Langues | Le CDC 24 indique « Multilingue (Français et Anglais) » | Français seul en V1, architecture prête pour l'anglais (commun/05 §6) |
| Libellé « Démembrés » | Sens (débardeur ?) et libellé public | Libellé conservé, modifiable dans l'admin |
| Paiement | Modalités hors ligne (Mobile Money, espèces…) à afficher | Texte « Comment commander » éditable |
| Import CSV des produits | Nécessaire pour la mise en ligne ? | Non développé en V1 (option) |
| Fréquence de l'introduction | À chaque chargement de l'accueil ou une fois par session | Paramètre, valeur « à chaque chargement » |
| Réseaux sociaux | Comptes officiels, application Meta, audit TikTok (X : pas d'API, décision du 12 déc. 2026) | Mode manuel pour tous ; connexion OAuth Facebook et Instagram en priorité |
| Hébergement | Nom de domaine, hébergeur, adresse d'envoi des e-mails : défini une fois l'hébergeur choisi | — |

## 3. Contenus provisoires de la maquette (à remplacer avant la mise en ligne)

- **Prix, stocks, descriptions, caractéristiques** des 26 produits : indicatifs.
- **Noms des séries** : Les Horloges, Bandeau, Cadran d'or, Le Temps Coule, Main du Temps. Ils ont été proposés d'après les visuels et restent à valider.
- **Ambassadeurs** : noms provisoires « Ambassadeur 1 » à « Ambassadeur 6 », photos de mannequins, bios en latin, réseaux vides, galeries, produits portés et campagnes d'exemple. Le consentement au droit à l'image reste à recueillir.
- **Rewards** : organisateur, catégorie, photo du trophée et attestation des SGBC Awards 2020 à saisir dans l'admin (champs obligatoires) ; seule la photo de la remise est réelle. Produits « portés lors de la remise » choisis pour l'exemple.
- **Bannières, statistiques des réseaux, redirections** de l'admin : fictives. Domaine `www.ltdd.cm` de `sitemap.xml` et `robots.txt` : provisoire.
- **Campagne de soldes** « -30 % jusqu'au 31 décembre 2026 » : fictive.
- **Liens** Instagram, TikTok, YouTube et chaîne WhatsApp ; **e-mail** ; **horaires** : à fournir. Seuls le lien Facebook et le numéro WhatsApp sont réels.
- **Textes en latin** (lorem ipsum) dans À propos, FAQ, CGV, Confidentialité, Mentions légales, Livraison et retours : à rédiger. CGV, confidentialité et mentions légales doivent être validées juridiquement.
- **Logos manquants** : Zero Mata, le QG du Général Mballé, Ya Graphics, Money Bami Gang Music. Fournir aussi les versions claire et sombre, ainsi que l'autorisation d'utiliser chaque logo.
- **Données de l'admin** (`demo-admin.json`) : commandes, messages, utilisateurs et journal **fictifs**. Compte de démonstration `promoteur@ltdd.cm` / `LTDD2026demo` : il n'existe **que dans la maquette** et ne doit jamais être créé en production.
