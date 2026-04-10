import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { thesisService, registrationFormService } from '../../services/api';
import { Thesis, ThesisStatus, RegistrationFormSignatureStatus } from '../../types';
import ThesisStatusBadge from '../../components/thesis/ThesisStatusBadge';
import SortableTableHeader from '../../components/common/SortableTableHeader';
import TableHeader from '../../components/common/TableHeader';
import TablePagination from '../../components/common/TablePagination';
import Dropdown from '../../components/common/Dropdown';
import PageHeader from '../../components/common/PageHeader';
import Button from '../../components/common/Button';
import { useTableState } from '../../hooks/useTableState';
import { GraduationCap, Plus, Search, X, CheckCircle, AlertCircle, Clock } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

type SignatureFilter = '' | 'needs-signature' | 'all-signed' | 'awaiting-student';

const PAGE_LIMIT = 10;

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'PHASE1_GRADING', label: 'Phase 1 Grading' },
  { value: 'ELIGIBLE_FOR_DEFENSE', label: 'Eligible for Defense' },
  { value: 'NOT_ELIGIBLE', label: 'Not Eligible' },
  { value: 'DEFENSE_SCHEDULED', label: 'Defense Scheduled' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'DROPPED', label: 'Dropped' },
];

const SIGNATURE_OPTIONS = [
  { value: '', label: 'All Signatures' },
  { value: 'needs-signature', label: 'Needs Signature' },
  { value: 'all-signed', label: 'All Signed' },
  { value: 'awaiting-student', label: 'Awaiting Student' },
];

export default function InstructorStudentTheses() {
  useAuth();
  const navigate = useNavigate();
  const { currentPeriod } = usePeriod();

  const [theses, setTheses] = useState<Thesis[]>([]);
  const [signatureStatuses, setSignatureStatuses] = useState<Record<string, RegistrationFormSignatureStatus>>({});
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ThesisStatus | ''>('');
  const [signatureFilter, setSignatureFilter] = useState<SignatureFilter>('');

  const table = useTableState({ defaultSortBy: 'studentName', defaultSortOrder: 'asc' });

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Reset page when filters change
  useEffect(() => {
    table.onPageChange(1);
  }, [search, statusFilter, signatureFilter]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const thesesData = await thesisService.getInstructorStudents(currentPeriod?.id);
      setTheses(thesesData);

      const statusPromises = thesesData.map(thesis =>
        registrationFormService.getSignatureStatus(thesis.id)
          .then(status => ({ thesisId: thesis.id, status }))
          .catch(() => ({ thesisId: thesis.id, status: null }))
      );

      const statuses = await Promise.all(statusPromises);
      const statusMap: Record<string, RegistrationFormSignatureStatus> = {};
      statuses.forEach(({ thesisId, status }) => {
        if (status) {
          statusMap[thesisId] = status;
        }
      });
      setSignatureStatuses(statusMap);
    } catch (error) {
      console.error('Failed to fetch student theses:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [currentPeriod?.id]);

  // Stats
  const stats = useMemo(() => ({
    total: theses.length,
    needsSignature: theses.filter(t => {
      const status = signatureStatuses[t.id];
      return status && !status.instructorSigned;
    }).length,
    inProgress: theses.filter(t => t.status === 'IN_PROGRESS').length,
    completed: theses.filter(t => t.status === 'COMPLETED').length,
  }), [theses, signatureStatuses]);

  // Filter
  const filteredTheses = useMemo(() => {
    let result = theses;

    // Search
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(t =>
        t.studentName.toLowerCase().includes(q) ||
        t.studentUserId.toLowerCase().includes(q) ||
        (t.thesisTitle || '').toLowerCase().includes(q)
      );
    }

    // Status filter
    if (statusFilter) {
      result = result.filter(t => t.status === statusFilter);
    }

    // Signature filter
    if (signatureFilter) {
      result = result.filter(t => {
        const sig = signatureStatuses[t.id];
        if (!sig) return false;
        switch (signatureFilter) {
          case 'needs-signature': return !sig.instructorSigned;
          case 'all-signed': return sig.allSigned;
          case 'awaiting-student': return sig.instructorSigned && !sig.allSigned;
          default: return true;
        }
      });
    }

    return result;
  }, [theses, search, statusFilter, signatureFilter, signatureStatuses]);

  // Sort
  const sortedTheses = useMemo(() => {
    if (!table.sortBy || !table.sortOrder) return filteredTheses;

    const sorted = [...filteredTheses];
    const dir = table.sortOrder === 'asc' ? 1 : -1;

    sorted.sort((a, b) => {
      let aVal: string | number = '';
      let bVal: string | number = '';

      switch (table.sortBy) {
        case 'studentName':
          aVal = a.studentName.toLowerCase();
          bVal = b.studentName.toLowerCase();
          break;
        case 'thesisTitle':
          aVal = (a.thesisTitle || '').toLowerCase();
          bVal = (b.thesisTitle || '').toLowerCase();
          break;
        case 'status':
          aVal = a.status;
          bVal = b.status;
          break;
        default:
          return 0;
      }

      if (aVal < bVal) return -1 * dir;
      if (aVal > bVal) return 1 * dir;
      return 0;
    });

    return sorted;
  }, [filteredTheses, table.sortBy, table.sortOrder]);

  // Pagination
  const totalPages = Math.ceil(sortedTheses.length / PAGE_LIMIT);
  const paginatedTheses = useMemo(() => {
    const start = (table.page - 1) * PAGE_LIMIT;
    return sortedTheses.slice(start, start + PAGE_LIMIT);
  }, [sortedTheses, table.page]);

  const hasFilters = searchInput || statusFilter || signatureFilter;

  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setStatusFilter('');
    setSignatureFilter('');
    table.resetAll();
  };

  const getDeadlineStatus = (deadline?: Date | string | null, hasSubmitted?: boolean) => {
    if (!deadline) return null;
    if (hasSubmitted) return 'submitted';
    const now = new Date();
    const deadlineDate = new Date(deadline);
    if (now > deadlineDate) return 'overdue';
    const daysLeft = Math.ceil((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (daysLeft <= 3) return 'urgent';
    return 'pending';
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Student Theses">
        <Button
          variant="primary"
          size="sm"
          onClick={() => navigate('/instructor/create-thesis')}
        >
          <Plus className="h-4 w-4 mr-1" strokeWidth={1.5} />
          Create Thesis
        </Button>
      </PageHeader>

      {/* Stat Cards */}
      <div className="flex flex-wrap gap-3">
        <div className="min-w-[10rem] rounded-lg shadow-sm p-4 text-left bg-white border-2 border-transparent">
          <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-gray-100 text-gray-700">Total Students</span>
          <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{stats.total}</div>
        </div>
        <div className="min-w-[10rem] rounded-lg shadow-sm p-4 text-left bg-white border-2 border-transparent">
          <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-amber-100 text-amber-700">Needs Signature</span>
          <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{stats.needsSignature}</div>
        </div>
        <div className="min-w-[10rem] rounded-lg shadow-sm p-4 text-left bg-white border-2 border-transparent">
          <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-sky-100 text-sky-700">In Progress</span>
          <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{stats.inProgress}</div>
        </div>
        <div className="min-w-[10rem] rounded-lg shadow-sm p-4 text-left bg-white border-2 border-transparent">
          <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-emerald-100 text-emerald-700">Completed</span>
          <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{stats.completed}</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-lg shadow-sm px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search by student name, ID, or thesis title..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
            />
          </div>
          <Dropdown
            options={STATUS_OPTIONS}
            value={statusFilter}
            onChange={(val) => setStatusFilter(val as ThesisStatus | '')}
            placeholder="All Statuses"
            minWidth="160px"
          />
          <Dropdown
            options={SIGNATURE_OPTIONS}
            value={signatureFilter}
            onChange={(val) => setSignatureFilter(val as SignatureFilter)}
            placeholder="All Signatures"
            minWidth="160px"
          />
          {hasFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center space-x-1 text-xs text-gray-500 hover:text-[#7C2946] px-2 py-2 rounded-md hover:bg-gray-50 transition-colors"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
        </div>
      ) : sortedTheses.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <GraduationCap className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-sm text-gray-600">
            {hasFilters
              ? 'No theses match your filters.'
              : 'No student theses found for this semester.'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-50">
                <tr>
                  <SortableTableHeader
                    label="Student"
                    field="studentName"
                    currentSortBy={table.sortBy}
                    currentSortOrder={table.sortOrder}
                    onSort={table.onSort}
                  />
                  <SortableTableHeader
                    label="Thesis title"
                    field="thesisTitle"
                    currentSortBy={table.sortBy}
                    currentSortOrder={table.sortOrder}
                    onSort={table.onSort}
                  />
                  <SortableTableHeader
                    label="Status"
                    field="status"
                    currentSortBy={table.sortBy}
                    currentSortOrder={table.sortOrder}
                    onSort={table.onSort}
                  />
                  <TableHeader>Signature</TableHeader>
                  <TableHeader>Submission</TableHeader>
                  <TableHeader className="w-20" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paginatedTheses.map((thesis) => {
                  const sigStatus = signatureStatuses[thesis.id];
                  const submissions = thesis.submissions || [];
                  const reportSubmissions = submissions.filter(s => s.type === 'REPORT');
                  const hasSubmissions = reportSubmissions.length > 0;
                  const deadlineStatus = getDeadlineStatus(currentPeriod?.submissionDeadline, hasSubmissions);

                  return (
                    <tr
                      key={thesis.id}
                      className="hover:bg-gray-50/50 cursor-pointer transition-colors"
                      onClick={() => navigate(`/instructor/thesis/${thesis.id}`)}
                    >
                      <td className="px-4 py-2">
                        <div className="text-sm font-medium text-gray-900 leading-tight">
                          {thesis.studentName}
                        </div>
                        <div className="text-xs text-gray-500 leading-tight">
                          {thesis.studentUserId}
                        </div>
                      </td>
                      <td className="px-4 py-2 max-w-[260px]">
                        <div className="text-sm text-gray-900 truncate" title={thesis.thesisTitle || 'Untitled'}>
                          {thesis.thesisTitle || thesis.registration?.topic?.title || 'Untitled'}
                        </div>
                      </td>
                      <td className="px-4 py-2">
                        <ThesisStatusBadge status={thesis.status} size="sm" />
                      </td>
                      <td className="px-4 py-2">
                        <SignatureCell sigStatus={sigStatus} />
                      </td>
                      <td className="px-4 py-2">
                        <SubmissionCell
                          deadlineStatus={deadlineStatus}
                          reportCount={reportSubmissions.length}
                          deadline={currentPeriod?.submissionDeadline}
                        />
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => navigate(`/instructor/thesis/${thesis.id}`)}
                          className="text-xs font-medium text-[#7C2946] hover:text-[#631d38] transition-colors"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <TablePagination
              page={table.page}
              totalPages={totalPages}
              total={sortedTheses.length}
              limit={PAGE_LIMIT}
              onPageChange={table.onPageChange}
            />
          )}
        </div>
      )}
    </div>
  );
}

function SignatureCell({ sigStatus }: { sigStatus?: RegistrationFormSignatureStatus }) {
  if (!sigStatus) {
    return <span className="text-sm text-gray-400">—</span>;
  }

  if (sigStatus.allSigned) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-green-700">
        <CheckCircle className="h-3 w-3" strokeWidth={1.5} />
        All signed
      </span>
    );
  }

  if (!sigStatus.instructorSigned) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-amber-700">
        <AlertCircle className="h-3 w-3" strokeWidth={1.5} />
        Needs signature
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 text-xs text-gray-500">
      <Clock className="h-3 w-3" strokeWidth={1.5} />
      Awaiting student
    </span>
  );
}

function SubmissionCell({
  deadlineStatus,
  reportCount,
  deadline,
}: {
  deadlineStatus: string | null;
  reportCount: number;
  deadline?: Date | string | null;
}) {
  if (reportCount > 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-green-700">
        <CheckCircle className="h-3 w-3" strokeWidth={1.5} />
        {reportCount} submitted
      </span>
    );
  }

  if (!deadline) {
    return <span className="text-xs text-gray-400">No deadline</span>;
  }

  const color =
    deadlineStatus === 'overdue' ? 'text-red-700' :
    deadlineStatus === 'urgent' ? 'text-amber-700' :
    'text-gray-500';

  const Icon = deadlineStatus === 'overdue' ? AlertCircle : Clock;

  return (
    <span className={`inline-flex items-center gap-1 text-xs ${color}`}>
      <Icon className="h-3 w-3" strokeWidth={1.5} />
      {formatDistanceToNow(new Date(deadline), { addSuffix: true })}
    </span>
  );
}
