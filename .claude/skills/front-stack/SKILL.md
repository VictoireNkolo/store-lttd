---
name: front-stack
description: Idiomes du front-end LTDD-STORE (vitrine mobile d'abord + administration /admin) — React 19 via Next.js 15 App Router (Server Components par défaut), React Context (5 contextes, pas de Redux), Tailwind CSS 3.4 avec le preset de la charte et des couleurs sémantiques, react-hook-form + Zod, lucide-react, next/image, Tiptap, @dnd-kit ; charte LTDD, contenus administrables, prix lus du serveur, panier, modale produit avec adresse directe, commande WhatsApp, animations et prefers-reduced-motion, accessibilité WCAG 2.1 AA. À charger avant d'écrire ou modifier du code front.
---

# Front-end (LTDD-STORE)

> Réf : **`stack/frontend.md`** (fait foi), `docs/commun/03-design-system.md`,
> `docs/commun/04-animations.md`, `docs/commun/05-exigences-transverses.md`,
> `docs/commun/06-matrice-vitrine-admin.md`, `docs/front-office/*`,
> `docs/back-office/03-ergonomie-et-composants.md`, `graphic_charter/04_Tokens_dev/`. Pour chaque
> écran, ouvre la page de `maquette/` : elle montre le rendu et le comportement, **son JavaScript
> n'est pas à copier**.

## Pile

| Rôle | Choix |
|---|---|
| Langage | TypeScript strict, props typées, pas de `any` |
| UI | **React 19** via **Next.js 15 App Router** : Server Components par défaut, `'use client'` seulement s'il y a interaction |
| État partagé | **React Context** uniquement (pas de Redux, Zustand…) |
| Styles | **Tailwind CSS 3.4** + preset de la charte + couleurs sémantiques |
| Formulaires | `react-hook-form` + `@hookform/resolvers/zod`, **mêmes schémas Zod que le serveur** |
| Icônes | `lucide-react`, trait 2 px, 20 px (interface) / 24 px (navigation) |
| Images | `next/image`, tailles WebP du module `media`, point focal en `object-position` |
| Éditeur riche (admin) | Tiptap (sortie JSON) |
| Glisser-déposer (admin) | `@dnd-kit` (avec alternative clavier Monter / Descendre) |
| Classes | `cn()` = `clsx` + `tailwind-merge` |
| Polices | `next/font/google` : Anton, Montserrat 700–900, Inter 400–700 → `--font-display`, `--font-heading`, `--font-body` |

## Server et Client Components

- Les **données serveur** (produits, pages, menus, paramètres) sont lues par les Server
  Components via les cas d'usage et passées **en props**, jamais par un contexte.
- Un Client Component est une feuille interactive (bouton panier, filtres, modale, formulaire) ;
  garde-le petit pour tenir le budget JS vitrine (< 150 ko compressés).
- Écritures : Server Actions (admin) ou Route Handlers (`/api/orders`, `/api/contact`,
  `/api/cart/verify`, `/api/search`), jamais d'accès direct à un service depuis le client.
- SEO / OG / JSON-LD via `generateMetadata` côté serveur, y compris `/store/produit/[slug]`.

## React Context : les cinq contextes

| Contexte | Portée | Contenu | Persistance |
|---|---|---|---|
| `CartContext` | vitrine | lignes (`variantId`, quantité), ajouter, retirer, vider, ouvrir le tiroir | `localStorage` `ltdd-panier` ; prix et stock **revérifiés** par `POST /api/cart/verify` |
| `ThemeContext` | vitrine et admin | thème, basculer | cookie `ltdd-theme` + `localStorage` |
| `ToastContext` | vitrine et admin | file de notifications, `notify()` | aucune |
| `ModalContext` | vitrine | modale ouverte (produit, ambassadeur, lightbox), liée à l'historique | URL |
| `SessionAdminContext` | admin | utilisateur, rôle, permissions **pour l'affichage** | chargé par le layout admin (serveur) |

Règles : un contexte = un état transverse partagé par des composants éloignés (pas pour éviter
deux niveaux de props) ; chaque contexte expose un **hook** (`useCart()`…) qui lève une erreur
hors de son Provider, le contexte n'est pas exporté ; valeur mémorisée (`useMemo`), actions
stables (`useCallback` / `useReducer`) ; contextes qui changent souvent séparés des autres ;
Providers placés au plus bas (`CartContext` dans le layout vitrine, `SessionAdminContext` dans
le layout admin). **Pas de nouveau contexte sans besoin réel.**

## Tailwind et charte : non négociable

- `tailwind.config.ts` **étend le preset** `graphic_charter/04_Tokens_dev/tailwind.config.js`
  (copié dans le projet) ; `tokens.css` copié dans `src/styles/` et importé en premier.
- Composants : **classes sémantiques** reliées aux variables (`bg-bg`, `bg-surface`,
  `bg-surface-2`, `text-text`, `text-muted`, `border-border`, `bg-primary text-on-primary`,
  `text-success`, `text-danger`, `bg-whatsapp`), pour que le thème clair marche sans doubler les
  classes. Les couleurs brutes `ltdd-*` sont réservées aux cas de la charte (bande tricolore, or
  des Rewards, pastilles `swatch`).
- **Interdit** : valeurs arbitraires (`bg-[#123456]`, `mt-[13px]`), couleurs et tailles en dur.
  ESLint (`eslint-plugin-tailwindcss`, `no-arbitrary-value`) le vérifie.
- `components.css` de la charte est une **référence visuelle** traduite en composants React
  (`src/shared/ui/`, variantes typées `variant: 'primary' | 'outline' | 'whatsapp' | 'danger'`),
  pas de `@apply` massif. Cherche dans `shared/ui/` avant de créer un composant.
- Mobile d'abord : classes sans préfixe pour le mobile, puis `md:`, `lg:` (ruptures 480, 768,
  1024, 1280, 1536).
- Thème sombre par défaut ; le clair pose `data-theme="light"` sur `<html>` depuis le cookie lu
  côté serveur (pas de flash) et ne redéfinit que les couleurs (logo noir, prix en couleur de texte).
- **Une seule action jaune par écran** ; **vert réservé à WhatsApp** (« Commander » vert,
  « Détails » en contour) ; or uniquement Cadran d'or / Rewards / éditions limitées, jamais sur un
  bouton ; une seule bande tricolore par écran.
- Anton en MAJUSCULES pour les titres ; Montserrat pour boutons, prix, chiffres ; Inter pour le
  texte et tout l'admin. Logos SVG de `graphic_charter/01_Logos/` (`LTDD_logo_blanc.svg` en
  sombre, `LTDD_logo_noir.svg` en clair), loader = horloge `LTDD_favicon_horloge.svg`.
- Prix via le composant **`Price`** (`12 000 FCFA`, espaces insécables) et une seule fonction
  `formatPrice`.
- Photos produits 4:5 `cover` ; visuels de série intacts (`contain`). Angles 2 px vitrine, 6 px
  admin. **Vouvoiement** ; devise exacte « Le Temps De Dieu n'est pas celui des Hommes. ».

## Contenus administrables (CDC 3.1)

Rien d'affiché n'est en dur : texte, menu, prix, lien, numéro, visuel. L'attribut `data-admin` de
la maquette indique la source de chaque bloc (`docs/commun/06`). Libellés d'interface dans
`messages/fr.json`. Aucune URL d'API en dur dans un composant.

## Prix, stock, panier, commande

- Le **prix affiché vient toujours du serveur** ; le client ne calcule ni remise, ni total
  définitif, ni disponibilité.
- Panier : identifiants et quantités seulement ; `POST /api/cart/verify` à l'affichage, prix et
  stock revérifiés à la transmission.
- Commande : `POST /api/orders` **d'abord**, puis ouverture de WhatsApp avec le message et la
  référence **renvoyés par le serveur** ; cas « numéro non configuré » géré.
- Contact : `POST /api/contact`, écran de redirection 3 s, puis WhatsApp.

## Modale produit

Modale unique (complète « Détails » / compacte « Commander ») pilotée par `ModalContext` et
l'historique ; `/store/produit/[slug]` rendu côté serveur avec la modale ouverte ; Retour ferme
la modale et rend `/store` avec ses filtres. Focus piégé, Échap, retour du focus.

## Animations (A1 à A15, docs/commun/04)

De la droite vers la gauche (sauf la flèche du bouton Store) ; chaque effet activable dans
l'admin ; **`prefers-reduced-motion: reduce` coupe tout** ; uniquement `transform`, `opacity`,
`filter`, `clip-path` ; pause onglet masqué. CSS d'abord, JavaScript client seulement si
nécessaire (intro du logo, slider, vague).

## Accessibilité (WCAG 2.1 AA)

Focus visible (halo jaune, `shadow-focus`), lien d'évitement, clavier complet, `aria-label` sur
les boutons-icônes, `aria-expanded` / `aria-controls`, erreurs liées aux champs
(`aria-describedby`, `aria-invalid`), aucune information par la couleur seule, cibles ≥ 44 px,
textes alternatifs (saisis dans la médiathèque).

## Administration

`SessionAdminContext` sert à **masquer** ; les droits sont vérifiés par le serveur. **Jamais** de
« Voir en tant que » ni de compte `promoteur@ltdd.cm`. Formulaires validés côté client pour le
confort, **revalidés côté serveur** avec le même schéma Zod. Statuts en badges de la charte
(`graphic_charter/04_Tokens_dev/README_Claude_Code.md` § Statuts).

## Checklist avant de valider

- [ ] Server Component par défaut ; `'use client'` justifié ; données serveur en props ?
- [ ] Contexte existant réutilisé, hook avec garde, valeur mémorisée ?
- [ ] Classes sémantiques, aucune valeur arbitraire, une seule action jaune, vert = WhatsApp ?
- [ ] Aucun texte, prix, lien ou visuel en dur ; aucun prix ni stock calculé côté client ?
- [ ] Commande / contact enregistrés avant WhatsApp ?
- [ ] `prefers-reduced-motion`, clavier, focus, aria, 44 px ; vérifié à 390 et 1440 px ?
- [ ] Logique couverte par un test écrit avant le code ?
