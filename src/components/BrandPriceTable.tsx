import { FUEL_LABELS, formatPrice } from '@/lib/miteco';
import type { FuelType } from '@/lib/miteco';
import type { BrandPageStats } from '@/lib/brandPage';

const BRAND_TABLE_MAIN_FUELS: readonly FuelType[] = ['gasolina95', 'diesel'];
const BRAND_TABLE_HEADING_ID = 'brand-price-table-heading';

/** Gasolina 95 y diésel siempre; el resto de combustibles solo si la marca tiene muestras. */
function brandTableFuels(stats: BrandPageStats): FuelType[] {
  const others = (Object.keys(stats.mediaMarca) as FuelType[]).filter((fuel) => !BRAND_TABLE_MAIN_FUELS.includes(fuel));
  return [...BRAND_TABLE_MAIN_FUELS, ...others];
}

/** Tabla « Precio medio {Marca} vs media nacional ». */
export function BrandPriceTable({ stats }: { stats: BrandPageStats }) {
  return (
    <div className="space-y-3 min-w-0">
      <h2 id={BRAND_TABLE_HEADING_ID} className="text-lg md:text-xl font-extrabold text-[var(--text-main)]">
        Precio medio {stats.nombre} vs media nacional
      </h2>
      <div
        role="region"
        aria-labelledby={BRAND_TABLE_HEADING_ID}
        tabIndex={0}
        className="overflow-x-auto rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)]"
      >
        <table aria-labelledby={BRAND_TABLE_HEADING_ID} className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-[var(--text-muted)] border-b border-[var(--border-color)]">
              <th scope="col" className="p-3 font-bold">Combustible</th>
              <th scope="col" className="p-3 font-bold">{stats.nombre}</th>
              <th scope="col" className="p-3 font-bold">Media nacional</th>
            </tr>
          </thead>
          <tbody>
            {brandTableFuels(stats).map((fuel) => (
              <tr key={fuel} className="border-b border-[var(--border-subtle)] last:border-0">
                <th scope="row" className="p-3 font-normal text-left text-[var(--text-main)]">{FUEL_LABELS[fuel]}</th>
                <td className="p-3 font-mono font-bold text-[var(--orange-primary)]">{formatPrice(stats.mediaMarca[fuel])}</td>
                <td className="p-3 font-mono text-[var(--text-muted)]">{formatPrice(stats.mediaNacional[fuel])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
