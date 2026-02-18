import { useCallback, useState } from 'react';

/** Canonical location for demo packs (repo-relative). Viewer does not ship or load from public/packs. */
export const CANONICAL_DEMO_PACKS_PATH = 'design_partner_bundle/demo/h5-golden';

interface DemoPackLoaderProps {
  onLoadPack: (file: File, verifyPath?: string) => void;
  isLoading: boolean;
  onError?: (message: string) => void;
}

/**
 * Demos tab: no embedded packs. Shows how to generate demos and the single source of truth path.
 * Users open or drag-drop packs from design_partner_bundle/demo/h5-golden/ (e.g. success/, policy_abort/).
 */
export default function DemoPackLoader({ onLoadPack: _onLoadPack, isLoading: _isLoading, onError }: DemoPackLoaderProps) {
  const [copied, setCopied] = useState(false);

  const copyPath = useCallback(() => {
    const path = CANONICAL_DEMO_PACKS_PATH;
    navigator.clipboard.writeText(path).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      },
      () => onError?.('Failed to copy path')
    );
  }, [onError]);

  return (
    <div className="demo-pack-loader">
      <p className="demo-pack-canonical-note">
        Demo packs are not bundled with the viewer. Use the canonical location only.
      </p>
      <div className="demo-pack-row">
        <span className="demo-label">Canonical location</span>
        <div className="demo-pack-canonical">
          <code className="demo-pack-path">{CANONICAL_DEMO_PACKS_PATH}</code>
          <button
            type="button"
            className="demo-pack-copy-btn"
            onClick={copyPath}
            title="Copy path to clipboard"
          >
            {copied ? 'Copied' : 'Copy path'}
          </button>
        </div>
      </div>
      <div className="demo-pack-row">
        <span className="demo-label">Generate demos</span>
        <div className="demo-pack-commands">
          <p>From repo root:</p>
          <pre className="demo-pack-pre">
            bash design_partner_bundle/setup_demo.sh
          </pre>
          <p>Or run each scenario under <code>design_partner_bundle/demo/h5-golden/</code> (e.g. <code>success/run.sh</code>, <code>policy_abort/run.sh</code>).</p>
        </div>
      </div>
      <p className="demo-pack-upload-note">
        Open a pack from the folder above in your file manager, or use the Upload tab to drag-drop a file.
      </p>
    </div>
  );
}
