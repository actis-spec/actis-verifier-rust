//! Derive actis_status and integrity_status from boolean results.

/// Canonical ACTIS conformance levels.
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ActisStatus {
    ActisCompatible,
    ActisPartial,
    ActisNoncompliant,
}

impl std::fmt::Display for ActisStatus {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            ActisStatus::ActisCompatible => write!(f, "ACTIS_COMPATIBLE"),
            ActisStatus::ActisPartial => write!(f, "ACTIS_PARTIAL"),
            ActisStatus::ActisNoncompliant => write!(f, "ACTIS_NONCOMPLIANT"),
        }
    }
}

/// Deprecated integrity status (mapped for backward compatibility).
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum IntegrityStatus {
    Valid,
    Indeterminate,
    Tampered,
}

impl std::fmt::Display for IntegrityStatus {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            IntegrityStatus::Valid => write!(f, "VALID"),
            IntegrityStatus::Indeterminate => write!(f, "INDETERMINATE"),
            IntegrityStatus::Tampered => write!(f, "TAMPERED"),
        }
    }
}

/// Input for status derivation.
pub struct StatusInput {
    pub schema_ok: bool,
    pub hash_chain_ok: bool,
    pub checksums_ok: bool,
    pub signatures_ok: bool,
}

/// Derive actis_status and integrity_status per ACTIS v1.0 rules.
/// - ACTIS_COMPATIBLE if schema_ok, hash_chain_ok, checksums_ok, signatures_ok all true.
/// - ACTIS_PARTIAL if schema_ok, hash_chain_ok, checksums_ok true and signatures_ok false.
/// - ACTIS_NONCOMPLIANT otherwise.
/// integrity_status: VALID = compatible; INDETERMINATE = partial; TAMPERED = noncompliant or tampering.
pub fn derive_status(input: StatusInput) -> (ActisStatus, IntegrityStatus) {
    let actis_status = if !input.schema_ok || !input.hash_chain_ok {
        ActisStatus::ActisNoncompliant
    } else if input.checksums_ok == false {
        ActisStatus::ActisNoncompliant
    } else if input.signatures_ok {
        ActisStatus::ActisCompatible
    } else {
        ActisStatus::ActisPartial
    };

    let integrity_status = match actis_status {
        ActisStatus::ActisCompatible => IntegrityStatus::Valid,
        ActisStatus::ActisPartial => IntegrityStatus::Indeterminate,
        ActisStatus::ActisNoncompliant => IntegrityStatus::Tampered,
    };

    (actis_status, integrity_status)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn status_compatible() {
        let (a, i) = derive_status(StatusInput {
            schema_ok: true,
            hash_chain_ok: true,
            checksums_ok: true,
            signatures_ok: true,
        });
        assert!(matches!(a, ActisStatus::ActisCompatible));
        assert!(matches!(i, IntegrityStatus::Valid));
    }

    #[test]
    fn status_partial() {
        let (a, i) = derive_status(StatusInput {
            schema_ok: true,
            hash_chain_ok: true,
            checksums_ok: true,
            signatures_ok: false,
        });
        assert!(matches!(a, ActisStatus::ActisPartial));
        assert!(matches!(i, IntegrityStatus::Indeterminate));
    }

    #[test]
    fn status_noncompliant_schema() {
        let (a, _) = derive_status(StatusInput {
            schema_ok: false,
            hash_chain_ok: true,
            checksums_ok: true,
            signatures_ok: true,
        });
        assert!(matches!(a, ActisStatus::ActisNoncompliant));
    }
}
