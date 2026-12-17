# BO-09 · Commandes, messages et livraison (CDC 18)

Maquette : `admin/commandes.html`, `admin/messages.html`, `admin/livraison.html`. Les données de démonstration de `data/demo-admin.json` sont fictives.

## 1. Commandes (`/admin/commandes`, module `commandes`, CDC 18.1)

Chaque demande transmise depuis la vitrine (FO-06) est enregistrée **avant** l'ouverture de WhatsApp, avec une référence **identique à celle du message** (`CMD-AAMMJJ-NNNN`, commun/07).

**Cycle de vie** :

```
transmise ──► confirmee ──► preparation ──► livree (livrée ou retirée)
    │             │              │
    ├──► annulee ◄┴──────────────┘
    └──► expiree (automatique après N jours sans confirmation ; seed : 7)
```

- Changement d'état **manuel**, par menu ou boutons. Les transitions autorisées sont celles du schéma. Chaque changement crée une ligne d'**historique** (état, date, auteur, note facultative) et une entrée au journal.
- **Confirmation** : décrément du stock (par défaut, commun/02 §6) dans une transaction. Si le stock est devenu insuffisant, la confirmation est bloquée avec le détail des lignes concernées.
- **Annulation** d'une commande confirmée : le stock est restitué.
- Le passage à `expiree` est fait par la tâche planifiée.

**Liste** :
- colonnes : référence, date, client (nom et téléphone), nombre d'articles, total, mode de réception, **état** (pastille), ancienneté ;
- filtres : état (**« À confirmer » par défaut en tête**), période, client, montant, mode de réception ;
- recherche par **référence ou numéro de téléphone** (normalisé) ;
- **export CSV** de la sélection ou du filtre.

**Détail** (tiroir ou page) :

| Zone | Contenu |
|---|---|
| En-tête | Référence, état, date, origine (UTM) |
| Client | Nom, téléphone (**« Ouvrir la conversation WhatsApp »** → `wa.me/{téléphone client}`), e-mail |
| Réception | Livraison (zone, ville ou quartier, adresse, point de repère) ou retrait |
| Articles | Produit, référence, couleur, taille, quantité, **prix unitaire figé**, prix de référence, campagne appliquée, sous-total par ligne |
| Montants | Sous-total, remise, frais de livraison (« à confirmer » possible), total |
| Message | **Le message WhatsApp généré**, tel qu'il a été envoyé, avec un bouton « Copier » |
| Commentaire et note interne | Commentaire du client (lecture) ; note interne éditable (jamais visible du client) |
| Historique | Chronologie des états |
| Actions | Changer l'état, **ajuster les frais de livraison et les quantités avant confirmation** (total recalculé, journalisé), imprimer le **bon de commande** (page imprimable A4 aux couleurs de LTDD) |

Les **prix restent figés** : modifier un produit ou une campagne ne change jamais une commande existante.

## 2. Messages de contact (`/admin/messages`, module `messages`, CDC 18.2)

- Les messages sont enregistrés au moment de la redirection vers WhatsApp (FO-07 §6). La conversation se poursuit dans WhatsApp.
- **Liste** : nom, objet (pastille), extrait, date, statut (**Transmis** = non lu, **Traité**, **Archivé**). Filtre par **objet** (ex. « Devenir partenaire ») et par statut ; recherche.
- **Détail** : message complet, origine (page ou bouton qui a prérempli l'objet), boutons « Marquer comme traité », « Archiver », et lien WhatsApp si un numéro est connu.
- Le compteur des non lus s'affiche dans le menu et sur le tableau de bord.
- **Suppression** selon la durée de conservation (défaut : 12 mois, purge automatique) ; suppression manuelle avec confirmation.

## 3. Livraison et modes de réception (`/admin/livraison`, module `livraison`, CDC 18.3)

| Élément | Paramétrage |
|---|---|
| Modes de réception | **Livraison** et **Retrait en boutique** (Nouvelle route Tam-tam, Yaoundé), activables séparément. Au moins un mode doit rester actif. |
| Zones de livraison | Nom, **tarif** en FCFA (vide = « à confirmer »), délai indicatif, ordre, statut. Seed : Yaoundé centre (1 000 FCFA, 24 h), Yaoundé périphérie (1 500 FCFA, 24 à 48 h), Douala (2 500 FCFA, 48 à 72 h), Autre ville (à confirmer). Zones et tarifs **à valider** (commun/07). |
| Champs du formulaire | E-mail, adresse et point de repère : obligatoires ou facultatifs |
| Textes d'information | Messages affichés dans le panier, le tunnel et la réassurance ; **rappel de livraison sous le total du panier** (page et tiroir), texte dédié prérempli avec l'introduction de « Livraison et retours » (décision du 17 déc. 2026) |

Les zones alimentent aussi la page « Livraison et retours » (FO-07 §7).

## 4. Notifications

Chaque nouvelle commande et chaque nouveau message envoient un **e-mail** aux adresses de Paramètres > Notifications (BO-10 §1). Ce sont des e-mails internes uniquement : **le client ne reçoit aucun e-mail**.

**Alertes de stock : centre de notifications, pas d'e-mail en V1** (décision du 17 déc. 2026). Quand le stock d'une variante active passe sous le seuil de stock faible (seuil du produit, sinon Paramètres > Commerce) ou tombe à zéro, par une modification manuelle ou par la confirmation d'une commande, une notification est enregistrée dans la même transaction pour chaque utilisateur actif dont le rôle lit le module `stock`. Une cloche dans la barre haute de l'administration affiche le nombre de notifications non lues et ouvre un panneau : ouvrir une notification la marque comme lue et mène au produit ; « Tout marquer comme lu ». Un utilisateur n'a jamais deux notifications non lues du même type pour la même variante. Les notifications lues sont supprimées après 30 jours (Paramètres > Conservation, tâche `notifications-retention`). D'autres modules pourront produire des notifications par le même port (`AdminNotifier`).

## 5. Critères d'acceptation

- [BO-09.1] Chaque transmission WhatsApp crée une commande avec la même référence. Chaque changement d'état est historisé avec son auteur et sa date.
- [BO-09.2] Confirmer une commande décrémente le stock. Annuler une commande confirmée le restitue. La confirmation est refusée si le stock est insuffisant.
- [BO-09.3] Une commande non confirmée passe à `expiree` après le délai réglé.
- [BO-09.4] Les frais et les quantités sont ajustables avant confirmation, avec un total recalculé. Les prix unitaires restent figés.
- [BO-09.5] La recherche par téléphone retrouve une commande, quel que soit le format saisi (`677…`, `+237 677…`).
- [BO-09.6] Un message de contact apparaît avec son objet. Le filtre « Devenir partenaire » fonctionne.
- [BO-09.7] Désactiver le mode Livraison le retire du tunnel. Une zone « à confirmer » affiche « Livraison : À confirmer » dans le message.
- [BO-09.8] L'export CSV et le bon de commande imprimable reprennent les données exactes.
- [BO-09.9] Le passage d'une variante sous le seuil de stock, puis à zéro, crée une notification non lue pour chaque utilisateur qui lit le module `stock`, sans doublon tant qu'elle n'est pas lue ; le compteur de la barre haute, l'ouverture (lue, lien vers le produit) et « Tout marquer comme lu » fonctionnent.
