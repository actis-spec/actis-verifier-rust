import fs from "node:fs";
import path from "node:path";
import { MdxContent } from "@/components/MdxContent";
import { Tabs, TabPanel } from "./Tabs";

const CONTENT_DIR = path.join(process.cwd(), "content");
const NORMATIVE_DIR = path.join(CONTENT_DIR, "normative");

function readNormativeDoc(name: string): string {
  const fullPath = path.join(NORMATIVE_DIR, name);
  if (!fs.existsSync(fullPath)) return "";
  return fs.readFileSync(fullPath, "utf-8");
}

export default async function NormativeDocumentsPage() {
  const standard = readNormativeDoc("ACTIS_STANDARD_v1.md");
  const compatibility = readNormativeDoc("ACTIS_COMPATIBILITY.md");

  return (
    <>
      <div className="h-2 w-full bg-gradient-to-b from-[var(--surface-subtle)] to-transparent" />
      <div className="flex max-w-4xl gap-10 px-4 pt-4 pb-6 sm:px-6 lg:px-8">
        <article className="min-w-0 max-w-[65ch] flex-1">
          <div className="max-w-none">
            <h1 className="mb-6 mt-0 text-2xl font-semibold tracking-tight text-[var(--foreground)]">
              Normative documents
            </h1>
            <p className="mb-6 text-[15px] leading-[1.6] text-[var(--muted)]">
              Full text of ACTIS_STANDARD_v1.md and ACTIS_COMPATIBILITY.md. These are the canonical normative
              documents for ACTIS v1.
            </p>
            <Tabs defaultTab="standard">
              <TabPanel id="standard" label="ACTIS_STANDARD_v1.md">
                <MdxContent source={standard} />
              </TabPanel>
              <TabPanel id="compatibility" label="ACTIS_COMPATIBILITY.md">
                <MdxContent source={compatibility} />
              </TabPanel>
            </Tabs>
          </div>
        </article>
      </div>
    </>
  );
}
