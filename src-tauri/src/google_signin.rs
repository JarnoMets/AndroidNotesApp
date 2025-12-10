// Google Sign-In for Android
// Note: The actual Google Sign-In is handled via JavaScript interface (AndroidGoogleSignIn)
// This file provides a Tauri command that can be called as a fallback on non-Android platforms

#[tauri::command]
pub async fn native_google_sign_in(_web_client_id: String) -> Result<serde_json::Value, String> {
    // On Android, Google Sign-In is handled directly through the JavaScript interface
    // This command is kept for potential future use or fallback scenarios
    Err("Please use the AndroidGoogleSignIn JavaScript interface on Android".to_string())
}
