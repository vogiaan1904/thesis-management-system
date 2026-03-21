import { ChevronLeft, ChevronRight } from 'lucide-react';

interface TablePaginationProps {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  onPageChange: (page: number) => void;
}

export default function TablePagination({ page, totalPages, total, limit, onPageChange }: TablePaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <div className="px-5 py-2.5 border-t border-gray-100 flex items-center justify-between">
      <p className="text-xs text-gray-400">
        Showing{' '}
        <span className="text-gray-600 font-medium">
          {(page - 1) * limit + 1}–{Math.min(page * limit, total)}
        </span>{' '}
        of <span className="text-gray-600 font-medium">{total}</span>
      </p>
      <div className="flex items-center space-x-1">
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft className="h-3.5 w-3.5 text-gray-500" strokeWidth={1.5} />
        </button>
        {Array.from({ length: totalPages }, (_, i) => i + 1)
          .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
          .map((p, idx, arr) => {
            const prev = arr[idx - 1];
            return (
              <span key={p} className="flex items-center">
                {prev && p - prev > 1 && (
                  <span className="px-1 text-gray-300 text-xs">...</span>
                )}
                <button
                  onClick={() => onPageChange(p)}
                  className={`min-w-[28px] px-2 py-1 rounded-md text-xs font-medium transition-colors ${
                    page === p
                      ? 'bg-[#7C2946] text-white'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {p}
                </button>
              </span>
            );
          })}
        <button
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronRight className="h-3.5 w-3.5 text-gray-500" strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
