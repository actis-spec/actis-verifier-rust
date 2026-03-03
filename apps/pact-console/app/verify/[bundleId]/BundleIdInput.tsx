"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const BUNDLE_ID_REGEX = /^bundle_[a-f0-9]{64}$/i;

export function BundleIdInput() {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) {
      setError("Enter a bundle ID");
      return;
    }
    if (!BUNDLE_ID_REGEX.test(trimmed)) {
      setError("Bundle ID must be bundle_ followed by 64 hex characters");
      return;
    }
    setError(null);
    router.push(`/verify/${encodeURIComponent(trimmed)}`);
  }

  return (
    <form onSubmit={handleSubmit} style={{ marginTop: "1rem" }}>
      <label htmlFor="bundle-id-input" style={{ display: "block", fontSize: "0.875rem", marginBottom: "0.25rem" }}>
        Go to bundle
      </label>
      <input
        id="bundle-id-input"
        type="text"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setError(null);
        }}
        placeholder="bundle_..."
        style={{
          width: "100%",
          maxWidth: "28rem",
          padding: "0.5rem 0.75rem",
          fontFamily: "monospace",
          fontSize: "0.875rem",
          border: "1px solid var(--border, #e5e7eb)",
          borderRadius: "0.25rem",
        }}
        aria-invalid={error ? true : undefined}
      />
      {error && (
        <p style={{ fontSize: "0.8125rem", color: "var(--error, #dc2626)", marginTop: "0.25rem" }}>{error}</p>
      )}
      <button
        type="submit"
        style={{
          marginTop: "0.5rem",
          padding: "0.375rem 0.75rem",
          fontSize: "0.875rem",
          cursor: "pointer",
        }}
      >
        View verification
      </button>
    </form>
  );
}
