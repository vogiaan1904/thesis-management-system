import React from 'react';
import { RefreshCw, FileText } from 'lucide-react';
import type { EnrollmentBatch } from '../../types/enrollment';
import { getCourseTypeBadge } from '../../utils/badges';
import Button from '../common/Button';

interface EnrollmentBatchTableProps {
  batches: EnrollmentBatch[];
  onReprocess: (batchId: string) => void;
  isReprocessing?: boolean;
}

/**
 * Enrollment Batch Table Component
 * Display list of enrollment batch uploads with reprocess action
 */
export default function EnrollmentBatchTable({
  batches,
  onReprocess,
  isReprocessing = false,
}: EnrollmentBatchTableProps) {
  const getStatusBadge = (status: EnrollmentBatch['status']) => {
    const statusConfig = {
      PENDING: { bg: 'bg-gray-100', text: 'text-gray-800', label: 'Pending' },
      PROCESSING: { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Processing' },
      COMPLETED: { bg: 'bg-green-100', text: 'text-green-800', label: 'Completed' },
      FAILED: { bg: 'bg-red-100', text: 'text-red-800', label: 'Failed' },
    };

    const config = statusConfig[status];
    return (
      <span className={`px-2 py-1 text-xs font-medium rounded ${config.bg} ${config.text}`}>
        {config.label}
      </span>
    );
  };

  if (batches.length === 0) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-8 text-center">
        <FileText className="h-12 w-12 text-gray-400 mx-auto mb-3" strokeWidth={1.5} />
        <p className="text-gray-600 text-sm">No enrollment batches uploaded yet.</p>
        <p className="text-gray-500 text-xs mt-1">
          Upload an Excel file to start tracking course enrollments.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Upload Date
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Course Type
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                File Name
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Total Students
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {batches.map((batch) => (
              <tr key={batch.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {new Date(batch.uploadedAt).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {getCourseTypeBadge(batch.courseType)}
                </td>
                <td className="px-6 py-4 text-sm text-gray-900">
                  <div className="flex items-center space-x-2">
                    <FileText className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
                    <span className="truncate max-w-xs" title={batch.fileName}>
                      {batch.fileName}
                    </span>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 tabular-nums">
                  {batch.totalRecords}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {getStatusBadge(batch.status)}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  {(batch.status === 'COMPLETED' || batch.status === 'FAILED') && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onReprocess(batch.id)}
                      disabled={isReprocessing}
                    >
                      <RefreshCw className="h-4 w-4 mr-1" strokeWidth={1.5} />
                      Reprocess
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
