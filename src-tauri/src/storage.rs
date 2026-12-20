//! Tiny file-backed key-value store: one JSON file per key under `<data>/kv/`.

use std::path::{Path, PathBuf};

pub struct Kv {
    dir: PathBuf,
}

/// Keys are used as file names, so only a conservative character set is accepted.
pub fn valid_key(key: &str) -> bool {
    !key.is_empty()
        && key.len() <= 64
        && key.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_' || b == b'.')
        && !key.starts_with('.')
}

impl Kv {
    pub fn open(data_dir: &Path) -> std::io::Result<Self> {
        let dir = data_dir.join("kv");
        std::fs::create_dir_all(&dir)?;
        Ok(Self { dir })
    }

    fn path(&self, key: &str) -> Option<PathBuf> {
        valid_key(key).then(|| self.dir.join(format!("{key}.json")))
    }

    pub fn get(&self, key: &str) -> Option<String> {
        std::fs::read_to_string(self.path(key)?).ok()
    }

    pub fn set(&self, key: &str, json: &str) -> std::io::Result<()> {
        let path = self
            .path(key)
            .ok_or_else(|| std::io::Error::new(std::io::ErrorKind::InvalidInput, "bad key"))?;
        // write-then-rename so a crash never leaves a half-written file
        let tmp = path.with_extension("json.tmp");
        std::fs::write(&tmp, json)?;
        std::fs::rename(tmp, path)
    }
}

/// Persistent data lives in the OS app-data dir (%APPDATA%\toolbox on Windows), so the single
/// portable exe can be moved or replaced freely without losing settings.
///
/// Portable mode (USB sticks): if a `toolbox-data` folder or a file named `portable` sits next to
/// the exe, everything is kept in `toolbox-data` beside it instead.
pub fn data_dir() -> PathBuf {
    if let Some(dir) = std::env::current_exe().ok().and_then(|e| e.parent().map(|p| p.to_path_buf())) {
        if let Some(d) = portable_dir(&dir) {
            return d;
        }
    }
    dirs::data_dir().unwrap_or_else(std::env::temp_dir).join("toolbox")
}

fn portable_dir(exe_dir: &Path) -> Option<PathBuf> {
    let d = exe_dir.join("toolbox-data");
    (d.is_dir() || exe_dir.join("portable").is_file()).then_some(d)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn portable_marker() {
        let dir = std::env::temp_dir().join(format!("tb-portable-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        assert_eq!(portable_dir(&dir), None);
        std::fs::write(dir.join("portable"), "").unwrap();
        assert_eq!(portable_dir(&dir), Some(dir.join("toolbox-data")));
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn rejects_path_traversal() {
        assert!(valid_key("settings"));
        assert!(valid_key("notes.v1"));
        assert!(!valid_key("../secret"));
        assert!(!valid_key("a/b"));
        assert!(!valid_key(".hidden"));
        assert!(!valid_key(""));
        assert!(!valid_key(&"x".repeat(65)));
    }

    #[test]
    fn roundtrip() {
        let dir = std::env::temp_dir().join(format!("toolbox-test-{}", std::process::id()));
        let kv = Kv::open(&dir).unwrap();
        assert_eq!(kv.get("a"), None);
        kv.set("a", "{\"x\":1}").unwrap();
        assert_eq!(kv.get("a").as_deref(), Some("{\"x\":1}"));
        assert!(kv.set("../a", "1").is_err());
        let _ = std::fs::remove_dir_all(dir);
    }
}
