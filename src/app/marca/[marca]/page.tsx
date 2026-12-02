import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AdSlot } from '@/components/AdSlot';
import { BrandPriceTable } from '@/components/BrandPriceTable';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { InteractiveGasFinder } from '@/components/InteractiveGasFinder';
import { InternalLink } from '@/components/InternalLink';
import { brandPageDataDate, brandPageKeys, brandPagePath, brandPageStats, isBrandKey } from '@/lib/brandPage';
import type { BrandPageStats } from '@/lib/brandPage';
import { getAreasByKind } from '@/lib/historico';
import { buildHistoricoPath } from '@/lib/historicoPageMeta';
import { getMitecoData } from '@/lib/mitecoSnapshot';
import type { MitecoSnapshot } from '@/lib/miteco';
import { buildBrandDescription, buildBrandTitle } from '@/lib/pageSeoText';
import { getBreadcrumbSchema } from '@/lib/seo';
import { absoluteUrl } from '@/lib/site';
import { buildSocialMetadata } from '@/lib/socialMetadata';

export const dynamicParams = false;

interface PageProps {
  params: Promise<{ marca: string }>;
}

/** Una página por clave de BRAND_CONFIG. */
export function generateStaticParams() {
  return brandPageKeys().map((marca) => ({ marca }));
}

/** Estadísticas de la marca, o null si la clave no existe: así la página da 404 en vez de 500. */
function loadBrandStats(marca: string, data: MitecoSnapshot): BrandPageStats | null {
  if (!isBrandKey(marca)) return null;
  return brandPageStats(marca, data.estaciones, data.statsNacionales);
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { marca } = await params;
  const stats = loadBrandStats(marca, await getMitecoData());
  if (!stats) return { title: 'Marca no encontrada', robots: { index: false, follow: false } };

  const title = buildBrandTitle(stats.nombre);
  const description = buildBrandDescription({
    name: stats.nombre,
    stations: stats.estaciones,
    avgG95: stats.mediaMarca.gasolina95 ?? null,
  });
  const path = brandPagePath(marca);
  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(path) },
    ...buildSocialMetadata({ title, description, path }),
  };
}

export default async function BrandPage({ params }: PageProps) {
  const { marca } = await params;
  const data = await getMitecoData();
  const stats = loadBrandStats(marca, data);
  if (!stats) notFound();

  const provinces = Array.from(data.provinciasMap.values())
    .map((p) => ({ slug: p.provinciaSlug, name: p.provincia }))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const hasHistory = getAreasByKind('marca').some((area) => area.slug === marca);
  const breadcrumbSchema = getBreadcrumbSchema([
    { name: 'Inicio', url: absoluteUrl('/') },
    { name: `Gasolineras ${stats.nombre}`, url: absoluteUrl(brandPagePath(marca)) },
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />

      <div className="space-y-6 md:space-y-8 min-w-0">
        <Breadcrumbs items={[{ label: `Gasolineras ${stats.nombre}` }]} />

        <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] p-4 md:p-8 shadow-md">
          <div className="max-w-3xl">
            <h1 className="text-xl md:text-4xl font-extrabold tracking-tight break-words text-[var(--text-main)]">
              Gasolineras <span className="text-[var(--orange-primary)]">{stats.nombre}</span> cerca de ti: precios hoy
            </h1>
            <p className="mt-3 text-sm md:text-base text-[var(--text-muted)] leading-relaxed">
              Hay <strong>{stats.estaciones.toLocaleString('es-ES')} gasolineras {stats.nombre}</strong>{' '}
              en los datos de MITECO. Datos del {brandPageDataDate(data.fechaMiteco)}. Usa el botón de ubicación del
              buscador para ver las más próximas a ti.
            </p>
            {hasHistory && (
              <InternalLink
                href={buildHistoricoPath('marca', marca)}
                className="mt-3 inline-flex items-center min-h-10 text-sm font-bold text-[var(--orange-primary)] hover:underline"
              >
                Evolución histórica del precio en {stats.nombre}
              </InternalLink>
            )}
          </div>
        </div>

        <BrandPriceTable stats={stats} />

        <InteractiveGasFinder provinces={provinces} statsNacionales={data.statsNacionales} marcaInicial={marca} />

        <AdSlot />

        <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] p-4 md:p-8 shadow-sm space-y-4">
          <h2 className="text-lg md:text-xl font-extrabold text-[var(--text-main)]">
            Provincias con más gasolineras {stats.nombre}
          </h2>
          <ul className="grid grid-cols-1 min-[400px]:grid-cols-2 md:grid-cols-3 gap-2.5">
            {stats.provinciasTop.map((province) => (
              <li key={province.slug}>
                <InternalLink
                  href={`/provincia/${province.slug}`}
                  className="min-h-12 p-2.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-color)] hover:border-[var(--orange-primary)] transition-all flex flex-col justify-center"
                >
                  <span className="text-xs font-bold text-[var(--text-main)]">{province.nombre}</span>
                  <span className="text-[11px] text-[var(--text-dim)] font-mono mt-1">
                    {province.estaciones} {province.estaciones === 1 ? 'estación' : 'estaciones'}
                  </span>
                </InternalLink>
              </li>
            ))}
          </ul>
        </div>

        <AdSlot />
      </div>
    </>
  );
}
