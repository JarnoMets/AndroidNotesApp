# AndroidNotesApp

A native Android (and desktop) app for the [Notes](https://notes.jarnomets.com) backend, built with Tauri 2 and Vue 3. Create and edit rich-text notes, draw freehand sketches, manage calendar availability, and organise both in folders from your phone or tablet.

## Features

- **Notes** — TipTap editor synced as **Markdown** with the Notes API (GFM, task lists, wikilinks like `[[note:id|Title]]` / `[[drawing:id|Title]]`, fenced code including `mermaid`); toggleable **AI helper** sheet on the note editor
- **Drawings** — infinite ink canvas (pen, highlighter, eraser, shapes), pan/zoom, stroke autosave to the Notes API
- **Calendar** — day agenda from the server aggregate (events, vacation, OOO, cards, reminders, ICS); create/edit Event / Vacation / Out of office; AI daily overview strip
- **Daily briefing** — optional local notification at a configurable time (Settings); tap opens a new AI chat with today’s schedule/overview as context
- **Settings** — API URL, timezone, working hours, daily briefing, account, sign out
- **Adaptive UI** — bottom nav on phone; side nav + master–detail on tablet (≥768px)
- **Google Sign-In** — native Android Credential Manager (Web OAuth client ID as `serverClientId`)
- **Email/password auth** — session JWT restored into the Rust HTTP client on relaunch

## Note content format

The Notes backend stores note bodies as Markdown (same dialect as the web app). This app keeps TipTap for editing and converts on the wire:

- **Load:** Markdown → TipTap (`@tiptap/markdown`); legacy TipTap HTML from older app versions is still accepted and re-saved as Markdown
- **Save:** TipTap → Markdown (`getMarkdown()`), including `<!-- todo:uuid -->` markers for task items and `[[type:id|label]]` wikilinks
- **Wikilinks:** tap `note` / `drawing` links to open the matching screen

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Vue 3 · TypeScript · Vite · Tiptap · Pinia · Vue Router |
| Native layer | Tauri 2 (Rust) |
| HTTP client | `reqwest` (rustls-tls, async) |
| Notifications | `@tauri-apps/plugin-notification` (local scheduled) |
| Android auth | WebView JS bridge → Credential Manager |
| Build target | Android (APK) · Desktop (Linux/macOS/Windows) |

## Prerequisites

- Node.js 18+
- Rust toolchain (`rustup`)
- Android SDK + NDK
- `ANDROID_HOME` and `NDK_HOME` environment variables set

## Setup

```bash
npm install

export ANDROID_HOME=$HOME/Android/Sdk
export NDK_HOME=$ANDROID_HOME/ndk/<version>

rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android

cp .env.example .env   # optional override of VITE_GOOGLE_WEB_CLIENT_ID
```

## Development

```bash
# Desktop
npm run tauri dev

# Android (device or emulator)
npm run tauri android run
```

Debug and release builds use the same release keystore so Google Sign-In works. See `SIGNING_INFO.md`.

## Building

```bash
npm run build                       # vue-tsc + vite
npm run tauri build                 # desktop
npm run tauri android build         # APK under src-tauri/gen/android/app/build/outputs/apk/
```

## Configuration

- **Default API URL:** `https://notes.jarnomets.com/api` (change in Settings)
- **Google Web client ID:** `VITE_GOOGLE_WEB_CLIENT_ID` in `.env`

### Notifications

Enable **Daily briefing** under Settings → Calendar. The app requests notification permission and schedules a local notification at the chosen time (device timezone should match your Settings timezone). Android 13+ needs `POST_NOTIFICATIONS`; exact alarms may require granting the system “Alarms & reminders” permission.

### Google Sign-In setup

1. In Google Cloud Console, use **one project** for both clients (website + app).
2. **Android** OAuth client: package `com.androidnotesapp.app`, SHA-1 from `SIGNING_INFO.md`.
3. **Web application** OAuth client: copy its Client ID into `VITE_GOOGLE_WEB_CLIENT_ID`.
   - Do **not** put the Android client ID in the app — Credential Manager’s `setServerClientId` must be the Web client.
4. Backend `GOOGLE_CLIENT_ID` should be that same Web client (the website already uses it).

The live website Web client (project `723314942894`) is the default fallback in `src/config/google.ts`.

## Project Structure

```
AndroidNotesApp/
├── src/
│   ├── api/                 # Tauri invoke wrappers
│   ├── components/          # TreeItem, BottomNav, AppLayout, drawings/*
│   ├── composables/         # media query, realtime, daily briefing
│   ├── config/              # Google Web client ID
│   ├── stores/              # auth, notes, drawings, chat, settings
│   ├── extensions/          # TipTap WikiLink + task todo ids
│   ├── utils/               # stroke geometry, canvas paint, note Markdown helpers
│   └── views/               # notes, drawings, calendar, chat, settings, auth
└── src-tauri/src/
    ├── api.rs               # HTTP commands (notes, drawings, calendar, settings, overview, chat)
    ├── google_signin.rs     # unused stub (JS bridge handles Android)
    └── lib.rs
```

## Tauri Commands

| Command | Description |
|---|---|
| `login` / `register` | Email/password auth |
| `google_auth` | Exchange Google ID token → JWT |
| `set_auth_token` / `clear_auth_token` | Restore / clear JWT in Rust |
| `get_notes_tree` / note + folder CRUD | Notes |
| `get_drawings_tree` / drawing CRUD | Drawings |
| `update_drawing_strokes` | Autosave ink |
| `get_settings` / `update_settings` | Server user settings |
| `get_daily_overview` / `regenerate_daily_overview` | Cached AI overview |
| `get_calendar_aggregate` / calendar event CRUD | Calendar |
| `set_api_url` / `get_api_url` | API base URL |

## License

MIT
