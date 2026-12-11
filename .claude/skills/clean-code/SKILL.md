---
name: clean-code
description: "Qualité du code au niveau classe/méthode pour CALCUL-COUTS (back Laravel + front TS) — SOLID comme détecteurs de smells, patterns déjà présents dans le projet appliqués seulement sur une force nommée, garde-fous anti-overengineering (YAGNI/KISS/DRY/règle de trois), conventions de nommage du dépôt, et la règle dure sur les commentaires. À charger avant d'écrire ou refactorer du code, en complément de ddd/hexagonal (macro) : ce skill couvre le micro. Biais assumé : la simplicité par défaut."
---

# Clean code — SOLID, patterns, anti-overengineering (CALCUL-COUTS)

> Complète `ddd`/`hexagonal` (structure) au niveau **classe/méthode**. Fil rouge : **la chose la
> plus simple qui fait passer le test**. On n'ajoute une abstraction que pour un besoin **présent
> et nommé**. Réf. nommage : `CLAUDE.md` § Conventions.

## Commentaires — par défaut, on n'en écrit pas

**Règle dure, valable pour tous les agents et toutes les voies.** Trois supports existent déjà :
**le code** dit ce qu'il fait, **git** dit ce qui a changé, **`doc/back/<Module>.md` ou
`doc/front/<module>.md`** dit pourquoi l'architecture est ainsi. Il ne reste au commentaire qu'une
chose à porter : **l'invariant non déductible du code, dont l'ignorance casse quelque chose**.

Le test avant d'écrire : « qu'est-ce qui casse si le prochain lecteur ne lit pas ça ? » — pas de
réponse concrète, pas de commentaire.

**Interdits, à supprimer à vue y compris dans l'existant qu'on touche** : le journal des
modifications (« corrigé », « désormais », « avant ça valait X »), la paraphrase de la ligne, la
pédagogie sur le framework, le docblock qui reformule la signature, la justification adressée à un
relecteur, le code commenté, et la mise en scène (capitales, ⚠️ en série, paragraphes
rhétoriques).

**Bornes contrôlables** : ≤ 3 lignes par commentaire, **aucun bloc > 5 lignes**, un fichier
au-delà de **~15 %** de lignes de commentaire est suspect — au-delà, l'explication va dans `doc/`
avec un renvoi d'une ligne.

Sur ce projet, les commentaires qui **méritent** d'exister signalent un piège non déductible : une
faute d'orthographe figée à ne pas corriger, un recalcul `stats_*` à déclencher après une
écriture, un observer volontairement désactivé (`//#[ObservedBy]`), un court-circuit
d'autorisation. **Une prose fausse est pire que pas de prose : elle dissuade le suivant de
vérifier.**

## SOLID = détecteurs de smells (pas une cérémonie)

L'architecture hexagonale t'en donne déjà : **DIP** = ports injectés ; **SRP** = un Handler par
cas d'usage ; **OCP** = un nouveau handler s'ajoute sans toucher l'appelant ; **ISP** = ports
`Read…`/`Write…` séparés ; **LSP** = contrat d'un port respecté par `Eloquent…` et `InMemory…`.
Traque ce qui reste :

- **SRP** — un Handler, un observer ou un job qui valide + calcule + persiste + recalcule les
  statistiques a plusieurs raisons de changer. Fréquent ici : les jobs `Update…Statistics…` qui relisent toute la session.
- **OCP** — le `match` sur `ReportNameEnum` grossit à chaque nouvel état : c'est assumé, un bras
  par état suffit ; n'introduis pas de Strategy sans décision.
- **LSP** — une implémentation de port qui ignore un paramètre du contrat → c'est le contrat qui
  est mauvais.
- **ISP** — ne fusionne pas `Read<X>Repository` et `Write<X>Repository`.
- **DIP** — un Handler qui fait `new` d'un service concret, `DB::`, `date()` ou un `Model::`
  au lieu de dépendre du port injecté → corrige.

## Patterns — seulement sur une force nommée

Ceux qui existent déjà ici :

- **Adapter** — `Eloquent<X>Repository`, `Sql<X>Repository`, `…GatewayHttp` côté front.
- **Factory** — `…CommandFactory::buildFromRequest()` / `fromRequest()`, fabriques statiques
  d'agrégat, builders de test `…SUT::asSUT()`.
- **Decorator** — `TransactionalCommandHandler` (le patron central du back).
- **Observer** — `DomainEventPublisher` + abonnés de `Statistics` ; observers Eloquent
  `#[ObservedBy]` (création des grilles par défaut).
- **Value Object** — `src/Shared/VO` (cherche avant d'en créer un).
- **ViewModel** — mise en forme d'une impression (`Print…ViewModel`).

Pas de catalogue GoF à appliquer par défaut : **un pattern non justifié EST un smell.**

## Garde-fous anti-overengineering (le cœur)

- **YAGNI / KISS** — code le besoin du ticket, pas un futur imaginé.
- **Règle de trois** — pas d'abstraction avant la **3ᵉ** occurrence réelle. Les ~40 états se
  ressemblent : la tentation d'une « classe d'état abstraite » est forte, ne la cède pas au
  passage d'une tâche.
- **Test décisif** — peux-tu nommer le **2ᵉ usage concret et présent** ? Non → inline.
- **Interfaces** — un **port** garde son interface même à une implémentation unique (c'est la
  couture du double en mémoire) ; une classe interne sans besoin de substitution, non.
- **Simplicité** — supprime avant d'ajouter. ~46 classes de job ne sont plus dispatchées : ne les
  « maintiens » pas, ne t'en inspire pas.

## Conventions de nommage — celles du dépôt

**Back** : contextes et sous-modules en `PascalCase` (`src/WrittenPhase/ConvoyageOne/`) ;
`<Nom>Action` (invokable), `<Nom>Request`, `<Nom>CommandFactory`, `<Nom>Command`, `<Nom>Handler` /
`<Nom>QueryHandler`, `<Nom>Response`, ports `Read<Nom>Repository` / `Write<Nom>Repository`,
adaptateurs `Eloquent…` (ou `Sql…` pour les statistiques), événements `<Nom>SavedEvent` /
`<Nom>HasBeenConfiguredEvent`, jobs `Update<État>StatisticsAfter<Mutation>`, exceptions
`NotFound<Nom>Exception` / `ErrorOnSave<Nom>Exception`.

**Front** : dossiers en `kebab-case` (`lib/writting-phase/conveyor-one-grid/`), fichiers en
`kebab-case` (`get-all-acm-async.ts`, `acm.gateway.ts`, `acm.gateway-http.ts`, `acm-slice.ts`),
fake gateway `fake-<nom>-gateway.ts`. Avant de créer un composant, **cherche dans
`ui/generics/`**.

🔴 **Fautes d'orthographe figées — ne pas les corriger isolément** : `writting-phase`,
`usescases`, `creste-test-store`, `Notity.ts`, `numeric-reliver`, `mo-pratical-two-advance`,
`transcritption-visual-deficiency`, `transcription-visual-deficience`,
`send-forgot-passord-email-api`, `MOPracticalOneComercial`, `SECRETARIAl_ALLOWANCE`. Reproduis-les en étendant l'existant, signale-les.

⚠️ **Casse des dossiers de configuration** : `Config/` et `config/` coexistent. Windows ne détecte
pas l'erreur de casse dans un `use`, le serveur Linux si.

## Limites concrètes (garde-fous, pas dogme)

- Méthodes courtes, **peu de paramètres** ; **arguments nommés** dès plus de deux (convention de
  `TransactionalCommandHandler` et des constructeurs de Command).
- Pas de **paramètre booléen** opaque — sauf `isRoundedAmount`, concept métier explicite.
- Early-return plutôt qu'imbrication ; pas de nesting > 2-3 niveaux.
- **`readonly`** sur les classes sans état mutable (Handlers, Snapshots, VO, Commands).
- Noms tirés du **langage ubiquitaire** du calcul des coûts (état, grille de dotation, centre de
  paiement, sous-centre, participant, vacation, arrondi — voir skill `ddd`).
- Montants : réutilise les traits d'arrondi de `Shared/Infrastructure/Traits` et
  `SpellNumberInWords` ; ne réécris pas une règle d'arrondi localement.
- **Aucun nouveau `dd()`, `var_dump()` ou `console.log`.**

## Spécifique front (TS / React)

- Logique **hors des composants** (thunk, hook, `…viewmodel.ts`) ; un composant qui calcule un
  montant est un smell.
- Pas de **prop-drilling** profond ni de thunk dupliqué entre phases.
- Pas de composant « générique » dans `ui/generics/` avant un 2ᵉ usage réel.
- Pas de Gateway HTTP concrète importée dans un slice ou un composant.
- ⚠️ **Rien ne t'attrapera** : pas de script lint, `no-explicit-any` désactivé, `npm run build`
  sans `tsc`. Un `any` par facilité passe le build, ça ne le rend pas acceptable.

## Avant de conclure

- [ ] Chaque abstraction ajoutée répond-elle à un besoin **présent et nommé** ?
- [ ] Le smell détecté a-t-il reçu le fix **minimal** ?
- [ ] Le nommage suit-il le patron du rôle concerné, fautes figées comprises ?
- [ ] Chaque commentaire écrit porte-t-il un invariant non déductible du code ?
- [ ] Aurais-tu pu faire **plus simple** à couverture de test égale ?
