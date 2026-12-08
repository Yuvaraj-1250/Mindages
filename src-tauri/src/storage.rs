use chrono::Utc;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Component, Path, PathBuf};
use tempfile::NamedTempFile;
use thiserror::Error;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

pub const CURRENT_SCHEMA_VERSION: &str = "1.0.0";

#[derive(Debug, Error)]
pub enum StorageError {
    #[error("I/O error: {0}")]
    Io(#[from] std::io::Error),
    #[error("ZIP archive error: {0}")]
    Zip(#[from] zip::result::ZipError),
    #[error("JSON serialization error: {0}")]
    Json(#[from] serde_json::Error),
    #[error("Unsafe archive path detected (path traversal blocked): {0}")]
    UnsafePath(String),
    #[error("Invalid or corrupt .mpages package: {0}")]
    InvalidPackage(String),
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PackageManifest {
    pub schema_version: String,
    pub app_version: String,
    pub saved_at: String,
    pub project_id: String,
    pub page_count: usize,
}

/// Rejects absolute paths, Windows drive prefixes, or parent-directory (`..`) traversals.
pub fn validate_zip_entry_path(entry_name: &str) -> Result<(), StorageError> {
    let path = Path::new(entry_name);
    for comp in path.components() {
        match comp {
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err(StorageError::UnsafePath(entry_name.to_string()));
            }
            _ => {}
        }
    }
    Ok(())
}

/// Atomically writes a `.mpages` ZIP archive via a temp file in the target directory.
pub fn save_project_atomic(target_path: &Path, project: &Value) -> Result<(), StorageError> {
    let parent = target_path
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or_else(|| Path::new("."));
    fs::create_dir_all(parent)?;

    let project_id = project
        .get("id")
        .and_then(|v| v.as_str())
        .unwrap_or("unknown")
        .to_string();
    let pages = project
        .get("pages")
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default();

    let manifest = PackageManifest {
        schema_version: CURRENT_SCHEMA_VERSION.to_string(),
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        saved_at: Utc::now().to_rfc3339(),
        project_id,
        page_count: pages.len(),
    };

    let tmp = NamedTempFile::new_in(parent)?;
    {
        let mut zip = ZipWriter::new(tmp.reopen()?);
        let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

        zip.start_file("manifest.json", opts)?;
        zip.write_all(serde_json::to_string_pretty(&manifest)?.as_bytes())?;

        zip.start_file("project.json", opts)?;
        zip.write_all(serde_json::to_string_pretty(project)?.as_bytes())?;

        for page in &pages {
            if let Some(pid) = page.get("id").and_then(|v| v.as_str()) {
                let safe_name = format!("pages/{}.json", pid.replace(['/', '\\', '.'], "_"));
                validate_zip_entry_path(&safe_name)?;
                zip.start_file(safe_name, opts)?;
                zip.write_all(serde_json::to_string_pretty(page)?.as_bytes())?;
            }
        }
        zip.finish()?;
    }

    tmp.persist(target_path).map_err(|e| StorageError::Io(e.error))?;
    Ok(())
}

/// Validates every entry path inside a `.mpages` ZIP archive before reading `project.json`.
pub fn load_project_safe(source_path: &Path) -> Result<Value, StorageError> {
    let file = File::open(source_path)?;
    let mut archive = ZipArchive::new(file)?;

    for i in 0..archive.len() {
        let entry = archive.by_index(i)?;
        validate_zip_entry_path(entry.name())?;
    }

    let mut manifest_raw = String::new();
    archive
        .by_name("manifest.json")
        .map_err(|_| StorageError::InvalidPackage("missing manifest.json".into()))?
        .read_to_string(&mut manifest_raw)?;
    let _manifest: PackageManifest = serde_json::from_str(&manifest_raw)?;

    let mut project_raw = String::new();
    archive
        .by_name("project.json")
        .map_err(|_| StorageError::InvalidPackage("missing project.json".into()))?
        .read_to_string(&mut project_raw)?;
    let project: Value = serde_json::from_str(&project_raw)?;
    Ok(project)
}

pub fn write_autosave_snapshot(
    recovery_dir: &Path,
    project_id: &str,
    project: &Value,
) -> Result<PathBuf, StorageError> {
    fs::create_dir_all(recovery_dir)?;
    let safe_id = project_id.replace(['/', '\\', '.'], "_");
    let ts = Utc::now().format("%Y%m%dT%H%M%SZ");
    let snapshot_path = recovery_dir.join(format!("{}_{}.mpages", safe_id, ts));
    save_project_atomic(&snapshot_path, project)?;
    Ok(snapshot_path)
}
