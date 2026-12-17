# BO-04 · Tableau de bord (CDC 14.3)

Maquette : `admin/tableau-de-bord.html`, fonction `dashboard()` de `js/admin.js`.

Le tableau de bord **résume la plateforme**. Il est accessible à tous les rôles en lecture, mais **chaque bloc n'est affiché que si le rôle a accès au module source** : un ED ne voit ni les commandes ni les messages.

## 1. En-tête

« Bonjour {prénom} » (« Bonsoir » après 18 h), date du jour en toutes lettres, et **raccourcis** selon les droits :
- « Ajouter un produit » ;
- « Créer une campagne » ;
- « Publier une bannière » (slide).

## 2. Indicateurs (KPI)

Ce sont des cartes cliquables, avec une animation de comptage à l'apparition (coupée en mode « réduire les animations »).

| Indicateur | Calcul | Lien | Module |
|---|---|---|---|
| Commandes du jour | Commandes créées aujourd'hui, avec en sous-titre le total sur 7 jours | Commandes | `commandes` |
| À confirmer | Commandes `transmise`. Carte **mise en évidence** si > 0. | Commandes filtrées | `commandes` |
| Chiffre confirmé | Somme des totaux `confirmee`, `preparation` et `livree` sur 7 jours, en FCFA, sans retour à la ligne | — | `commandes` |
| Messages non lus | Messages `transmis` | Messages | `messages` |
| Variantes épuisées | Variantes actives avec `stock=0`, avec en sous-titre le nombre en stock faible | Produits `?stock=faible` | `produits` |
| Produits publiés | Avec en sous-titre le nombre de séries et de catégories | Produits | `produits` |

La période est réglable : aujourd'hui, 7 jours, 30 jours.

## 3. Blocs

| Bloc | Contenu |
|---|---|
| **Commandes à confirmer** (large) | Les commandes `transmise`, **les plus anciennes en tête** : référence, client, nombre d'articles, total, ancienneté (« il y a 3 h »), bouton « Ouvrir WhatsApp ». Puis le résumé par état sur la période. |
| Messages non lus | Nom, objet (pastille), extrait, date |
| Stock faible et ruptures | Produit, couleur, taille, quantité, avec une modification rapide du stock (droit `stock`) |
| Campagnes | En cours et à venir, avec leurs dates, leur statut et le temps restant |
| Les plus commandés | Top 5 sur 30 jours (commandes confirmées) |
| La vitrine en un coup d'œil | Sections actives de l'accueil, slides publiées, bandeau, mode maintenance, lien « Ouvrir » ; pour le **Super administrateur**, bouton **« Mettre la vitrine hors ligne » / « Remettre la vitrine en ligne »** (confirmation, notification, journal `settings.storefrontOffline` / `settings.storefrontOnline` ; décision du 17 déc. 2026) |
| **À surveiller** | Contenus en brouillon ou programmés ; publications sociales programmées ou **en échec** ; **comptes sociaux à reconnecter** ; consentements d'ambassadeurs **à régulariser** (document qui n'est pas le PDF signé du dossier privé) ; partenaires sans logo ou sans lien ; commandes qui expirent sous 24 h |

Chaque élément mène à l'écran concerné.

## 4. Critères d'acceptation

- [BO-04.1] Les indicateurs correspondent aux données : créer une commande depuis la vitrine incrémente « Commandes du jour » et « À confirmer ».
- [BO-04.2] Les commandes transmises à confirmer s'affichent en tête, de la plus ancienne à la plus récente.
- [BO-04.3] Une variante passée à 0 apparaît dans « Stock faible et ruptures ».
- [BO-04.4] Un rôle sans accès à un module ne voit ni son indicateur ni son bloc (GC : pas de campagnes ; ED : pas de commandes).
- [BO-04.5] Le tableau de bord est lisible à 390 px : indicateurs sur 2 colonnes, montants sans débordement.
