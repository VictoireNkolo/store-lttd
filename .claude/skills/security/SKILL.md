---
name: security
description: Invariants de sécurité de LTDD-STORE — authentification de l'administration (Argon2id, verrouillage, sessions serveur, pas de double authentification), permissions vérifiées côté serveur selon la matrice des 4 rôles, filtrage des données par rôle, CSRF et limitation de débit, validation et assainissement, téléversements, secrets, données personnelles des clients, intégrité des prix et des commandes WhatsApp, fonctions de la maquette interdites en production. À charger avant d'écrire ou relire du code touchant une route, une action d'admin, l'authentification, un compte, une requête en base, un téléversement, une journalisation, une commande ou un prix.
---

# Sécurité : invariants LTDD-STORE

> Réf : `docs/back-office/01-acces-et-authentification.md`, `docs/back-office/02-roles-et-permissions.md`,
> `docs/back-office/10-parametres-utilisateurs-journal.md`, `docs/commun/05-exigences-transverses.md` §5.
> Règle d'or : **ne jamais faire confiance à une entrée externe**, ni à un prix, un stock, un
> rôle ou un identifiant fourni par le client.

## Autorisation : côté serveur, à chaque requête

1. **Matrice des rôles** (`SUPER_ADMIN`, `SHOP_ADMIN`, `EDITOR`, `ORDER_MANAGER`) × 24 clés
   (`products`, `stock`, `orders`, `settings`…), valeurs `manage` / `read` / aucun accès
   (docs/back-office/02 §2). Fonction pure `can(user, key, level)`, testée sur **chaque cellule**.
2. Toute page admin : `requirePermission(actor, key, 'read')`. Toute écriture :
   `requirePermission(actor, key, 'manage')`. Refus → **403** + entrée au journal. Sans session →
   page : redirection vers la connexion ; API : **401**.
3. **Masquer un bouton ne protège rien.** Un refus se prouve en forçant la requête.
4. Cas particuliers : le GC modifie **seulement** stock et statut des variantes (pas le prix ni la
   description) ; le **crédit Crina Studio**, le **numéro WhatsApp** et la **maintenance** sont
   réservés au SA ; un ED ne reçoit jamais les coordonnées des clients (filtrage des **données
   renvoyées**, pas seulement de l'affichage).
5. **IDOR** : une route `/{id}` charge l'objet et vérifie le droit sur son module ; jamais
   d'identifiant de rôle, d'auteur ou de prix pris dans le corps de la requête.
6. Escalade : seul le SA gère utilisateurs et rôles ; un utilisateur qui modifie son profil ne
   change jamais son rôle ni son statut.

## Authentification de l'administration

- E-mail (insensible à la casse) + mot de passe ≥ 10 caractères, lettres et chiffres, refus des
  1 000 plus courants ; hachage **Argon2id** avec `@node-rs/argon2` (paramètres OWASP), derrière
  un port `PasswordHasher`.
- Routes et Server Actions en **runtime Node** (jamais Edge) ; le middleware Next.js ne suffit
  pas comme contrôle : chaque Server Action et chaque Route Handler revérifie session et
  permission (une Server Action est un point d'entrée HTTP public).
- **5 échecs → verrouillage 15 min**, message générique identique que l'e-mail existe ou non,
  temps de réponse constant, CAPTCHA après 3 échecs depuis une IP.
- Session serveur : cookie `HttpOnly`, `Secure`, `SameSite=Lax`, identifiant 256 bits (seul le
  hash est stocké), régénéré à la connexion, **expiration après 30 min d'inactivité**.
- Lien de réinitialisation à usage unique, 1 h, stocké haché ; réponse uniforme ; toutes les
  sessions fermées après réinitialisation. Compte désactivé → sessions supprimées immédiatement.
- Paramètre `next` validé (chemin relatif commençant par `/admin`) : pas de redirection ouverte.
- **Pas de double authentification** (décision du 1er déc. 2026) : ne pas en développer.
- Premier Super administrateur créé par une **commande CLI interactive**, jamais par un seed.

## Interdits venus de la maquette

- **Jamais** de compte de démonstration `promoteur@ltdd.cm` / `LTDD2026demo`, ni en production,
  ni en préproduction, ni dans un seed.
- **Jamais** de sélecteur « Voir en tant que ».
- Pas de session en `sessionStorage` : la session est côté serveur.
- `maquette/data/demo-admin.json` (commandes, messages, utilisateurs fictifs) : développement
  uniquement, jamais chargé en production.

## Entrées et écritures

- **Validation par schéma côté serveur** de toute entrée ; la validation front ne compte pas.
- Aucun objet de requête passé tel quel à l'ORM (mass assignment) : champs explicitement listés.
- Requêtes en base **paramétrées** uniquement ; tri et colonnes par liste blanche.
- **Texte riche Tiptap** : JSON validé et assaini côté serveur (liste blanche de nœuds, marques et
  attributs, liens `http(s)` uniquement), rendu HTML contrôlé ; jamais de
  `dangerouslySetInnerHTML` sur une donnée non assainie.
- Schémas **Zod** partagés client / serveur : seule la validation serveur fait foi.
- Prisma : `$queryRaw` en template tagué uniquement, jamais `$queryRawUnsafe` avec une entrée.
- **CSRF** sur toutes les écritures (en-tête `Origin` vérifié, jeton pour les formulaires).
- **Limitation de débit** : connexion, mot de passe oublié, `POST /api/orders`, `POST /api/contact` ;
  anti-spam sur les formulaires publics (champ piège, délai minimal).
- **Téléversements** : type réel vérifié par signature (JPEG, PNG, WebP ; SVG **assaini** pour les
  logos ; PDF pour les attestations), 5 Mo maximum, fichier renommé, jamais exécutable.

## Intégrité des prix et des commandes

1. Le **prix affiché est calculé par le serveur** ; un prix envoyé par le client est **ignoré**.
2. `SubmitOrder` recalcule chaque ligne, vérifie le stock, **fige** les prix, génère la référence,
   enregistre **avant** de renvoyer le message WhatsApp.
3. Le décrément du stock se fait en transaction, avec refus si le stock est insuffisant.
4. Le numéro WhatsApp vient des paramètres (SA uniquement), jamais du client.

## Secrets et journalisation

- Aucun secret versionné ; tout est documenté dans `.env.example` (`DATABASE_URL`,
  `SESSION_SECRET`, `S3_*`, `SMTP_*`, `CRON_SECRET`, `ENCRYPTION_KEY`…).
- Jetons des réseaux sociaux **chiffrés** en base (`encryptedToken`).
- Le journal (`AuditLogEntry`) enregistre `before` / `after` **sans** mot de passe, hash, jeton ni
  secret. Pas de données personnelles dans les URL ni dans les journaux applicatifs.
- Ne recopie jamais la valeur d'un secret dans un rapport, un commit ou une doc : fichier et
  ligne seulement.
- Logs techniques **pino** : sans données personnelles, sans secret (redaction configurée pour
  `password`, `token`, `authorization`, `cookie`, `phone`, `email`).
- Erreur renvoyée au client : message générique, jamais de trace, de SQL ni de chemin.
- `SessionAdminContext` côté client ne contient que l'affichage (nom, rôle, permissions) : jamais
  l'identifiant de session ni un jeton.
- Aucun `console.log` / `dd()` / `var_dump()` laissé dans le code.

## En-têtes et exposition

HTTPS + HSTS ; CSP stricte ; `X-Content-Type-Options` ; `Referrer-Policy:
strict-origin-when-cross-origin` ; `frame-ancestors 'none'` pour l'admin ; `/admin` et `/panier`
en `noindex` (`X-Robots-Tag`) et exclus de `robots.txt` et du sitemap. Tâches planifiées
protégées par `CRON_SECRET`.

## Données personnelles

Collecter le minimum (nom, téléphone, e-mail facultatif, adresse) ; mention d'information sous
le formulaire de commande et sur Contact ; durées de conservation paramétrables (défaut :
commandes 3 ans, messages 12 mois, journal 12 mois).

## Checklist avant de valider

- [ ] Session et permission vérifiées côté serveur, refus testé en forçant la requête ?
- [ ] Données renvoyées filtrées selon le rôle ?
- [ ] Validation par schéma, requêtes paramétrées, HTML assaini, CSRF, débit limité ?
- [ ] Prix et stock recalculés côté serveur, prix figés dans la commande ?
- [ ] Aucun secret, mot de passe ou jeton dans le code, un log, le journal ou un commit ?
- [ ] Aucun compte de démonstration ni « Voir en tant que » ?
