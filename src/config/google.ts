// Configuration for Google OAuth
// You need to get this from Google Cloud Console:
// 1. Go to https://console.cloud.google.com/
// 2. Create a new project or select existing one
// 3. Enable Google+ API
// 4. Go to Credentials
// 5. Create OAuth 2.0 Client ID
// 6. Select "Web application" type
// 7. Add authorized redirect URIs (your backend callback URL)
// 8. Copy the Web Client ID here

export const GOOGLE_WEB_CLIENT_ID = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID || 
  '452893006094-6dsd76rpcgtqh68jcv6aig39r2b4ggb6.apps.googleusercontent.com'
