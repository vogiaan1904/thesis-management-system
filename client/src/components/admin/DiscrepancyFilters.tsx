import React from 'react';
import { Filter } from 'lucide-react';
import type { DiscrepancyStatus, DiscrepancyType } from '../../types/enrollment';

interface DiscrepancyFiltersProps {
  status?: DiscrepancyStatus;
  discrepancyType?: DiscrepancyType;
  onStatusChange: (status?: DiscrepancyStatus) => void;
  onDiscrepancyTypeChange: (type?: DiscrepancyType) => void;
}

/**
 * Discrepancy Filters Component
 * Filter controls for verification discrepancies
 */
export default function DiscrepancyFilters({
  status,
  discrepancyType,
  onStatusChange,
  onDiscrepancyTypeChange,
}: DiscrepancyFiltersProps) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <div className="flex items-center space-x-2 mb-4">
        <Filter className="h-4 w-4 text-gray-500" strokeWidth={1.5} />
        <h3 className="text-sm font-medium text-gray-900">Filters</h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Status Filter */}
        <div>
          <label htmlFor="status-filter" className="block text-sm font-medium text-gray-700 mb-2">
            Status
          </label>
          <select
            id="status-filter"
            value={status || ''}
            onChange={(e) => onStatusChange(e.target.value as DiscrepancyStatus | undefined || undefined)}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-transparent"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="RESOLVED">Resolved</option>
            <option value="IGNORED">Ignored</option>
          </select>
        </div>

        {/* Discrepancy Type Filter */}
        <div>
          <label htmlFor="type-filter" className="block text-sm font-medium text-gray-700 mb-2">
            Discrepancy Type
          </label>
          <select
            id="type-filter"
            value={discrepancyType || ''}
            onChange={(e) => onDiscrepancyTypeChange(e.target.value as DiscrepancyType | undefined || undefined)}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-transparent"
          >
            <option value="">All Types</option>
            <option value="STUDENT_IN_EDUSOFT_NOT_TMS">In EDUSoft, Not in TMS</option>
            <option value="STUDENT_IN_TMS_NOT_EDUSOFT">In TMS, Not in EDUSoft</option>
          </select>
        </div>
      </div>

      {/* Active Filters Indicator */}
      {(status || discrepancyType) && (
        <div className="mt-4 pt-4 border-t border-gray-200">
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-600">
              {[status, discrepancyType].filter(Boolean).length} filter(s) active
            </span>
            <button
              onClick={() => {
                onStatusChange(undefined);
                onDiscrepancyTypeChange(undefined);
              }}
              className="text-xs text-[#7C2946] hover:underline"
            >
              Clear all
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
