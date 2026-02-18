/**
 * Recent Packs list (max 5, localStorage). Click to reload from stored blob or show re-upload prompt.
 */

export interface RecentPackEntry {
  id: string;
  name: string;
  timestamp: number;
  blobBase64?: string;
}

const STORAGE_KEY = 'evidence-viewer-recent-packs';
const MAX_RECENT = 5;
const MAX_BLOB_BYTES = 1024 * 1024; // 1MB per pack for localStorage

export function getRecentPacks(): RecentPackEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecentPackEntry[];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

export function addToRecentPacks(
  name: string,
  blobBase64: string | null,
  existing: RecentPackEntry[]
): RecentPackEntry[] {
  const next: RecentPackEntry[] = [
    { id: crypto.randomUUID(), name, timestamp: Date.now(), blobBase64: blobBase64 ?? undefined },
    ...existing.filter((e) => e.name !== name),
  ].slice(0, MAX_RECENT);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Quota or disabled; drop blobs from oldest to fit
    const withoutBlobs = next.map((e) => ({ ...e, blobBase64: undefined }));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(withoutBlobs));
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
    return withoutBlobs;
  }
  return next;
}

function formatRecent(ms: number): string {
  const sec = Math.floor((Date.now() - ms) / 1000);
  if (sec < 60) return 'just now';
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
  return `${Math.floor(sec / 86400)}d ago`;
}

interface RecentPacksProps {
  recent: RecentPackEntry[];
  onSelect: (entry: RecentPackEntry) => void;
  isLoading?: boolean;
}

export default function RecentPacks({ recent, onSelect, isLoading }: RecentPacksProps) {
  if (recent.length === 0) return null;

  return (
    <div className="recent-packs" role="navigation" aria-label="Recent packs">
      <span className="recent-packs-label">Recent Packs</span>
      <ul className="recent-packs-list">
        {recent.map((entry) => (
          <li key={entry.id}>
            <button
              type="button"
              className="recent-packs-item"
              onClick={() => onSelect(entry)}
              disabled={isLoading}
              title={entry.blobBase64 ? 'Load this pack' : 'Pack not stored (too large). Load the file again.'}
            >
              <span className="recent-packs-name">{entry.name}</span>
              <span className="recent-packs-time">{formatRecent(entry.timestamp)}</span>
              {!entry.blobBase64 && <span className="recent-packs-hint" aria-hidden>↩ re-upload</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export { MAX_BLOB_BYTES };
