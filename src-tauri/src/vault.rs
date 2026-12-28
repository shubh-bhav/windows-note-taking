use crate::storage::{decode_base64_payload, encode_base64_payload, unix_millis_now};
use aes_gcm::{
    aead::{rand_core::RngCore, Aead, KeyInit, OsRng},
    Aes256Gcm, Nonce,
};
use pbkdf2::pbkdf2_hmac;
use serde::{Deserialize, Serialize};
use sha2::Sha256;
use std::sync::Mutex;
use zeroize::Zeroizing;

pub const VAULT_KDF_NAME: &str = "PBKDF2-SHA256";
pub const VAULT_DEFAULT_ITERATIONS: u32 = 210_000;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EncryptedVaultRecord {
    pub version: u8,
    pub kdf: String,
    pub iterations: u32,
    pub salt_b64: String,
    pub iv_b64: String,
    pub ciphertext_b64: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hint: Option<String>,
    pub updated_at: u64,
}

#[derive(Default)]
pub struct VaultKeyStore {
    key: Mutex<Option<Zeroizing<[u8; 32]>>>,
}

impl VaultKeyStore {
    pub fn new() -> Self {
        Self {
            key: Mutex::new(None),
        }
    }

    pub fn set_key(&self, key: Zeroizing<[u8; 32]>) {
        let mut guard = self
            .key
            .lock()
            .unwrap_or_else(|poison| poison.into_inner());
        *guard = Some(key);
    }

    pub fn get_key(&self) -> Option<Zeroizing<[u8; 32]>> {
        let guard = self
            .key
            .lock()
            .unwrap_or_else(|poison| poison.into_inner());
        guard.clone()
    }

    pub fn clear(&self) {
        let mut guard = self
            .key
            .lock()
            .unwrap_or_else(|poison| poison.into_inner());
        *guard = None;
    }
}

pub fn generate_salt() -> [u8; 16] {
    let mut salt = [0_u8; 16];
    OsRng.fill_bytes(&mut salt);
    salt
}

pub fn derive_vault_key(password: &str, salt: &[u8], iterations: u32) -> Zeroizing<[u8; 32]> {
    let mut key = Zeroizing::new([0_u8; 32]);
    pbkdf2_hmac::<Sha256>(password.as_bytes(), salt, iterations.max(1_000), &mut *key);
    key
}

pub fn encrypt_vault_payload(
    key: &[u8; 32],
    plaintext_json: &str,
    salt_b64: &str,
    iterations: u32,
    hint: Option<&str>,
) -> Result<EncryptedVaultRecord, String> {
    let cipher =
        Aes256Gcm::new_from_slice(key).map_err(|_| "Invalid vault encryption key.".to_string())?;
    let mut iv = [0_u8; 12];
    OsRng.fill_bytes(&mut iv);
    let nonce = Nonce::from_slice(&iv);
    let ciphertext = cipher
        .encrypt(nonce, plaintext_json.as_bytes())
        .map_err(|_| "Unable to encrypt journal vault.".to_string())?;

    let trimmed_hint = hint
        .map(|h| h.trim())
        .filter(|h| !h.is_empty())
        .map(|h| h.to_string());

    Ok(EncryptedVaultRecord {
        version: 1,
        kdf: VAULT_KDF_NAME.to_string(),
        iterations,
        salt_b64: salt_b64.to_string(),
        iv_b64: encode_base64_payload(&iv),
        ciphertext_b64: encode_base64_payload(&ciphertext),
        hint: trimmed_hint,
        updated_at: unix_millis_now(),
    })
}

pub fn decrypt_vault_payload(
    key: &[u8; 32],
    record: &EncryptedVaultRecord,
) -> Result<String, String> {
    let iv = decode_base64_payload(&record.iv_b64)?;
    if iv.len() != 12 {
        return Err("Unable to read encrypted journal data.".to_string());
    }
    let ciphertext = decode_base64_payload(&record.ciphertext_b64)?;
    let cipher =
        Aes256Gcm::new_from_slice(key).map_err(|_| "Invalid vault encryption key.".to_string())?;
    let nonce = Nonce::from_slice(&iv);
    let plaintext = cipher
        .decrypt(nonce, ciphertext.as_slice())
        .map_err(|_| "Incorrect vault password. Please try again.".to_string())?;

    String::from_utf8(plaintext)
        .map_err(|_| "Unable to read encrypted journal data.".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decrypts_real_webcrypto_test_vector_byte_for_byte() {
        // Generated via WebCrypto PBKDF2-SHA256 (1000 iterations) + AES-256-GCM
        let record = EncryptedVaultRecord {
            version: 1,
            kdf: VAULT_KDF_NAME.to_string(),
            iterations: 1000,
            salt_b64: "AQIDBAUGBwgJCgsMDQ4PEA==".to_string(),
            iv_b64: "FRYXGBkaGxwdHh8g".to_string(),
            ciphertext_b64: "l8Fd+LJErBrLmGF2wNvXcN8xo7W2M9cijoSY459/28dT9D0kWtcO09p4EGI="
                .to_string(),
            hint: None,
            updated_at: 0,
        };
        let salt = decode_base64_payload(&record.salt_b64).unwrap();
        let key = derive_vault_key("lekhan-test-pw", &salt, record.iterations);
        let plaintext = decrypt_vault_payload(&key, &record).unwrap();
        assert_eq!(plaintext, r#"{"version":1,"notebooks":[]}"#);

        let wrong_key = derive_vault_key("wrong-pw", &salt, record.iterations);
        assert!(decrypt_vault_payload(&wrong_key, &record).is_err());
    }

    #[test]
    fn roundtrips_native_encryption_and_zeroizes_session_key() {
        let salt = generate_salt();
        let salt_b64 = encode_base64_payload(&salt);
        let key = derive_vault_key("my-diary-password", &salt, 1_000);
        let payload = r#"{"version":1,"defaultTemplate":"journal","notebooks":[]}"#;

        let record =
            encrypt_vault_payload(&key, payload, &salt_b64, 1_000, Some("  Blue cup  ")).unwrap();
        assert_eq!(record.hint.as_deref(), Some("Blue cup"));
        assert!(!record.ciphertext_b64.contains("notebooks"));

        let decrypted = decrypt_vault_payload(&key, &record).unwrap();
        assert_eq!(decrypted, payload);

        let store = VaultKeyStore::new();
        assert!(store.get_key().is_none());
        store.set_key(key);
        assert!(store.get_key().is_some());
        store.clear();
        assert!(store.get_key().is_none());
    }
}
