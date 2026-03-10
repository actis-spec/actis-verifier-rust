import { notFound } from "next/navigation";
import { getDocBySlug } from "@/lib/mdx";
import { DocPage } from "./DocPage";

export default async function IntroductionPage() {
  const doc = await getDocBySlug("introduction");
  if (!doc) notFound();
  return (
    <>
      <div className="h-2 w-full bg-gradient-to-b from-[var(--surface-subtle)] to-transparent" />
      <DocPage raw={doc.raw} />
    </>
  );
}
