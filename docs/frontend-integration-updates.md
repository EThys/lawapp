# Documentation d’intégration frontend — LawApp50 API

Ce document décrit **toutes les mises à jour backend déjà fusionnées dans `main`**. Il est destiné à l’équipe frontend (web et mobile) pour aligner les écrans sur la version de production.

**Base URL production :** `https://backend.lawapp50.com`  
**Base URL locale :** `http://localhost:8086`  
**Version d’API :** `v1` (remplace `{version}` dans toutes les routes ci-dessous)

Les chemins d’auth Google web et login restent inchangés pour le frontend Vue (`lawapp50.com`).

---

## 1. Conventions communes

### Authentification

```
Authorization: Bearer <access JWT>
```

| Portée dans l’URL | JWT | Qui peut appeler |
| --- | --- | --- |
| `/api/v1/public/...` | non requis | tout le monde |
| `/api/v1/protected/...` | requis | utilisateur connecté, compte **actif** |
| `/api/v1/private/...` | requis | rôle supplémentaire (enseignant, partenaire/admin, etc.) |

Un compte **désactivé** (`is_lock = true`) n’a plus de session : `Auth` ignore le JWT. Les routes protégées répondent **403**. La reconnexion (login ou Google) réactive le compte.

### Format d’erreur

Erreurs métier (`ApiException`) :

```json
{
  "message": "Seuls les partenaires et les administrateurs peuvent publier.",
  "code": "PUBLISH_FORBIDDEN"
}
```

Erreurs HTTP simples (`ResponseStatusException`) :

```json
{
  "message": "Le fichier image est requis."
}
```

Codes à gérer côté client :

| `code` | HTTP | Quand |
| --- | --- | --- |
| `PUBLISH_FORBIDDEN` | 403 | publication contenu / bibliothèque sans statut partenaire ni admin |
| `ACCOUNT_DEACTIVATED` | 403 | refresh token alors que le compte est désactivé |
| `EVALUATION_CLOSED` | 403 | évaluation silencieuse, fermée ou brouillon (rejoindre / passer) |
| `GOOGLE_TOKEN_INVALID` | 403 | idToken Google invalide (mobile) |

### Champs booléens

Plusieurs DTOs exposent **à la fois** camelCase et snake_case. Lire l’un ou l’autre.

| Objet | Champs équivalents |
| --- | --- |
| utilisateur | `is_partner` / `isPartner` |
| utilisateur | `images` / `image` |
| utilisateur | `is_lock` / `deactivated` |
| session | `is_admin`, `is_superadmin` |
| contenu | `is_interactive` |
| document | `is_view` / `view`, `price` (nullable) |

---

## 2. Journal des PR fusionnées

| PR | Sujet | Impact frontend |
| --- | --- | --- |
| [#17](https://github.com/ElieOko/LawApp50Backend/pull/17) | Restauration Google **web** | conserver `GET /api/auth/google` (redirection vers `https://lawapp50.com?token=...&refresh_token=...`) |
| [#18](https://github.com/ElieOko/LawApp50Backend/pull/18) | Upload GCS bibliothèque / contenu | création contenu + dépôt document (fichier, couverture) |
| [#20](https://github.com/ElieOko/LawApp50Backend/pull/20) | Partenaire, publication, prix | `is_partner`, `is_interactive`, `is_view`, prix optionnel |
| [#21](https://github.com/ElieOko/LawApp50Backend/pull/21) | Types d’évaluation | catalogue + champ à la création |
| [#22](https://github.com/ElieOko/LawApp50Backend/pull/22) | Image de profil | `PUT/POST /api/v1/protected/me/image` |
| [#23](https://github.com/ElieOko/LawApp50Backend/pull/23) | Désactivation de compte | `POST /api/v1/protected/me/deactivate` + évaluations silencieuses |

---

## 3. Authentification et session

### 3.1 Connexion email / mot de passe

`POST /auth/login`

```json
{
  "identifiant": "ada@lawapp50.com",
  "password": "********"
}
```

`identifiant` = email **ou** téléphone.

Réponse `200` :

```json
{
  "member": {
    "user": {
      "userId": 42,
      "email": "ada@lawapp50.com",
      "username": "@ada",
      "firstName": "Ada",
      "lastName": "Lovelace",
      "phone": "",
      "city": "",
      "isPremium": false,
      "isCertified": false,
      "is_partner": false,
      "isPartner": false,
      "images": "https://...",
      "image": "https://...",
      "is_lock": false,
      "deactivated": false
    },
    "profile": { "teacher": { }, "student": { } },
    "is_admin": false,
    "is_superadmin": false
  },
  "token": "<access JWT>",
  "refresh_token": "<refresh JWT>",
  "is_admin": false,
  "is_superadmin": false,
  "is_partner": false,
  "message": "Connexion réussie avec succès"
}
```

**Réactivation :** si le compte était désactivé, un login **valide** le réactive (`is_lock` redevient `false`) et les évaluations de l’enseignant redeviennent visibles. Ne pas afficher « compte bloqué » sur un login réussi.

### 3.2 Google — web (Vue)

Ne pas changer ce flux.

1. Rediriger vers `GET /api/auth/google`
2. Google OAuth
3. Retour vers `https://lawapp50.com?token=...&refresh_token=...`

Un login Google **réactive** aussi un compte désactivé.

### 3.3 Google — mobile

Voir aussi `docs/google-auth-mobile.md`.

| Usage | Méthode |
| --- | --- |
| SDK Google Sign-In (recommandé) | `POST /api/auth/google/mobile` ou `POST /api/v1/public/auth/google` |
| Navigateur in-app | `GET /api/auth/google/mobile` |

Corps SDK :

```json
{
  "idToken": "eyJhbGciOiJSUzI1NiIsImtpZCI6Ij...",
  "platform": "android"
}
```

Réponse identique à `POST /auth/login`.

### 3.4 Refresh

`POST /api/v1/protected/token/refresh`

```json
{ "refreshToken": "<refresh JWT>" }
```

Si le compte est désactivé : **403** `{ "code": "ACCOUNT_DEACTIVATED", "message": "Ce compte est désactivé. Connectez-vous pour le réactiver." }`

**UI :** renvoyer vers l’écran de login (pas un écran d’erreur générique). Un nouveau login réactive le compte.

### 3.5 Profil de session

`GET /api/v1/protected/me`

```json
{
  "user": {
    "userId": 42,
    "email": "ada@lawapp50.com",
    "firstName": "Ada",
    "lastName": "Lovelace",
    "phone": "",
    "city": "",
    "certified": false,
    "premium": false,
    "is_partner": false,
    "images": "https://...",
    "image": "https://..."
  },
  "teacher": { "teacherId": 8, "typeTeacherId": 1, "departement": "...", "institutionAffiliation": {} },
  "student": { "studentId": 12, "matricule": "...", "academicPath": {} },
  "academicPath": {},
  "teacherAffiliations": []
}
```

`/me` n’expose pas `is_lock` : un compte désactivé n’atteint jamais cet endpoint (403). Lire `is_partner` ici pour afficher ou masquer les boutons « publier ».

---

## 4. Désactivation de compte

### Désactiver soi-même

`POST` ou `PUT` `/api/v1/protected/me/deactivate`  
JWT requis. **Pas de corps.**

Réponse `200` :

```json
{
  "message": "Votre compte a été désactivé. Connectez-vous à nouveau pour le réactiver."
}
```

Effets immédiats :

1. Le compte est verrouillé (`is_lock`).
2. Les refresh tokens sont révoqués.
3. Un JWT encore en mémoire ne donne plus de session (403 sur les routes protégées).
4. Si l’utilisateur est enseignant, **toutes ses évaluations passent en mode silencieux** (`is_silent`). Elles disparaissent des listes publiques et les étudiants ne peuvent plus les passer. Le statut de publication (`is_active`, draft / active) n’est **pas** écrasé.

### Ancien endpoint « suppression »

`DELETE /api/v1/protected/users/delete/user`

Même comportement que la désactivation (ce n’est plus une suppression définitive). Message : `"Votre compte a été désactivé avec succès"`.

**UI recommandée :** un seul bouton « Désactiver mon compte », confirmation, puis déconnexion locale (vider token + refresh) et écran login.

### Réactivation

Aucune API dédiée. Le **prochain login réussi** (email/mot de passe **ou** Google) :

- remet `is_lock = false`
- enlève le mode silencieux des évaluations de l’enseignant

### Récupération admin

`PUT /api/v1/protected/recovery/user/{id}` — admin uniquement.

### Intégration UI

| Écran | Comportement |
| --- | --- |
| Paramètres / profil | bouton « Désactiver mon compte » → `POST .../me/deactivate` puis logout |
| Login | un compte désactivé **peut** se reconnecter ; succès = compte réactivé |
| Catalogue évaluations | ne plus afficher les évaluations d’un enseignant désactivé (le backend les masque déjà) |
| Passage d’épreuve | 403 / 404 si l’évaluation est silencieuse |
| Refresh 401/403 `ACCOUNT_DEACTIVATED` | écran login, message « Compte désactivé, reconnectez-vous pour le réactiver » |

---

## 5. Image de profil

Endpoint dédié (ne plus dépendre uniquement de `PUT /users/{id}`).

### Fichier (recommandé)

`PUT` ou `POST` `/api/v1/protected/me/image`  
`Content-Type: multipart/form-data`

Champ : `image` **ou** `file` (jpg, jpeg, png, webp, gif).

### URL déjà hébergée

`PUT /api/v1/protected/me/image`  
`Content-Type: application/json`

```json
{ "image": "https://..." }
```

Alias acceptés : `images`, `avatar`, `url`.

Réponse `200` :

```json
{
  "message": "Image de profil mise à jour",
  "user": { "userId": 42, "images": "https://...", "image": "https://..." },
  "images": "https://...",
  "image": "https://..."
}
```

Erreurs 400 : fichier manquant, format non image.

**UI :** avatar cliquable → picker → `multipart` → afficher `image` ou `images` partout (liste, `/me`, login).

---

## 6. Partenaire (`is_partner`)

Par défaut **`false`**. Seul un **admin** peut désigner ou retirer un partenaire.

`PUT /api/v1/protected/users/{id}/partner` — JWT admin

```json
{ "is_partner": true }
```

Alias : `isPartner`.

Réponse : `UserDto` (avec `is_partner` / `isPartner`).

### Qui peut publier un contenu ou un document ?

**Partenaire OU admin.** Sinon :

```json
{
  "code": "PUBLISH_FORBIDDEN",
  "message": "Seuls les partenaires et les administrateurs peuvent publier."
}
```

**UI :**

- Lire `is_partner` (login + `/me`).
- Masquer « Publier un contenu / document » si `is_partner === false` **et** `is_admin === false`.
- Un écran admin « Désigner partenaire » pour `PUT .../users/{id}/partner`.
- Ne pas inventer un checkbox partenaire côté utilisateur standard.

---

## 7. Contenus

### Créer

`POST /api/v1/private/contenu`  
`multipart/form-data` ou `application/x-www-form-urlencoded`  
JWT + **partenaire ou admin**

| Champ | Obligatoire | Notes |
| --- | --- | --- |
| `title` | oui | |
| `description` | oui | |
| `typeContenuId` | oui | id du type (TEXTE, IMAGE, VIDEO, …) |
| `scope` | oui | `1` = free, `2` = premium |
| `fileContent` | selon le type | fichier uploadé (GCS) |
| `is_interactive` / `isInteractive` | non | défaut `false` |

Réponse : message de succès + DTO contenu (inclut `is_interactive`).

### Modifier

`PUT /api/v1/private/contenu/{id}`  
JSON **ou** multipart. Éditeur = auteur **ou** admin, et toujours partenaire/admin.

Champs optionnels : `title`, `description`, `fileContent`, `is_interactive`.

### Lister / détail

- `GET /api/v1/public/contenu` → `{ "contenu": [ ... ] }` — **uniquement les contenus `isActive: true`**. Un contenu inactif n’apparaît pas dans la publication.
- `GET /api/v1/private/contenu/{id}` → `{ "contenu": { ... } }` — 404 si le contenu est inactif, sauf pour l’auteur ou un admin.

### Liker un contenu

`POST /api/v1/private/like`

```json
{ "contenuId": 12, "userId": 42 }
```

JWT recommandé : si un token est présent, le like est attribué à l’utilisateur de la session. Sinon `userId` du corps est utilisé.

- Premier appel : like (`liked: true`)
- Second appel : unlike (`liked: false`)
- Impossible de liker un contenu inactif (404)
- Le détail d’un contenu ne liste que les likes actifs

Réponse :

```json
{
  "likes": { "id": 3, "contenuId": 12, "userId": 42, "like": true, "isActive": true },
  "liked": true
}
```

### Types de contenu

`GET /api/v1/protected/type-contenu` → `{ "scope": [ ... ] }`  
Valeurs métier : `TEXTE`, `IMAGE`, `VIDEO`, `AUDIO`, `LIEN`, `STORY`, `LIVE`.

**UI `is_interactive` :** checkbox à la création/édition (« Contenu interactif »). Afficher un badge sur les cartes si `is_interactive === true`. Ce flag ne change pas le prix ; il sert à l’expérience (quiz, clics, etc.).

---

## 8. Bibliothèque

### Créer (JSON, URLs déjà uploadées)

`POST /api/v1/private/document`  
JWT + partenaire/admin

```json
{
  "title": "Droit civil — Tome 1",
  "description": "...",
  "typeDocument": 3,
  "resourceKind": "LIVRE",
  "fileBook": "https://...",
  "backGroundImage": "https://...",
  "price": 15000,
  "deviseId": 1,
  "is_view": true,
  "commissionPercent": 10
}
```

`typeDocument` **ou** `resourceKind` est requis.

### Déposer un fichier (recommandé)

`POST /api/v1/private/document/upload`  
`multipart/form-data`

| Champ | Obligatoire |
| --- | --- |
| `title` | oui |
| `description` | oui |
| `fileBook` | oui (PDF) |
| `backGroundImage` | non (couverture par défaut si absente) |
| `typeDocument` | l’un des deux avec `resourceKind` |
| `resourceKind` | l’un des deux avec `typeDocument` |
| `price` | non (optionnel) |
| `deviseId` | non |
| `is_view` / `isView` | non, défaut `false` |
| `commissionPercent` | non |

### Modifier

`PUT /api/v1/private/document/{id}`

```json
{
  "title": "...",
  "description": "...",
  "price": 20000,
  "deviseId": 1,
  "is_view": true
}
```

### Lister / détail

- `GET /api/v1/protected/document` — JWT  
  Query optionnelle : `?resourceKind=LIVRE`  
  Réponse : `{ "document": [...], "documents": [...] }` (mêmes données, deux clés)
- `GET /api/v1/private/document/{id}` → `{ "document": { ... } }`

### Types de document

`GET /api/v1/protected/type-document` → `{ "typeDoc": [...], "typeDocument": [...] }`

### `resourceKind`

| Code | Libellé UI |
| --- | --- |
| `NOTE_DE_COURS` | Note de cours |
| `EXAMEN_BLANC` | Examen blanc |
| `LIVRE` | Livre |
| `MANUEL` | Manuel |
| `PACK_EXAMEN` | Pack d’examens |
| `EXPLORE` | Explorer |

### Visibilité du prix (`is_view`)

Règle backend : **`price` n’est renvoyé que si `is_view === true`**. Sinon `price` est `null` même si un tarif existe en base.

| `is_view` | `price` en base | `price` dans l’API |
| --- | --- | --- |
| `false` | 15000 | `null` |
| `true` | 15000 | `15000` |
| `true` | `null` | `null` |

**UI :**

- Création : checkbox « Afficher le prix » (`is_view`) + champ prix optionnel.
- Catalogue : afficher un prix **uniquement** si `document.price != null`. Ne pas afficher `0` ni un placeholder.
- L’auteur / admin peut modifier `is_view` plus tard pour publier le tarif.

---

## 9. Types d’évaluation

Catalogue universitaire, alimenté au démarrage (seed). Valeur par défaut si omis à la création : **`EVALUATION`**.

### Liste (pour un select)

`GET /api/v1/public/type-evaluations`  
ou `GET /api/v1/protected/type-evaluations`

```json
{
  "typeEvaluations": [
    {
      "id": 1,
      "code": "INTERROGATION",
      "name": "Interrogation",
      "isActive": true,
      "active": true
    }
  ],
  "types": [ "...même tableau..." ]
}
```

Utiliser `typeEvaluations` ou `types` (identiques). Afficher `name`, envoyer `id` ou `code`.

### Créer un type (admin / back-office)

`POST /api/v1/private/type-evaluations`

```json
{ "name": "Colloque", "code": "COLLOQUE" }
```

`201` : `{ "message": "...", "typeEvaluation": { ... } }`  
Si le code existe déjà, le type existant est renvoyé (idempotent).

### Détail

`GET /api/v1/private/type-evaluations/{id}` → `{ "typeEvaluation": { ... } }`

### Catalogue seedé

| `code` | Libellé | Alias acceptés à la création d’évaluation |
| --- | --- | --- |
| `INTERROGATION` | Interrogation | `interro`, `interrogation ecrite` |
| `TRAVAIL_PRATIQUE` | Travail pratique | `tp` |
| `TRAVAUX_DIRIGES` | Travaux dirigés | `td` |
| `DEVOIR` | Devoir | |
| `CONTROLE_CONTINU` | Contrôle continu | `cc` |
| `EXAMEN_PARTIEL` | Examen partiel | `partiel` |
| `EXAMEN` | Examen | |
| `EXAMEN_BLANC` | Examen blanc | |
| `EXPOSE` | Exposé | |
| `PROJET` | Projet | |
| `RAPPORT` | Rapport | |
| `SESSION_RATTRAPAGE` | Session de rattrapage | `rattrapage` |
| `EVALUATION` | Évaluation | *(défaut)* |

**UI :** select obligatoire (ou optionnel : le backend mettra `EVALUATION`). Ne pas coder les types en dur si possible — charger `GET .../type-evaluations`.

---

## 10. Évaluations — création, listes, silence

### Créer (enseignant)

`POST /api/v1/private/evaluations`  
JWT enseignant

Nouveau : typer l’évaluation.

```json
{
  "title": "Interro n°1 — Droit civil",
  "description": "...",
  "startDate": "2026-01-10",
  "endDate": "2026-01-12",
  "compteur": 60,
  "typeEvaluationId": 1,
  "typeEvaluation": "INTERROGATION",
  "criteres": { },
  "option": [ ],
  "ouverte": [ ],
  "caseStudy": [ ]
}
```

- `typeEvaluationId` **ou** `typeEvaluation` (code, libellé ou alias). Alias JSON : `type`, `typeEvaluationCode`.
- Si les deux sont omis → type `EVALUATION`.
- Au moins une question (`option`, `ouverte` ou `caseStudy`).

Réponse `201` (extrait) :

```json
{
  "message": "Votre évaluation a été créée avec succès",
  "evaluationId": 99,
  "typeEvaluationId": 1,
  "typeEvaluation": {
    "id": 1,
    "code": "INTERROGATION",
    "name": "Interrogation",
    "isActive": true,
    "active": true
  },
  "status": "active",
  "publicationScope": "FREE",
  "accessCode": "..."
}
```

### Listes publiques (étudiants / catalogue)

`GET /api/v1/public/evaluations` → `{ "message": "...", "session": [ { "id", "title", "typeEvaluationId", "typeEvaluation", ... } ] }`

`GET /api/v1/public/evaluations/{id}` — détail **sans** les bonnes réponses.

Les évaluations **silencieuses** (enseignant désactivé) sont **absentes**. Le détail public d’une évaluation silencieuse = **404** `"ID Is Not Found."`.

### À répondre / passage (étudiant)

- `GET /api/v1/protected/evaluations/repondre`
- `GET /api/v1/protected/evaluations/for-me`
- `GET /api/v1/protected/evaluations/{id}/passage?accessCode=`
- `POST /api/v1/protected/evaluations/resolve-code` `{ "accessCode": "..." }`
- `POST /api/v1/protected/evaluations/{id}/session` (ou `/start`)
- `POST /api/v1/protected/evaluations/{id}/reponses`
- `POST /api/v1/protected/evaluations/{id}/questions/{questionId}/fichier` (`fileContent`)

Si l’évaluation est silencieuse : blocage `EVALUATION_CLOSED` / message *« Cette évaluation n'est plus visible. »* (ou 404 sur les listes publiques).

### Côté enseignant (créateur)

Ces routes restent valides ; le type y est aussi renvoyé.

| Méthode | Route | Usage |
| --- | --- | --- |
| GET | `/api/v1/private/evaluations/mine` | mes évaluations (y compris silencieuses si le compte est **actif**) |
| GET | `/api/v1/private/evaluations/{id}` | détail complet **avec réponses** |
| PUT | `/api/v1/private/evaluations/{id}` | mise à jour (peut changer `typeEvaluationId`) |
| PUT | `/api/v1/private/evaluations/{id}/publish` | publier |
| GET | `/api/v1/private/evaluations/{id}/submissions` | copies |
| GET | `/api/v1/private/evaluations/{id}/submissions/{submissionId}` | une copie |
| POST | `/api/v1/private/evaluations/{id}/submissions/{submissionId}/notes` | noter |

Noter une copie :

```json
{
  "grades": [
    { "questionId": 10, "score": 4.5, "feedback": "Bien argumenté" }
  ]
}
```

### Côté étudiant — correction

`GET /api/v1/protected/evaluations/{id}/ma-soumission` → `{ "submission": ... }`  
Afficher score QCM, notes ouvertes, feedback.

### Mode silencieux — résumé produit

| Acteur | Compte enseignant désactivé | Après reconnexion enseignant |
| --- | --- | --- |
| Catalogue public | évaluations invisibles | réapparaissent |
| Étudiant (passage) | impossible | de nouveau possible (si dates / statut OK) |
| Enseignant | pas de session (403) | `/mine` et copies de nouveau accessibles |

Ne **pas** traiter une évaluation silencieuse comme un brouillon : le statut de publication est conservé.

---

## 11. Checklist frontend

### Auth / compte

- [ ] Bouton « Désactiver mon compte » → `POST /api/v1/protected/me/deactivate` puis logout local
- [ ] Login / Google : succès = compte actif (même s’il était désactivé)
- [ ] Refresh `ACCOUNT_DEACTIVATED` → écran login, pas boucle infinie de refresh
- [ ] Lire `is_partner`, `image`/`images` sur login et `/me`
- [ ] Avatar : `PUT/POST /api/v1/protected/me/image` (multipart `image` ou `file`)
- [ ] Google **web** : garder `GET /api/auth/google` (ne pas utiliser `/mobile`)

### Publication

- [ ] Masquer création contenu / bibliothèque si `!is_partner && !is_admin`
- [ ] Gérer 403 `PUBLISH_FORBIDDEN`
- [ ] Contenu : checkbox `is_interactive`
- [ ] Publication contenus : n’afficher que `isActive === true` (le backend filtre déjà)
- [ ] Like : `POST /api/v1/private/like` `{ contenuId, userId }` (toggle)
- [ ] Bibliothèque : checkbox `is_view` + prix **optionnel**
- [ ] Catalogue documents : n’afficher un prix que si `price != null`
- [ ] Filtres bibliothèque : `?resourceKind=LIVRE` (etc.)
- [ ] Upload document : `POST .../document/upload` multipart

### Évaluations

- [ ] Select de type depuis `GET /api/v1/public/type-evaluations`
- [ ] Envoyer `typeEvaluationId` (ou `typeEvaluation`) à la création
- [ ] Afficher le libellé `typeEvaluation.name` sur les cartes
- [ ] Ne pas afficher une évaluation absente du public (enseignant désactivé)
- [ ] Écran copies enseignant : `.../submissions` + `.../notes`
- [ ] Écran correction étudiant : `.../ma-soumission`

---

## 12. Exemples de flux

### A. Étudiant désactive puis se reconnecte

1. Connecté → Paramètres → Désactiver → `POST /me/deactivate`
2. Vider `token` / `refresh_token`
3. Plus tard : `POST /auth/login` (identifiants valides) → session normale

### B. Enseignant désactive pendant une session d’interro

1. `POST /me/deactivate`
2. Les étudiants voient disparaître l’interro (liste vide / 404 / `EVALUATION_CLOSED`)
3. L’enseignant se reconnecte → l’interro redevient visible **sans** republier

### C. Partenaire publie un livre payant

1. Admin : `PUT /users/{id}/partner` `{ "is_partner": true }`
2. Partenaire se reconnecte (ou relit `/me`) → `is_partner: true`
3. `POST /private/document/upload` avec `is_view=true` et `price=15000`
4. Catalogue : `price: 15000`, `is_view: true`

### D. Création d’un TP

1. `GET /public/type-evaluations` → id de `TRAVAIL_PRATIQUE`
2. `POST /private/evaluations` avec `"typeEvaluation": "tp"` (alias accepté)
3. Listes et détail exposent `typeEvaluation.name = "Travail pratique"`
