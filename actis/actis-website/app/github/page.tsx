import Link from "next/link";

export default function GithubPage() {
  return (
    <div className="max-w-[65ch] mx-auto px-6 py-12">
      <h1 className="text-2xl font-semibold text-[#1a1a1a] mb-6 mt-0">
        GitHub
      </h1>
      <p className="text-[#1a1a1a] mb-6">
        <a
          href="https://github.com/actis-spec/actis"
          className="underline"
          target="_blank"
          rel="noopener noreferrer"
        >
          actis-spec/actis
        </a>{" "}
        is the canonical source repository for the ACTIS standard, schema, and
        test vectors.
      </p>
      <p>
        <Link
          href="https://github.com/actis-spec/actis"
          className="text-[#1a1a1a] underline hover:no-underline"
          target="_blank"
          rel="noopener noreferrer"
        >
          Open GitHub →
        </Link>
      </p>
    </div>
  );
}
