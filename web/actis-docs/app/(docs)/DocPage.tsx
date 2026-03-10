import { MdxContent } from "@/components/MdxContent";
import { TableOfContents } from "@/components/TableOfContents";
import { extractHeadings } from "@/lib/mdx";

interface DocPageProps {
  raw: string;
}

export async function DocPage({ raw }: DocPageProps) {
  const headings = extractHeadings(raw);

  return (
    <div className="flex max-w-4xl gap-10 px-4 pt-2 pb-6 sm:px-6 lg:px-8">
      <article className="min-w-0 max-w-[58ch] flex-1">
        <div className="max-w-none">
          <MdxContent source={raw} />
        </div>
      </article>
      <TableOfContents headings={headings} />
    </div>
  );
}
