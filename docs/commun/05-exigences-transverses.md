# 05 · Exigences transverses (CDC ch. 22)

## 1. Responsive
- Conception **mobile d'abord** : la majorité des clients commandent depuis un téléphone. La vitrine **et** l'administration doivent fonctionner à 390 px.
- Tâches courantes de l'admin sur smartphone : traiter une commande, changer une disponibilité, publier une bannière.
- Aucun défilement horizontal de la page. Les tableaux de l'admin défilent dans leur propre conteneur, et les colonnes secondaires sont masquées sur mobile.
- Images responsives (`srcset`, `sizes`) générées par la médiathèque.

## 2. Performance
Cibles mesurées sur mobile en 4G lente (Lighthouse) :
- LCP < 2,5 s ;
- CLS < 0,1 ;
- INP < 200 ms ;
- JS initial de la vitrine < 150 ko compressés.

Moyens :
- images en WebP ;
- `loading="lazy"` hors de l'écran initial, sauf pour la première image du hero (préchargée) ;
- polices auto-hébergées avec `display: swap` ;
- pages en cache serveur ;
- état de chargement pour chaque action asynchrone (`ClockLoader` ou squelette) ;
- pas d'animation sur des propriétés de mise en page.

## 3. SEO et partage
- URL lisibles (commun/01 §3). Chaque produit a une adresse indexable `/store/produit/[slug]`, **rendue côté serveur** avec son titre, sa description, son OG et son JSON-LD `Product` (prix, devise XAF, disponibilité), même si l'interface l'affiche en modale.
- `<title>` et `meta description` propres à chaque page, avec des valeurs par défaut :
  - produit : « {nom} · LTDD » ;
  - description : les 155 premiers caractères de la description.
- Open Graph et Twitter Card sur toutes les pages. Image 1200 × 630 générée depuis l'image principale, sinon l'image par défaut aux couleurs de LTDD.
- `sitemap.xml` généré (produits, catégories, séries, pages publiées) et `robots.txt`.
- `/admin` et `/panier` sont exclus de l'indexation (`noindex`, et `Disallow` dans `robots.txt`).
- Les redirections 301 sont créées automatiquement quand un slug change.
- Données structurées `Organization` (avec la devise et les réseaux) sur l'accueil, `BreadcrumbList` sur le Store et les séries.

## 4. Accessibilité (objectif WCAG 2.1 AA)
- Contrastes conformes dans les deux thèmes ; les couleurs de la charte sont déjà vérifiées.
- Lien d'évitement « Aller au contenu ».
- Focus visible (halo jaune) et ordre de tabulation logique.
- Navigation complète au clavier :
  - menus et méga-menus (Échap ferme) ;
  - onglets (flèches) ;
  - modales et tiroirs (focus piégé, retour du focus) ;
  - glisser-déposer de l'admin, avec une alternative par boutons Monter et Descendre.
- Libellés explicites sur tous les boutons-icônes (`aria-label`) ; `aria-expanded` et `aria-controls` sur les menus et tiroirs.
- Erreurs de formulaire associées aux champs (`aria-describedby`, `aria-invalid`), avec un message compréhensible.
- Aucune information portée par la couleur seule : stock, statuts, promotions ont toujours un libellé.
- Liens ouvrant un nouvel onglet : texte caché « (s'ouvre dans un nouvel onglet) ».
- Cibles tactiles ≥ 44 px.
- `prefers-reduced-motion` : voir commun/04.
- Textes alternatifs : obligatoires pour les images de contenu, saisis dans la médiathèque. Les images décoratives ont `alt=""`.

## 5. Sécurité et confidentialité
- HTTPS partout, HSTS.
- En-têtes de sécurité :
  - CSP stricte (sources des polices et des médias) ;
  - `X-Content-Type-Options` ;
  - `Referrer-Policy: strict-origin-when-cross-origin` ;
  - `frame-ancestors 'none'` pour l'admin.
- Validation **côté serveur** de toutes les entrées (validation par schéma). Le texte riche est assaini (liste blanche de balises).
- Protection CSRF ; limitation de débit sur la connexion, la commande et le contact ; anti-spam sur les formulaires publics (champ piège et délai minimal ; captcha seulement en cas d'abus).
- Téléversements : types autorisés (JPEG, PNG, WebP, SVG assaini pour les logos, PDF pour les attestations), 5 Mo au maximum, renommage, contrôle du type MIME réel.
- Données personnelles :
  - ne collecter que le nécessaire ;
  - informer le client (mention sous le formulaire de commande et sur la page Contact) que ses coordonnées sont transmises par WhatsApp ;
  - pas de données personnelles dans les URL ni dans les journaux applicatifs.
- Durées de conservation (décision du 15 déc. 2026, modifiables dans Paramètres › Conservation) :
  - commandes : **12 mois** (réglable de 6 à 12 mois), puis suppression définitive (avec leurs lignes et leur historique) ;
  - messages : 12 mois ;
  - journal : 12 mois.
- Sécurité spécifique à l'admin : voir back-office/01.

## 6. Internationalisation
- V1 en français. Le CDC 24 mentionne « Multilingue (Français et Anglais) » : **prévoir l'architecture** dès le départ, sans traduire en V1 sauf décision contraire :
  - textes d'interface dans des fichiers de messages (`messages/fr.json`) ;
  - champs de contenu prévus pour être traduisibles ;
  - préfixe de langue facultatif (`/en/...`).
- Dates au format français et fuseau `Africa/Douala`.
- Montants en FCFA sans décimales.

## 7. Hébergement et exploitation
- Préproduction obligatoire avant chaque mise en production.
- Sauvegardes quotidiennes de la base et des médias, rétention de 30 jours, restauration testée chaque trimestre.
- E-mails transactionnels fiables (SPF, DKIM).
- Supervision : disponibilité, erreurs serveur (journal d'erreurs sans données personnelles) et durée des tâches planifiées.
- Mode maintenance (back-office/10) : les visiteurs voient la page de maintenance, les membres de l'équipe connectés voient le site.
