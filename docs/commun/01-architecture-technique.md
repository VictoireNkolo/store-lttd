# 01 · Architecture technique

> **Statut : pile décidée le 1er déc. 2026 (CDC v2.11 §22.7), détaillée dans [`stack/`](../../stack/backend.md).** Next.js (App Router) et Prisma (PostgreSQL) pour l'infrastructure, TypeScript pour les services applicatifs, React avec React Context, Tailwind CSS et Zod, en **architecture hexagonale** et **monolithe modulaire**.
>
> **La pile, l'architecture, l'organisation du code, les règles de code et la stratégie de tests sont dans les skills de [`.claude/skills/`](../../.claude/skills/)** (`code-structure`, `hexagonal`, `ddd`, `clean-code`, `tdd`, `security`, `sql-query`, `front-stack`), qui font foi sur ces sujets.
>
> Ce document garde les **comportements** à reproduire : routes (§3), routes de l'administration (§4), API (§5), rendu et cache (§6), tâches planifiées (§7) et environnements (§8). Exigences toujours valables :
> - rendu serveur du SEO et de l'Open Graph, y compris pour les produits affichés en modale (CDC 7.2, 22.3) ;
> - mobile d'abord ;
> - base relationnelle avec transactions (stock, commandes) ;
> - validation et contrôle des droits côté serveur ;
> - tâches planifiées ;
> - jetons de la charte ;
> - tests automatisés à 390 px et à 1440 px.

## 1. Pile

Voir [`stack/backend.md`](../../stack/backend.md) et [`stack/frontend.md`](../../stack/frontend.md). En résumé : Next.js 15, TypeScript strict, PostgreSQL 19, Prisma 6, Zod, sessions serveur et Argon2id (pas de double authentification), React Context, Tailwind CSS avec le preset de la charte, lucide-react, sharp et stockage sur le disque du serveur, Tiptap, @dnd-kit, SMTP, Vitest et Playwright.

## 2. Organisation du code

Voir les skills `code-structure` et `hexagonal` : un dossier par module (`src/modules/<module>/`) avec les couches `ports/`, `application/` et `adapters/`. Les fichiers de `src/app/` sont minces et délèguent aux adaptateurs de gauche. Dans ces specs, « `domain/` » désigne la couche Application du module concerné. **Le code est en anglais** : les noms de modèles, de champs, de modules et de routes API suivent `docs/commun/02` et le glossaire du skill `clean-code` ; les URL publiques (§3, §4) restent en français.

## 3. Routes de la vitrine

Les adresses de la maquette (`store.html#produit=REF`) sont remplacées par des URL propres.

| Route | Page | Notes |
|---|---|---|
| `/` | Accueil | — |
| `/store` | Store | Filtres dans la requête : `?public=hommes&article=t-shirts&serie=bandeau&taille=M&couleur=noir&prix=0-15000&stock=1&promo=1&tri=nouveautes&q=…` |
| `/store/produit/[slug]` | Store + **modale du produit ouverte** | Rendu serveur complet : `<title>`, OG `product`, JSON-LD `Product`. Fermer la modale ramène à `/store` avec les filtres d'origine (via l'historique). |
| `/store/[typeSlug]/[categorieSlug]` | Store préfiltré avec l'en-tête de la catégorie (bannière, description, SEO) | ex. `/store/public/hommes`, `/store/article/t-shirts` |
| `/series`, `/series/[slug]` | Liste des séries, page d'une série | — |
| `/marques/[slug]` | Page marque | Masquée tant qu'il n'y a qu'une marque (voir front-office/03) |
| `/soldes` (et `/soldes/[slug]` si plusieurs campagnes) | Page de campagne | 404 hors période |
| `/panier` | Panier et tunnel | `noindex` |
| `/a-propos`, `/ambassadeurs`, `/rewards`, `/partenaires`, `/contact` | Pages de contenu | `/contact?objet=…` préremplit l'objet |
| `/guide-des-tailles` | Grilles de tailles | — |
| `/[slug]` | Pages institutionnelles : `faq`, `comment-commander`, `livraison-retours`, `cgv`, `confidentialite`, `mentions-legales`, et toute page créée | Conflits de slug avec les routes réservées refusés à la saisie |
| `/sitemap.xml`, `/robots.txt` | Générés | `/admin` et `/panier` exclus |

Les ancres utilisées : `/partenaires#crina-studio`, `/rewards#sgbc-awards-2020`, `/ambassadeurs#devenir`.

## 4. Routes de l'administration

Toutes les routes sont sous `/admin`, avec `noindex, nofollow`, l'en-tête `X-Robots-Tag` et une **garde de session dans le layout et dans chaque route API**. La liste des écrans figure dans back-office/03.

## 5. API

- **Lecture vitrine** : les composants serveur lisent directement les services. Seules les interactions client passent par l'API :
  - `GET /api/search?q=` (suggestions) ;
  - `GET /api/products/[ref]/availability` (contrôle du stock au moment de l'ajout) ;
  - `POST /api/orders` (enregistrement avant WhatsApp, renvoie la référence et le texte du message) ;
  - `POST /api/contact` (enregistrement du message avant la redirection) ;
  - `POST /api/shares` (compteur de partages, facultatif).
- **Admin** : des Server Actions ou des routes `/api/admin/*`. Chaque action :
  1. vérifie la session ;
  2. vérifie la permission du module (`G` pour écrire, `L` pour lire) ;
  3. valide avec Zod ;
  4. écrit dans une transaction ;
  5. inscrit l'action au journal ;
  6. invalide le cache des pages vitrine concernées (`revalidateTag`).
- Protection anti-CSRF sur toutes les écritures (en-tête `Origin` vérifié, jeton pour les formulaires).
- Limitation de débit : connexion, `POST /api/orders`, `POST /api/contact`.

## 6. Rendu et cache

- Les pages de la vitrine sont rendues côté serveur avec mise en cache par **tags** (`products`, `categories`, `home`, `menus`, `settings`…). Toute publication dans l'admin invalide les tags concernés : la modification est visible immédiatement (CDC 3.1).
- Le **prix affiché** et les **campagnes actives** dépendent de l'heure. Le cache des pages concernées expire au plus tard à la prochaine borne `startsAt` ou `endsAt` de campagne (calcul de `revalidate`) ; sinon, le prix est calculé au rendu.
- Le **panier** est stocké côté client (`localStorage`, clé `ltdd-panier`), mais les prix et le stock sont **revérifiés par le serveur** à l'affichage du panier et à la transmission.
- Le **thème** est un cookie (`ltdd-theme`) lu côté serveur pour éviter le flash ; il est repris par `localStorage` côté client.

## 7. Tâches planifiées (cron)

| Tâche | Fréquence | Effet |
|---|---|---|
| Expiration des commandes | 15 min | `submitted` → `expired` après `settings.commerce.orderExpiryDays` |
| Campagnes | 5 min | Met à jour le statut affiché (`scheduled` → `active` → `ended`) et invalide le cache. Le prix reste calculé à la volée. |
| Partenaires | quotidien | Masquage automatique à `endsAt` |
| Publications sociales | 1 min | Publie les publications programmées ; en cas d'échec, enregistre le motif |
| Corbeille | quotidien | Purge des éléments supprimés depuis plus de 30 jours (avec leurs médias orphelins) |
| Sessions et jetons | horaire | Purge des sessions expirées et des liens de réinitialisation |
| Notifications de l'administration | quotidien | Purge des notifications lues depuis plus de 30 jours (paramétrable) ; les non lues sont conservées |
| Journal | mensuel | Purge au-delà de 12 mois |

## 8. Environnements

- `développement` : base locale, seed depuis la maquette, e-mails capturés (Mailpit) ;
- `préproduction` : obligatoire (CDC 22.6), données anonymisées ;
- `production` : HTTPS obligatoire, sauvegardes quotidiennes de la base et des médias, procédure de restauration testée.

Les variables d'environnement sont documentées dans `.env.example` : `DATABASE_URL`, `SESSION_SECRET`, `STORAGE_LOCAL_DIR`, `STORAGE_PRIVATE_DIR` (fichiers privés : PDF de consentement des ambassadeurs ; dossier distinct de `STORAGE_LOCAL_DIR` et non imbriqué, chemin absolu en production, sinon l'application refuse de démarrer ; inclus dans `pnpm backup`), `SMTP_*`, `APP_URL`, `CRON_SECRET`, `META_APP_ID/SECRET`, `TIKTOK_*`, `ENCRYPTION_KEY` (jetons sociaux). Aucun secret ne doit être versionné.
