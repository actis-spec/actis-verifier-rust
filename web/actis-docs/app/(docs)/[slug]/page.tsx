import { notFound } from "next/navigation";
import { getDocBySlug, DOC_SLUGS, type DocSlug } from "@/lib/mdx";
import { DocPage } from "../DocPage";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return DOC_SLUGS.filter((s) => s !== "introduction").map((slug) => ({ slug }));
}

export default async function SlugPage({ params }: PageProps) {
  const { slug } = await params;
  if (!DOC_SLUGS.includes(slug as DocSlug) || slug === "introduction") {
    notFound();
  }
  const doc = await getDocBySlug(slug as DocSlug);
  if (!doc) notFound();
  return (
    <>
      <div className="h-2 w-full bg-gradient-to-b from-[var(--surface-subtle)] to-transparent" />
      <DocPage raw={doc.raw} />
    </>
  );
}
