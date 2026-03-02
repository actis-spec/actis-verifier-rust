"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function UploadDropzone() {
  const [status, setStatus] = useState<"idle" | "uploading" | "error">("idle");
  const [message, setMessage] = useState<string>("");
  const router = useRouter();

  const handleFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith(".zip")) {
      setStatus("error");
      setMessage("Only .zip files are accepted.");
      return;
    }
    setStatus("uploading");
    setMessage("");
    const form = new FormData();
    form.append("bundle", file, file.name);
    form.append("disclosure_level", "internal");
    try {
      const res = await fetch("/api/adjudicate", {
        method: "POST",
        body: form,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus("error");
        setMessage(
          (data as { message?: string }).message ??
            (data as { error?: string }).error ??
            `Request failed (${res.status})`
        );
        return;
      }
      const bundleId = (data as { bundle_id?: string }).bundle_id;
      if (bundleId) {
        router.push(`/bundles/${bundleId}`);
        return;
      }
      setStatus("error");
      setMessage("Response missing bundle_id.");
    } catch (e) {
      setStatus("error");
      setMessage(e instanceof Error ? e.message : "Network error.");
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  };

  const onDragOver = (e: React.DragEvent) => e.preventDefault();

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) handleFile(f);
  };

  return (
    <div style={{ position: "relative" }}>
      <div
        onDrop={onDrop}
        onDragOver={onDragOver}
        style={{
          border: "2px dashed var(--border-subtle)",
          borderRadius: 8,
          padding: "2rem",
          background: "var(--card-bg)",
          position: "relative",
          minHeight: 120,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {status === "uploading" && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: 8,
              background: "var(--bg-1)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "1rem",
              zIndex: 10,
            }}
            role="status"
            aria-live="polite"
          >
            <div
              style={{
                width: 32,
                height: 32,
                border: "3px solid var(--border-subtle)",
                borderTopColor: "var(--accent-blue)",
                borderRadius: "50%",
                animation: "upload-spin 0.8s linear infinite",
              }}
            />
            <span style={{ color: "var(--text-0)", fontSize: "0.9375rem" }}>
              Uploading bundle…
            </span>
          </div>
        )}
        <label style={{ cursor: status === "uploading" ? "wait" : "pointer", color: "var(--accent-blue)", textAlign: "center" }}>
          <input
            type="file"
            accept=".zip"
            onChange={onInputChange}
            disabled={status === "uploading"}
            style={{ display: "none" }}
          />
          {status === "uploading" ? "Uploading…" : "Drop .zip here or click to select"}
        </label>
      </div>
      {status === "error" && message && (
        <p style={{ marginTop: "1rem", color: "#ef4444" }} role="alert">
          {message}
        </p>
      )}
    </div>
  );
}
