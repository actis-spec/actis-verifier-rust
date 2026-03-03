# Workflow Conventions

Conventions to avoid confusion and ensure reproducible runs.

## 1. Never use global `pact-verifier` in docs

**Do not use:** `pact-verifier auditor-pack-verify --zip ...`

**Always use:** `node packages/verifier/dist/bin/pact-verifier.js ...`

Example:

```bash
node packages/verifier/dist/bin/pact-verifier.js auditor-pack-verify --zip design_partner_bundle/packs/auditor_pack_101.zip
```

**Why:** The global `pact-verifier` may point to a different version (npm-installed, another clone). Running via `node packages/verifier/dist/bin/pact-verifier.js` guarantees you use the verifier from this repo, built from the same source you verified against.

## 2. Run Evidence Viewer dev from the same repo you built/verified

When running `pnpm evidence-viewer:dev` or `pnpm --filter @pact/evidence-viewer dev`:

- **Run from the same repo root** where you ran `pnpm -C packages/verifier build` and `./design_partner_bundle/verify_all.sh`
- **Do not** run viewer dev from a different clone or directory

**Why:** Running from a different path can cause:
- Port conflicts (two Vite dev servers)
- Wrong-repo confusion (viewer serving packs from a different checkout)
- Stale or mismatched verifier output

**Correct workflow:**

```bash
cd /path/to/pact   # your single repo
pnpm install
pnpm -C packages/verifier build
./design_partner_bundle/verify_all.sh
pnpm evidence-viewer:dev
```

## 3. Running Pact Cloud and Console from separate worktrees

You can run the **Pact Cloud** service from one worktree and the **Pact Console** app from another. Each runs from its own repo root.

**Pact Cloud (pact-cloud-worktree):** Ensure `services/pact-cloud` exists (it is in the repo). If your worktree was created before `services/pact-cloud` was added, run `git pull` or merge from the branch that has it so the folder appears. Then:

```bash
cd /path/to/pact-cloud-worktree
./scripts/run-cloud-from-worktree.sh
```

Or run step by step (use `-C` so you don’t rely on `--filter`):

```bash
cd /path/to/pact-cloud-worktree
export PNPM_NO_INTERACTIVE=1
pnpm install
pnpm -C packages/prophet build
pnpm -C packages/verifier build
pnpm -C services/pact-cloud dev
```

If you prefer filter-based commands and your pnpm is stable:

```bash
cd /path/to/pact-cloud-worktree
PNPM_NO_INTERACTIVE=1 pnpm install
pnpm --filter @pact/prophet build
pnpm --filter @pact/verifier build
pnpm --filter @pact/pact-cloud dev
```

- Cloud API: `http://localhost:4005` (default).

**Pact Console (pact-console-worktree):**

```bash
cd /path/to/pact-console-worktree
pnpm install
# Ensure .env has PACT_API_BASE_URL=http://localhost:4005 (and optionally NEXT_PUBLIC_PACT_DEMO_BUNDLE_ID)
pnpm --filter @pact/pact-console dev
```

- Console: `http://localhost:3000` (default). It will call the cloud at `PACT_API_BASE_URL`.

**Why:** Lets you develop cloud and console in parallel without running the full monorepo in one place. Keep cloud running in one terminal and console in another; both worktrees can be different clones or worktrees of the same repo.
