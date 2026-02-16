import React from 'react';
import { AlertTriangle, Database, FileWarning, Clock } from 'lucide-react';
import type { DiscrepancyStatistics as DiscrepancyStats, DiscrepancyType, DiscrepancyStatus } from '../../types/enrollment';

type FilterKey = 'total' | 'typeA' | 'typeB' | 'pending';

interface DiscrepancyStatisticsProps {
  statistics: DiscrepancyStats;
  activeFilter?: FilterKey;
  onFilterChange?: (discrepancyType?: DiscrepancyType, status?: DiscrepancyStatus) => void;
}

/**
 * Discrepancy Statistics Component
 * Display clickable statistics cards for verification discrepancies
 */
export default function DiscrepancyStatistics({ statistics, activeFilter, onFilterChange }: DiscrepancyStatisticsProps) {
  const cards: {
    key: FilterKey;
    label: string;
    value: number;
    icon: typeof Database;
    color: string;
    bgColor: string;
    ringColor: string;
    hoverBgColor: string;
    discrepancyType?: DiscrepancyType;
    status?: DiscrepancyStatus;
  }[] = [
    {
      key: 'total',
      label: 'Total Discrepancies',
      value: statistics.total,
      icon: Database,
      color: 'text-gray-600',
      bgColor: 'bg-gray-50',
      ringColor: 'ring-gray-400',
      hoverBgColor: 'hover:bg-gray-50',
      discrepancyType: undefined,
      status: undefined,
    },
    {
      key: 'typeA',
      label: 'In EDUSoft, Not TMS',
      value: statistics.typeA,
      icon: FileWarning,
      color: 'text-amber-600',
      bgColor: 'bg-amber-50',
      ringColor: 'ring-amber-400',
      hoverBgColor: 'hover:bg-amber-50/50',
      discrepancyType: 'STUDENT_IN_EDUSOFT_NOT_TMS',
      status: undefined,
    },
    {
      key: 'typeB',
      label: 'In TMS, Not EDUSoft',
      value: statistics.typeB,
      icon: AlertTriangle,
      color: 'text-red-600',
      bgColor: 'bg-red-50',
      ringColor: 'ring-red-400',
      hoverBgColor: 'hover:bg-red-50/50',
      discrepancyType: 'STUDENT_IN_TMS_NOT_EDUSOFT',
      status: undefined,
    },
    {
      key: 'pending',
      label: 'Pending Resolution',
      value: statistics.pending,
      icon: Clock,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50',
      ringColor: 'ring-blue-400',
      hoverBgColor: 'hover:bg-blue-50/50',
      discrepancyType: undefined,
      status: 'PENDING',
    },
  ];

  const handleClick = (card: typeof cards[0]) => {
    if (onFilterChange) {
      onFilterChange(card.discrepancyType, card.status);
    }
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        const isActive = activeFilter === card.key;
        const isClickable = !!onFilterChange;

        return (
          <button
            key={card.key}
            onClick={() => handleClick(card)}
            disabled={!isClickable}
            className={`rounded-lg shadow-sm p-6 text-left transition-all ${
              isClickable ? 'cursor-pointer hover:shadow-md' : 'cursor-default'
            } ${
              isActive
                ? `${card.bgColor} ring-2 ${card.ringColor}`
                : `bg-white ${isClickable ? card.hoverBgColor : ''}`
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className={`p-2 rounded-lg ${card.bgColor}`}>
                <Icon className={`h-5 w-5 ${card.color}`} strokeWidth={1.5} />
              </div>
            </div>
            <div className="text-3xl font-semibold text-gray-900 tabular-nums mb-1">
              {card.value}
            </div>
            <div className={`text-sm font-medium ${card.color}`}>{card.label}</div>
          </button>
        );
      })}
    </div>
  );
}
