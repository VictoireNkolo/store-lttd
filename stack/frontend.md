# Stack Frontend


## 1. Pile

| Rôle | Choix | Remarques |
|---|---|---|
| Langage | **TypeScript** strict | Props typées, pas de `any` |
| UI | **React 19** via Next.js App Router | Server Components par défaut, Client Components seulement si interaction |
| État partagé | **React Context** | Pas de Redux, Zustand ni autre gestionnaire d'état (§4) |
| Styles | **Tailwind CSS 3.4** avec le preset de la charte | `graphic_charter/04_Tokens_dev/tailwind.config.js` + `tokens.css` |
| Validation | **Zod** | Mêmes schémas que le serveur (§5) |
| Formulaires | `react-hook-form` + `@hookform/resolvers/zod` | Pour les formulaires de l'admin et le tunnel de commande |
| Icônes | `lucide-react`, trait 2 px | 20 px (interface), 24 px (navigation) |
| Images | `next/image` | Tailles WebP générées par le module `media`, point focal en `object-position` |
| Éditeur riche (admin) | Tiptap | Sortie JSON |
| Glisser-déposer (admin) | `@dnd-kit` | Ordre des listes, blocs, médias |
| Utilitaire de classes | `clsx` + `tailwind-merge` (fonction `cn`) | — |

## 3. Tailwind et la charte

- `tailwind.config.ts` **étend le preset de la charte** (`presets: [require('./graphic_charter/04_Tokens_dev/tailwind.config.js')]`, copié dans le projet) et ajoute des couleurs **sémantiques reliées aux variables CSS** de `tokens.css`, pour que le thème clair fonctionne sans dupliquer les classes :

```ts
// tailwind.config.ts (excerpt)
theme: { extend: { colors: {
  bg: 'var(--color-bg)', surface: 'var(--color-surface)', 'surface-2': 'var(--color-surface-2)',
  text: 'var(--color-text)', muted: 'var(--color-text-muted)', border: 'var(--color-border)',
  primary: 'var(--color-primary)', 'on-primary': 'var(--color-on-primary)',
  success: 'var(--color-success)', danger: 'var(--color-danger)', whatsapp: 'var(--color-whatsapp)',
}, spacing: { 1: 'var(--space-1)', /* … up to 10 */ } } }
```

- Dans les composants, on utilise **les classes sémantiques** (`bg-surface text-text border-border`). Les couleurs brutes `ltdd-*` du preset sont réservées aux cas de la charte (bande tricolore, or des Rewards, pastilles de variantes).
- **Interdit** : valeurs arbitraires de couleur, de taille ou d'espacement (`bg-[#123456]`, `mt-[13px]`). Une règle ESLint (`eslint-plugin-tailwindcss`, `no-arbitrary-value`) le vérifie.
- Thème sombre par défaut ; le thème clair pose `data-theme="light"` sur `<html>`, lu depuis le cookie `ltdd-theme` côté serveur (pas de flash).
- Les composants récurrents (bouton, badge, champ, carte produit) sont des **composants React** dans `shared/ui`, avec leurs variantes typées (`variant: 'primary' | 'outline' | 'whatsapp' | 'danger'`). Pas de `@apply` massif : `components.css` de la charte sert de référence visuelle, il est traduit en composants.
- Polices via `next/font/google` (Anton, Montserrat 700 à 900, Inter 400 à 700), exposées en variables `--font-display`, `--font-heading`, `--font-body`.
- Points de rupture du preset : 480, 768, 1024, 1280, 1536 px. **Mobile d'abord** : classes sans préfixe pour le mobile, puis `md:`, `lg:`.

Règles de la charte rappelées : **une seule action jaune par écran** ; le **vert est réservé à WhatsApp** (« Commander » vert, « Détails » en contour) ; or uniquement pour Cadran d'or, Rewards et éditions limitées ; prix au format `12 000 FCFA` (composant `Price`).

## 4. React Context

Un contexte = **un état transverse partagé par des composants éloignés**. On n'en crée pas pour éviter de passer une prop sur deux niveaux.

| Contexte | Portée | Contenu | Persistance |
|---|---|---|---|
| `CartContext` | vitrine | lignes (varianteId, quantité), ajouter, retirer, vider, ouvrir le tiroir | `localStorage` `ltdd-panier` ; prix et stock **revérifiés par le serveur** (`POST /api/cart/verify`) |
| `ThemeContext` | vitrine et admin | thème courant, basculer | cookie `ltdd-theme` + `localStorage` |
| `ToastContext` | vitrine et admin | file de notifications, `notify()` | aucune |
| `ModalContext` | vitrine | modale ouverte (produit, ambassadeur, lightbox), ouverture liée à l'historique (le bouton Retour ferme la modale) | URL |
| `SessionAdminContext` | admin | utilisateur connecté, rôle, **permissions pour l'affichage** | chargé par le layout admin (serveur) |

Règles :
- Chaque contexte expose un **hook** (`useCart()`, `useTheme()`…) qui lève une erreur hors de son Provider. Le contexte lui-même n'est pas exporté.
- La **valeur** est mémorisée (`useMemo`), les actions sont stables (`useCallback` ou `useReducer`). Les contextes qui changent souvent sont séparés de ceux qui changent peu (état et actions dans deux contextes si nécessaire).
- Les Providers sont placés **au plus bas** possible : `CartContext` dans le layout vitrine, `SessionAdminContext` dans le layout admin.
- `SessionAdminContext` sert seulement à **masquer** des boutons. Les droits sont toujours vérifiés par le serveur.
- Les données serveur (produits, pages…) **ne passent pas par un contexte** : elles sont lues par les Server Components et passées en props.
