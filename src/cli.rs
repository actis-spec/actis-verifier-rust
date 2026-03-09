//! CLI: actis-verify --zip <bundle.zip> | --vectors <actis-repo-path>

use clap::{ArgGroup, Parser};

#[derive(Parser, Debug)]
#[clap(name = "actis-verify")]
#[clap(about = "Verify an ACTIS v1.0 bundle or run the official conformance corpus")]
#[clap(group = ArgGroup::new("mode").required(true).args(&["zip", "vectors"]))]
pub struct Args {
    /// Path to a single ACTIS bundle ZIP file (emits report JSON to stdout)
    #[clap(long, value_name = "BUNDLE.zip")]
    pub zip: Option<std::path::PathBuf>,

    /// Path to the ACTIS spec repo (run test-vectors corpus from test-vectors/expected_results.json)
    #[clap(long, value_name = "ACTIS_REPO")]
    pub vectors: Option<std::path::PathBuf>,
}
