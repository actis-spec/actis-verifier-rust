import { readFileSync } from "fs";
import path from "path";
import { DocLayout } from "@/components/DocLayout";
import { DocMarkdown } from "@/components/DocMarkdown";

export default function IpPage() {
  const contentPath = path.join(process.cwd(), "content", "ip.md");
  const source = readFileSync(contentPath, "utf-8");

  return (
    <DocLayout title="IP Commitment">
      <DocMarkdown source={source} shiftHeadings />
    </DocLayout>
  );
}
