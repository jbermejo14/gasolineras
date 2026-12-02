import type { Metadata } from 'next';
import { getHistoricoStaticParams, renderHistoricoAreaPage } from '@/components/HistoricoAreaPage';
import { InternalLink } from '@/components/InternalLink';
import { brandPagePath } from '@/lib/brandPage';
import { buildHistoricoMetadata } from '@/lib/historicoPageMeta';

export const dynamic = 'force-static';
export const dynamicParams = false;

interface PageProps {
  params: Promise<{ marca: string }>;
}

export function generateStaticParams() {
  return getHistoricoStaticParams('marca', 'marca');
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { marca } = await params;
  return buildHistoricoMetadata('marca', marca);
}

export default async function HistoricoMarcaPage({ params }: PageProps) {
  const { marca } = await params;
  return (
    <div className="space-y-6 min-w-0">
      {renderHistoricoAreaPage('marca', marca)}
      <InternalLink
        href={brandPagePath(marca)}
        className="inline-flex items-center min-h-10 text-sm font-bold text-[var(--orange-primary)] hover:underline"
      >
        Gasolineras de esta marca cerca de ti
      </InternalLink>
    </div>
  );
}
