export const DOC_SLUGS = [
  "introduction",
  "spec",
  "resources",
  "examples",
  "faq",
] as const;

export type DocSlug = (typeof DOC_SLUGS)[number];

export interface DocMeta {
  slug: DocSlug;
  title: string;
}

export const DOC_NAV: { slug: DocSlug; title: string }[] = [
  { slug: "introduction", title: "Introduction" },
  { slug: "spec", title: "Spec" },
  { slug: "resources", title: "Resources" },
  { slug: "examples", title: "Examples" },
  { slug: "faq", title: "FAQ" },
];
