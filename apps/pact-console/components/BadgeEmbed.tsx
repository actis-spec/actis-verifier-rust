"use client";

import { useEffect, useRef } from "react";

export function BadgeEmbed({ bundleId }: { bundleId: string }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current || !bundleId) return;
    const isDev = process.env.NODE_ENV === "development";
    const apiBase = isDev ? "http://localhost:4005" : undefined;
    const consoleBase = isDev ? "http://localhost:3000" : undefined;

    const script = document.createElement("script");
    script.src = "/badge.js";
    script.setAttribute("data-bundle", bundleId);
    if (apiBase) script.setAttribute("data-api-base", apiBase);
    if (consoleBase) script.setAttribute("data-console-base", consoleBase);
    script.setAttribute("data-theme", "dark");
    script.setAttribute("data-size", "md");

    containerRef.current.appendChild(script);
    return () => {
      script.remove();
    };
  }, [bundleId]);

  return <div ref={containerRef} style={{ marginBottom: "0.5rem" }} />;
}
