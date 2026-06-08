import { useState, useCallback, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { usePeriod } from '../../contexts/PeriodContext';
import { useSetNavbarInfo } from '../../contexts/NavbarInfoContext';
import {
  useCourseEnrollmentBatches,
  useCourseEnrollments,
  useUploadCourseEnrollmentExcel,
  useBulkDeleteEnrollments,
  useBulkUpdateCredits,
} from '../../hooks/useCourseEnrollments';
import { useEnrollmentSocket, BatchCompleteEvent } from '../../hooks/useEnrollmentSocket';
import { useTableState } from '../../hooks/useTableState';
import type { CourseType } from '../../types/enrollment';
import toast from 'react-hot-toast';
import { Trash2, Pencil, Download, Search, X } from 'lucide-react';

import CourseTypeSelector from '../../components/common/CourseTypeSelector';
import Dropdown from '../../components/common/Dropdown';
import FileUploadZone from '../../components/admin/FileUploadZone';
import EnrollmentBatchTable from '../../components/admin/EnrollmentBatchTable';
import EnrollmentsTable from '../../components/admin/EnrollmentsTable';
import PageHeader from '../../components/common/PageHeader';
import ConfirmModal from '../../components/common/ConfirmModal';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import { exportFromServer } from '../../utils/export';

const BATCH_PAGE_LIMIT = 10;
const ENROLLMENT_PAGE_LIMIT = 20;

const CREDITS_FILTER_OPTIONS = [
  { value: 'all', label: 'All Credits' },
  { value: 'no_credits', label: 'No Credits' },
  { value: 'has_credits', label: 'Has Credits' },
];

export default function CourseEnrollments() {
  const { currentPeriod } = usePeriod();
  const queryClient = useQueryClient();

  useSetNavbarInfo('Course Enrollments', (
    <div className="space-y-4">
      <p>
        Upload Excel files exported from EDUSoft to track and verify student course enrollments. The system cross-references uploaded data with applications and thesis enrollments to determine verification status.
      </p>
      <div>
        <p className="text-xs font-semibold text-gray-900 mb-1.5">How it works</p>
        <ol className="list-decimal list-inside space-y-1 text-xs text-gray-500">
          <li>Export enrollment data from EDUSoft as Excel</li>
          <li>Upload it here under the correct course type tab</li>
          <li>System auto-verifies each student against batch credit requirements</li>
          <li>Discrepancies are flagged for manual review</li>
        </ol>
      </div>
      <div>
        <p className="text-xs font-semibold text-gray-900 mb-1.5">Course types</p>
        <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
          <li><span className="font-medium text-gray-700">Pre-Thesis</span> — verifies pre-thesis applications against course enrollment</li>
          <li><span className="font-medium text-gray-700">Thesis</span> — verifies thesis enrollments against course enrollment</li>
        </ul>
      </div>
      <div>
        <p className="text-xs font-semibold text-gray-900 mb-1.5">Verification statuses</p>
        <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
          <li><span className="font-medium text-gray-700">Verified</span> — student found in EDUSoft with sufficient credits</li>
          <li><span className="font-medium text-gray-700">Invalid Credits</span> — found but credits below the minimum threshold</li>
          <li><span className="font-medium text-gray-700">Not Enrolled</span> — student not found in EDUSoft data</li>
          <li><span className="font-medium text-gray-700">Pending Credit Update</span> — found but credits not yet available</li>
        </ul>
      </div>
      <div className="pt-2 border-t border-gray-100">
        <p className="text-xs font-semibold text-gray-400 mb-1">Note</p>
        <p className="text-xs text-gray-500">
          Re-uploading does not delete existing records (smart upsert). Manually-set credits are preserved unless the new file provides a value.
        </p>
      </div>
    </div>
  ));
  const [courseType, setCourseType] = useState<CourseType>('PRE_THESIS');
  const [batchPage, setBatchPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [creditsFilter, setCreditsFilter] = useState<'all' | 'no_credits' | 'has_credits'>('all');

  // Bulk action modals
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showBulkCreditsModal, setShowBulkCreditsModal] = useState(false);
  const [bulkCreditsValue, setBulkCreditsValue] = useState('');

  const table = useTableState({ defaultSortBy: 'studentId', defaultSortOrder: 'asc' });

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 500);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    table.onPageChange(1);
  }, [search, creditsFilter]);

  const handleBatchComplete = useCallback((data: BatchCompleteEvent) => {
    if (data.status === 'COMPLETED') {
      toast.success(
        `Verification completed! ${data.totalStudents} student${data.totalStudents !== 1 ? 's' : ''} processed.`,
        { duration: 5000 },
      );
    } else {
      toast.error('Verification failed. Please check the file and try again.', { duration: 5000 });
    }
    queryClient.invalidateQueries({ queryKey: ['enrollment-batches'] });
    queryClient.invalidateQueries({ queryKey: ['course-enrollments'] });
    queryClient.invalidateQueries({ queryKey: ['verification-discrepancies'] });
  }, [queryClient]);

  useEnrollmentSocket(handleBatchComplete);

  // Queries
  const { data: batchesData, isLoading: batchesLoading } = useCourseEnrollmentBatches(
    currentPeriod?.id,
    courseType,
    batchPage,
    BATCH_PAGE_LIMIT,
  );
  const { data: enrollmentsData, isLoading: enrollmentsLoading } = useCourseEnrollments(
    currentPeriod?.id,
    courseType,
    undefined,
    table.page,
    ENROLLMENT_PAGE_LIMIT,
    search || undefined,
    table.sortBy,
    table.sortOrder,
    creditsFilter,
  );

  // Mutations
  const uploadMutation = useUploadCourseEnrollmentExcel();
  const bulkDeleteMutation = useBulkDeleteEnrollments();
  const bulkUpdateCreditsMutation = useBulkUpdateCredits();

  const handleFileUpload = async (file: File) => {
    if (!currentPeriod?.id) return;
    await uploadMutation.mutateAsync({ periodId: currentPeriod.id, courseType, file });
  };

  const handleCourseTypeChange = (ct: CourseType) => {
    setCourseType(ct);
    setBatchPage(1);
    setSearchInput('');
    setSearch('');
    setCreditsFilter('all');
    table.resetAll();
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(table.selectedIds);
    await bulkDeleteMutation.mutateAsync(ids);
    table.clearSelection();
    setShowDeleteConfirm(false);
  };

  const handleBulkUpdateCredits = async () => {
    const credits = parseInt(bulkCreditsValue, 10);
    if (isNaN(credits) || credits < 0) {
      toast.error('Please enter a valid credit value.');
      return;
    }
    const ids = Array.from(table.selectedIds);
    await bulkUpdateCreditsMutation.mutateAsync({ ids, credits });
    table.clearSelection();
    setShowBulkCreditsModal(false);
    setBulkCreditsValue('');
  };

  const handleExport = async () => {
    try {
      await exportFromServer(
        '/course-enrollments/export',
        {
          periodId: currentPeriod?.id,
          courseType,
          search: search || undefined,
          creditsFilter: creditsFilter !== 'all' ? creditsFilter : undefined,
        },
        `course-enrollments-${courseType.toLowerCase()}.csv`,
      );
      toast.success('Export downloaded successfully.');
    } catch {
      toast.error('Failed to export enrollments.');
    }
  };



  return (
    <div className="space-y-4">
      <PageHeader title="Course Enrollments" />

      {/* Course Type Tabs + Upload + Batch History */}
      <div className="bg-white rounded-lg shadow-sm">
        {/* Tab bar */}
        <div className="px-4 pt-3">
          <CourseTypeSelector value={courseType} onChange={handleCourseTypeChange} />
        </div>

        {/* Content below tabs */}
        <div className="grid grid-cols-5 gap-4 p-4 items-stretch">
          {/* Upload Zone + Format Guide */}
          <div className="col-span-2 flex flex-col gap-3 min-w-0">
            <FileUploadZone
              onUpload={handleFileUpload}
              isUploading={uploadMutation.isPending}
              accept=".xlsx,.xls"
              maxSizeMB={10}
            />

            {/* Column format reference */}
            <div className="bg-white rounded-lg shadow-sm p-4">
              <p className="text-xs font-semibold text-gray-700 mb-2.5">Accepted column headers</p>
              <div className="space-y-3">
                {[
                  {
                    label: 'Student ID',
                    required: true,
                    aliases: ['Student ID', 'MSSV', 'Mã Số Sinh Viên'],
                  },
                  {
                    label: 'Full Name',
                    required: true,
                    aliases: ['Full Name', 'HoTen', 'Ho Ten', 'Họ và Tên', 'Họ Tên'],
                  },
                  {
                    label: 'Credits',
                    required: false,
                    aliases: ['Credits', 'Số Tín Chỉ', 'Tín Chỉ', 'SoTCTL', 'So TCTL', 'STCTL'],
                  },
                ].map(({ label, required, aliases }) => (
                  <div key={label}>
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="text-xs font-medium text-gray-700">{label}</span>
                      <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                        required ? 'bg-[#7C2946]/10 text-[#7C2946]' : 'bg-gray-100 text-gray-500'
                      }`}>
                        {required ? 'required' : 'optional'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {aliases.map((alias) => (
                        <code key={alias} className="text-[10px] bg-gray-100 text-gray-600 rounded px-1.5 py-0.5 font-mono">
                          {alias}
                        </code>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-gray-400 mt-3 pt-2 border-t border-gray-100">
                Sheet is auto-detected. Multi-group files are supported.
              </p>
            </div>
          </div>

          {/* Batch History */}
          <div className="col-span-3 flex flex-col">
            <div className="flex flex-col flex-1">
              <h2 className="text-sm font-medium text-gray-900 mb-3">Upload History</h2>
              {batchesLoading ? (
                <div className="animate-pulse space-y-3 py-2">
                  <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                  <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                  <div className="h-4 bg-gray-200 rounded w-5/6"></div>
                </div>
              ) : batchesData ? (
                <EnrollmentBatchTable
                  data={batchesData}
                  page={batchPage}
                  onPageChange={setBatchPage}
                />
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* Search & Action Bar */}
      <div className="bg-white rounded-lg shadow-sm px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search by ID or name..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
            />
          </div>
          <Dropdown
            options={CREDITS_FILTER_OPTIONS}
            value={creditsFilter}
            onChange={(val) => setCreditsFilter(val as 'all' | 'no_credits' | 'has_credits')}
            placeholder="All Credits"
            minWidth="140px"
          />
          <div className="flex items-center gap-2 ml-auto">
            <span className={`text-xs tabular-nums ${table.selectedIds.size > 0 ? 'text-gray-500' : 'text-gray-400'}`}>
              {table.selectedIds.size} selected
            </span>
            <button
              onClick={table.clearSelection}
              disabled={table.selectedIds.size === 0}
              className={`p-1 rounded-md transition-colors ${
                table.selectedIds.size > 0
                  ? 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
                  : 'text-gray-300 cursor-not-allowed'
              }`}
            >
              <X className="h-3 w-3" strokeWidth={1.5} />
            </button>
            <span className="text-gray-200">|</span>
            <button
              onClick={() => setShowBulkCreditsModal(true)}
              disabled={table.selectedIds.size === 0}
              className={`flex items-center gap-1 text-xs font-medium px-2 py-1.5 rounded-md transition-colors ${
                table.selectedIds.size > 0
                  ? 'text-gray-700 hover:text-[#7C2946] hover:bg-gray-50'
                  : 'text-gray-300 cursor-not-allowed'
              }`}
            >
              <Pencil className="h-3 w-3" strokeWidth={1.5} />
              Credits
            </button>
            <button
              onClick={() => setShowDeleteConfirm(true)}
              disabled={table.selectedIds.size === 0}
              className={`flex items-center gap-1 text-xs font-medium px-2 py-1.5 rounded-md transition-colors ${
                table.selectedIds.size > 0
                  ? 'text-gray-700 hover:text-[#7C2946] hover:bg-gray-50'
                  : 'text-gray-300 cursor-not-allowed'
              }`}
            >
              <Trash2 className="h-3 w-3" strokeWidth={1.5} />
              Delete
            </button>
            <span className="text-gray-200">|</span>
            <button
              onClick={handleExport}
              disabled={table.selectedIds.size === 0}
              className={`flex items-center gap-1.5 text-xs px-2 py-1.5 rounded-md transition-colors ${
                table.selectedIds.size > 0
                  ? 'text-gray-700 hover:text-[#7C2946] hover:bg-gray-50'
                  : 'text-gray-300 cursor-not-allowed'
              }`}
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Current Enrollments */}
      <div>
        {enrollmentsLoading ? (
          <div className="bg-white rounded-lg shadow-sm p-8">
            <div className="animate-pulse space-y-4">
              <div className="h-4 bg-gray-200 rounded w-3/4"></div>
              <div className="h-4 bg-gray-200 rounded w-1/2"></div>
              <div className="h-4 bg-gray-200 rounded w-5/6"></div>
            </div>
          </div>
        ) : enrollmentsData ? (
          <EnrollmentsTable
            data={enrollmentsData}
            page={table.page}
            onPageChange={table.onPageChange}
            sortBy={table.sortBy}
            sortOrder={table.sortOrder}
            onSort={table.onSort}
            selectedIds={table.selectedIds}
            onToggleRow={table.toggleRow}
            onTogglePage={table.togglePage}
          />
        ) : null}
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleBulkDelete}
        title="Delete Enrollments"
        message={`Are you sure you want to delete ${table.selectedIds.size} enrollment record(s)? This action cannot be undone.`}
        variant="danger"
        isLoading={bulkDeleteMutation.isPending}
      />

      {/* Bulk Credits Update Modal */}
      <Modal
        isOpen={showBulkCreditsModal}
        onClose={() => { setShowBulkCreditsModal(false); setBulkCreditsValue(''); }}
        title="Update Credits in Bulk"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Set credits for {table.selectedIds.size} selected enrollment(s). This will also re-trigger verification for linked records.
          </p>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Credits</label>
            <input
              type="number"
              min={0}
              value={bulkCreditsValue}
              onChange={(e) => setBulkCreditsValue(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
              placeholder="Enter credit value"
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => { setShowBulkCreditsModal(false); setBulkCreditsValue(''); }}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleBulkUpdateCredits}
              isLoading={bulkUpdateCreditsMutation.isPending}
              disabled={!bulkCreditsValue}
            >
              Update Credits
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
