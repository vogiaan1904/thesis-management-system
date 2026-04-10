import type { DiscrepancyStatistics as DiscrepancyStats } from '../../types/enrollment';

interface DiscrepancyStatisticsProps {
  statistics: DiscrepancyStats;
}

export default function DiscrepancyStatistics({ statistics }: DiscrepancyStatisticsProps) {
  const cards = [
    { key: 'total', label: 'Total', value: statistics.total, badgeColor: 'bg-gray-100 text-gray-700' },
    { key: 'typeA', label: 'EDUSoft, Not TMS', value: statistics.typeA, badgeColor: 'bg-amber-100 text-amber-700' },
    { key: 'typeB', label: 'TMS, Not EDUSoft', value: statistics.typeB, badgeColor: 'bg-rose-100 text-rose-700' },
    { key: 'resolved', label: 'Resolved', value: statistics.resolved, badgeColor: 'bg-emerald-100 text-emerald-700' },
    { key: 'ignored', label: 'Ignored', value: statistics.ignored, badgeColor: 'bg-gray-100 text-gray-600' },
  ];

  return (
    <div className="flex flex-wrap gap-3">
      {cards.map((card) => (
          <div
            key={card.key}
            className="min-w-[10rem] rounded-lg shadow-sm p-4 text-left bg-white border-2 border-transparent"
          >
            <span className={`inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap ${card.badgeColor}`}>{card.label}</span>
            <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{card.value ?? 0}</div>
          </div>
        ))}
    </div>
  );
}
