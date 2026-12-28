mod storage;
mod vault;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, RwLock};
use std::time::Duration;
use storage::{
    atomic_write_export_file, decode_base64_payload, encode_base64_payload, infer_mime_type,
    read_storage_config, resolve_initial_dialog_dir, sanitize_export_filename,
    write_storage_config, FolderStorage, PdfAssetResponse,
};
use tauri::{AppHandle, Manager, RunEvent};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;
use vault::{
    decrypt_vault_payload, derive_vault_key, encrypt_vault_payload, generate_salt,
    EncryptedVaultRecord, VaultKeyStore, VAULT_DEFAULT_ITERATIONS,
};

struct ActiveStorage {
    custom_folder_path: Option<PathBuf>,
    folder_store: Option<Arc<FolderStorage>>,
}

struct AppState {
    storage_config_path: PathBuf,
    documents_dir: PathBuf,
    default_data_dir: PathBuf,
    active: RwLock<ActiveStorage>,
    vault_keys: VaultKeyStore,
}

impl AppState {
    fn new(default_data_dir: PathBuf, documents_dir: PathBuf) -> Self {
        let storage_config_path = default_data_dir.join("storage-config.json");
        let custom_folder_path = read_storage_config(&storage_config_path);
        let folder_store = custom_folder_path
            .clone()
            .map(|p| Arc::new(FolderStorage::new(p)));

        Self {
            storage_config_path,
            documents_dir,
            default_data_dir,
            active: RwLock::new(ActiveStorage {
                custom_folder_path,
                folder_store,
            }),
            vault_keys: VaultKeyStore::new(),
        }
    }

    fn current_store(&self) -> Result<Arc<FolderStorage>, String> {
        let guard = self
            .active
            .read()
            .unwrap_or_else(|poison| poison.into_inner());
        guard
            .folder_store
            .clone()
            .ok_or_else(|| "Custom storage folder is not active".to_string())
    }

    fn current_folder_path(&self) -> Option<PathBuf> {
        let guard = self
            .active
            .read()
            .unwrap_or_else(|poison| poison.into_inner());
        guard.custom_folder_path.clone()
    }

    fn flush_active_store(&self) {
        let store = {
            let guard = self
                .active
                .read()
                .unwrap_or_else(|poison| poison.into_inner());
            guard.folder_store.clone()
        };
        if let Some(store) = store {
            store.flush_all(Duration::from_secs(5));
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct StorageInfoResponse {
    mode: &'static str,
    folder_path: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ChooseFolderResponse {
    canceled: bool,
    folder_path: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SavePdfAssetPayload {
    id: String,
    name: String,
    data_base64: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SaveExportPayload {
    kind: String,
    suggested_name: String,
    data_base64: Option<String>,
    text_data: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct SaveExportResponse {
    canceled: bool,
    file_path: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct OpenDocumentPayload {
    kind: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct OpenDocumentResponse {
    canceled: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    file_path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    mime_type: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    data_base64: Option<String>,
}

#[tauri::command]
fn get_storage_info(state: tauri::State<'_, AppState>) -> StorageInfoResponse {
    let guard = state
        .active
        .read()
        .unwrap_or_else(|poison| poison.into_inner());
    let has_store = guard.folder_store.is_some();
    StorageInfoResponse {
        mode: if has_store { "folder" } else { "default" },
        folder_path: guard
            .custom_folder_path
            .as_ref()
            .map(|p| p.to_string_lossy().to_string()),
    }
}

#[tauri::command]
async fn choose_storage_folder(
    app: AppHandle,
    state: tauri::State<'_, AppState>,
) -> Result<ChooseFolderResponse, String> {
    let current = state.current_folder_path();
    let initial_dir = resolve_initial_dialog_dir(current.as_deref(), &state.documents_dir);
    let app_for_dialog = app.clone();

    let picked = tauri::async_runtime::spawn_blocking(move || {
        app_for_dialog
            .dialog()
            .file()
            .set_title("Choose Lekhan_rust Storage Folder")
            .set_directory(&initial_dir)
            .blocking_pick_folder()
    })
    .await
    .map_err(|e| format!("Folder dialog task failed: {e}"))?;

    let Some(file_path) = picked else {
        return Ok(ChooseFolderResponse {
            canceled: true,
            folder_path: current.map(|p| p.to_string_lossy().to_string()),
        });
    };

    let chosen = file_path.into_path().map_err(|e| e.to_string())?;
    let next_store = Arc::new(FolderStorage::new(chosen.clone()));
    let store_init = next_store.clone();
    let config_path = state.storage_config_path.clone();
    let chosen_for_cfg = chosen.clone();

    tauri::async_runtime::spawn_blocking(move || {
        store_init.ensure_dirs()?;
        write_storage_config(&config_path, Some(&chosen_for_cfg))
    })
    .await
    .map_err(|e| format!("Storage init task failed: {e}"))??;

    {
        let mut guard = state
            .active
            .write()
            .unwrap_or_else(|poison| poison.into_inner());
        guard.custom_folder_path = Some(chosen.clone());
        guard.folder_store = Some(next_store);
    }

    Ok(ChooseFolderResponse {
        canceled: false,
        folder_path: Some(chosen.to_string_lossy().to_string()),
    })
}

#[tauri::command]
async fn reset_storage_folder(
    state: tauri::State<'_, AppState>,
) -> Result<StorageInfoResponse, String> {
    let config_path = state.storage_config_path.clone();
    {
        let mut guard = state
            .active
            .write()
            .unwrap_or_else(|poison| poison.into_inner());
        guard.custom_folder_path = None;
        guard.folder_store = None;
    }

    tauri::async_runtime::spawn_blocking(move || write_storage_config(&config_path, None))
        .await
        .map_err(|e| format!("Config reset task failed: {e}"))??;

    Ok(StorageInfoResponse {
        mode: "default",
        folder_path: None,
    })
}

#[tauri::command]
fn open_storage_folder(
    app: AppHandle,
    state: tauri::State<'_, AppState>,
) -> Result<bool, String> {
    let target = state
        .current_folder_path()
        .unwrap_or_else(|| state.default_data_dir.clone());
    let _ = fs::create_dir_all(&target);
    app.opener()
        .open_path(target.to_string_lossy().to_string(), None::<&str>)
        .map_err(|e| format!("Failed to open storage folder: {e}"))?;
    Ok(true)
}

#[tauri::command]
async fn list_notebooks(state: tauri::State<'_, AppState>) -> Result<Vec<Value>, String> {
    let store = state.current_store()?;
    tauri::async_runtime::spawn_blocking(move || store.list_notebooks())
        .await
        .map_err(|e| format!("List notebooks task failed: {e}"))?
}

#[tauri::command]
async fn save_notebook(
    state: tauri::State<'_, AppState>,
    notebook: Value,
) -> Result<(), String> {
    let store = state.current_store()?;
    tauri::async_runtime::spawn_blocking(move || store.save_notebook(&notebook))
        .await
        .map_err(|e| format!("Save notebook task failed: {e}"))?
}

#[tauri::command]
async fn delete_notebook(
    state: tauri::State<'_, AppState>,
    id: String,
) -> Result<(), String> {
    let store = state.current_store()?;
    tauri::async_runtime::spawn_blocking(move || store.delete_notebook(&id))
        .await
        .map_err(|e| format!("Delete notebook task failed: {e}"))?
}

#[tauri::command]
async fn save_pdf_asset(
    state: tauri::State<'_, AppState>,
    payload: SavePdfAssetPayload,
) -> Result<(), String> {
    let store = state.current_store()?;
    tauri::async_runtime::spawn_blocking(move || {
        let bytes = decode_base64_payload(&payload.data_base64)?;
        store.save_pdf_asset(&payload.id, &payload.name, &bytes)
    })
    .await
    .map_err(|e| format!("Save PDF asset task failed: {e}"))?
}

#[tauri::command]
async fn get_pdf_asset(
    state: tauri::State<'_, AppState>,
    id: String,
) -> Result<Option<PdfAssetResponse>, String> {
    let store = state.current_store()?;
    tauri::async_runtime::spawn_blocking(move || store.get_pdf_asset(&id))
        .await
        .map_err(|e| format!("Get PDF asset task failed: {e}"))?
}

#[tauri::command]
async fn get_meta(
    state: tauri::State<'_, AppState>,
    key: String,
) -> Result<Option<Value>, String> {
    let store = state.current_store()?;
    tauri::async_runtime::spawn_blocking(move || Ok(store.get_meta(&key)))
        .await
        .map_err(|e| format!("Get meta task failed: {e}"))?
}

#[tauri::command]
async fn set_meta(
    state: tauri::State<'_, AppState>,
    key: String,
    value: Value,
) -> Result<(), String> {
    let store = state.current_store()?;
    tauri::async_runtime::spawn_blocking(move || store.set_meta(&key, value))
        .await
        .map_err(|e| format!("Set meta task failed: {e}"))?
}

#[tauri::command]
async fn save_export_file(
    app: AppHandle,
    state: tauri::State<'_, AppState>,
    payload: SaveExportPayload,
) -> Result<SaveExportResponse, String> {
    let (ext, title, filter_name, filter_exts): (&str, &str, &str, Vec<&str>) =
        match payload.kind.as_str() {
            "pdf" => (".pdf", "Export PDF", "PDF Document", vec!["pdf"]),
            "note" => (
                ".note",
                "Save Notebook Backup (.note)",
                "Lekhan Backup",
                vec!["note", "json"],
            ),
            _ => return Err("Unsupported export kind".to_string()),
        };

    let safe_name = sanitize_export_filename(&payload.suggested_name, ext);
    let current = state.current_folder_path();
    let initial_dir = resolve_initial_dialog_dir(current.as_deref(), &state.documents_dir);
    let app_for_dialog = app.clone();

    let picked = tauri::async_runtime::spawn_blocking(move || {
        app_for_dialog
            .dialog()
            .file()
            .set_title(title)
            .set_directory(&initial_dir)
            .set_file_name(&safe_name)
            .add_filter(filter_name, &filter_exts)
            .blocking_save_file()
    })
    .await
    .map_err(|e| format!("Save dialog task failed: {e}"))?;

    let Some(file_path) = picked else {
        return Ok(SaveExportResponse {
            canceled: true,
            file_path: None,
        });
    };

    let mut final_path = file_path.into_path().map_err(|e| e.to_string())?;
    if final_path.extension().is_none() {
        let mut s = final_path.into_os_string();
        s.push(ext);
        final_path = PathBuf::from(s);
    }

    let bytes = if let Some(b64) = payload.data_base64 {
        decode_base64_payload(&b64)?
    } else if let Some(text) = payload.text_data {
        text.into_bytes()
    } else {
        return Err("Missing export payload data".to_string());
    };

    let saved_path = tauri::async_runtime::spawn_blocking(move || {
        atomic_write_export_file(&final_path, &bytes)
    })
    .await
    .map_err(|e| format!("Export write task failed: {e}"))??;

    Ok(SaveExportResponse {
        canceled: false,
        file_path: Some(saved_path),
    })
}

#[tauri::command]
async fn open_document_file(
    app: AppHandle,
    state: tauri::State<'_, AppState>,
    payload: OpenDocumentPayload,
) -> Result<OpenDocumentResponse, String> {
    let kind = payload.kind;
    let (title, filter_name, filter_exts): (&str, &str, Vec<&str>) = match kind.as_str() {
        "pdf" => ("Open PDF Document", "PDF Documents", vec!["pdf"]),
        "note" => ("Import .note Backup", "Lekhan Backups", vec!["note", "json"]),
        "image" => (
            "Insert Image",
            "Images",
            vec!["png", "jpg", "jpeg", "webp", "gif"],
        ),
        _ => return Err("Unsupported document kind".to_string()),
    };

    let current = state.current_folder_path();
    let initial_dir = resolve_initial_dialog_dir(current.as_deref(), &state.documents_dir);
    let app_for_dialog = app.clone();

    let picked = tauri::async_runtime::spawn_blocking(move || {
        app_for_dialog
            .dialog()
            .file()
            .set_title(title)
            .set_directory(&initial_dir)
            .add_filter(filter_name, &filter_exts)
            .blocking_pick_file()
    })
    .await
    .map_err(|e| format!("Open dialog task failed: {e}"))?;

    let Some(file_path) = picked else {
        return Ok(OpenDocumentResponse {
            canceled: true,
            file_path: None,
            name: None,
            mime_type: None,
            data_base64: None,
        });
    };

    let path = file_path.into_path().map_err(|e| e.to_string())?;
    let kind_owned = kind;
    tauri::async_runtime::spawn_blocking(move || {
        let data = fs::read(&path).map_err(|e| format!("Failed to read selected file: {e}"))?;
        let name = path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("file")
            .to_string();
        let mime_type = infer_mime_type(&kind_owned, &path).to_string();
        Ok(OpenDocumentResponse {
            canceled: false,
            file_path: Some(path.to_string_lossy().to_string()),
            name: Some(name),
            mime_type: Some(mime_type),
            data_base64: Some(encode_base64_payload(&data)),
        })
    })
    .await
    .map_err(|e| format!("Read document task failed: {e}"))?
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct VaultSetupPayload {
    password: String,
    payload_json: String,
    iterations: Option<u32>,
    hint: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct VaultUnlockPayload {
    password: String,
    record: EncryptedVaultRecord,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct VaultEncryptSessionPayload {
    payload_json: String,
    salt_b64: String,
    iterations: u32,
    hint: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct VaultChangePasswordPayload {
    current_record: EncryptedVaultRecord,
    current_password: String,
    new_password: String,
    next_hint: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct VaultChangePasswordResponse {
    payload_json: String,
    record: EncryptedVaultRecord,
}

#[tauri::command]
async fn vault_setup(
    state: tauri::State<'_, AppState>,
    payload: VaultSetupPayload,
) -> Result<EncryptedVaultRecord, String> {
    let iterations = payload.iterations.unwrap_or(VAULT_DEFAULT_ITERATIONS).max(1_000);
    let (key, record) = tauri::async_runtime::spawn_blocking(move || {
        let salt = generate_salt();
        let salt_b64 = encode_base64_payload(&salt);
        let key = derive_vault_key(&payload.password, &salt, iterations);
        let record = encrypt_vault_payload(
            &key,
            &payload.payload_json,
            &salt_b64,
            iterations,
            payload.hint.as_deref(),
        )?;
        Ok::<_, String>((key, record))
    })
    .await
    .map_err(|e| format!("Vault setup task failed: {e}"))??;

    state.vault_keys.set_key(key);
    Ok(record)
}

#[tauri::command]
async fn vault_unlock(
    state: tauri::State<'_, AppState>,
    payload: VaultUnlockPayload,
) -> Result<String, String> {
    let (key, plaintext) = tauri::async_runtime::spawn_blocking(move || {
        let salt = decode_base64_payload(&payload.record.salt_b64)?;
        let key = derive_vault_key(&payload.password, &salt, payload.record.iterations);
        let plaintext = decrypt_vault_payload(&key, &payload.record)?;
        Ok::<_, String>((key, plaintext))
    })
    .await
    .map_err(|e| format!("Vault unlock task failed: {e}"))??;

    state.vault_keys.set_key(key);
    Ok(plaintext)
}

#[tauri::command]
async fn vault_encrypt_session(
    state: tauri::State<'_, AppState>,
    payload: VaultEncryptSessionPayload,
) -> Result<EncryptedVaultRecord, String> {
    let key = state
        .vault_keys
        .get_key()
        .ok_or_else(|| "Private Journal Vault is locked.".to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        encrypt_vault_payload(
            &key,
            &payload.payload_json,
            &payload.salt_b64,
            payload.iterations,
            payload.hint.as_deref(),
        )
    })
    .await
    .map_err(|e| format!("Vault encrypt task failed: {e}"))?
}

#[tauri::command]
async fn vault_change_password(
    state: tauri::State<'_, AppState>,
    payload: VaultChangePasswordPayload,
) -> Result<VaultChangePasswordResponse, String> {
    let (new_key, plaintext, next_record) = tauri::async_runtime::spawn_blocking(move || {
        let old_salt = decode_base64_payload(&payload.current_record.salt_b64)?;
        let old_key = derive_vault_key(
            &payload.current_password,
            &old_salt,
            payload.current_record.iterations,
        );
        let plaintext = decrypt_vault_payload(&old_key, &payload.current_record)?;
        let new_salt = generate_salt();
        let new_salt_b64 = encode_base64_payload(&new_salt);
        let new_key = derive_vault_key(&payload.new_password, &new_salt, VAULT_DEFAULT_ITERATIONS);
        let effective_hint = payload
            .next_hint
            .as_deref()
            .or(payload.current_record.hint.as_deref());
        let next_record = encrypt_vault_payload(
            &new_key,
            &plaintext,
            &new_salt_b64,
            VAULT_DEFAULT_ITERATIONS,
            effective_hint,
        )?;
        Ok::<_, String>((new_key, plaintext, next_record))
    })
    .await
    .map_err(|e| format!("Vault password change task failed: {e}"))??;

    state.vault_keys.set_key(new_key);
    Ok(VaultChangePasswordResponse {
        payload_json: plaintext,
        record: next_record,
    })
}

#[tauri::command]
fn vault_lock(state: tauri::State<'_, AppState>) {
    state.vault_keys.clear();
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.unminimize();
                let _ = win.show();
                let _ = win.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let default_data_dir = app.path().app_data_dir()?;
            let _ = fs::create_dir_all(&default_data_dir);
            let documents_dir = app
                .path()
                .document_dir()
                .unwrap_or_else(|_| default_data_dir.clone());
            app.manage(AppState::new(default_data_dir, documents_dir));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_storage_info,
            choose_storage_folder,
            reset_storage_folder,
            open_storage_folder,
            list_notebooks,
            save_notebook,
            delete_notebook,
            save_pdf_asset,
            get_pdf_asset,
            get_meta,
            set_meta,
            save_export_file,
            open_document_file,
            vault_setup,
            vault_unlock,
            vault_encrypt_session,
            vault_change_password,
            vault_lock,
        ])
        .build(tauri::generate_context!())
        .expect("error while building Lekhan_rust");

    app.run(|app_handle, event| {
        if matches!(event, RunEvent::ExitRequested { .. } | RunEvent::Exit) {
            if let Some(state) = app_handle.try_state::<AppState>() {
                state.flush_active_store();
                state.vault_keys.clear();
            }
        }
    });
}
