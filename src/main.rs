//! ACTIS v1.0 independent verifier CLI.
//! Reads a bundle ZIP or runs the official corpus from an actis repo.

mod bundle;
mod canonicalize;
mod checksums;
mod cli;
mod conformance;
mod errors;
mod hashchain;
mod report;
mod schema;
mod signatures;
mod status;
mod verify;

use anyhow::Context;
use clap::Parser;
use cli::Args;
use std::path::Path;
use verify::verify_bundle;

fn run_zip(zip_path: &Path) -> anyhow::Result<()> {
    let report = verify_bundle(zip_path).context("Verification failed")?;
    let out = serde_json::to_string_pretty(&report).context("Serializing report")?;
    println!("{}", out);
    Ok(())
}

fn main() {
    let args = Args::parse();

    let exit_code = if let Some(zip_path) = &args.zip {
        if let Err(e) = run_zip(zip_path) {
            eprintln!("error: {}", e);
            1
        } else {
            0
        }
    } else if let Some(vectors_path) = &args.vectors {
        match conformance::run_corpus(vectors_path) {
            Ok((passed, total)) => {
                if passed == total && total > 0 {
                    0
                } else {
                    1
                }
            }
            Err(e) => {
                eprintln!("error: {}", e);
                1
            }
        }
    } else {
        eprintln!("error: one of --zip or --vectors is required (see --help)");
        1
    };

    std::process::exit(exit_code);
}
