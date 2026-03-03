# AndroidNotesApp

A native Android (and desktop) app for the [Notes](https://notes.jarnomets.com) backend, built with Tauri 2 and Vue 3. Create and edit rich-text notes, organise them in folders, and access your full notes library from your phone.

## Features

- **Rich-text editor** powered by [Tiptap](https://tiptap.dev/) — bold, italic, underline, headings, bullet/ordered lists, code blocks, tables, task lists, links, images, text colour, highlights
- **Folder tree** — nested folders with drag-and-drop, collapsible sidebar
- **Note list** — search, sort, filter by folder; mark notes as important (⭐)
- **Attachments** — view file attachments per note
- **Google OAuth SSO** — native Android sign-in via JNI bridge; browser redirect on desktop
- **Settings screen** — configure API URL, view account info, sign out
- **Dark theme** — system-level dark mode

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Vue 3 · TypeScript · Vite · Tiptap · Pinia · Vue Router |
| Native layer | Tauri 2 (Rust) |
| HTTP client | `reqwest` (rustls-tls, async) |
| Android auth | JNI bridge to native Google Sign-In |
| Build target | Android (APK) · Desktop (Linux/macOS/Windows) |

## Prerequisites

- Node.js 18+
- Rust toolchain (`rustup`)
- Android SDK + NDK
- `ANDROID_HOME` and `NDK_HOME` environment variables set

## Setup

```bash
# Install JS dependencies
npm install

# Set environment (adjust paths for your machine)
export ANDROID_HOME=$HOME/Android/Sdk
export NDK_HOME=$ANDROID_HOME/ndk/<version>

# Install Android cross-compilation targets
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
```

## Development

### Desktop

```bash
npm run tauri dev
```

### Android (connected device or emulator)

```bash
npm run tauri android dev
```

> Both debug and release builds use the same release keystore so that Google Sign-In works. See `SIGNING_INFO.md` for details.

## Building

### Desktop

```bash
npm run tauri build
```

### Android APK

```bash
npm run tauri android build
```

APK output: `src-tauri/gen/android/app/build/outputs/apk/`

## Configuration

- **Default API URL:** `https://notes.jarnomets.com/api`
- API URL can be changed in the in-app **Settings** screen

## Google OAuth Setup

The app's SHA-1 fingerprint must be registered in the Google Cloud Console for package `com.androidnotesapp.app`. See `SIGNING_INFO.md` for the exact fingerprints and step-by-step instructions.

## Project Structure

```
AndroidNotesApp/
├── src/
│   ├── api/              # Tauri invoke wrappers (notes, folders, auth)
│   ├── components/       # TreeItem (folder/note tree node)
│   ├── config/           # OAuth client config
│   ├── router/           # Vue Router routes
│   ├── stores/           # Pinia stores (auth, notes)
│   ├── styles/           # Global CSS
│   ├── types/            # TypeScript interfaces
│   └── views/            # LoginView, RegisterView, NotesListView, NoteEditorView, SettingsView
├── src-tauri/
│   ├── src/
│   │   ├── api.rs            # Tauri commands — all HTTP calls to Notes backend
│   │   ├── google_signin.rs  # Google OAuth flow (desktop + Android JNI)
│   │   ├── lib.rs            # App setup and command registration
│   │   └── main.rs           # Binary entry point
│   ├── Cargo.toml
│   └── tauri.conf.json
├── SIGNING_INFO.md           # Keystore details & Google Cloud Console setup
├── package.json
├── vite.config.ts
└── index.html
```

## Tauri Commands

All network calls go through the Rust backend to avoid CORS issues on Android:

| Command | Description |
|---|---|
| `login` / `register` | Email/password authentication |
| `get_google_auth_url` | Get OAuth redirect URL |
| `google_auth_code` | Exchange auth code for JWT |
| `google_auth` (mobile) | Native Android Google Sign-In |
| `get_me` | Get current user |
| `get_notes_tree` | Full folder + note tree |
| `get_note` | Single note with content and attachments |
| `create_note` / `update_note` / `delete_note` | Note CRUD |
| `create_folder` / `update_folder` / `delete_folder` | Folder CRUD |
| `move_note` / `move_folder` | Move items between folders |
| `set_api_url` / `get_api_url` | Persist API base URL |

## License

MIT
