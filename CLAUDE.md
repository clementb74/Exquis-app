@AGENTS.md

# Cadavre Exquis — contexte projet

Application mobile de **cadavre exquis vidéo** : un joueur choisit un extrait audio culte (film, TV, musique) découpé en N segments, filme son segment en playback sur l'audio, puis passe la main à un ami qui filme le segment suivant, sans voir les précédents. Quand tous les segments sont tournés (ou que le détenteur décide de terminer), le serveur assemble les clips avec FFmpeg et tous les participants découvrent la vidéo finale (« révélation »).

Langue du produit, du code commenté et des messages d'erreur : **français**. Le projet est un MVP (juin 2026).

## Organisation du dépôt

Deux projets dans `c:\Users\cbousson\Desktop\Exquis-api\` :

| Dossier | Rôle | Git |
|---|---|---|
| `Exquis-api/` (racine) | API Node.js / Express | pas de dépôt git |
| `Exquis-api/Exquis-app/` | App mobile Expo / React Native (ce dossier) | dépôt git |

Fichiers annexes à la racine de l'API : `Upload-audio.js` (script d'import d'un extrait dans R2 + table `audios`), les mp3 `diner-de-cons.mp3` et `seg_1..7_*.mp3` (extrait « Juste Leblanc » du *Dîner de cons*, 7 segments), `uploads/` (anciens segments locaux).

## App mobile (ce dossier)

- **Expo SDK 54**, React Native 0.81, React 19.1, New Architecture activée. Lire la doc Expo v54 avant d'écrire du code (voir AGENTS.md).
- Navigation : `@react-navigation` v7 : un Stack (`Login`, `Main`, `Record`, `SelectFriend`, `PassOrComplete`, `Revelation`) contenant `Main` = Bottom Tabs (`Home` « Mes chaînes », `Catalogue` « Créer », `Notifications`, `Profile`). Défini dans [App.js](App.js).
- Écrans dans [screens/](screens/), un fichier par écran, styles via `StyleSheet` en bas de fichier.
- HTTP : `axios` (et `fetch` pour l'upload multipart dans RecordScreen).
- Session : `AsyncStorage` avec les clés `access_token`, `refresh_token`, `user` (JSON). Pas de refresh automatique : sur 401, HomeScreen renvoie vers `Login`.
- Caméra / audio : `expo-camera` (`CameraView`, enregistrement 720p **muet**), `expo-av` (`Audio.Sound` pour jouer le segment, `Video` pour la révélation). `expo-av` est déprécié dans SDK 54 (remplaçants : `expo-audio` / `expo-video`).
- `zustand`, `expo-notifications` et `expo-file-system` sont installés mais **pas encore utilisés**.
- Thème : sombre, fond `#0a0a0a`, icônes d'onglets en emoji.

### URL de l'API

`const API_URL = 'http://192.168.1.24:3000'` est **codée en dur dans chaque écran** (IP du PC de dev sur le LAN). Si l'IP change, il faut la modifier dans tous les fichiers de `screens/`. HTTP en clair autorisé sur iOS (`NSAllowsArbitraryLoads` dans [app.json](app.json)). Une centralisation (ex. `config.js` ou `EXPO_PUBLIC_API_URL`) est souhaitable.

### Parcours utilisateur

1. **Login** : `POST /api/auth/login` ou `/register` → stocke les tokens → `Main`.
2. **Catalogue** : `GET /api/audios` → choisir un extrait → **SelectFriend** (`audio` en param).
3. **SelectFriend** : `GET /api/users/search?q=` → `POST /api/chains { audio_id, friend_id }`. Le créateur devient le premier détenteur.
4. **Home** : `GET /api/chains`. Chaîne où c'est mon tour → **Record** ; chaîne terminée → **Revelation**.
5. **Record** : params `chainId, audioTitle, segmentPosition, nbSegments, segmentDuration, audioUrl`. Compte à rebours 3-2-1, lecture du segment audio, enregistrement limité à `segmentDuration` s, puis upload `POST /api/chains/:id/segments` (champ `video`, + `duration_ms`) → **PassOrComplete**.
6. **PassOrComplete** : chercher un ami → `POST /api/chains/:id/pass { next_user_id }`, ou `POST /api/chains/:id/complete`.
7. **Notifications** : liste, marquer lu, et ouvrir Record ou Revelation selon le type.
8. **Revelation** : `GET /api/chains/:id` → lecture de `final_video_url` et liste des segments/participants.
9. **Profile** : placeholder, seulement la déconnexion (`AsyncStorage.clear()`).

## API backend (`../src/`)

- Node 20+, Express 4, PostgreSQL 15+ (`pg`, pool dans `src/db/index.js`), JWT (`jsonwebtoken`), Multer (mémoire), Cloudflare R2 via AWS SDK v3, FFmpeg via `fluent-ffmpeg` + `@ffmpeg-installer/ffmpeg`, Expo Push via `expo-server-sdk`, logs Winston, `helmet`, `cors`, `express-rate-limit`.
- Commandes (à la racine `Exquis-api/`) : `npm run dev` (nodemon), `npm start`, `npm run migrate` (exécute `src/db/schema.sql`, non idempotent), `npm test` (Jest + supertest, seul `tests/health.test.js` existe), `npm run lint`.
- Config : `.env` (modèle `.env.example`) : `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL`, `EXPO_ACCESS_TOKEN`, `FFMPEG_THREADS`, `TMP_DIR`, `ALLOWED_ORIGINS`. Ne jamais afficher ni committer `.env`.

### Endpoints

Tous sous `/api`, tous protégés par JWT `Authorization: Bearer <access>` sauf register/login/refresh.

| Méthode | Route | Notes |
|---|---|---|
| POST | `/auth/register`, `/auth/login` | → `{ user, access, refresh }` |
| POST | `/auth/refresh` | body `{ refresh_token }` |
| PATCH | `/auth/push-token` | body `{ push_token }` (pas encore appelé par l'app) |
| GET | `/audios` | `?category=&search=&limit=&offset=`, tri `play_count DESC` |
| GET | `/audios/trending`, `/audios/:id` | |
| GET | `/users/me`, `/users/search?q=` (≥ 2 car.) | |
| PATCH | `/users/me/avatar` | multipart `avatar` |
| GET | `/chains` | `?status=in_progress\|completed\|all` ; inclut `is_my_turn`, `participants`, `audio_url`, `nb_segments` |
| GET | `/chains/:id` | réservé aux participants ; `segments[]`, `participants[]`, `segment_duration` |
| POST | `/chains` | `{ audio_id, friend_id }` ; expire à +7 jours |
| POST | `/chains/:id/segments` | multipart `video` (≤ 100 Mo, `video/*`), seul le `current_holder` peut envoyer |
| POST | `/chains/:id/pass` | `{ next_user_id }` ; sans ami ou au dernier segment → redirection 307 vers `/complete` |
| POST | `/chains/:id/complete` | passe la chaîne en `completed`, répond tout de suite, assemble en tâche de fond |
| GET | `/notifications` ; PATCH `/notifications/:id/read`, `/notifications/read-all` | |
| GET | `/health` | hors `/api` |

### Modèle de données (`src/db/schema.sql`)

- `users` (username CITEXT unique, password_hash, avatar_url, push_token)
- `audios` : catalogue géré à la main. `category` ∈ `cinema|tv|music`, `nb_segments` 2–8, `segment_duration` 3–60 s, `tags[]`, `play_count` (incrémenté par un trigger à chaque chaîne créée), `audio_url`.
- `chains` : `status` ∈ `pending|in_progress|completed|abandoned`, `current_segment` (commence à 1), `current_holder`, `final_video_url`, `expires_at`.
- `chain_participants` (chain_id, user_id, position) : uniques sur (chain, user) et (chain, position).
- `segments` (chain_id, user_id, position, video_url, duration_ms) : unique sur (chain, position).
- `notifications` : `type` ∈ `your_turn|chain_completed|new_participant`.

### Stockage R2 : clés

- Audio complet : `audios/<category>/<slug>.mp3`. Segments audio : `audios/<category>/<slug>/seg_<n>.mp3`.
- Segments vidéo : `segments/<chainId>/<userId>_<uuid>.mp4`. Vidéo finale : `finals/<chainId>/final_<ts>.mp4`. Avatars : `avatars/<userId>.jpg`.
- Job `src/jobs/cleanExpiredChains.js` (à lancer par cron, `node src/jobs/cleanExpiredChains.js`) : passe les chaînes expirées en `abandoned` et supprime leurs segments R2.

## Points d'attention (état actuel du code)

- **URL du segment audio** : RecordScreen la déduit de `audio_url` par remplacement de chaîne, avec un cas spécial codé en dur pour `juste-leblanc`. Rien en base ne décrit les segments audio (ni URL ni durée par segment). Seul l'extrait importé par `Upload-audio.js` a de vrais fichiers de segments ; les extraits ajoutés par le seed SQL pointent vers des fichiers qui n'existent peut-être pas.
- **Pas d'audio dans la vidéo finale** : la caméra enregistre en `mute: true` et FFmpeg concatène en `-c copy` sans ajouter la bande son. L'audio de l'extrait n'est pas encore mixé dans le rendu final. Le `-c copy` suppose aussi que tous les segments ont le même codec et la même résolution.
- `GET /api/chains` ne renvoie pas `segment_duration` : HomeScreen utilise 10 s par défaut. NotificationsScreen passe par `GET /chains/:id`, qui la renvoie.
- Le JWT ne contient que `{ id }`, donc `req.user.username` est `undefined` dans les titres des notifications push.
- Express 4 ne capture pas les erreurs des handlers `async` : une requête SQL qui échoue en dehors d'un try/catch provoque un rejet non géré au lieu d'une réponse 500.
- `app.use('/uploads', static)` est déclaré après le handler 404 dans `src/app.js`, donc il n'est jamais atteint.
- Les mots de passe sont hachés en HMAC-SHA256 avec `JWT_SECRET` comme clé (MVP, à remplacer par bcrypt/argon2).
- `uploadLimiter` (10 req/min) s'applique à **toutes** les routes `/api/chains`, y compris les GET.
- Si FFmpeg échoue après `/complete`, la chaîne repasse en `in_progress` mais `current_holder` a déjà été mis à NULL, donc plus personne ne peut la reprendre.
- La vérification « cet ami a déjà joué » est commentée dans `/pass` : un même joueur peut revenir plusieurs fois.
- Le push token Expo n'est jamais enregistré côté app (`expo-notifications` n'est pas branché), donc aucune notification push n'arrive en pratique.
- Pas de tests côté app ; côté API, seulement le health check.

## Conventions

- Code JavaScript (pas de TypeScript), composants fonctionnels et hooks.
- Messages utilisateur et erreurs API en français et en tutoiement (« Ce n'est pas ton tour »).
- Réponses API en JSON : `{ error: '...' }` en cas d'erreur, sinon un objet nommé (`{ chains }`, `{ chain }`, `{ audios }`…).
- Requêtes SQL paramétrées (`$1, $2…`), transactions explicites (`BEGIN/COMMIT/ROLLBACK`) avec `db.connect()` pour les écritures multiples.
