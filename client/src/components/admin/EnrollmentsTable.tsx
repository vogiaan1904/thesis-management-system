import { useState } from 'react';
import { Users, ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import type { CourseEnrollment, EnrollmentPaginatedResponse } from '../../types/enrollment';
import UpdateCreditsModal from './UpdateCreditsModal';

interface EnrollmentsTableProps {
  data: EnrollmentPaginatedResponse<CourseEnrollment>;
  page: number;
  onPageChange: (page: number) => void;
}

export default function EnrollmentsTable({ data, page, onPageChange }: EnrollmentsTableProps) {
  const { data: enrollments, meta } = data;
  const [editingEnrollment, setEditingEnrollment] = useState<CourseEnrollment | null>(null);

  if (enrollments.length === 0 && page === 1) {
    return (
      <div className="bg-white rounded-lg shadow-sm p-8 text-center">
        <Users className="h-12 w-12 text-gray-400 mx-auto mb-3" strokeWidth={1.5} />
        <p className="text-gray-600 text-sm">No enrollment records found.</p>
        <p className="text-gray-500 text-xs mt-1">
          Upload an Excel file to view enrollment data.
        </p>
      </div>
    );
  }

  return (
    <>
    <div className="bg-white rounded-lg shadow-sm">
      <div className="px-6 py-4 border-b border-gray-100">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-gray-900">
            Current Enrollments ({meta.total})
          </h3>
          <p className="text-xs text-gray-500">From latest batch upload</p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Student ID
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Full Name
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Credits
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Uploaded At
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {enrollments.map((enrollment) => (
              <tr key={enrollment.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                  {enrollment.studentId}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {enrollment.studentName || '-'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  <div className="flex items-center gap-1.5">
                    {enrollment.credits !== null ? (
                      <span className="text-gray-600">{enrollment.credits}</span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-yellow-100 text-yellow-800">
                        No Credits
                      </span>
                    )}
                    <button
                      onClick={() => setEditingEnrollment(enrollment)}
                      className="text-gray-400 hover:text-[#7C2946] p-0.5 rounded transition-colors"
                      title="Update credits"
                    >
                      <Pencil className="h-3 w-3" strokeWidth={1.5} />
                    </button>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                  {enrollment.createdAt
                    ? new Date(enrollment.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })
                    : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {meta.totalPages > 1 && (
        <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between">
          <p className="text-sm text-gray-600">
            Showing{' '}
            <span className="font-medium text-gray-900">{(meta.page - 1) * meta.limit + 1}</span>
            {' '}to{' '}
            <span className="font-medium text-gray-900">{Math.min(meta.page * meta.limit, meta.total)}</span>
            {' '}of{' '}
            <span className="font-medium text-gray-900">{meta.total}</span>
            {' '}enrollments
          </p>
          <div className="flex items-center space-x-1">
            <button
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
              className="p-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="h-4 w-4 text-gray-600" strokeWidth={1.5} />
            </button>
            <div className="flex items-center space-x-1">
              {Array.from({ length: meta.totalPages }, (_, i) => i + 1)
                .filter((p) => p === 1 || p === meta.totalPages || Math.abs(p - page) <= 1)
                .map((p, idx, arr) => {
                  const prev = arr[idx - 1];
                  return (
                    <span key={p} className="flex items-center">
                      {prev && p - prev > 1 && <span className="px-1.5 text-gray-400 text-sm">...</span>}
                      <button
                        onClick={() => onPageChange(p)}
                        className={`min-w-[32px] px-2.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                          page === p
                            ? 'bg-[#7C2946] text-white'
                            : 'bg-white border border-gray-300 hover:bg-gray-50 text-gray-700'
                        }`}
                      >
                        {p}
                      </button>
                    </span>
                  );
                })}
            </div>
            <button
              onClick={() => onPageChange(page + 1)}
              disabled={page >= meta.totalPages}
              className="p-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight className="h-4 w-4 text-gray-600" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      )}
    </div>

    {editingEnrollment && (
      <UpdateCreditsModal
        enrollment={editingEnrollment}
        isOpen
        onClose={() => setEditingEnrollment(null)}
      />
    )}
    </>
  );
}
