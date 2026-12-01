# Cadavre Exquis

Application mobile de **cadavre exquis vidéo** entre amis.

1. Un joueur choisit un extrait audio culte (réplique de film, moment de TV, chanson) découpé en plusieurs segments.
2. Il filme le premier segment en playback sur l'audio, puis passe la main à un ami.
3. L'ami filme le segment suivant **sans voir ce qui a été tourné avant**, et ainsi de suite.
4. Quand tous les segments sont tournés (ou que le joueur en cours décide d'arrêter), le serveur assemble les clips avec FFmpeg.
5. Tous les participants reçoivent une notification et découvrent la vidéo finale : c'est la « révélation ».

Statut : **MVP en développement** (juin 2026).

## Contenu du dépôt

```
Exquis-api/
├── src/                 # API Node.js / Express
├── tests/               # Tests Jest + supertest
├── Exquis-app/          # Application mobile Expo / React Native
├── Upload-audio.js      # Script d'import d'un extrait audio (R2 + base)
├── *.mp3                # Extrait « Juste Leblanc » (Le Dîner de cons) et ses 7 segments
├── uploads/             # Anciens segments vidéo stockés en local (dev)
├── .env.example         # Modèle de configuration
└── package.json
```

## Stack

| Partie | Technologies |
|---|---|
| API | Node.js 20+, Express 4, PostgreSQL 15+ (`pg`), JWT, Multer, Winston, helmet, cors, express-rate-limit |
| Stockage | Cloudflare R2 (compatible S3, AWS SDK v3) |
| Vidéo | FFmpeg via `fluent-ffmpeg` + `@ffmpeg-installer/ffmpeg` (binaire fourni, rien à installer) |
| Notifications | Expo Push API (`expo-server-sdk`) |
| Mobile | Expo SDK 54, React Native 0.81, React 19, React Navigation 7, `expo-camera`, `expo-av`, axios, AsyncStorage |
