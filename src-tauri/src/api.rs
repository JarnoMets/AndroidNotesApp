#![allow(clippy::too_many_arguments)]

use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use tauri::State;

pub struct ApiState {
    pub base_url: Mutex<String>,
    pub token: Mutex<Option<String>>,
}

impl ApiState {
    pub fn new(base_url: String) -> Self {
        Self {
            base_url: Mutex::new(base_url),
            token: Mutex::new(None),
        }
    }
}

#[derive(Debug, Serialize, Deserialize)]
pub struct User {
    pub id: String,
    pub email: String,
    pub name: String,
    pub avatar_url: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct AuthResponse {
    pub token: String,
    pub user: User,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Note {
    pub id: String,
    pub user_id: String,
    pub folder_id: Option<String>,
    pub title: String,
    pub description: String,
    pub content: String,
    pub position: i32,
    pub is_important: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct NoteWithAttachments {
    #[serde(flatten)]
    pub note: Note,
    pub attachments: Vec<NoteAttachment>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct NoteAttachment {
    pub id: String,
    pub note_id: String,
    pub filename: String,
    pub original_filename: String,
    pub mime_type: String,
    pub size: i64,
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct NoteFolder {
    pub id: String,
    pub user_id: String,
    pub parent_id: Option<String>,
    pub name: String,
    pub position: i32,
    pub is_important: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct NotesTree {
    pub folders: Vec<NoteFolder>,
    pub notes: Vec<Note>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ApiError {
    pub error: String,
}

fn get_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(30))
        .build()
        .map_err(|e| e.to_string())
}

fn get_base_url(state: &State<ApiState>) -> Result<String, String> {
    state
        .base_url
        .lock()
        .map_err(|e| e.to_string())
        .map(|u| u.clone())
}

fn get_auth_header(state: &State<ApiState>) -> Option<String> {
    state.token.lock().ok()?.clone()
}

#[tauri::command]
pub fn set_api_url(state: State<ApiState>, url: String) -> Result<(), String> {
    let mut base_url = state.base_url.lock().map_err(|e| e.to_string())?;
    *base_url = url;
    Ok(())
}

#[tauri::command]
pub fn get_api_url(state: State<ApiState>) -> Result<String, String> {
    let base_url = state.base_url.lock().map_err(|e| e.to_string())?;
    Ok(base_url.clone())
}

#[tauri::command]
pub fn set_auth_token(state: State<ApiState>, token: String) -> Result<(), String> {
    let mut stored = state.token.lock().map_err(|e| e.to_string())?;
    *stored = Some(token);
    Ok(())
}

#[tauri::command]
pub fn clear_auth_token(state: State<ApiState>) -> Result<(), String> {
    let mut stored = state.token.lock().map_err(|e| e.to_string())?;
    *stored = None;
    Ok(())
}

#[tauri::command]
pub async fn login(
    state: State<'_, ApiState>,
    email: String,
    password: String,
) -> Result<AuthResponse, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;

    let response = client
        .post(format!("{}/auth/login", base_url))
        .json(&serde_json::json!({
            "email": email,
            "password": password
        }))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        let auth: AuthResponse = response.json().await.map_err(|e| e.to_string())?;
        // Store token
        let mut token = state.token.lock().map_err(|e| e.to_string())?;
        *token = Some(auth.token.clone());
        Ok(auth)
    } else {
        let error: ApiError = response.json().await.unwrap_or(ApiError {
            error: "Login failed".to_string(),
        });
        Err(error.error)
    }
}

#[tauri::command]
pub async fn register(
    state: State<'_, ApiState>,
    email: String,
    password: String,
    name: String,
) -> Result<AuthResponse, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;

    let response = client
        .post(format!("{}/auth/register", base_url))
        .json(&serde_json::json!({
            "email": email,
            "password": password,
            "name": name
        }))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        let auth: AuthResponse = response.json().await.map_err(|e| e.to_string())?;
        let mut token = state.token.lock().map_err(|e| e.to_string())?;
        *token = Some(auth.token.clone());
        Ok(auth)
    } else {
        let error: ApiError = response.json().await.unwrap_or(ApiError {
            error: "Registration failed".to_string(),
        });
        Err(error.error)
    }
}

#[tauri::command]
pub async fn google_auth(
    state: State<'_, ApiState>,
    id_token: String,
) -> Result<AuthResponse, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;

    let response = client
        .post(format!("{}/auth/google/mobile", base_url))
        .json(&serde_json::json!({
            "id_token": id_token
        }))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        let auth: AuthResponse = response.json().await.map_err(|e| e.to_string())?;
        let mut token = state.token.lock().map_err(|e| e.to_string())?;
        *token = Some(auth.token.clone());
        Ok(auth)
    } else {
        let error: ApiError = response.json().await.unwrap_or(ApiError {
            error: "Google authentication failed".to_string(),
        });
        Err(error.error)
    }
}

#[derive(Debug, Serialize, Deserialize)]
pub struct GoogleAuthUrlResponse {
    pub url: String,
}

#[tauri::command]
pub async fn get_google_auth_url(state: State<'_, ApiState>) -> Result<String, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;

    let response = client
        .get(format!("{}/auth/google/url", base_url))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        let data: GoogleAuthUrlResponse = response.json().await.map_err(|e| e.to_string())?;
        Ok(data.url)
    } else {
        Err("Failed to get Google auth URL".to_string())
    }
}

#[tauri::command]
pub async fn google_auth_code(
    state: State<'_, ApiState>,
    code: String,
) -> Result<AuthResponse, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;

    let response = client
        .post(format!("{}/auth/google", base_url))
        .json(&serde_json::json!({
            "code": code
        }))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        let auth: AuthResponse = response.json().await.map_err(|e| e.to_string())?;
        let mut token = state.token.lock().map_err(|e| e.to_string())?;
        *token = Some(auth.token.clone());
        Ok(auth)
    } else {
        let error: ApiError = response.json().await.unwrap_or(ApiError {
            error: "Google authentication failed".to_string(),
        });
        Err(error.error)
    }
}

#[tauri::command]
pub async fn get_notes_tree(state: State<'_, ApiState>) -> Result<NotesTree, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let response = client
        .get(format!("{}/notes/tree", base_url))
        .header("Authorization", format!("Bearer {}", token))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())
    } else {
        Err("Failed to fetch notes tree".to_string())
    }
}

#[tauri::command]
pub async fn get_note(
    state: State<'_, ApiState>,
    id: String,
) -> Result<NoteWithAttachments, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let response = client
        .get(format!("{}/notes/{}", base_url, id))
        .header("Authorization", format!("Bearer {}", token))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())
    } else {
        Err("Failed to fetch note".to_string())
    }
}

#[tauri::command]
pub async fn create_note(
    state: State<'_, ApiState>,
    title: String,
    folder_id: Option<String>,
    content: Option<String>,
    description: Option<String>,
) -> Result<Note, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let response = client
        .post(format!("{}/notes", base_url))
        .header("Authorization", format!("Bearer {}", token))
        .json(&serde_json::json!({
            "title": title,
            "folder_id": folder_id,
            "content": content,
            "description": description
        }))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())
    } else {
        Err("Failed to create note".to_string())
    }
}

#[tauri::command]
pub async fn update_note(
    state: State<'_, ApiState>,
    id: String,
    title: Option<String>,
    folder_id: Option<String>,
    content: Option<String>,
    description: Option<String>,
    position: Option<i32>,
    is_important: Option<bool>,
) -> Result<Note, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let mut body = serde_json::Map::new();
    if let Some(t) = title {
        body.insert("title".to_string(), serde_json::Value::String(t));
    }
    if let Some(f) = folder_id {
        body.insert("folder_id".to_string(), serde_json::Value::String(f));
    }
    if let Some(c) = content {
        body.insert("content".to_string(), serde_json::Value::String(c));
    }
    if let Some(d) = description {
        body.insert("description".to_string(), serde_json::Value::String(d));
    }
    if let Some(p) = position {
        body.insert("position".to_string(), serde_json::Value::Number(p.into()));
    }
    if let Some(i) = is_important {
        body.insert("is_important".to_string(), serde_json::Value::Bool(i));
    }

    let response = client
        .put(format!("{}/notes/{}", base_url, id))
        .header("Authorization", format!("Bearer {}", token))
        .json(&body)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())
    } else {
        Err("Failed to update note".to_string())
    }
}

#[tauri::command]
pub async fn delete_note(state: State<'_, ApiState>, id: String) -> Result<(), String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let response = client
        .delete(format!("{}/notes/{}", base_url, id))
        .header("Authorization", format!("Bearer {}", token))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        Ok(())
    } else {
        Err("Failed to delete note".to_string())
    }
}

#[tauri::command]
pub async fn move_note(
    state: State<'_, ApiState>,
    id: String,
    folder_id: Option<String>,
    position: i32,
) -> Result<Note, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let response = client
        .post(format!("{}/notes/{}/move", base_url, id))
        .header("Authorization", format!("Bearer {}", token))
        .json(&serde_json::json!({
            "folder_id": folder_id,
            "position": position
        }))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())
    } else {
        Err("Failed to move note".to_string())
    }
}

#[tauri::command]
pub async fn create_folder(
    state: State<'_, ApiState>,
    name: String,
    parent_id: Option<String>,
) -> Result<NoteFolder, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let response = client
        .post(format!("{}/folders", base_url))
        .header("Authorization", format!("Bearer {}", token))
        .json(&serde_json::json!({
            "name": name,
            "parent_id": parent_id
        }))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())
    } else {
        Err("Failed to create folder".to_string())
    }
}

#[tauri::command]
pub async fn update_folder(
    state: State<'_, ApiState>,
    id: String,
    name: Option<String>,
    parent_id: Option<String>,
    position: Option<i32>,
    is_important: Option<bool>,
) -> Result<NoteFolder, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let mut body = serde_json::Map::new();
    if let Some(n) = name {
        body.insert("name".to_string(), serde_json::Value::String(n));
    }
    if let Some(p) = parent_id {
        body.insert("parent_id".to_string(), serde_json::Value::String(p));
    }
    if let Some(pos) = position {
        body.insert(
            "position".to_string(),
            serde_json::Value::Number(pos.into()),
        );
    }
    if let Some(i) = is_important {
        body.insert("is_important".to_string(), serde_json::Value::Bool(i));
    }

    let response = client
        .put(format!("{}/folders/{}", base_url, id))
        .header("Authorization", format!("Bearer {}", token))
        .json(&body)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())
    } else {
        Err("Failed to update folder".to_string())
    }
}

#[tauri::command]
pub async fn delete_folder(state: State<'_, ApiState>, id: String) -> Result<(), String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let response = client
        .delete(format!("{}/folders/{}", base_url, id))
        .header("Authorization", format!("Bearer {}", token))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        Ok(())
    } else {
        Err("Failed to delete folder".to_string())
    }
}

#[tauri::command]
pub async fn move_folder(
    state: State<'_, ApiState>,
    id: String,
    parent_id: Option<String>,
    position: i32,
) -> Result<NoteFolder, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let response = client
        .post(format!("{}/folders/{}/move", base_url, id))
        .header("Authorization", format!("Bearer {}", token))
        .json(&serde_json::json!({
            "parent_id": parent_id,
            "position": position
        }))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())
    } else {
        Err("Failed to move folder".to_string())
    }
}

// ─── Drawings ───────────────────────────────────────────────────────────────

#[derive(Debug, Serialize, Deserialize)]
pub struct DrawingFolder {
    pub id: String,
    pub user_id: String,
    pub parent_id: Option<String>,
    pub name: String,
    pub position: i32,
    pub is_important: bool,
    #[serde(default)]
    pub is_urgent: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Drawing {
    pub id: String,
    pub user_id: String,
    pub folder_id: Option<String>,
    pub title: String,
    pub description: Option<String>,
    pub stroke_data: serde_json::Value,
    pub preview_filename: Option<String>,
    pub canvas_width: i32,
    pub canvas_height: i32,
    pub orientation: String,
    pub position: i32,
    pub is_important: bool,
    #[serde(default)]
    pub is_urgent: bool,
    #[serde(default)]
    pub due_date: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DrawingsTree {
    pub folders: Vec<DrawingFolder>,
    pub drawings: Vec<Drawing>,
}

#[tauri::command]
pub async fn get_drawings_tree(state: State<'_, ApiState>) -> Result<DrawingsTree, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let response = client
        .get(format!("{}/drawings/tree", base_url))
        .header("Authorization", format!("Bearer {}", token))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())
    } else {
        Err("Failed to fetch drawings tree".to_string())
    }
}

#[tauri::command]
pub async fn get_drawing(state: State<'_, ApiState>, id: String) -> Result<Drawing, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let response = client
        .get(format!("{}/drawings/{}", base_url, id))
        .header("Authorization", format!("Bearer {}", token))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())
    } else {
        Err("Failed to fetch drawing".to_string())
    }
}

#[tauri::command]
pub async fn create_drawing(
    state: State<'_, ApiState>,
    title: String,
    folder_id: Option<String>,
    description: Option<String>,
    orientation: Option<String>,
) -> Result<Drawing, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let response = client
        .post(format!("{}/drawings", base_url))
        .header("Authorization", format!("Bearer {}", token))
        .json(&serde_json::json!({
            "title": title,
            "folder_id": folder_id,
            "description": description,
            "canvas_width": 8192,
            "canvas_height": 8192,
            "orientation": orientation.unwrap_or_else(|| "portrait".to_string()),
        }))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())
    } else {
        Err("Failed to create drawing".to_string())
    }
}

#[tauri::command]
pub async fn update_drawing(
    state: State<'_, ApiState>,
    id: String,
    title: Option<String>,
    folder_id: Option<String>,
    description: Option<String>,
    position: Option<i32>,
    is_important: Option<bool>,
) -> Result<Drawing, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let mut body = serde_json::Map::new();
    if let Some(t) = title {
        body.insert("title".to_string(), serde_json::Value::String(t));
    }
    if let Some(f) = folder_id {
        body.insert("folder_id".to_string(), serde_json::Value::String(f));
    }
    if let Some(d) = description {
        body.insert("description".to_string(), serde_json::Value::String(d));
    }
    if let Some(p) = position {
        body.insert("position".to_string(), serde_json::Value::Number(p.into()));
    }
    if let Some(i) = is_important {
        body.insert("is_important".to_string(), serde_json::Value::Bool(i));
    }

    let response = client
        .put(format!("{}/drawings/{}", base_url, id))
        .header("Authorization", format!("Bearer {}", token))
        .json(&body)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())
    } else {
        Err("Failed to update drawing".to_string())
    }
}

#[tauri::command]
pub async fn delete_drawing(state: State<'_, ApiState>, id: String) -> Result<(), String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let response = client
        .delete(format!("{}/drawings/{}", base_url, id))
        .header("Authorization", format!("Bearer {}", token))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        Ok(())
    } else {
        Err("Failed to delete drawing".to_string())
    }
}

#[tauri::command]
pub async fn update_drawing_strokes(
    state: State<'_, ApiState>,
    id: String,
    stroke_data: serde_json::Value,
    canvas_width: Option<i32>,
    canvas_height: Option<i32>,
    orientation: Option<String>,
) -> Result<Drawing, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let mut body = serde_json::Map::new();
    body.insert("stroke_data".to_string(), stroke_data);
    if let Some(w) = canvas_width {
        body.insert(
            "canvas_width".to_string(),
            serde_json::Value::Number(w.into()),
        );
    }
    if let Some(h) = canvas_height {
        body.insert(
            "canvas_height".to_string(),
            serde_json::Value::Number(h.into()),
        );
    }
    if let Some(o) = orientation {
        body.insert("orientation".to_string(), serde_json::Value::String(o));
    }

    let response = client
        .put(format!("{}/drawings/{}/strokes", base_url, id))
        .header("Authorization", format!("Bearer {}", token))
        .json(&body)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())
    } else {
        Err("Failed to save strokes".to_string())
    }
}

#[tauri::command]
pub async fn create_drawing_folder(
    state: State<'_, ApiState>,
    name: String,
    parent_id: Option<String>,
) -> Result<DrawingFolder, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let response = client
        .post(format!("{}/drawing-folders", base_url))
        .header("Authorization", format!("Bearer {}", token))
        .json(&serde_json::json!({
            "name": name,
            "parent_id": parent_id
        }))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())
    } else {
        Err("Failed to create drawing folder".to_string())
    }
}

#[tauri::command]
pub async fn update_drawing_folder(
    state: State<'_, ApiState>,
    id: String,
    name: Option<String>,
    parent_id: Option<String>,
    position: Option<i32>,
    is_important: Option<bool>,
) -> Result<DrawingFolder, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let mut body = serde_json::Map::new();
    if let Some(n) = name {
        body.insert("name".to_string(), serde_json::Value::String(n));
    }
    if let Some(p) = parent_id {
        body.insert("parent_id".to_string(), serde_json::Value::String(p));
    }
    if let Some(pos) = position {
        body.insert(
            "position".to_string(),
            serde_json::Value::Number(pos.into()),
        );
    }
    if let Some(i) = is_important {
        body.insert("is_important".to_string(), serde_json::Value::Bool(i));
    }

    let response = client
        .put(format!("{}/drawing-folders/{}", base_url, id))
        .header("Authorization", format!("Bearer {}", token))
        .json(&body)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())
    } else {
        Err("Failed to update drawing folder".to_string())
    }
}

#[tauri::command]
pub async fn delete_drawing_folder(state: State<'_, ApiState>, id: String) -> Result<(), String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let response = client
        .delete(format!("{}/drawing-folders/{}", base_url, id))
        .header("Authorization", format!("Bearer {}", token))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        Ok(())
    } else {
        Err("Failed to delete drawing folder".to_string())
    }
}

fn get_vision_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(120))
        .build()
        .map_err(|e| e.to_string())
}

#[derive(Debug, Serialize, Deserialize)]
pub struct TaskIdResponse {
    pub task_id: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ChatTaskResponse {
    pub status: String,
    pub result: Option<String>,
    pub error: Option<String>,
}

#[tauri::command]
pub async fn chat_send(
    state: State<'_, ApiState>,
    message: String,
    context: Option<serde_json::Value>,
    session_id: Option<String>,
) -> Result<serde_json::Value, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let body = serde_json::json!({
        "message": message,
        "context": context,
        "session_id": session_id,
    });

    let response = client
        .post(format!("{}/chat/send", base_url))
        .header("Authorization", format!("Bearer {}", token))
        .json(&body)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())
    } else {
        let text = response.text().await.unwrap_or_default();
        Err(text)
    }
}

#[tauri::command]
pub async fn chat_poll_task(
    state: State<'_, ApiState>,
    task_id: String,
) -> Result<ChatTaskResponse, String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let response = client
        .get(format!("{}/chat/tasks/{}", base_url, task_id))
        .header("Authorization", format!("Bearer {}", token))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())
    } else {
        Err("Failed to poll chat task".to_string())
    }
}

#[tauri::command]
pub async fn chat_list_sessions(state: State<'_, ApiState>) -> Result<serde_json::Value, String> {
    chat_get_json(&state, "GET", "/chat/sessions", None).await
}

#[tauri::command]
pub async fn chat_create_session(state: State<'_, ApiState>) -> Result<serde_json::Value, String> {
    chat_get_json(&state, "POST", "/chat/sessions", Some(serde_json::json!({}))).await
}

#[tauri::command]
pub async fn chat_get_session(
    state: State<'_, ApiState>,
    session_id: String,
) -> Result<serde_json::Value, String> {
    chat_get_json(
        &state,
        "GET",
        &format!("/chat/sessions/{}", session_id),
        None,
    )
    .await
}

#[tauri::command]
pub async fn chat_delete_session(
    state: State<'_, ApiState>,
    session_id: String,
) -> Result<(), String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;
    let response = client
        .delete(format!("{}/chat/sessions/{}", base_url, session_id))
        .header("Authorization", format!("Bearer {}", token))
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if response.status().is_success() {
        Ok(())
    } else {
        Err(response.text().await.unwrap_or_default())
    }
}

#[tauri::command]
pub async fn chat_append_message(
    state: State<'_, ApiState>,
    session_id: String,
    role: String,
    content: String,
    display_text: Option<String>,
    error: Option<String>,
) -> Result<serde_json::Value, String> {
    chat_get_json(
        &state,
        "POST",
        &format!("/chat/sessions/{}/messages", session_id),
        Some(serde_json::json!({
            "role": role,
            "content": content,
            "display_text": display_text,
            "error": error,
        })),
    )
    .await
}

#[tauri::command]
pub async fn chat_get_memory(state: State<'_, ApiState>) -> Result<serde_json::Value, String> {
    chat_get_json(&state, "GET", "/chat/memory", None).await
}

#[tauri::command]
pub async fn chat_clear_memory(state: State<'_, ApiState>) -> Result<(), String> {
    let client = get_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;
    let response = client
        .delete(format!("{}/chat/memory", base_url))
        .header("Authorization", format!("Bearer {}", token))
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if response.status().is_success() {
        Ok(())
    } else {
        Err(response.text().await.unwrap_or_default())
    }
}

async fn chat_get_json(
    state: &State<'_, ApiState>,
    method: &str,
    path: &str,
    body: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    let client = get_client()?;
    let base_url = get_base_url(state)?;
    let token = get_auth_header(state).ok_or("Not authenticated")?;
    let url = format!("{}{}", base_url, path);
    let mut req = match method {
        "POST" => client.post(&url),
        "GET" => client.get(&url),
        _ => return Err("Unsupported method".into()),
    };
    req = req.header("Authorization", format!("Bearer {}", token));
    if let Some(body) = body {
        req = req.json(&body);
    }
    let response = req.send().await.map_err(|e| e.to_string())?;
    if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())
    } else {
        Err(response.text().await.unwrap_or_default())
    }
}

#[tauri::command]
pub async fn convert_drawing_to_note(
    state: State<'_, ApiState>,
    id: String,
    image_base64: Option<String>,
    use_stored_preview: bool,
) -> Result<TaskIdResponse, String> {
    let client = get_vision_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let body = serde_json::json!({
        "image_base64": image_base64,
        "use_stored_preview": use_stored_preview,
        "wait": false,
    });

    let response = client
        .post(format!("{}/drawings/{}/convert-to-note", base_url, id))
        .header("Authorization", format!("Bearer {}", token))
        .json(&body)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())
    } else {
        let text = response.text().await.unwrap_or_default();
        Err(text)
    }
}

#[tauri::command]
pub async fn beautify_drawing(
    state: State<'_, ApiState>,
    id: String,
    image_base64: Option<String>,
    use_stored_preview: bool,
    canvas_width: Option<i32>,
    canvas_height: Option<i32>,
) -> Result<TaskIdResponse, String> {
    let client = get_vision_client()?;
    let base_url = get_base_url(&state)?;
    let token = get_auth_header(&state).ok_or("Not authenticated")?;

    let body = serde_json::json!({
        "image_base64": image_base64,
        "use_stored_preview": use_stored_preview,
        "wait": false,
        "canvas_width": canvas_width,
        "canvas_height": canvas_height,
    });

    let response = client
        .post(format!("{}/drawings/{}/beautify", base_url, id))
        .header("Authorization", format!("Bearer {}", token))
        .json(&body)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if response.status().is_success() {
        response.json().await.map_err(|e| e.to_string())
    } else {
        let text = response.text().await.unwrap_or_default();
        Err(text)
    }
}

async fn auth_json(
    state: &State<'_, ApiState>,
    method: &str,
    path: &str,
    body: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    let client = get_client()?;
    let base_url = get_base_url(state)?;
    let token = get_auth_header(state).ok_or("Not authenticated")?;
    let url = format!("{}{}", base_url, path);
    let mut req = match method {
        "GET" => client.get(&url),
        "POST" => client.post(&url),
        "PUT" => client.put(&url),
        "DELETE" => client.delete(&url),
        _ => return Err("Unsupported method".into()),
    };
    req = req.header("Authorization", format!("Bearer {}", token));
    if let Some(body) = body {
        req = req.json(&body);
    }
    let response = req.send().await.map_err(|e| e.to_string())?;
    if response.status().is_success() {
        if response.status().as_u16() == 204 {
            return Ok(serde_json::Value::Null);
        }
        let text = response.text().await.map_err(|e| e.to_string())?;
        if text.trim().is_empty() {
            return Ok(serde_json::Value::Null);
        }
        serde_json::from_str(&text).map_err(|e| e.to_string())
    } else {
        Err(response.text().await.unwrap_or_default())
    }
}

#[tauri::command]
pub async fn get_settings(state: State<'_, ApiState>) -> Result<serde_json::Value, String> {
    auth_json(&state, "GET", "/settings", None).await
}

#[tauri::command]
pub async fn update_settings(
    state: State<'_, ApiState>,
    body: serde_json::Value,
) -> Result<serde_json::Value, String> {
    auth_json(&state, "PUT", "/settings", Some(body)).await
}

#[tauri::command]
pub async fn get_daily_overview(
    state: State<'_, ApiState>,
    date: Option<String>,
) -> Result<serde_json::Value, String> {
    let path = match date {
        Some(d) if !d.is_empty() => format!("/overview/daily?date={}", d),
        _ => "/overview/daily".to_string(),
    };
    auth_json(&state, "GET", &path, None).await
}

#[tauri::command]
pub async fn regenerate_daily_overview(
    state: State<'_, ApiState>,
    date: Option<String>,
) -> Result<serde_json::Value, String> {
    let path = match date {
        Some(d) if !d.is_empty() => format!("/overview/daily/regenerate?date={}", d),
        _ => "/overview/daily/regenerate".to_string(),
    };
    auth_json(&state, "POST", &path, None).await
}

#[tauri::command]
pub async fn get_calendar_aggregate(
    state: State<'_, ApiState>,
    from: Option<String>,
    to: Option<String>,
) -> Result<serde_json::Value, String> {
    let mut params = Vec::new();
    if let Some(f) = from.filter(|s| !s.is_empty()) {
        params.push(format!("from={f}"));
    }
    if let Some(t) = to.filter(|s| !s.is_empty()) {
        params.push(format!("to={t}"));
    }
    let path = if params.is_empty() {
        "/calendar/aggregate".to_string()
    } else {
        format!("/calendar/aggregate?{}", params.join("&"))
    };
    auth_json(&state, "GET", &path, None).await
}

#[tauri::command]
pub async fn get_calendar_event(
    state: State<'_, ApiState>,
    id: String,
) -> Result<serde_json::Value, String> {
    auth_json(&state, "GET", &format!("/calendar/events/{id}"), None).await
}

#[tauri::command]
pub async fn create_calendar_event(
    state: State<'_, ApiState>,
    body: serde_json::Value,
) -> Result<serde_json::Value, String> {
    auth_json(&state, "POST", "/calendar/events", Some(body)).await
}

#[tauri::command]
pub async fn update_calendar_event(
    state: State<'_, ApiState>,
    id: String,
    body: serde_json::Value,
) -> Result<serde_json::Value, String> {
    auth_json(
        &state,
        "PUT",
        &format!("/calendar/events/{id}"),
        Some(body),
    )
    .await
}

#[tauri::command]
pub async fn delete_calendar_event(state: State<'_, ApiState>, id: String) -> Result<(), String> {
    auth_json(&state, "DELETE", &format!("/calendar/events/{id}"), None).await?;
    Ok(())
}
