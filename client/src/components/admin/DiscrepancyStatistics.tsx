import type { DiscrepancyStatistics as DiscrepancyStats, DiscrepancyType, DiscrepancyStatus } from '../../types/enrollment';

type FilterKey = 'total' | 'typeA' | 'typeB' | 'pending';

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
      key: 'pending',
      label: 'Pending',
      value: statistics.pending,
      labelColor: 'text-yellow-600',
      activeBg: 'bg-yellow-100',
      hoverBg: 'hover:bg-yellow-50/50',
      discrepancyType: undefined,
      status: 'PENDING',
    },
  ];

  return (
    <div className="grid grid-cols-4 gap-4">
      {cards.map((card) => {
        const isActive = activeFilter === card.key;
        return (
          <button
            key={card.key}
            onClick={() => onFilterChange?.(card.discrepancyType, card.status)}
            className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
              isActive ? card.activeBg : `bg-white ${card.hoverBg}`
            }`}
          >
            <div className="text-2xl font-semibold text-gray-900 tabular-nums">{card.value ?? 0}</div>
            <div className={`text-xs mt-1 ${card.labelColor}`}>{card.label}</div>
          </button>
        );
      })}
    </div>
  );
}
