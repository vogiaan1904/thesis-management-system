import { useState, useEffect, useMemo } from 'react';
import {
  Search,
  GraduationCap,
  FileText,
  ExternalLink,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import SortableTableHeader from '../../components/common/SortableTableHeader';
import TableHeader from '../../components/common/TableHeader';
import TablePagination from '../../components/common/TablePagination';
import Dropdown from '../../components/common/Dropdown';
import { usePeriod } from '../../contexts/PeriodContext';
import { useAdminPreTheses, useAdminPreThesisStats } from '../../hooks/useAdminPreThesis';
import { useInstructors } from '../../hooks/useInstructors';
import { useTableState } from '../../hooks/useTableState';
import { preThesisService } from '../../services/api';
import type { PreThesis, PreThesisSubmission } from '../../types';

const PAGE_LIMIT = 20;

export default function PreThesisManagement() {
  const { currentPeriod } = usePeriod();
  const table = useTableState({ defaultSortBy: 'createdAt', defaultSortOrder: 'desc' });

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [instructorFilter, setInstructorFilter] = useState('');

  // Expanded rows for submission details
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [submissionCache, setSubmissionCache] = useState<Record<string, PreThesisSubmission[]>>({});

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 500);
    return () => clearTimeout(timer);
  }, [searchInput]);
  useEffect(() => { table.onPageChange(1); }, [search]);

  const { data: stats } = useAdminPreThesisStats(currentPeriod?.id);
  const { data: instructors } = useInstructors(currentPeriod?.id);
  const { data: preThesesData, isLoading } = useAdminPreTheses({
    periodId: currentPeriod?.id,
    instructorId: instructorFilter || undefined,
    search: search || undefined,
    page: table.page,
    limit: PAGE_LIMIT,
    sortBy: table.sortBy,
    sortOrder: table.sortOrder,
  });

  const preTheses = preThesesData?.data ?? [];
  const meta = preThesesData?.meta;

  const instructorOptions = useMemo(() => {
    const opts = [{ value: '', label: 'All Instructors' }];
    if (instructors) {
      instructors.forEach((inst) => {
        opts.push({ value: inst.id, label: inst.fullName });
      });
    }
    return opts;
  }, [instructors]);

  const hasFilters = instructorFilter || search;

  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setInstructorFilter('');
    table.onPageChange(1);
  };

  const toggleExpand = async (pt: PreThesis) => {
    const next = new Set(expandedRows);
    if (next.has(pt.id)) {
      next.delete(pt.id);
    } else {
      next.add(pt.id);
      // Fetch submissions if not cached
      if (!submissionCache[pt.id]) {
        try {
          const subs = await preThesisService.getSubmissions(pt.id);
          setSubmissionCache((prev) => ({ ...prev, [pt.id]: subs }));
        } catch {
          // ignore fetch errors
        }
      }
    }
    setExpandedRows(next);
  };

  if (!currentPeriod) {
    return (
      <div className="space-y-4">
        <PageHeader title="Pre-Thesis Management" />
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <GraduationCap className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-sm text-gray-600">Select a period to view pre-theses.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Pre-Thesis Management" />

      {/* Filter bar */}
      <div className="bg-white rounded-lg shadow-sm px-4 py-3">
        {stats && (
          <div className="flex items-center gap-1.5 text-xs text-gray-500 pb-2 border-b border-gray-100 mb-2">
            <span className="tabular-nums font-medium text-gray-700">{stats.total}</span>
            <span>total</span>
            <span className="text-gray-300">&middot;</span>
            <span className="tabular-nums font-medium text-gray-700">{stats.withSubmissions}</span>
            <span>with submissions</span>
            <span className="text-gray-300">&middot;</span>
            <span className="tabular-nums font-medium text-gray-700">{stats.withoutSubmissions}</span>
            <span>no submissions yet</span>
          </div>
        )}
        <div className="flex items-center gap-3">
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search student, topic..."
              className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
            />
          </div>
          <Dropdown options={instructorOptions} value={instructorFilter} onChange={setInstructorFilter} placeholder="Instructor" minWidth="180px" />
          {hasFilters && (
            <button onClick={clearFilters} className="text-xs text-gray-500 hover:text-[#7C2946] font-medium transition-colors">
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-gray-50">
              <tr>
                <TableHeader className="w-10" />
                <TableHeader>Student ID</TableHeader>
                <TableHeader>Student Name</TableHeader>
                <TableHeader>Topic</TableHeader>
                <TableHeader>Instructor</TableHeader>
                <TableHeader>Submissions</TableHeader>
                <SortableTableHeader label="Created" field="createdAt" currentSortBy={table.sortBy} currentSortOrder={table.sortOrder} onSort={table.onSort} />
                <TableHeader>Application</TableHeader>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={8} className="px-4 py-3">
                      <div className="h-5 bg-gray-200 animate-pulse rounded" />
                    </td>
                  </tr>
                ))
              ) : preTheses.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <div className="py-8 text-center">
                      <GraduationCap className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
                      <p className="text-sm text-gray-600">No pre-theses found.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                preTheses.map((pt) => {
                  const isExpanded = expandedRows.has(pt.id);
                  const submissionCount = pt._count?.submissions ?? 0;
                  return (
                    <ExpandableRow
                      key={pt.id}
                      preThesis={pt}
                      isExpanded={isExpanded}
                      submissionCount={submissionCount}
                      submissions={submissionCache[pt.id]}
                      onToggle={() => toggleExpand(pt)}
                    />
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {meta && meta.totalPages > 1 && (
          <TablePagination
            page={table.page}
            totalPages={meta.totalPages}
            total={meta.total}
            limit={PAGE_LIMIT}
            onPageChange={table.onPageChange}
          />
        )}
      </div>
    </div>
  );
}

// ============ Expandable Row ============

function ExpandableRow({
  preThesis,
  isExpanded,
  submissionCount,
  submissions,
  onToggle,
}: {
  preThesis: PreThesis;
  isExpanded: boolean;
  submissionCount: number;
  submissions?: PreThesisSubmission[];
  onToggle: () => void;
}) {
  const appStatus = preThesis.application?.status;
  return (
    <>
      <tr className="hover:bg-gray-50/50 cursor-pointer" onClick={onToggle}>
        <td className="px-4 py-2">
          {submissionCount > 0 ? (
            isExpanded ? (
              <ChevronDown className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
            )
          ) : (
            <span className="w-3.5" />
          )}
        </td>
        <td className="px-4 py-2 text-sm text-gray-600 font-mono whitespace-nowrap">
          {preThesis.student?.userId ?? '—'}
        </td>
        <td className="px-4 py-2 text-sm text-gray-900 font-medium whitespace-nowrap">
          {preThesis.student?.fullName ?? '—'}
        </td>
        <td className="px-4 py-2 text-sm text-gray-700 max-w-xs truncate" title={preThesis.topic?.title}>
          {preThesis.topic?.title ?? '—'}
        </td>
        <td className="px-4 py-2 text-sm text-gray-600 whitespace-nowrap">
          {preThesis.topic?.instructor?.fullName ?? '—'}
        </td>
        <td className="px-4 py-2 text-sm tabular-nums whitespace-nowrap">
          {submissionCount > 0 ? (
            <span className="inline-flex items-center gap-1 text-gray-700">
              <FileText className="h-3 w-3 text-gray-400" strokeWidth={1.5} />
              {submissionCount}
            </span>
          ) : (
            <span className="text-gray-400">0</span>
          )}
        </td>
        <td className="px-4 py-2 text-sm text-gray-500 whitespace-nowrap">
          {new Date(preThesis.createdAt).toLocaleDateString()}
        </td>
        <td className="px-4 py-2 whitespace-nowrap">
          {appStatus === 'VERIFIED' ? (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/10">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Verified
            </span>
          ) : appStatus === 'ADMIN_REVOKED' ? (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium rounded-md bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/10">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
              Revoked
            </span>
          ) : (
            <span className="text-xs text-gray-400">{appStatus ?? '—'}</span>
          )}
        </td>
      </tr>
      {isExpanded && submissionCount > 0 && (
        <tr>
          <td colSpan={8} className="bg-gray-50/50 px-8 py-3">
            <SubmissionList submissions={submissions} />
          </td>
        </tr>
      )}
    </>
  );
}

// ============ Submission List ============

function SubmissionList({ submissions }: { submissions?: PreThesisSubmission[] }) {
  if (!submissions) {
    return (
      <div className="flex items-center gap-2 text-xs text-gray-400">
        <div className="h-3 w-3 border-2 border-gray-300 border-t-transparent rounded-full animate-spin" />
        Loading submissions...
      </div>
    );
  }

  if (submissions.length === 0) {
    return <p className="text-xs text-gray-400">No submissions.</p>;
  }

  return (
    <div className="space-y-1.5">
      <p className="text-[10px] font-medium text-gray-400 mb-1">
        Submissions ({submissions.length})
      </p>
      {submissions.map((sub) => (
        <div key={sub.id} className="flex items-center gap-3 text-xs">
          {sub.type === 'REPORT' ? (
            <>
              <FileText className="h-3.5 w-3.5 text-gray-400 flex-shrink-0" strokeWidth={1.5} />
              <span className="text-gray-700 font-medium">{sub.fileName ?? 'Report'}</span>
              {sub.fileSize && (
                <span className="text-gray-400">
                  ({(sub.fileSize / 1024 / 1024).toFixed(1)} MB)
                </span>
              )}
            </>
          ) : (
            <>
              <ExternalLink className="h-3.5 w-3.5 text-gray-400 flex-shrink-0" strokeWidth={1.5} />
              <a
                href={sub.repositoryUrl ?? '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#7C2946] hover:text-[#631d38] font-medium"
                onClick={(e) => e.stopPropagation()}
              >
                {sub.repositoryName ?? sub.repositoryUrl ?? 'Repository'}
              </a>
            </>
          )}
          <span className="text-gray-400 ml-auto">
            {new Date(sub.submittedAt).toLocaleDateString()}
          </span>
        </div>
      ))}
    </div>
  );
}
