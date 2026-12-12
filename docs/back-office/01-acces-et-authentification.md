# BO-01 · Accès, authentification et sécurité (CDC 12)

Maquette : `admin/index.html` (connexion), le cadenas du pied de page de la vitrine, la garde de session de `js/admin.js`.

## 1. Accès

- Adresse : **`/admin`**, distincte de la vitrine, avec `noindex, nofollow`, l'en-tête `X-Robots-Tag: noindex` et une exclusion dans `robots.txt` et dans le sitemap.
- **Accès discret depuis la vitrine** : un petit cadenas (icône `lock`, libellé accessible « Espace équipe », `rel="nofollow"`) dans le pied de page, **à droite de « Made by Crina Studio »**. Son affichage se règle dans Menus et pied de page (`piedDePage.accesAdmin`, BO-07 §4). Même masqué, `/admin` reste accessible.
- **Aucune inscription publique** : les comptes sont créés par un Super administrateur (BO-10 §2). Il n'y a **pas de compte client** sur la vitrine.
- Toute page `/admin/*` ouverte sans session redirige vers `/admin/connexion?next={chemin}`, puis ramène à la page demandée après connexion. La valeur de `next` est **validée** : chemin relatif commençant par `/admin`, pour empêcher toute redirection ouverte.

## 2. Connexion (CDC 12.1)

| Fonction | Règle |
|---|---|
| Identifiants | E-mail unique (comparaison insensible à la casse) et mot de passe |
| Mot de passe | **10 caractères minimum, avec des lettres et des chiffres.** Haché en **Argon2id** (paramètres OWASP), jamais stocké en clair ni envoyé par e-mail. Refus des 1 000 mots de passe les plus courants. |
| Échecs | **Verrouillage de 15 min après 5 échecs consécutifs.** Le message reste **générique** (« Identifiants incorrects ») et ne révèle jamais si l'e-mail existe. Le temps de réponse est constant. **Pas de CAPTCHA** (décision du 12 déc. 2026, commun/07) : la limitation de débit par IP suffit. |
| Mot de passe oublié | Lien à **usage unique valable 1 h** (jeton aléatoire, stocké haché). La réponse est toujours « Si un compte existe, un e-mail a été envoyé ». Après réinitialisation, toutes les sessions de l'utilisateur sont fermées. |
| Première connexion | Lien d'activation (72 h) ou mot de passe provisoire, avec **changement obligatoire** (`doitChangerMotDePasse`) |
| Double authentification | **Abandonnée** (décision du 1er déc. 2026, commun/07) : la connexion se fait par e-mail et mot de passe seulement. La sécurité repose sur le mot de passe robuste, le verrouillage, la limitation de débit et le journal. **Ne pas développer de second facteur.** |
| Session | Cookie `HttpOnly`, `Secure`, `SameSite=Lax`, identifiant aléatoire de 256 bits, régénéré à la connexion. **Expiration après 30 min d'inactivité** ; délai modifiable par le Super administrateur dans Paramètres (décision du 12 déc. 2026). Bouton de déconnexion sur toutes les pages. |
| Compte désactivé | Connexion impossible ; **les sessions en cours sont supprimées immédiatement** |

Toutes les tentatives, réussies ou échouées, sont inscrites au journal (BO-10 §3), avec l'IP et l'agent utilisateur.

## 3. Parcours (CDC 12.2)

1. `/admin` → page de connexion aux couleurs de LTDD : logo, fond noir, champ e-mail, champ mot de passe avec bouton afficher/masquer, lien « Mot de passe oublié ? », bouton jaune « Se connecter », lien « Retour au site ».
2. Arrivée sur le **tableau de bord** ou sur la page `next`. Le menu n'affiche que les modules autorisés (BO-02).
3. **Accès direct à une page non autorisée** : écran « Accès refusé » (statut HTTP 403), sans aucune donnée du module, avec un lien vers le tableau de bord.
4. **Session expirée** : retour à la connexion avec le message « Votre session a expiré », puis redirection vers la page demandée. Un formulaire en cours de saisie doit avertir avant expiration (avertissement 2 min avant, avec le bouton « Rester connecté »).

## 4. Sécurité (CDC 12.3)

- HTTPS partout, en-tête HSTS.
- **Contrôle des droits côté serveur à chaque requête** (pages, actions serveur, routes API). Masquer un bouton ne suffit pas (BO-02 §3).
- Protection CSRF sur toutes les écritures ; validation par schéma de toutes les entrées ; **assainissement du HTML riche** (liste blanche de balises et d'attributs).
- Téléversements : contrôle du type réel (signature du fichier, pas seulement l'extension) et du poids (**5 Mo**). Formats acceptés : JPEG, PNG et WebP, plus SVG pour les logos, assaini ; PDF pour les attestations. Les fichiers sont renommés et ne sont jamais exécutables.
- En-têtes : `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'` pour l'admin.
- Limitation de débit : connexion, mot de passe oublié et API publiques.
- Sauvegardes quotidiennes de la base et des médias, avec une restauration testée (commun/05 §7).

## 5. Spécificités de la maquette à ne pas reproduire

- Le **compte de démonstration** `promoteur@ltdd.cm` / `LTDD2026demo` n'existe que dans la maquette. Il **ne doit jamais être créé** en production ni en préproduction.
- La session de la maquette est stockée dans `sessionStorage` : en production, elle est gérée côté serveur, sur le modèle décrit plus haut.
- Le sélecteur **« Voir en tant que »** n'existe pas en production (BO-02 §4).

## 6. Critères d'acceptation

- [BO-01.1] Aucune page ni route `/api/admin/*` ne répond sans session : une page redirige vers la connexion, une route API répond 401.
- [BO-01.2] Après 5 échecs, le compte est verrouillé 15 min. Le message est identique que l'e-mail existe ou non.
- [BO-01.3] Le lien de réinitialisation fonctionne une seule fois et expire au bout d'1 h.
- [BO-01.4] Après 30 min d'inactivité, l'action suivante renvoie à la connexion, puis ramène à la page demandée.
- [BO-01.5] Désactiver un compte ferme immédiatement ses sessions.
- [BO-01.6] Le cadenas du pied de page mène à `/admin` et peut être masqué ; `/admin` n'est pas indexé.
- [BO-01.7] Aucun écran ni réglage de double authentification n'existe : la connexion se fait en une seule étape (e-mail et mot de passe).
