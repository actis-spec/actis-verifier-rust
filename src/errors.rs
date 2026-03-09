//! Error types for ACTIS verifier.

use thiserror::Error;

#[derive(Error, Debug)]
pub enum VerifierError {
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),

    #[error("Zip error: {0}")]
    Zip(#[from] zip::result::ZipError),

    #[error("JSON error: {0}")]
    Json(#[from] serde_json::Error),

    #[error("Bundle error: {0}")]
    Bundle(String),

    #[error("Schema validation error: {0}")]
    Schema(String),

    #[error("Checksum error: {0}")]
    #[allow(dead_code)]
    Checksum(String),

    #[error("Missing required file in bundle: {0}")]
    MissingFile(String),

    #[error("Bundle security: {0}")]
    BundleSecurity(String),
}
