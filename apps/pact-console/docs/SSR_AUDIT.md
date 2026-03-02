# SSR Audit Checklist

Use this checklist **before reusing any evidence-viewer (or other) components** in server-rendered code (e.g. report pages, bundle detail).

## ❌ Do not use in SSR components

| Check | Why |
|-------|-----|
| **No `"use client"`** | Client directive opts out of server rendering. |
| **No `useEffect`** | Runs only on client; breaks SSR / causes hydration mismatch. |
| **No `window` / `document`** | Not available on server. |
| **No `localStorage`** | Browser-only API. |
| **No DOM-only libs** | e.g. direct DOM manipulation, browser-only SDKs. |
| **No Zustand / Redux hooks** | Client state; not available during SSR. |
| **No direct file APIs** | `fs`, `readFile` etc. only in server code (e.g. Route Handlers), not in RSC. |
| **No chart libs** | Most chart libraries depend on canvas/DOM or client-only APIs. |

## ✅ If unsure

**Do not reuse** the component. **Copy minimal JSX** (or a small server-safe subset) instead of importing from evidence-viewer or other client-heavy packages.

## Where this applies in pact-console

- **ReportRenderer** (`@pact/report-ui`) – Used for report rendering; must stay server-safe (no `"use client"`, no browser APIs in the package).
- **Bundle detail / reports / share pages** – Server components that fetch and render `ReportRenderer`; no client-only imports.
- **Upload UI** – Client component (`UploadDropzone`) is explicitly `"use client"` and is the only place that may use hooks, `fetch` from browser, etc.
