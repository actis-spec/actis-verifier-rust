import { readFileSync } from "fs";
import path from "path";
import { DocLayout } from "@/components/DocLayout";
import { DocMarkdown } from "@/components/DocMarkdown";

export default function SpecPage() {
  const docsPath = path.join(process.cwd(), "..", "docs", "ACTIS_STANDARD_v1.md");
  const source = readFileSync(docsPath, "utf-8");

  return (
    <DocLayout
      title="ACTIS v1.0 Specification"
      subtitle={
        <>
          <p className="text-sm text-[#666] mb-6">Version 1.0 · Normative</p>
          <p className="text-sm text-[#1a1a1a] mb-8">
            <a
              target="_blank"
              rel="noopener noreferrer"
              className="underline mr-4"
              href="https://github.com/actis-spec/actis/raw/main/docs/ACTIS_STANDARD_v1.md"
            >
              View ACTIS_STANDARD_v1.md
            </a>
            <a
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
              href="https://github.com/actis-spec/actis/raw/main/docs/ACTIS_COMPATIBILITY.md"
            >
              View ACTIS_COMPATIBILITY.md
            </a>
          </p>
        </>
      }
    >
      <DocMarkdown source={source} shiftHeadings />
    </DocLayout>
  );
}
