use base64::{engine::general_purpose::STANDARD as BASE64_STANDARD, Engine as _};
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use std::collections::HashMap;
use std::fs;
use std::io;
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

static TMP_SEQ: AtomicU64 = AtomicU64::new(0);

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct StorageConfigFile {
    custom_folder_path: Option<String>,
    updated_at: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfAssetMetaFile {
    pub id: String,
    pub name: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfAssetResponse {
    pub id: String,
    pub name: String,
    pub data_base64: String,
}

struct WriteGuard<'a>(&'a AtomicUsize);

impl Drop for WriteGuard<'_> {
    fn drop(&mut self) {
        self.0.fetch_sub(1, Ordering::SeqCst);
    }
}

pub fn sanitize_storage_id(id: &str) -> Result<&str, String> {
    let valid_len = (1..=120).contains(&id.len());
    let valid_chars = id
        .bytes()
        .all(|b| b.is_ascii_alphanumeric() || b == b'.' || b == b'_' || b == b'-');
    if !valid_len || !valid_chars || id.contains("..") {
        return Err("Invalid storage identifier".to_string());
    }
    Ok(id)
}

pub fn resolve_confined_path(
    base_dir: &Path,
    sub_dir: Option<&str>,
    filename: &str,
) -> Result<PathBuf, String> {
    if filename.is_empty() || filename.contains('/') || filename.contains('\\') || filename == "." || filename == ".." {
        return Err("Blocked unsafe storage path".to_string());
    }
    let mut components = Path::new(filename).components();
    match (components.next(), components.next()) {
        (Some(Component::Normal(_)), None) => {}
        _ => return Err("Blocked unsafe storage path".to_string()),
    }

    let root = match sub_dir {
        Some(sub) if !sub.is_empty() => base_dir.join(sub),
        _ => base_dir.to_path_buf(),
    };
    let resolved = root.join(filename);
    if !resolved.starts_with(&root) || resolved.parent() != Some(root.as_path()) {
        return Err("Blocked unsafe storage path".to_string());
    }
    Ok(resolved)
}

fn is_retryable_rename_error(err: &io::Error) -> bool {
    if matches!(
        err.kind(),
        io::ErrorKind::PermissionDenied | io::ErrorKind::WouldBlock
    ) {
        return true;
    }
    // Windows sharing/lock errors: ERROR_ACCESS_DENIED (5), ERROR_SHARING_VIOLATION (32), ERROR_LOCK_VIOLATION (33)
    matches!(err.raw_os_error(), Some(5 | 32 | 33))
}

pub(crate) fn unix_millis_now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn fnv1a_64(bytes: &[u8]) -> u64 {
    let mut hash: u64 = 0xcbf29ce484222325;
    for &b in bytes {
        hash ^= b as u64;
        hash = hash.wrapping_mul(0x100000001b3);
    }
    hash
}

pub fn atomic_write_file(file_path: &Path, content: &[u8]) -> Result<(), String> {
    if let Some(parent) = file_path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create directory: {e}"))?;
    }

    let seq = TMP_SEQ.fetch_add(1, Ordering::Relaxed) + 1;
    let tmp_name = format!(
        "{}.{}.{}.{}.tmp",
        file_path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("file"),
        std::process::id(),
        unix_millis_now(),
        seq
    );
    let tmp_path = file_path.with_file_name(tmp_name);

    if let Err(err) = fs::write(&tmp_path, content) {
        let _ = fs::remove_file(&tmp_path);
        return Err(format!("Failed to write temp file: {err}"));
    }

    let backoff_ms = [35_u64, 75_u64, 140_u64];
    let mut attempt = 0_usize;
    loop {
        match fs::rename(&tmp_path, file_path) {
            Ok(()) => return Ok(()),
            Err(err) if attempt < backoff_ms.len() && is_retryable_rename_error(&err) => {
                thread::sleep(Duration::from_millis(backoff_ms[attempt]));
                attempt += 1;
            }
            Err(err) => {
                // On Windows, renaming over an existing file can occasionally fail on older filesystems
                // even though std::fs::rename uses MOVEFILE_REPLACE_EXISTING. Retry once only after backoff.
                let _ = fs::remove_file(&tmp_path);
                return Err(format!("Failed to commit file atomically: {err}"));
            }
        }
    }
}

pub fn read_storage_config(config_path: &Path) -> Option<PathBuf> {
    let raw = fs::read_to_string(config_path).ok()?;
    let parsed: StorageConfigFile = serde_json::from_str(&raw).ok()?;
    let folder = parsed.custom_folder_path?.trim().to_string();
    if folder.is_empty() {
        return None;
    }
    let path = PathBuf::from(folder);
    if path.is_dir() {
        Some(path)
    } else {
        None
    }
}

pub fn write_storage_config(
    config_path: &Path,
    custom_folder_path: Option<&Path>,
) -> Result<(), String> {
    let payload = StorageConfigFile {
        custom_folder_path: custom_folder_path.map(|p| p.to_string_lossy().to_string()),
        updated_at: Some(unix_millis_now()),
    };
    let encoded =
        serde_json::to_vec_pretty(&payload).map_err(|e| format!("Failed to serialize config: {e}"))?;
    atomic_write_file(config_path, &encoded)
}

pub fn sanitize_export_filename(raw_name: &str, expected_ext: &str) -> String {
    let ext = if expected_ext.starts_with('.') {
        expected_ext.to_ascii_lowercase()
    } else {
        String::new()
    };

    let base_only = raw_name
        .rsplit(['/', '\\'])
        .next()
        .unwrap_or("")
        .to_string();

    let without_ext = if !ext.is_empty() && base_only.to_ascii_lowercase().ends_with(&ext) {
        &base_only[..base_only.len() - ext.len()]
    } else {
        base_only.as_str()
    };

    let replaced: String = without_ext
        .chars()
        .map(|ch| {
            let code = ch as u32;
            if code <= 0x1f || matches!(ch, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*') {
                '_'
            } else {
                ch
            }
        })
        .collect();

    let mut collapsed = String::with_capacity(replaced.len());
    let mut prev_space = false;
    for ch in replaced.chars() {
        if ch.is_whitespace() {
            if !prev_space {
                collapsed.push(' ');
                prev_space = true;
            }
        } else {
            collapsed.push(ch);
            prev_space = false;
        }
    }

    let trimmed = collapsed.trim_matches(|c: char| c == '.' || c.is_whitespace());
    let truncated: String = trimmed.chars().take(120).collect();
    let stem = if truncated.is_empty() {
        "vellum-note"
    } else {
        truncated.as_str()
    };

    if ext.is_empty() {
        stem.to_string()
    } else {
        format!("{stem}{ext}")
    }
}

pub fn resolve_initial_dialog_dir(custom_folder_path: Option<&Path>, fallback_dir: &Path) -> PathBuf {
    if let Some(dir) = custom_folder_path {
        if dir.is_dir() {
            return dir.to_path_buf();
        }
    }
    fallback_dir.to_path_buf()
}

pub fn atomic_write_export_file(target_path: &Path, data: &[u8]) -> Result<String, String> {
    if target_path.as_os_str().is_empty() {
        return Err("Invalid export destination path".to_string());
    }
    atomic_write_file(target_path, data)?;
    Ok(target_path.to_string_lossy().to_string())
}

pub fn infer_mime_type(kind: &str, file_path: &Path) -> &'static str {
    match kind {
        "pdf" => "application/pdf",
        "note" => "application/json",
        _ => match file_path
            .extension()
            .and_then(|e| e.to_str())
            .map(|s| s.to_ascii_lowercase())
            .as_deref()
        {
            Some("png") => "image/png",
            Some("webp") => "image/webp",
            Some("gif") => "image/gif",
            _ => "image/jpeg",
        },
    }
}

pub struct FolderStorage {
    base_dir: PathBuf,
    notebooks_dir: PathBuf,
    assets_dir: PathBuf,
    meta_path: PathBuf,
    write_locks: Mutex<HashMap<String, Arc<Mutex<()>>>>,
    last_saved_digests: Mutex<HashMap<String, u64>>,
    active_writes: AtomicUsize,
}

impl FolderStorage {
    pub fn new(base_dir: PathBuf) -> Self {
        let notebooks_dir = base_dir.join("notebooks");
        let assets_dir = base_dir.join("pdf-assets");
        let meta_path = base_dir.join("vellum-meta.json");
        Self {
            base_dir,
            notebooks_dir,
            assets_dir,
            meta_path,
            write_locks: Mutex::new(HashMap::new()),
            last_saved_digests: Mutex::new(HashMap::new()),
            active_writes: AtomicUsize::new(0),
        }
    }

    pub fn base_dir(&self) -> &Path {
        &self.base_dir
    }

    fn key_lock(&self, key: &str) -> Arc<Mutex<()>> {
        let mut map = self
            .write_locks
            .lock()
            .unwrap_or_else(|poison| poison.into_inner());
        map.entry(key.to_string())
            .or_insert_with(|| Arc::new(Mutex::new(())))
            .clone()
    }

    fn with_key_lock<T, F>(&self, key: &str, f: F) -> Result<T, String>
    where
        F: FnOnce() -> Result<T, String>,
    {
        self.active_writes.fetch_add(1, Ordering::SeqCst);
        let _active_guard = WriteGuard(&self.active_writes);
        let lock = self.key_lock(key);
        let _guard = lock.lock().unwrap_or_else(|poison| poison.into_inner());
        f()
    }

    pub fn ensure_dirs(&self) -> Result<(), String> {
        fs::create_dir_all(&self.notebooks_dir)
            .map_err(|e| format!("Failed to create notebooks directory: {e}"))?;
        fs::create_dir_all(&self.assets_dir)
            .map_err(|e| format!("Failed to create pdf-assets directory: {e}"))?;
        Ok(())
    }

    pub fn list_notebooks(&self) -> Result<Vec<Value>, String> {
        self.ensure_dirs()?;
        let entries = fs::read_dir(&self.notebooks_dir)
            .map_err(|e| format!("Failed to read notebooks directory: {e}"))?;
        let mut notebooks: Vec<Value> = Vec::new();

        for entry_res in entries {
            let Ok(entry) = entry_res else {
                continue;
            };
            let Ok(file_type) = entry.file_type() else {
                continue;
            };
            if !file_type.is_file() {
                continue;
            }
            let file_name = entry.file_name();
            let Some(name_str) = file_name.to_str() else {
                continue;
            };
            if !name_str.ends_with(".json") {
                continue;
            }
            let Ok(target) = resolve_confined_path(&self.base_dir, Some("notebooks"), name_str) else {
                continue;
            };
            let Ok(raw) = fs::read_to_string(&target) else {
                continue;
            };
            let Ok(parsed) = serde_json::from_str::<Value>(&raw) else {
                continue;
            };
            let is_valid_notebook = parsed
                .get("id")
                .and_then(|v| v.as_str())
                .is_some()
                && parsed
                    .get("pages")
                    .and_then(|v| v.as_array())
                    .is_some();
            if is_valid_notebook {
                notebooks.push(parsed);
            }
        }

        notebooks.sort_by(|a, b| {
            let ua = a.get("updatedAt").and_then(|v| v.as_f64()).unwrap_or(0.0);
            let ub = b.get("updatedAt").and_then(|v| v.as_f64()).unwrap_or(0.0);
            ub.partial_cmp(&ua).unwrap_or(std::cmp::Ordering::Equal)
        });
        Ok(notebooks)
    }

    pub fn save_notebook(&self, notebook: &Value) -> Result<(), String> {
        let id = notebook
            .get("id")
            .and_then(|v| v.as_str())
            .ok_or_else(|| "Invalid notebook payload".to_string())?;
        let safe_id = sanitize_storage_id(id)?.to_string();
        let encoded = serde_json::to_vec(notebook)
            .map_err(|e| format!("Failed to serialize notebook: {e}"))?;
        let digest = fnv1a_64(&encoded);

        self.with_key_lock(&format!("nb:{safe_id}"), || {
            let target =
                resolve_confined_path(&self.base_dir, Some("notebooks"), &format!("{safe_id}.json"))?;
            let unchanged = {
                let digests = self
                    .last_saved_digests
                    .lock()
                    .unwrap_or_else(|poison| poison.into_inner());
                digests.get(&safe_id) == Some(&digest) && target.is_file()
            };
            if unchanged {
                return Ok(());
            }
            self.ensure_dirs()?;
            atomic_write_file(&target, &encoded)?;
            let mut digests = self
                .last_saved_digests
                .lock()
                .unwrap_or_else(|poison| poison.into_inner());
            digests.insert(safe_id.clone(), digest);
            Ok(())
        })
    }

    pub fn delete_notebook(&self, id: &str) -> Result<(), String> {
        let safe_id = sanitize_storage_id(id)?.to_string();
        self.with_key_lock(&format!("nb:{safe_id}"), || {
            let target =
                resolve_confined_path(&self.base_dir, Some("notebooks"), &format!("{safe_id}.json"))?;
            {
                let mut digests = self
                    .last_saved_digests
                    .lock()
                    .unwrap_or_else(|poison| poison.into_inner());
                digests.remove(&safe_id);
            }
            match fs::remove_file(&target) {
                Ok(()) => Ok(()),
                Err(err) if err.kind() == io::ErrorKind::NotFound => Ok(()),
                Err(err) => Err(format!("Failed to delete notebook: {err}")),
            }
        })
    }

    pub fn save_pdf_asset(&self, id: &str, name: &str, data: &[u8]) -> Result<(), String> {
        let safe_id = sanitize_storage_id(id)?.to_string();
        let safe_name = if name.is_empty() {
            format!("{safe_id}.pdf")
        } else {
            name.to_string()
        };
        let meta = PdfAssetMetaFile {
            id: safe_id.clone(),
            name: safe_name,
        };
        let meta_bytes = serde_json::to_vec_pretty(&meta)
            .map_err(|e| format!("Failed to serialize PDF asset metadata: {e}"))?;

        self.with_key_lock(&format!("pdf:{safe_id}"), || {
            self.ensure_dirs()?;
            let pdf_path =
                resolve_confined_path(&self.base_dir, Some("pdf-assets"), &format!("{safe_id}.pdf"))?;
            let meta_path = resolve_confined_path(
                &self.base_dir,
                Some("pdf-assets"),
                &format!("{safe_id}.meta.json"),
            )?;
            atomic_write_file(&pdf_path, data)?;
            atomic_write_file(&meta_path, &meta_bytes)?;
            Ok(())
        })
    }

    pub fn get_pdf_asset(&self, id: &str) -> Result<Option<PdfAssetResponse>, String> {
        let safe_id = sanitize_storage_id(id)?;
        let pdf_path =
            resolve_confined_path(&self.base_dir, Some("pdf-assets"), &format!("{safe_id}.pdf"))?;
        let meta_path = resolve_confined_path(
            &self.base_dir,
            Some("pdf-assets"),
            &format!("{safe_id}.meta.json"),
        )?;

        match fs::read(&pdf_path) {
            Ok(data) => {
                let mut name = format!("{safe_id}.pdf");
                if let Ok(meta_raw) = fs::read_to_string(&meta_path) {
                    if let Ok(meta_parsed) = serde_json::from_str::<PdfAssetMetaFile>(&meta_raw) {
                        if !meta_parsed.name.is_empty() {
                            name = meta_parsed.name;
                        }
                    }
                }
                Ok(Some(PdfAssetResponse {
                    id: safe_id.to_string(),
                    name,
                    data_base64: BASE64_STANDARD.encode(&data),
                }))
            }
            Err(err) if err.kind() == io::ErrorKind::NotFound => {
                // Fallback to legacy single JSON asset file if created by browser File System API
                let json_path = resolve_confined_path(
                    &self.base_dir,
                    Some("pdf-assets"),
                    &format!("{safe_id}.json"),
                )?;
                let Ok(raw) = fs::read_to_string(&json_path) else {
                    return Ok(None);
                };
                let Ok(parsed) = serde_json::from_str::<Value>(&raw) else {
                    return Ok(None);
                };
                let Some(b64) = parsed.get("base64").and_then(|v| v.as_str()) else {
                    return Ok(None);
                };
                let name = parsed
                    .get("name")
                    .and_then(|v| v.as_str())
                    .filter(|s| !s.is_empty())
                    .map(|s| s.to_string())
                    .unwrap_or_else(|| format!("{safe_id}.pdf"));
                Ok(Some(PdfAssetResponse {
                    id: safe_id.to_string(),
                    name,
                    data_base64: b64.to_string(),
                }))
            }
            Err(err) => Err(format!("Failed to read PDF asset: {err}")),
        }
    }

    fn read_meta_map(&self) -> Map<String, Value> {
        let Ok(raw) = fs::read_to_string(&self.meta_path) else {
            return Map::new();
        };
        let Ok(Value::Object(map)) = serde_json::from_str::<Value>(&raw) else {
            return Map::new();
        };
        map
    }

    pub fn get_meta(&self, key: &str) -> Option<Value> {
        if key.is_empty() {
            return None;
        }
        self.read_meta_map().remove(key)
    }

    pub fn set_meta(&self, key: &str, value: Value) -> Result<(), String> {
        if key.is_empty() {
            return Ok(());
        }
        self.with_key_lock("__meta__", || {
            fs::create_dir_all(&self.base_dir)
                .map_err(|e| format!("Failed to create storage directory: {e}"))?;
            let mut map = self.read_meta_map();
            map.insert(key.to_string(), value);
            let encoded = serde_json::to_vec_pretty(&Value::Object(map))
                .map_err(|e| format!("Failed to serialize metadata: {e}"))?;
            atomic_write_file(&self.meta_path, &encoded)
        })
    }

    pub fn flush_all(&self, timeout: Duration) {
        let deadline = Instant::now() + timeout;
        while self.active_writes.load(Ordering::SeqCst) > 0 && Instant::now() < deadline {
            thread::sleep(Duration::from_millis(15));
        }
    }
}

pub fn decode_base64_payload(data_base64: &str) -> Result<Vec<u8>, String> {
    BASE64_STANDARD
        .decode(data_base64)
        .map_err(|e| format!("Invalid base64 binary payload: {e}"))
}

pub fn encode_base64_payload(data: &[u8]) -> String {
    BASE64_STANDARD.encode(data)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_test_dir(label: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "lekhan_rust_test_{}_{}_{}",
            label,
            std::process::id(),
            unix_millis_now()
        ));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn validates_storage_ids_and_confines_paths() {
        assert_eq!(sanitize_storage_id("nb_123-abc.json").unwrap(), "nb_123-abc.json");
        assert!(sanitize_storage_id("").is_err());
        assert!(sanitize_storage_id("../evil").is_err());
        assert!(sanitize_storage_id("foo/bar").is_err());
        assert!(sanitize_storage_id("a..b").is_err());

        let base = PathBuf::from("/tmp/lekhan_test_base");
        assert!(resolve_confined_path(&base, Some("notebooks"), "ok.json").is_ok());
        assert!(resolve_confined_path(&base, Some("notebooks"), "../escape.json").is_err());
        assert!(resolve_confined_path(&base, Some("notebooks"), "sub/nested.json").is_err());
    }

    #[test]
    fn sanitizes_export_filenames() {
        assert_eq!(
            sanitize_export_filename("Physics: Ch 1?.pdf", ".pdf"),
            "Physics_ Ch 1_.pdf"
        );
        assert_eq!(sanitize_export_filename("   ...", ".note"), "vellum-note.note");
        assert_eq!(
            sanitize_export_filename("dir/sub\\My Diary", ".pdf"),
            "My Diary.pdf"
        );
    }

    #[test]
    fn persists_notebooks_pdf_assets_and_meta_atomically() {
        let dir = temp_test_dir("roundtrip");
        let store = FolderStorage::new(dir.clone());

        let nb_older = json!({ "id": "nb-1", "title": "Older", "updatedAt": 100, "pages": [] });
        let nb_newer = json!({ "id": "nb-2", "title": "Newer", "updatedAt": 200, "pages": [] });
        store.save_notebook(&nb_older).unwrap();
        store.save_notebook(&nb_newer).unwrap();

        let list = store.list_notebooks().unwrap();
        assert_eq!(list.len(), 2);
        assert_eq!(list[0]["id"], "nb-2");
        assert_eq!(list[1]["id"], "nb-1");

        store.delete_notebook("nb-1").unwrap();
        assert_eq!(store.list_notebooks().unwrap().len(), 1);

        let sample_pdf = b"%PDF-1.7 test";
        store.save_pdf_asset("asset-1", "notes.pdf", sample_pdf).unwrap();
        let fetched = store.get_pdf_asset("asset-1").unwrap().unwrap();
        assert_eq!(fetched.name, "notes.pdf");
        assert_eq!(decode_base64_payload(&fetched.data_base64).unwrap(), sample_pdf);

        // Legacy JSON fallback
        let legacy_path = dir.join("pdf-assets").join("legacy-1.json");
        fs::write(
            &legacy_path,
            serde_json::to_vec(&json!({
                "id": "legacy-1",
                "name": "old.pdf",
                "base64": encode_base64_payload(b"legacy-bytes")
            }))
            .unwrap(),
        )
        .unwrap();
        let legacy = store.get_pdf_asset("legacy-1").unwrap().unwrap();
        assert_eq!(legacy.name, "old.pdf");
        assert_eq!(
            decode_base64_payload(&legacy.data_base64).unwrap(),
            b"legacy-bytes"
        );

        store.set_meta("privateJournalVaultV1", json!({ "version": 1 })).unwrap();
        assert_eq!(store.get_meta("privateJournalVaultV1").unwrap()["version"], 1);

        let cfg = dir.join("storage-config.json");
        write_storage_config(&cfg, Some(&dir)).unwrap();
        assert_eq!(read_storage_config(&cfg).unwrap(), dir);

        store.flush_all(Duration::from_secs(2));
        let _ = fs::remove_dir_all(&dir);
    }
}
