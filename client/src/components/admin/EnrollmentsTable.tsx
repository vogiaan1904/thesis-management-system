import { useState } from 'react';
import { Users, Pencil, Search, X } from 'lucide-react';
import type { CourseEnrollment, EnrollmentPaginatedResponse } from '../../types/enrollment';
import UpdateCreditsModal from './UpdateCreditsModal';
import SortableTableHeader from '../common/SortableTableHeader';
import SelectionCheckbox from '../common/SelectionCheckbox';
import TablePagination from '../common/TablePagination';

interface EnrollmentsTableProps {
  data: EnrollmentPaginatedResponse<CourseEnrollment>;
  page: number;
  onPageChange: (page: number) => void;
  search?: string;
  onSearchChange?: (value: string) => void;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  onSort?: (field: string, order: 'asc' | 'desc' | undefined) => void;
  selectedIds?: Set<string>;
  onToggleRow?: (id: string) => void;
  onTogglePage?: (ids: string[]) => void;
}

export default function EnrollmentsTable({
  data,
  page,
  onPageChange,
  search = '',
  onSearchChange,
  sortBy,
  sortOrder,
  onSort,
  selectedIds,
  onToggleRow,
  onTogglePage,
}: EnrollmentsTableProps) {
  const { data: enrollments, meta } = data;
  const [editingEnrollment, setEditingEnrollment] = useState<CourseEnrollment | null>(null);

  const hasSelection = !!selectedIds && !!onToggleRow && !!onTogglePage;
  const pageIds = enrollments.map((e) => e.id);
  const allPageSelected = hasSelection && pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const somePageSelected = hasSelection && pageIds.some((id) => selectedIds.has(id));

  if (enrollments.length === 0 && page === 1 && !search) {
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
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-gray-900 shrink-0">
            Current Enrollments
            <span className="text-xs font-normal text-gray-400 ml-1.5">({meta.total})</span>
          </h3>
          <div className="flex items-center gap-2">
            {onSearchChange && (
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search by ID or name..."
                  className="pl-8 pr-7 py-1.5 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] w-52"
                />
                {search && (
                  <button
                    onClick={() => onSearchChange('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <X className="h-3 w-3" strokeWidth={1.5} />
                  </button>
                )}
              </div>
            )}
            <p className="text-xs text-gray-400 shrink-0">From latest batch upload</p>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full">
          <thead>
            <tr className="border-b border-gray-100">
              {hasSelection && (
                <th className="px-5 py-2.5 w-8">
                  <SelectionCheckbox
                    checked={allPageSelected}
                    indeterminate={somePageSelected && !allPageSelected}
                    onChange={() => onTogglePage(pageIds)}
                  />
                </th>
              )}
              {onSort ? (
                <>
                  <SortableTableHeader label="Student ID" field="studentId" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={onSort} />
                  <SortableTableHeader label="Full Name" field="studentName" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={onSort} />
                  <SortableTableHeader label="Credits" field="credits" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={onSort} />
                  <SortableTableHeader label="Uploaded At" field="createdAt" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={onSort} />
                </>
              ) : (
                <>
                  <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Student ID</th>
                  <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Full Name</th>
                  <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Credits</th>
                  <th className="px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Uploaded At</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {enrollments.length === 0 ? (
              <tr>
                <td colSpan={hasSelection ? 5 : 4} className="px-5 py-8 text-center text-sm text-gray-500">
                  No students match &quot;{search}&quot;.
                </td>
              </tr>
            ) : enrollments.map((enrollment) => (
              <tr key={enrollment.id} className={`hover:bg-gray-50/50 transition-colors ${hasSelection && selectedIds.has(enrollment.id) ? 'bg-[#7C2946]/5' : ''}`}>
                {hasSelection && (
                  <td className="px-5 py-3 w-8">
                    <SelectionCheckbox
                      checked={selectedIds.has(enrollment.id)}
                      onChange={() => onToggleRow(enrollment.id)}
                    />
                  </td>
                )}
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

      <TablePagination
        page={page}
        totalPages={meta.totalPages}
        total={meta.total}
        limit={meta.limit}
        onPageChange={onPageChange}
      />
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
