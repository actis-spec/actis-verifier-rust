import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Login | pact_ console",
};

export default function LoginPage({
  searchParams,
}: {
  searchParams: { from?: string };
}) {
  const action = "/api/login";

  return (
    <div style={{ maxWidth: 360, margin: "4rem auto", padding: "1rem" }}>
      <h1 style={{ fontSize: "1.25rem" }}>pact_ console</h1>
      <p style={{ color: "var(--text-1)", fontSize: "0.875rem" }}>
        Enter your org token to continue.
      </p>
      <form
        method="POST"
        action={action}
        style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}
      >
        <label style={{ display: "block" }}>
          <span style={{ fontSize: "0.875rem" }}>Org token</span>
          <input
            type="password"
            name="org_token"
            autoComplete="off"
            required
            placeholder="Token"
            style={{
              display: "block",
              width: "100%",
              marginTop: "0.25rem",
              padding: "0.5rem",
              border: "1px solid var(--border-subtle)",
              borderRadius: 4,
            }}
          />
        </label>
        <button
          type="submit"
          style={{
            padding: "0.5rem 1rem",
            background: "var(--accent-blue)",
            color: "#fff",
            border: "none",
            borderRadius: 4,
            cursor: "pointer",
          }}
        >
          Sign in
        </button>
      </form>
    </div>
  );
}
