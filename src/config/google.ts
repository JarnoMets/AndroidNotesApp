// Web OAuth client ID used as setServerClientId for Android Credential Manager.
// Must be a *Web application* client from the same GCP project as the Android
// OAuth client (package com.androidnotesapp.app). Project: 723314942894.
// Override with VITE_GOOGLE_WEB_CLIENT_ID in .env when needed.

export const GOOGLE_WEB_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID ||
  '723314942894-2nkpelho7ei0lln8php5ooql4jfsaf3e.apps.googleusercontent.com'
