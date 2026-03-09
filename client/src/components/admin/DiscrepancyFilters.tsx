import React from 'react';
import { Search, X } from 'lucide-react';
import type { DiscrepancyStatus, DiscrepancyType } from '../../types/enrollment';
import Dropdown from '../common/Dropdown';

interface DiscrepancyFiltersProps {
  status?: DiscrepancyStatus;
  discrepancyType?: DiscrepancyType;
  search?: string;
  onStatusChange: (status?: DiscrepancyStatus) => void;
  onDiscrepancyTypeChange: (type?: DiscrepancyType) => void;
  onSearchChange: (search: string) => void;
}

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'IGNORED', label: 'Ignored' },
];

const TYPE_OPTIONS = [
  { value: '', label: 'All Types' },
  { value: 'STUDENT_IN_EDUSOFT_NOT_TMS', label: 'In EDUSoft, Not TMS' },
  { value: 'STUDENT_IN_TMS_NOT_EDUSOFT', label: 'In TMS, Not EDUSoft' },
];

export default function DiscrepancyFilters({
  status,
  discrepancyType,
  search = '',
  onStatusChange,
  onDiscrepancyTypeChange,
  onSearchChange,
}: DiscrepancyFiltersProps) {
  const hasActiveFilters = !!(status || discrepancyType || search);

  const handleClearAll = () => {
    onStatusChange(undefined);
    onDiscrepancyTypeChange(undefined);
    onSearchChange('');
  };

  return (
    <div className="bg-white rounded-lg shadow-sm px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
          <input
            type="text"
            placeholder="Search by student ID or name..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
          />
        </div>

        {/* Status */}
        <Dropdown
          options={STATUS_OPTIONS}
          value={status ?? ''}
          onChange={(v) => onStatusChange((v as DiscrepancyStatus) || undefined)}
          placeholder="All Statuses"
          minWidth="140px"
        />

        {/* Discrepancy Type */}
        <Dropdown
          options={TYPE_OPTIONS}
          value={discrepancyType ?? ''}
          onChange={(v) => onDiscrepancyTypeChange((v as DiscrepancyType) || undefined)}
          placeholder="All Types"
          minWidth="180px"
        />

        {/* Clear all */}
        {hasActiveFilters && (
          <button
            onClick={handleClearAll}
            className="flex items-center space-x-1 text-xs text-gray-500 hover:text-[#7C2946] px-2 py-2 rounded-md hover:bg-gray-50 transition-colors"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Clear</span>
          </button>
        )}
      </div>
    </div>
  );
}
