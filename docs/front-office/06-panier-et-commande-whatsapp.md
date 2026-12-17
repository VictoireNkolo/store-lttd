# FO-06 · Panier, commande et transmission WhatsApp (CDC 10)

Maquette : le tiroir panier (présent sur toutes les pages), `panier.html` et `js/catalogue.js` (sections panier et commande). Le cas « numéro non configuré » se voit avec `panier.html?demo=sans-numero`.

## 1. Principe

Le panier se transforme en **demande de commande structurée**, qui est :
1. **enregistrée sur le serveur** à l'état `transmise`, avec une référence ;
2. **transmise à l'administrateur par WhatsApp**, au moyen d'un message prérempli qui contient cette même référence.

Le client vérifie le message et **appuie lui-même sur Envoyer** dans WhatsApp. Le site ne peut pas prouver l'envoi : il ne marque jamais une commande comme confirmée parce que le lien a été ouvert.

## 2. Panier (CDC 10.1)

- **Stockage** : côté client (`localStorage`, clé `ltdd-panier`). Chaque ligne contient `{varianteId, ref, couleur, taille, qte}`. **Aucun prix n'est stocké** côté client comme référence.
- **Tiroir** (toutes les pages) et **page `/panier`**. Chaque ligne affiche l'image de la couleur, le nom, la variante (couleur et taille), le prix unitaire affiché (barré s'il y a une remise), la quantité (− / +, maximum = stock) et le sous-total, avec un bouton pour retirer la ligne.
- **Totaux** : sous-total des articles au prix de référence, remise, total des articles, frais de livraison **séparés** (estimés selon la zone, ou « à confirmer »).
- **Revalidation serveur** à l'ouverture de la page panier et avant la transmission (`POST /api/panier/valider`) :
  - prix et remises actuels ;
  - stock de chaque variante ;
  - produit encore publié.

  En cas d'écart, le serveur corrige ou signale la ligne : « Plus que 1 disponible », « Cet article n'est plus disponible ». **La suite est bloquée** tant qu'une ligne est invalide.
- **Panier vide** : un message, un bouton vers le Store et des best-sellers.
- La réassurance (livraison, retrait, WhatsApp) est rappelée sous le total : un **texte dédié**, administrable dans Livraison > Textes d'information, prérempli avec l'introduction de la page « Livraison et retours », avec un lien vers cette page (décision du 17 déc. 2026).

## 3. Informations du client (CDC 10.2)

| Champ | Règle |
|---|---|
| Nom complet | Obligatoire |
| Téléphone / WhatsApp | Obligatoire. Format camerounais accepté (`6XX XX XX XX`, `+237…`), normalisé en `2376XXXXXXXX` |
| E-mail | Facultatif ou obligatoire selon le paramètre (`reception.emailObligatoire`) |
| Mode de réception | Livraison ou retrait, selon les modes activés. Si un seul mode est actif, il est présélectionné et masqué. |
| Zone (livraison) | Liste des zones publiées, avec tarif et délai : « Yaoundé centre · 1 000 FCFA · 24 h ». Le choix met à jour les frais. |
| Adresse / point de repère | Obligatoire en livraison si `reception.adresseObligatoire` |
| Retrait | Affiche l'adresse de retrait (Nouvelle route Tam-tam) |
| Commentaire | Facultatif |

Validation à la saisie : message clair associé au champ, focus sur la première erreur. Une **mention d'information** figure sous le formulaire : « Vos coordonnées servent uniquement au traitement de votre commande et sont transmises à LTDD via WhatsApp. »

## 4. Récapitulatif et transmission (CDC 10.3, 10.4, 10.5)

1. **Récapitulatif** à l'écran : articles (référence, couleur, taille, quantité, prix unitaire), sous-total, remise, livraison, total, coordonnées, mode de réception et commentaire. **Pas de bouton de partage** sur cet écran.
2. Bouton **« Envoyer ma commande sur WhatsApp »** (vert). Au clic, une **modale de confirmation** s'ouvre d'abord (décision du 12 déc. 2026, commun/07) :
   - une case **« Je confirme ma commande »**, non cochée par défaut ; le bouton de validation reste désactivé tant qu'elle n'est pas cochée ;
   - un texte qui précise que la commande sera **transmise au manager, qui vous recontactera sous peu** ;
   - « Annuler » ferme la modale (Échap aussi) sans rien enregistrer ; le focus revient sur le bouton.

   Les textes de la modale sont administrables. Une fois la case cochée et la commande validée :
   - `POST /api/commandes` avec le panier et les informations client ;
   - le serveur revalide tout, **fige les prix**, crée la `Commande` (état `transmise`, historique « Transmise · client ») avec la référence `{prefixe}-{AAMMJJ}-{NNNN}` (compteur atomique par jour), génère et stocke le message, journalise, déclenche la notification e-mail à l'équipe, puis renvoie `{ref, message, waUrl}` ;
   - la vitrine ouvre `https://wa.me/{numero}?text={message encodé}` (sur ordinateur : `https://web.whatsapp.com/send?phone=…&text=…` si l'option WhatsApp Web est choisie).
3. **Écran final**, qui reste affiché : « Votre commande {ref} est prête. **Appuyez sur Envoyer dans WhatsApp** pour la transmettre. » Il propose :
   - « Rouvrir WhatsApp » ;
   - « Ouvrir WhatsApp Web » ;
   - « Copier le récapitulatif » (presse-papiers, avec confirmation) ;
   - le numéro à appeler.

   Le panier est vidé une fois la commande enregistrée.

## 5. Format du message (CDC 10.6)

L'introduction et la formule de fin viennent de Paramètres > WhatsApp. La génération se fait dans `modules/orders/application/domain/WhatsAppMessage.ts` (`WhatsAppMessage.fromOrder`), avec des tests unitaires.

```
Bonjour, je souhaite passer la commande suivante :

Référence : CMD-261201-0007
Client : Arnaud Mbarga
Téléphone : 677 12 34 56
Ville / quartier : Yaoundé (centre et quartiers proches), près du carrefour Tam-tam

Articles :
- T-shirt Bandeau (LTDD-TS-010) – LTDD – Taille : L – Couleur : Noir – Qté : 1 – PU : 7 000 FCFA

Sous-total : 10 000 FCFA
Remise : 3 000 FCFA
Livraison : 1 000 FCFA        (ou « À confirmer », ou « Retrait (gratuit) »)
TOTAL : 8 000 FCFA            (suivi de « + livraison » si les frais sont à confirmer)

Mode de réception : Livraison
Commentaire : -

Merci de me confirmer la disponibilité et les modalités de règlement.
```

Si le message dépasse environ 1 800 caractères (limite pratique des liens), une **version compacte** est générée : référence, client, nombre d'articles, total et « détail sur le site ». Le récapitulatif complet reste affiché à l'écran et copiable (CDC 10.7).

## 6. Erreurs et alternatives (CDC 10.7)

| Cas | Comportement |
|---|---|
| WhatsApp non installé ou ouverture bloquée | Boutons « Réessayer », « WhatsApp Web », « Copier le récapitulatif » et le numéro |
| Numéro administrateur non configuré | Bouton désactivé, avec le message « Commande momentanément indisponible, contactez-nous au… » (téléphone) |
| Variante devenue indisponible | La ligne est signalée et l'envoi bloqué jusqu'à correction |
| Erreur serveur ou réseau | Message, et le panier est conservé. Une **référence locale n'est jamais générée** sans enregistrement serveur. |
| Double clic | Bouton désactivé pendant l'envoi ; une clé d'idempotence évite les commandes en double |

## 7. Critères d'acceptation

- [FO-06.1] Les quantités sont modifiables, la quantité est limitée au stock, et les totaux sont recalculés correctement.
- [FO-06.2] Le panier persiste entre les pages et après rechargement. Les prix affichés sont toujours ceux du serveur.
- [FO-06.3] La transmission crée une commande `transmise` dans l'admin avec **la même référence** que dans le message.
- [FO-06.4] Le message WhatsApp respecte le format §5. Les prix sont identiques à ceux du récapitulatif.
- [FO-06.5] Le panier vide, une variante indisponible, un numéro absent et un échec d'ouverture sont gérés comme indiqué en §6.
- [FO-06.6] Le parcours complet fonctionne à 390 px.
- [FO-06.7] Aucune commande n'est enregistrée tant que la case « Je confirme ma commande » de la modale de confirmation n'est pas cochée et validée ; « Annuler » et Échap ferment la modale sans appel au serveur.
- [FO-06.8] Sous le total, le rappel de livraison est un texte dédié, administrable dans Livraison > Textes d'information et journalisé ; il s'affiche dans la page panier et dans le panneau du panier, avec un lien vers « Livraison et retours » (décision du 17 déc. 2026).
