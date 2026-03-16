import React from 'react';
import { FileText, ChevronLeft, ChevronRight } from 'lucide-react';
import type { EnrollmentBatch, EnrollmentPaginatedResponse } from '../../types/enrollment';

interface EnrollmentBatchTableProps {
  data: EnrollmentPaginatedResponse<EnrollmentBatch>;
  page: number;
  onPageChange: (page: number) => void;
}

/**
 * Enrollment Batch Table Component
 * Display list of enrollment batch uploads with pagination.
 * Body is capped at 5 rows and scrollable; header sticks to top.
 */
export default function EnrollmentBatchTable({
  data,
  page,
  onPageChange,
}: EnrollmentBatchTableProps) {
  const { data: batches, meta } = data;

  const getStatusBadge = (status: EnrollmentBatch['status']) => {
    const statusConfig = {
      PENDING: { bg: 'bg-gray-50', text: 'text-gray-600', dot: 'bg-gray-400', label: 'Pending' },
      PROCESSING: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500', label: 'Processing' },
      COMPLETED: { bg: 'bg-green-50', text: 'text-green-700', dot: 'bg-green-500', label: 'Completed' },
      FAILED: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500', label: 'Failed' },
    };

    const config = statusConfig[status];
    return (
      <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium rounded-md ${config.bg} ${config.text}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
        {config.label}
      </span>
    );
  };

  if (batches.length === 0 && page === 1) {
    return (
      <div className="py-6 text-center flex-1 flex flex-col items-center justify-center">
        <FileText className="h-10 w-10 text-gray-400 mx-auto mb-3" strokeWidth={1.5} />
        <p className="text-gray-600 text-sm">No batches uploaded yet.</p>
        <p className="text-gray-500 text-xs mt-1">
          Upload an Excel file to start tracking course enrollments.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden -mx-4 -mb-4 flex flex-col flex-1">
      {/* Scrollable table — max 5 rows visible */}
      <div className="overflow-auto" style={{ maxHeight: '265px' }}>
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="sticky top-0 z-10 bg-white">
            <tr className="border-b border-gray-100">
              <th className="px-4 py-2 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                Upload Date
              </th>
              <th className="px-4 py-2 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                File Name
              </th>
              <th className="px-4 py-2 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                Students
              </th>
              <th className="px-4 py-2 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-50">
            {batches.map((batch) => (
              <tr key={batch.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 tabular-nums">
                  {new Date(batch.uploadedAt).toLocaleString('en-GB', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                  })}
                </td>
                <td className="px-4 py-3 text-sm text-gray-900">
                  <div className="flex items-center space-x-2">
                    <FileText className="h-4 w-4 text-gray-400 flex-shrink-0" strokeWidth={1.5} />
                    <span className="truncate max-w-[180px]" title={batch.fileName}>
                      {batch.fileName}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 tabular-nums">
                  {batch.totalStudents}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  {getStatusBadge(batch.status)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {meta.totalPages > 1 && (
        <div className="px-4 py-3 border-t border-gray-200 flex items-center justify-between">
          <p className="text-xs text-gray-500">
            Showing {(meta.page - 1) * meta.limit + 1}–{Math.min(meta.page * meta.limit, meta.total)} of {meta.total}
          </p>
          <div className="flex items-center space-x-1">
            <button
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
              className="p-1.5 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <span className="text-xs text-gray-700 px-2">
              {meta.page} / {meta.totalPages}
            </span>
            <button
              onClick={() => onPageChange(page + 1)}
              disabled={page >= meta.totalPages}
              className="p-1.5 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
