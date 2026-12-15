# BO-08 · Réseaux sociaux (CDC 17)

Maquette : `admin/reseaux.html` (onglets Comptes, Publications, Calendrier, Statistiques, Partage). Les statistiques de la maquette sont fictives.

Modules :
- `comptes` : connexion des comptes, réservée au SA ;
- `reseaux` : partage et publications, pour SA, AB et ED (BO-02).

## 1. Comptes de la marque (CDC 17.1)

| Champ / fonction | Règle |
|---|---|
| Liste | Réseau (Facebook, Instagram, TikTok, YouTube, X, chaîne WhatsApp), nom du compte, URL du profil, icône, **ordre**, interrupteur « Afficher sur la vitrine » (pied de page, Contact, menu mobile) |
| Connexion pour publication | Bouton **« Connecter »** qui lance l'**OAuth officiel** du réseau. **Aucun mot de passe** social n'est saisi ni stocké. Réservé au SA. |
| État | Connecté, expiré, déconnecté ou manuel (pastille). **Alerte sur le tableau de bord** avant l'expiration du jeton, avec le bouton **« Reconnecter »**. |
| Sécurité | Jetons **chiffrés** (AES-GCM, `ENCRYPTION_KEY`), jamais renvoyés au navigateur. « Déconnecter » révoque le jeton et le supprime. |

Seed : seule l'adresse **Facebook** est réelle. Les autres comptes sont des emplacements à compléter et restent masqués sur la vitrine tant que leur URL est vide.

## 2. Partage sur la vitrine (CDC 17.3)

- Boutons de partage actifs et **ordre** : natif, WhatsApp, Facebook, X, Telegram, copier le lien. Seed : natif, WhatsApp, Facebook, copier.
- **Modèle du texte par type de contenu** (produit, série, campagne, page, ambassadeur, récompense), avec les variables `{nom}`, `{marque}`, `{prix}`, `{prix_promo}`, `{lien}`. Un aperçu se met à jour en direct sur un produit d'exemple.
- **Hashtags par défaut** : `#LTDD #LeTempsDeDieu`. ⚠️ Le CDC 17.3 cite encore `#ToujoursBienTravaillerEtAttendre` : **ne pas l'utiliser** (commun/07). La validation du champ refuse ce hashtag.
- (L'image de partage par défaut se règle dans Paramètres › Référencement, source unique.) Paramètres UTM appliqués automatiquement (FO-08 §3).

## 3. Publications (CDC 17.4, 17.2)

**Création** :
- bouton **« Publier sur les réseaux »** depuis un produit, une campagne, une page ou un ambassadeur ;
- ou **« Nouvelle publication »** à partir d'un lien libre.

| Étape | Fonctionnement |
|---|---|
| Préremplissage | Texte issu du modèle (nom, prix, prix remisé, lien avec UTM, hashtags) et images du produit |
| Adaptation | Choix des comptes ; texte et visuels **ajustables par réseau** ; recadrage automatique en **carré 1080 × 1080**, **portrait 1080 × 1350** et **story 1080 × 1920** (avec point focal) |
| Aperçu | Rendu simulé par réseau choisi |
| Diffusion | Publier maintenant, **programmer** (date et heure) ou brouillon |
| Suivi | Statut **par réseau** : brouillon, programmée, publiée (avec le lien vers la publication), **échec (avec le motif et « Réessayer »)** |

**Réseaux** :

| Réseau | Publication | Conditions |
|---|---|---|
| Facebook (Page) | Automatique : texte, lien, images | Graph API, application Meta validée |
| Instagram | Automatique : image, carrousel, légende | Compte professionnel relié à la Page. **Le lien n'est pas cliquable** : un avertissement propose « lien en bio ». |
| TikTok | Photos et vidéos | Content Posting API ; publications privées tant que l'application n'est pas auditée |
| X | **Mode manuel** : pas d'API X (décision du 12 déc. 2026, commun/07) | — |
| WhatsApp (chaîne, statut) | **Mode manuel** | — |

- **Mode manuel** (par défaut pour tout compte non connecté) : le back-office fournit les **visuels aux bons formats à télécharger** et le **texte à copier**, puis l'équipe publie elle-même et marque la publication « Publiée » (lien facultatif).
- **Calendrier** mensuel et hebdomadaire des publications programmées et publiées, filtrable par réseau.
- **Publication automatique facultative** au lancement d'une campagne ou à la mise en ligne d'une nouveauté : un brouillon est créé, **toujours soumis à validation**.
- Un produit **masqué ou épuisé** déclenche une alerte sur ses publications programmées (tableau de bord et liste).
- La tâche planifiée publie à l'heure prévue (commun/01 §7). Les échecs sont journalisés et signalés.

**Ordre de mise en œuvre conseillé** :
1. le mode manuel pour tous ;
2. la connexion OAuth Facebook et Instagram ;
3. TikTok ;
4. ~~X~~ : pas d'API X (décision du 12 déc. 2026). X reste disponible en mode manuel et comme bouton de partage.

## 4. Statistiques (CDC 17.5)

- Visites et **commandes transmises par réseau d'origine** (UTM mémorisés à l'arrivée, puis `Commande.origineUtm`).
- **Partages** depuis la vitrine par canal et par produit (table `Partage`).
- Produits les plus partagés sur la période. Filtre par période.

## 5. Option : catalogue Meta (CDC 17.6)

Flux produits (CSV ou XML à une URL fixe, régénéré à chaque modification) pour alimenter le catalogue Facebook et Instagram. **À arbitrer, non développé en V1.**

## 6. Critères d'acceptation

- [BO-08.1] Un compte se connecte via OAuth sans saisie de mot de passe. Le jeton n'est jamais visible.
- [BO-08.2] Une publication programmée depuis un produit paraît à l'heure prévue sur les comptes connectés. Un échec est signalé avec son motif et peut être relancé.
- [BO-08.3] Le mode manuel fournit les visuels aux trois formats et le texte prêts à copier.
- [BO-08.4] Les réglages de partage (boutons, ordre, modèle, hashtags) s'appliquent sur la vitrine sans développement. L'ancien hashtag est refusé.
- [BO-08.5] Un compte sans URL n'apparaît pas sur la vitrine.
