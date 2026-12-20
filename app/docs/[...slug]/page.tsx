import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DocsLayout } from '@/components/docs/DocsLayout';
import { docsSectionIds, findNavItem, findNavGroup } from '@/lib/docs/navigation';
import { docsContentComponents } from '@/components/docs/content';

interface DocsSlugPageProps {
  params: Promise<{ slug: string[] }>;
}

export function generateStaticParams() {
  return docsSectionIds.map((id) => ({ slug: [id] }));
}

export async function generateMetadata({ params }: DocsSlugPageProps): Promise<Metadata> {
  const { slug } = await params;
  const sectionId = slug[slug.length - 1];
  const item = findNavItem(sectionId);

  if (!item) {
    return { title: 'Not Found | BettaPay Docs' };
  }

  const group = findNavGroup(sectionId);
  const title = `${item.title} | BettaPay API Docs`;
  const description = `BettaPay API documentation: ${item.title}${group ? ` in ${group.title}` : ''}.`;

  return {
    title,
    description,
    alternates: { canonical: `/docs/${sectionId}` },
  };
}

export default async function DocsSlugPage({ params }: DocsSlugPageProps) {
  const { slug } = await params;
  const sectionId = slug[slug.length - 1];

  // Unknown slug → clean 404
  if (!docsSectionIds.includes(sectionId)) {
    notFound();
  }

  const ContentComponent = docsContentComponents[sectionId];
  if (!ContentComponent) {
    notFound();
  }

  return (
    <DocsLayout>
      <ContentComponent />
    </DocsLayout>
  );
}
