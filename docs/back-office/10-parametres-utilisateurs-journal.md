# BO-10 · Paramètres, utilisateurs et journal (CDC 19)

Maquette : `admin/parametres.html` (onglets Identité, Coordonnées, WhatsApp, Commerce, Apparence, Référencement avec les redirections, Notifications et maintenance), `maintenance.html`, `sitemap.xml` et `robots.txt` (exemples), `admin/utilisateurs.html`, `admin/journal.html`.

## 1. Paramètres généraux (`/admin/parametres`, module `parametres`, CDC 19.1)

Stockés dans `Configuration` (commun/02 §5). Seed : `data/contenus.json` → `parametres`. **Toute modification s'applique partout sur la vitrine** : invalidation du tag `parametres`.

| Groupe | Paramètres | Seed et remarques |
|---|---|---|
| Identité | Nom de la boutique, logos clair et sombre, favicon, **devise de marque** | « Le Temps De Dieu (LTDD) », « Le Temps De Dieu n'est pas celui des Hommes. » |
| Coordonnées | Téléphone, WhatsApp affiché, e-mail, adresse, horaires, lien de localisation | +237 679 175 746 ; **Nouvelle route Tam-tam, Yaoundé, Cameroun** ; e-mail et horaires **à fournir** |
| WhatsApp (**SA uniquement**) | **Numéro de destination** au format international, formule d'introduction et de fin des messages | `237679175746` (à confirmer comme numéro professionnel). Validation : chiffres uniquement, indicatif 237, 12 chiffres. Bouton « Tester » qui ouvre `wa.me` avec un message d'essai. |
| Commerce | Devise (FCFA), format des prix (`12 000 FCFA`), **préfixe des références** (`CMD`), **délai d'expiration** des demandes (7 jours), **seuil de stock faible** (2) | — |
| Apparence | Thème par défaut (**sombre**), couleur d'accent (`#FCD116`, issue de la charte, choix limité aux couleurs de la charte), **activation globale des animations** | Les réglages fins sont dans Page d'accueil > Animations (BO-06 §3) |
| Notifications | Adresses e-mail des alertes : commandes, messages, stock faible (les alertes de stock ne partent pas par e-mail en V1 : centre de notifications de l'administration, décision du 17 déc. 2026, BO-09 §4) | — |
| Maintenance (**SA uniquement**) | Activer la page de maintenance, message | « Le site revient très vite. Commandez sur WhatsApp au 679 175 746. » L'activation demande une confirmation, puis un **bandeau d'avertissement** s'affiche dans tout l'admin. Bouton rapide sur le tableau de bord (décision du 17 déc. 2026, voir BO-04). |
| Sécurité (**SA uniquement**) | **Délai d'inactivité de la session** de l'administration, de 5 à 240 minutes | 30 min ; valeur initiale du seed : `SESSION_IDLE_MINUTES` (`.env`). Lu par `identity` via `SettingsReader` à chaque requête ; l'avertissement 2 min avant l'expiration suit la valeur. |

Toutes les modifications sont journalisées **avec les valeurs avant et après**. L'AB voit ces paramètres en lecture seule.

## 2. Utilisateurs et rôles (`/admin/utilisateurs`, module `utilisateurs`, SA uniquement, CDC 19.2)

**Onglet Utilisateurs** :
- liste : nom, e-mail, rôle, statut (actif ou désactivé), **dernière connexion** ;
- **créer** un utilisateur (nom, e-mail, rôle) : un **lien d'activation** est envoyé par e-mail (BO-01 §2) ;
- modifier, **désactiver** (les sessions sont fermées immédiatement) ou réactiver ;
- **envoyer un lien de réinitialisation**.

Règles :
- **un utilisateur ne peut pas modifier son propre rôle** ni se désactiver ;
- **au moins un Super administrateur actif doit toujours exister** : la dernière rétrogradation ou désactivation est refusée ;
- la suppression d'un utilisateur est remplacée par la désactivation, pour garder le journal intact.

**Onglet Rôles** : la matrice de BO-02 §2 sous forme de tableau. Le SA peut modifier les permissions des rôles (sauf le SA, verrouillé) et créer un rôle. Chaque modification est journalisée.

## 3. Journal d'activité (`/admin/journal`, module `journal`, SA en lecture, CDC 19.3)

**Actions enregistrées** :
- connexions réussies et **échouées** (avec l'IP), déconnexions, verrouillages ;
- créations, modifications et suppressions de tout contenu ;
- **changements de prix** et de stock ;
- campagnes (création, activation, modification) ;
- **changements d'état des commandes** ;
- utilisateurs et rôles ;
- **paramètres** ;
- accès refusés (403).

**Contenu de chaque entrée** : **qui** (utilisateur, ou « système » pour les tâches planifiées, ou « client » pour une commande), **quoi** (action, module, élément avec un lien), **quand**, et pour les prix et paramètres les **valeurs avant et après** (comparaison affichée).

**Consultation** :
- **filtres par utilisateur, module, type d'action et période** ;
- recherche ;
- export CSV.

Le journal est **en ajout seul** : aucune modification ni suppression depuis l'interface. Il est conservé **12 mois**, puis purgé par une tâche planifiée.

## 4. Critères d'acceptation

- [BO-10.1] Modifier le numéro WhatsApp ou les coordonnées s'applique partout sur la vitrine (en-tête, pied de page, Contact, boutons WhatsApp, messages de commande).
- [BO-10.2] Activer la maintenance affiche la page de maintenance aux visiteurs (503) et pas à l'équipe connectée.
- [BO-10.3] Un utilisateur ne peut pas modifier son propre rôle. Le dernier SA actif ne peut être ni désactivé ni rétrogradé.
- [BO-10.4] Les actions sensibles sont tracées avec leur auteur et leur date. Un changement de prix montre les valeurs avant et après.
- [BO-10.5] Le journal se filtre par utilisateur, module et période. Ses entrées ne sont pas modifiables.
