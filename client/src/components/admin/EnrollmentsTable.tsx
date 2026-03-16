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
      <div className="px-5 py-3 border-b border-gray-100">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900">
            Current Enrollments
            <span className="text-xs font-normal text-gray-400 ml-1.5">({meta.total})</span>
          </h3>
          <p className="text-xs text-gray-400">From latest batch upload</p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                Student ID
              </th>
              <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                Full Name
              </th>
              <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                Credits
              </th>
              <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                Uploaded At
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {enrollments.map((enrollment) => (
              <tr key={enrollment.id} className="hover:bg-gray-50/50 transition-colors">
                <td className="px-5 py-3 whitespace-nowrap text-sm font-medium text-gray-900">
                  {enrollment.studentId}
                </td>
                <td className="px-5 py-3 whitespace-nowrap text-sm text-gray-900">
                  {enrollment.studentName || '-'}
                </td>
                <td className="px-5 py-3 whitespace-nowrap text-sm">
                  <div className="flex items-center gap-1.5">
                    {enrollment.credits !== null ? (
                      <span className="text-gray-700 tabular-nums">{enrollment.credits}</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-yellow-50 text-yellow-700">
                        <span className="w-1.5 h-1.5 rounded-full bg-yellow-500" />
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
                <td className="px-5 py-3 whitespace-nowrap text-sm text-gray-500 tabular-nums">
                  {enrollment.createdAt
                    ? (() => { const d = new Date(enrollment.createdAt); return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`; })()
                    : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {meta.totalPages > 1 && (
        <div className="px-5 py-2.5 border-t border-gray-100 flex items-center justify-between">
          <p className="text-xs text-gray-400">
            Showing <span className="text-gray-600 font-medium">{(meta.page - 1) * meta.limit + 1}–{Math.min(meta.page * meta.limit, meta.total)}</span> of <span className="text-gray-600 font-medium">{meta.total}</span>
          </p>
          <div className="flex items-center space-x-1">
            <button
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
              className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5 text-gray-500" strokeWidth={1.5} />
            </button>
            {Array.from({ length: meta.totalPages }, (_, i) => i + 1)
              .filter((p) => p === 1 || p === meta.totalPages || Math.abs(p - page) <= 1)
              .map((p, idx, arr) => {
                const prev = arr[idx - 1];
                return (
                  <span key={p} className="flex items-center">
                    {prev && p - prev > 1 && <span className="px-1 text-gray-300 text-xs">...</span>}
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
              disabled={page >= meta.totalPages}
              className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight className="h-3.5 w-3.5 text-gray-500" strokeWidth={1.5} />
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
