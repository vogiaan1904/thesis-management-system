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
    labelColor: string;
    activeBg: string;
    hoverBg: string;
    discrepancyType?: DiscrepancyType;
    status?: DiscrepancyStatus;
  }[] = [
    {
      key: 'total',
      label: 'Total',
      value: statistics.total,
      labelColor: 'text-gray-600',
      activeBg: 'bg-gray-200',
      hoverBg: 'hover:bg-gray-50',
      discrepancyType: undefined,
      status: undefined,
    },
    {
      key: 'typeA',
      label: 'In EDUSoft, Not TMS',
      value: statistics.typeA,
      labelColor: 'text-amber-600',
      activeBg: 'bg-amber-100',
      hoverBg: 'hover:bg-amber-50/50',
      discrepancyType: 'STUDENT_IN_EDUSOFT_NOT_TMS',
      status: undefined,
    },
    {
      key: 'typeB',
      label: 'In TMS, Not EDUSoft',
      value: statistics.typeB,
      labelColor: 'text-red-600',
      activeBg: 'bg-red-100',
      hoverBg: 'hover:bg-red-50/50',
      discrepancyType: 'STUDENT_IN_TMS_NOT_EDUSOFT',
      status: undefined,
    },
    {
      key: 'resolved',
      label: 'Resolved',
      value: statistics.resolved,
      labelColor: 'text-green-600',
      activeBg: 'bg-green-100',
      hoverBg: 'hover:bg-green-50/50',
      discrepancyType: undefined,
      status: 'RESOLVED',
    },
    {
      key: 'ignored',
      label: 'Ignored',
      value: statistics.ignored,
      labelColor: 'text-gray-500',
      activeBg: 'bg-gray-200',
      hoverBg: 'hover:bg-gray-50',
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
            className={`w-40 rounded-lg shadow-sm p-4 text-left transition-all hover:shadow-md ${
              isActive ? card.activeBg : `bg-white ${card.hoverBg}`
            }`}
          >
            <div className={`text-sm font-medium ${card.labelColor}`}>{card.label}</div>
            <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1">{card.value ?? 0}</div>
          </button>
        );
      })}
    </div>
  );
}
