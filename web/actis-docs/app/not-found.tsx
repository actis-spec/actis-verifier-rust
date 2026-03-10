import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--background)] px-4">
      <h1 className="text-2xl font-semibold text-[var(--foreground)]">404</h1>
      <p className="text-[var(--muted)]">This page could not be found.</p>
      <Link
        href="/"
        className="text-[var(--accent)] underline underline-offset-2 hover:opacity-90"
      >
        Back to Introduction
      </Link>
    </div>
  );
}
