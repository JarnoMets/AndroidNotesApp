use serde::{Deserialize, Serialize};
use tauri::Manager;

mod api;
mod google_signin;

#[derive(Debug, Serialize, Deserialize)]
pub struct ApiError {
    pub error: String,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![
            api::login,
            api::register,
            api::google_auth,
            api::get_google_auth_url,
            api::google_auth_code,
            api::set_auth_token,
            api::clear_auth_token,
            api::get_notes_tree,
            api::get_note,
            api::create_note,
            api::update_note,
            api::delete_note,
            api::create_folder,
            api::update_folder,
            api::delete_folder,
            api::move_note,
            api::move_folder,
            api::get_drawings_tree,
            api::get_drawing,
            api::create_drawing,
            api::update_drawing,
            api::delete_drawing,
            api::update_drawing_strokes,
            api::create_drawing_folder,
            api::update_drawing_folder,
            api::delete_drawing_folder,
            api::set_api_url,
            api::get_api_url,
            api::chat_send,
            api::chat_poll_task,
            api::chat_list_sessions,
            api::chat_create_session,
            api::chat_get_session,
            api::chat_delete_session,
            api::chat_append_message,
            api::chat_get_memory,
            api::chat_clear_memory,
            api::convert_drawing_to_note,
            api::beautify_drawing,
            api::get_settings,
            api::update_settings,
            api::get_daily_overview,
            api::regenerate_daily_overview,
            api::get_calendar_aggregate,
            api::get_calendar_event,
            api::create_calendar_event,
            api::update_calendar_event,
            api::delete_calendar_event,
            google_signin::native_google_sign_in,
        ])
        .setup(|app| {
            let api_state = api::ApiState::new("https://notes.jarnomets.com/api".to_string());
            app.manage(api_state);
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
