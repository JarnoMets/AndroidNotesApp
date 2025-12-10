# AndroidNotesApp

A native Android app for the Notes backend, built with Tauri and Vue.js.

## Features

- 📝 Create, edit, and delete notes with rich text formatting
- 📁 Organize notes in folders
- ⭐ Mark notes as important
- 🔍 Search notes and folders
- 🔐 Secure authentication
- 🌙 Dark theme

## Tech Stack

- **Frontend**: Vue 3 + TypeScript + Vite
- **Native Layer**: Tauri 2.0 (Rust)
- **Rich Text Editor**: TipTap
- **State Management**: Pinia
- **Routing**: Vue Router

## Prerequisites

- Node.js 18+
- Rust toolchain (rustup)
- Android SDK (for Android builds)
- Android NDK

## Setup

### 1. Install Dependencies

```bash
# Install Node.js dependencies
npm install

# Install Rust dependencies (automatically done by Tauri)
```

### 2. Configure Android SDK

Make sure you have the Android SDK installed and the following environment variables set:

```bash
export ANDROID_HOME=$HOME/Android/Sdk
export NDK_HOME=$ANDROID_HOME/ndk/<version>
```

### 3. Install Android Targets

```bash
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
```

## Development

### Desktop (for testing)

```bash
npm run tauri dev
```

### Android

```bash
npm run tauri android dev
```

## Building

### Desktop

```bash
npm run tauri build
```

### Android APK

```bash
npm run tauri android build
```

The APK will be available at `src-tauri/gen/android/app/build/outputs/apk/`.

## Configuration

The app connects to the Notes backend API. You can configure the API URL in the Settings screen after logging in.

Default API URL: `https://notes.jarnomets.com/api`

## Project Structure

```
AndroidNotesApp/
├── src/                    # Vue.js frontend
│   ├── api/               # API client (Tauri invoke wrappers)
│   ├── components/        # Vue components
│   ├── router/            # Vue Router config
│   ├── stores/            # Pinia stores
│   ├── styles/            # Global CSS
│   ├── types/             # TypeScript types
│   └── views/             # Page components
├── src-tauri/             # Tauri/Rust backend
│   ├── src/
│   │   ├── api.rs        # API commands
│   │   ├── lib.rs        # Tauri setup
│   │   └── main.rs       # Entry point
│   ├── Cargo.toml        # Rust dependencies
│   └── tauri.conf.json   # Tauri config
├── package.json
└── vite.config.ts
```

## API Commands

The app uses Tauri commands to communicate with the backend:

- `login` / `register` - Authentication
- `get_notes_tree` - Fetch all folders and notes
- `get_note` - Fetch single note with content
- `create_note` / `update_note` / `delete_note` - Note CRUD
- `create_folder` / `update_folder` / `delete_folder` - Folder CRUD
- `move_note` / `move_folder` - Move items

## License

MIT
