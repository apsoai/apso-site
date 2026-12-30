import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import { getAllContent, getContentBySlug, getContentSlugs } from "@/lib/content";
import { mdxComponents } from "@/components/content/mdx-components";
import { MdxLayout } from "@/components/content/mdx-layout";
import type { BlogFrontmatter } from "@/types/content";
import { JsonLd } from "@/components/seo/json-ld";
import { articleSchema, breadcrumbSchema } from "@/lib/schema";
import { SITE_URL } from "@/lib/constants";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return getContentSlugs("blog").map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getContentBySlug<BlogFrontmatter>("blog", slug);
  if (!post) return {};
  return {
    title: post.frontmatter.title,
    description: post.frontmatter.description,
    alternates: { canonical: `/blog/${slug}` },
  };
}

export default async function BlogPost({ params }: PageProps) {
  const { slug } = await params;
  const post = getContentBySlug<BlogFrontmatter>("blog", slug);
  if (!post) notFound();

  // Posts are sorted newest-first, so index + 1 is older (Previous) and index - 1 is newer (Next).
  const posts = getAllContent<BlogFrontmatter>("blog");
  const index = posts.findIndex((p) => p.slug === slug);
  const newer = index > 0 ? posts[index - 1] : undefined;
  const older = index >= 0 ? posts[index + 1] : undefined;
  const tag = post.frontmatter.tags?.[0];

  const { title, description, date, author } = post.frontmatter;

  return (
    <>
    <JsonLd
      data={[
        articleSchema({ title, description, url: `${SITE_URL}/blog/${slug}`, datePublished: date, author }),
        breadcrumbSchema([{ name: "Blog", url: "/blog" }, { name: title }]),
      ]}
    />
    <MdxLayout
      title={post.frontmatter.title}
      description={post.frontmatter.description}
      date={post.frontmatter.date}
      author={post.frontmatter.author}
      readingMinutes={Math.max(1, Math.ceil(post.content.split(/\s+/).length / 200))}
      breadcrumbs={[{ label: "Blog", href: "/blog" }, ...(tag ? [{ label: tag }] : [])]}
      previous={older ? { title: older.frontmatter.title, href: `/blog/${older.slug}` } : undefined}
      next={newer ? { title: newer.frontmatter.title, href: `/blog/${newer.slug}` } : undefined}
    >
      <MDXRemote
        source={post.content}
        components={mdxComponents}
        options={{ mdxOptions: { remarkPlugins: [remarkGfm] } }}
      />
    </MdxLayout>
    </>
  );
}
