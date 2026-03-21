import { X } from 'lucide-react';
import type { ReactNode } from 'react';

export interface BulkAction {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  variant?: 'default' | 'danger';
  isLoading?: boolean;
}

interface BulkActionsToolbarProps {
  selectedCount: number;
  totalCount: number;
  selectAllMatching: boolean;
  onSelectAll: () => void;
  onClearSelection: () => void;
  actions: BulkAction[];
}

export default function BulkActionsToolbar({
  selectedCount,
  totalCount,
  selectAllMatching,
  onSelectAll,
  onClearSelection,
  actions,
}: BulkActionsToolbarProps) {
  const effectiveCount = selectAllMatching ? totalCount : selectedCount;

  if (effectiveCount === 0) return null;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 animate-in slide-in-from-bottom-4 fade-in duration-200">
      <div className="bg-gray-900 text-white rounded-xl shadow-2xl px-4 py-2.5 flex items-center gap-3">
        <div className="flex items-center gap-2 text-sm">
          <span className="font-medium tabular-nums">{effectiveCount}</span>
          <span className="text-gray-400">selected</span>
        </div>

        {!selectAllMatching && effectiveCount < totalCount && (
          <>
            <span className="text-gray-600">|</span>
            <button
              onClick={onSelectAll}
              className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
            >
              Select all {totalCount}
            </button>
          </>
        )}

        <span className="text-gray-600">|</span>

        <div className="flex items-center gap-1.5">
          {actions.map((action) => (
            <button
              key={action.label}
              onClick={action.onClick}
              disabled={action.isLoading}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 ${
                action.variant === 'danger'
                  ? 'bg-red-600 hover:bg-red-700 text-white'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              {action.icon}
              {action.isLoading ? 'Processing...' : action.label}
            </button>
          ))}
        </div>

        <button
          onClick={onClearSelection}
          className="ml-1 p-1 rounded-md hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
          title="Clear selection"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
