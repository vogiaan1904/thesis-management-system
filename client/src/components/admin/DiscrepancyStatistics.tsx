import React from 'react';
import { AlertTriangle, Database, FileWarning, Clock } from 'lucide-react';
import type { DiscrepancyStatistics as DiscrepancyStats } from '../../types/enrollment';

interface DiscrepancyStatisticsProps {
  statistics: DiscrepancyStats;
}

/**
 * Discrepancy Statistics Component
 * Display statistics cards for verification discrepancies
 */
export default function DiscrepancyStatistics({ statistics }: DiscrepancyStatisticsProps) {
  const cards = [
    {
      label: 'Total Discrepancies',
      value: statistics.total,
      icon: Database,
      color: 'text-gray-600',
      bgColor: 'bg-gray-50',
    },
    {
      label: 'In EDUSoft, Not TMS',
      value: statistics.typeA,
      icon: FileWarning,
      color: 'text-amber-600',
      bgColor: 'bg-amber-50',
    },
    {
      label: 'In TMS, Not EDUSoft',
      value: statistics.typeB,
      icon: AlertTriangle,
      color: 'text-red-600',
      bgColor: 'bg-red-50',
    },
    {
      label: 'Pending Resolution',
      value: statistics.pending,
      icon: Clock,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-md transition-shadow"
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
          </div>
        );
      })}
    </div>
  );
}
