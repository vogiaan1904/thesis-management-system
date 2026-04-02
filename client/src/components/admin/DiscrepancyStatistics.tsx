import type { DiscrepancyStatistics as DiscrepancyStats, DiscrepancyType, DiscrepancyStatus } from '../../types/enrollment';

type FilterKey = 'total' | 'typeA' | 'typeB' | 'resolved' | 'ignored';

interface DiscrepancyStatisticsProps {
  statistics: DiscrepancyStats;
  activeFilter?: FilterKey;
  onFilterChange?: (discrepancyType?: DiscrepancyType, status?: DiscrepancyStatus) => void;
}

export default function DiscrepancyStatistics({ statistics, activeFilter, onFilterChange }: DiscrepancyStatisticsProps) {
  const cards: {
    key: FilterKey;
    label: string;
    value: number;
    badgeColor: string;
    discrepancyType?: DiscrepancyType;
    status?: DiscrepancyStatus;
  }[] = [
    {
      key: 'total',
      label: 'Total',
      value: statistics.total,
      badgeColor: 'bg-gray-100 text-gray-700',
      discrepancyType: undefined,
      status: undefined,
    },
    {
      key: 'typeA',
      label: 'EDUSoft, Not TMS',
      value: statistics.typeA,
      badgeColor: 'bg-amber-100 text-amber-700',
      discrepancyType: 'STUDENT_IN_EDUSOFT_NOT_TMS',
      status: undefined,
    },
    {
      key: 'typeB',
      label: 'TMS, Not EDUSoft',
      value: statistics.typeB,
      badgeColor: 'bg-rose-100 text-rose-700',
      discrepancyType: 'STUDENT_IN_TMS_NOT_EDUSOFT',
      status: undefined,
    },
    {
      key: 'resolved',
      label: 'Resolved',
      value: statistics.resolved,
      badgeColor: 'bg-emerald-100 text-emerald-700',
      discrepancyType: undefined,
      status: 'RESOLVED',
    },
    {
      key: 'ignored',
      label: 'Ignored',
      value: statistics.ignored,
      badgeColor: 'bg-gray-100 text-gray-600',
      discrepancyType: undefined,
      status: 'IGNORED',
    },
  ];

  return (
    <div className="flex flex-wrap gap-3">
      {cards.map((card) => {
        const isActive = activeFilter === card.key;
        return (
          <button
            key={card.key}
            onClick={() => onFilterChange?.(card.discrepancyType, card.status)}
            className={`min-w-[10rem] rounded-lg shadow-sm p-4 text-left transition-all hover:shadow-md bg-white border-2 ${
              isActive ? 'border-[#7C2946]/30 shadow-md' : 'border-transparent hover:bg-gray-50'
            }`}
          >
            <span className={`inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap ${card.badgeColor}`}>{card.label}</span>
            <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{card.value ?? 0}</div>
          </button>
        );
      })}
    </div>
  );
}
