# BO-11 · Critères d'acceptation de l'administration (CDC 23.2)

Grille de recette du back-office. Une fonctionnalité est terminée quand ses critères `[BO-x.y]` sont couverts par des tests (tests de bout en bout pour les parcours, tests unitaires pour les règles métier) et vérifiés à **390 px** et à **1440 px**.

## 1. Correspondance CDC 23.2 → critères

| Domaine (CDC 23.2) | Accepté si… | Critères détaillés |
|---|---|---|
| Authentification | Aucune page sans connexion ; verrouillage après 5 échecs ; réinitialisation fonctionnelle ; expiration de session | BO-01.1 à BO-01.7 |
| Rôles | Chaque rôle n'accède qu'aux modules prévus, y compris par adresse directe | BO-02.1 à BO-02.4 |
| Types de catégories | Un nouveau type apparaît comme filtre sans développement | BO-05.1 |
| Catégories | Créer, renommer, réordonner ou masquer se reflète immédiatement | BO-05.2 |
| Marques et séries | Page et filtre pour chaque marque ou série créée | BO-05.3 |
| Produits | Publié visible, masqué invisible, incomplet non publiable | BO-05.4 |
| Variantes | Une variante indisponible est grisée sur la fiche | BO-05.5, BO-05.6 |
| Soldes | Démarrage et arrêt aux dates ; prix identiques partout, y compris dans WhatsApp | BO-06.1, FO-05.1 |
| Contenus | Accueil, bannières, menus et pages visibles après publication et prévisualisables ; slider et animations réglables | BO-06.2, BO-06.3, BO-07.1 à BO-07.4, BO-07.9 (recadrage manuel des médias) |
| Rewards | Ajout, modification, masquage et suppression pris en compte ; suppression confirmée | BO-06.6 |
| Partenaires | Idem, page et bloc défilant | BO-06.4 |
| Ambassadeurs | Ajout, ordre et masquage ; masquage au retrait du consentement | BO-06.5 |
| Réseaux sociaux | OAuth sans mot de passe ; publication programmée ; échec avec motif ; mode manuel | BO-08.1 à BO-08.5 |
| Commandes | Même référence que le message ; historique de chaque état | BO-09.1 à BO-09.9 |
| Paramètres | Le numéro WhatsApp et les coordonnées s'appliquent partout | BO-10.1, BO-10.2 |
| Journal | Actions sensibles tracées avec auteur et date | BO-10.4, BO-10.5 |
| Matrice (ch. 20) | Chaque élément de la vitrine se modifie depuis le module indiqué | commun/06, vérifié ligne par ligne |
| Ergonomie | Listes, formulaires, corbeille, aperçu, duplication ; utilisable sur mobile | BO-03.1 à BO-03.6, BO-04.1 à BO-04.5 |

## 2. Parcours de bout en bout (outil au choix, ex. Playwright)

1. **Sécurité** : `/admin/produits` sans session → connexion → retour sur `/admin/produits`. Cinq mauvais mots de passe → verrouillage. Expiration simulée → reconnexion → retour.
2. **Rôles** : pour chaque rôle seedé (comptes de test **de préproduction uniquement**), parcourir le menu et appeler directement 3 URL interdites et 3 actions API interdites : on attend 403.
3. **Catalogue → vitrine** :
   - créer un type « Occasion » avec filtre → le filtre apparaît dans le Store ;
   - créer un produit incomplet → la publication est refusée avec la liste de contrôle ;
   - compléter, générer les variantes, publier → le produit est visible ;
   - mettre une variante à 0 → elle est grisée dans la modale.
4. **Campagne** : créer une campagne à -20 % qui commence dans 1 minute → aperçu → attendre le début (horloge simulée) → badge et prix sur la carte, la modale et le panier, puis message WhatsApp identique → fin → retour aux prix normaux.
5. **Commande** : commande depuis la vitrine → visible dans l'admin, à confirmer, sur le tableau de bord → ajuster les frais → confirmer (le stock baisse) → préparation → livrée. L'historique est complet.
6. **Contenus** : réordonner les sections de l'accueil, désactiver « Séries », modifier la durée du slider à 7 s, publier → vérifier la vitrine. Créer une page, l'ajouter au pied de page → elle est accessible.
7. **Partenaires et Rewards** : ajouter, réordonner, masquer, supprimer (avec confirmation), puis restaurer depuis la corbeille.
8. **Paramètres** : changer le numéro WhatsApp → vérifier `wa.me/{nouveau}` sur la vitrine (Commander, Contact, bouton flottant) → remettre l'ancien. Le journal montre les valeurs avant et après.
9. **Mobile (390 px)** : traiter une commande, changer une disponibilité, publier une slide, sans débordement horizontal.

## 3. Tests unitaires obligatoires

- `can()` (`modules/identity/application/domain/permissions.ts`) : les 24 clés × 4 rôles.
- Transitions d'état des commandes (autorisées et interdites), stock à la confirmation et à l'annulation.
- Contrôle de publication d'un produit.
- Statut calculé d'une campagne ; détection des chevauchements.
- Règle d'affichage des ambassadeurs (consentement) et des partenaires (dates).
- Règle « au moins un SA actif » ; interdiction de modifier son propre rôle.
- Génération des variantes (produit cartésien sans écraser l'existant).
- Création de redirection au changement de slug.

## 4. Contrôles avant mise en ligne

- Le compte de démonstration de la maquette **n'existe pas** en base.
- Le premier compte SA est créé par une commande CLI (`admin:create`, voir CLAUDE.md), avec changement obligatoire du mot de passe à la première connexion. Aucune double authentification (abandonnée, commun/07).
- Sauvegarde et restauration testées en préproduction.
- `/admin` est exclu des moteurs de recherche (en-têtes vérifiés).
- Toutes les lignes de la matrice commun/06 ont été cochées.
