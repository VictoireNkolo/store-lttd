# FO-01 · Structure commune et navigation (CDC 1.2, 4)

Maquette : en-tête et pied de page de `index.html` (identiques sur toutes les pages), `css/accueil.css`, `js/accueil.js`.

## 1. Gabarit de page (de haut en bas)

1. **Lien d'évitement** « Aller au contenu ».
2. **Bande tricolore** (6 px).
3. **Bandeau d'annonce** (CDC 4.1) :
   - jusqu'à 3 messages publiés et dans leur période, qui se succèdent en défilant ;
   - chaque message a un lien facultatif et une couleur (`standard`, `rouge` pour une promotion, `jaune`, `vert`) ;
   - masqué s'il n'y a aucun message ;
   - source : `Bandeau` (back-office/06 §3).
4. **En-tête collant** (96 px sur ordinateur, 64 px sur mobile), fond graphite semi-opaque avec flou d'arrière-plan.
5. **Contenu** de la page (`<main id="contenu">`).
6. **Pied de page étendu**.
7. **Éléments flottants**.

## 2. En-tête

| Zone | Ordinateur (≥ 1024 px) | Mobile |
|---|---|---|
| Logo | `LTDD_logo_blanc.svg` à 136 px (noir en thème clair), lien vers l'accueil | Monogramme « LTDD » et bande tricolore |
| Navigation principale | Entrées de `EntreeMenu(emplacement=principal)` dans l'ordre (back-office/07 §4) | Burger qui ouvre un tiroir à gauche |
| Actions | Recherche, WhatsApp, panier (compteur) | Recherche, panier |

**Entrées par défaut** (seed `contenus.json` → `menus`) : Store, Séries, Soldes, À propos, Brand Ambassadors, Rewards, Contact. L'entrée Partenaires est facultative, dans le menu ou dans le pied de page.

**Méga-menu Store** (survol ou clic, Échap ferme, `aria-expanded`) :
- une colonne par type de catégorie dont `menu=true` : « Par public » (Hommes, Femmes, Enfants, Cross), puis « Par type d'article » (les 11 catégories) ;
- une colonne « Sélections » : Nouveautés, Best-sellers, Coups de cœur (liens vers le Store trié ou filtré) ;
- deux visuels mis en avant (ex. « Nouveaux hoodies », « Série Bandeau »), administrables comme des bannières à l'emplacement `menu` ;
- un lien « Tout le Store → ».

**Méga-menu Séries** : la liste des séries publiées avec leur visuel.

**Règles d'affichage des entrées** :
- **Soldes** : visible uniquement si une campagne est `en_cours` et a `menu=true`.
- **Rewards** : masquée si aucune récompense n'est publiée.
- **Partenaires** : masquée si aucun partenaire n'est publié.
- **Ambassadeurs** : masquée si aucun ambassadeur n'est affichable (consentement valide).

**Recherche** (CDC 6.7) :
- Panneau déroulant : un champ, puis des puces « Populaires » (**saisies dans l'admin**, décision du 12 déc. 2026 : `/admin/menus`, onglet « Recherche » ; 8 termes au plus, bloc masqué si la liste est vide), puis des **suggestions pendant la saisie** : 5 produits avec image, nom et prix, après 2 caractères et 200 ms d'attente.
- La recherche ne tient pas compte des accents ni des majuscules. Elle porte sur le nom, la référence, la marque, la série et la catégorie.
- Entrée ou « Voir tous les résultats » mène à `/store?q=…`.

**Panier** : l'icône affiche le nombre d'articles et ouvre le **tiroir panier** (FO-06) sans quitter la page.

## 3. Pied de page

Le logo blanc apparaît en filigrane très discret (opacité 3,5 %) en fond.

1. **Bloc « La chaîne LTDD »**. Exemple de texte : « Soyez les premiers sur les nouveautés. Rejoignez la chaîne WhatsApp de la marque… ». Bouton « Rejoindre la chaîne WhatsApp » vers l'URL du compte `whatsapp_chaine`. Mention « Gratuit · Vous pouvez quitter la chaîne à tout moment. » Bloc masqué si le compte n'a pas d'URL.
2. **Colonne marque** : logo, texte de présentation (`piedDePage.presentation`), **devise** « Le Temps De Dieu n'est pas celui des Hommes. », icônes des réseaux (comptes `vitrine=true`).
3. **Colonnes de liens** :
   - Boutique : Hommes, Femmes, Enfants, Cross, Nouveautés, Séries, Soldes ;
   - Aide : Comment commander, Livraison et retours, Guide des tailles, FAQ, Contact ;
   - La marque : À propos, Brand Ambassadors, Rewards, Nos partenaires, Devenir ambassadeur.

   Ces colonnes viennent de `EntreeMenu`, emplacements `pied_*`.
4. **Nous trouver** : adresse, téléphone, WhatsApp, e-mail, horaires (Paramètres > Coordonnées). Un champ vide est **masqué**, jamais affiché « à renseigner ».
5. **Barre basse** :
   - copyright (`piedDePage.copyright`) ;
   - liens légaux : Mentions légales, CGV, Confidentialité ;
   - mention « 🇨🇲 Cameroun · FCFA ».
6. **Crédit** : « Made by **Crina Studio** », lien vers `https://crinastudio.com/` dans un nouvel onglet (`rel="noopener"`, texte caché « s'ouvre dans un nouvel onglet »). Texte, lien et onglet viennent de la configuration (modifiables par le SA uniquement).
7. **Accès discret à l'administration** : petit cadenas (icône `lock` de 13 px, opacité 55 %, jaune au survol) **à droite du crédit**. Il pointe vers `/admin` avec `rel="nofollow"`, `title` et `aria-label` « Espace équipe (connexion à l'administration) ». Aucun libellé visible. Il est affiché seulement si `piedDePage.accesAdmin=true`. L'adresse `/admin` reste accessible dans tous les cas.
8. **Bande tricolore**.

## 4. Éléments flottants (CDC 1.2)

| Élément | Position | Comportement |
|---|---|---|
| Bascule de thème | Gauche, à mi-hauteur | Icône soleil ou lune ; pose `data-theme` sur `<html>` ; mémorisée dans un cookie et dans `localStorage`. Pas de flash au chargement : le thème est lu côté serveur. |
| Retour en haut | Bas à droite, au-dessus du bouton WhatsApp | Apparaît après 600 px de défilement ; remonte en douceur (ou instantanément si les animations sont réduites) |
| WhatsApp | Bas à droite | Vert, `https://wa.me/{numero}` avec un message d'accueil ; `aria-label` « Écrire à LTDD sur WhatsApp » |

## 5. Fil d'Ariane

Il apparaît sur les pages de profondeur ≥ 2 : Store > catégorie, Séries > série, pages de contenu. Il est accompagné du balisage `BreadcrumbList`.

## 6. Thème clair

Les variables du thème clair viennent de `tokens.css`. Dans ce thème, les logos passent en version noire et les logos de partenaires utilisent `logoClair` quand il existe. Le choix est conservé d'une page à l'autre.

## 7. Critères d'acceptation

- [FO-01.1] Toutes les pages affichent le bandeau (s'il y en a un), l'en-tête, le contenu, le pied de page, la bascule de thème et le retour en haut.
- [FO-01.2] Modifier une entrée de menu, son libellé ou son ordre dans l'admin se reflète sur la vitrine sans déploiement.
- [FO-01.3] L'entrée « Soldes » n'apparaît que pendant une campagne active avec `menu=true`.
- [FO-01.4] Le cadenas du pied de page mène à `/admin`. Il disparaît quand l'option est désactivée, et `/admin` reste accessible.
- [FO-01.5] « Made by Crina Studio » ouvre `https://crinastudio.com/` dans un nouvel onglet.
- [FO-01.6] Le méga-menu, le tiroir mobile et la recherche s'utilisent entièrement au clavier, et Échap les ferme.
- [FO-01.7] Le thème choisi est conservé à la navigation et au rechargement, sans flash.
- [FO-01.8] Les recherches populaires saisies dans l'admin s'affichent dans la recherche avant la saisie, dans l'ordre défini ; un clic lance la recherche ; le bloc est masqué quand la liste est vide.
