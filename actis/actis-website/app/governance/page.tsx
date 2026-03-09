import { readFileSync } from "fs";
import path from "path";
import { DocLayout } from "@/components/DocLayout";
import { DocMarkdown } from "@/components/DocMarkdown";

export default function GovernancePage() {
  const contentPath = path.join(process.cwd(), "content", "governance.md");
  const source = readFileSync(contentPath, "utf-8");

  return (
    <DocLayout title="Governance">
      <DocMarkdown source={source} shiftHeadings />
    </DocLayout>
  );
}
