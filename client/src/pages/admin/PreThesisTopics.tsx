import { useState, useEffect, useMemo } from 'react';
import {
  Search,
  BookOpen,
  Pencil,
  Trash2,
  XCircle,
} from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import SortableTableHeader from '../../components/common/SortableTableHeader';
import TableHeader from '../../components/common/TableHeader';
import TablePagination from '../../components/common/TablePagination';
import Dropdown from '../../components/common/Dropdown';
import ConfirmModal from '../../components/common/ConfirmModal';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import LongTextArea from '../../components/common/LongTextArea';
import DomainSearchSelect from '../../components/instructor/DomainSearchSelect';
import { usePeriod } from '../../contexts/PeriodContext';
import {
  useAdminTopics,
  useAdminTopicStats,
  useAdminUpdateTopic,
  useAdminDeactivateTopic,
  useAdminDeleteTopic,
} from '../../hooks/useAdminTopics';
import { useInstructors } from '../../hooks/useInstructors';
import { useTableState } from '../../hooks/useTableState';
import type { PreThesisTopic } from '../../types';

const PAGE_LIMIT = 20;

function getTopicStatusBadge(status: string) {
  switch (status) {
    case 'ACTIVE':
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/10">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          Active
        </span>
      );
    case 'INACTIVE':
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium rounded-md bg-gray-50 text-gray-600 ring-1 ring-inset ring-gray-500/10">
          <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
          Inactive
        </span>
      );
    case 'FULL':
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium rounded-md bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/10">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
          Full
        </span>
      );
    default:
      return null;
  }
}

export default function PreThesisTopics() {
  const { currentPeriod } = usePeriod();
  const table = useTableState({ defaultSortBy: 'createdAt', defaultSortOrder: 'desc' });

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [instructorFilter, setInstructorFilter] = useState('');

  // Modals
  const [editingTopic, setEditingTopic] = useState<PreThesisTopic | null>(null);
  const [deactivatingTopic, setDeactivatingTopic] = useState<PreThesisTopic | null>(null);
  const [deletingTopic, setDeletingTopic] = useState<PreThesisTopic | null>(null);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 500);
    return () => clearTimeout(timer);
  }, [searchInput]);
  useEffect(() => { table.onPageChange(1); }, [search]);

  const { data: stats } = useAdminTopicStats(currentPeriod?.id);
  const { data: instructors } = useInstructors(currentPeriod?.id);
  const { data: topicsData, isLoading } = useAdminTopics({
    periodId: currentPeriod?.id,
    topicType: typeFilter || undefined,
    status: statusFilter || undefined,
    instructorId: instructorFilter || undefined,
    search: search || undefined,
    page: table.page,
    limit: PAGE_LIMIT,
    sortBy: table.sortBy,
    sortOrder: table.sortOrder,
  });

  const deactivateMutation = useAdminDeactivateTopic();
  const deleteMutation = useAdminDeleteTopic();

  const topics = topicsData?.data ?? [];
  const meta = topicsData?.meta;

  const statusOptions = useMemo(() => [
    { value: '', label: stats ? `All Statuses (${stats.total})` : 'All Statuses' },
    { value: 'ACTIVE', label: stats ? `Active (${stats.active})` : 'Active' },
    { value: 'INACTIVE', label: stats ? `Inactive (${stats.inactive})` : 'Inactive' },
    { value: 'FULL', label: stats ? `Full (${stats.full})` : 'Full' },
  ], [stats]);

  const typeOptions = useMemo(() => [
    { value: '', label: stats ? `All Types (${stats.total})` : 'All Types' },
    { value: 'THESIS', label: stats ? `Thesis (${stats.thesisType})` : 'Thesis' },
    { value: 'CAPSTONE', label: stats ? `Capstone (${stats.capstoneType})` : 'Capstone' },
  ], [stats]);

  const instructorOptions = useMemo(() => {
    const opts = [{ value: '', label: 'All Instructors' }];
    if (instructors) {
      instructors.forEach((inst) => {
        opts.push({ value: inst.id, label: inst.fullName });
      });
    }
    return opts;
  }, [instructors]);

  const hasFilters = statusFilter || typeFilter || instructorFilter || search;

  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setStatusFilter('');
    setTypeFilter('');
    setInstructorFilter('');
    table.onPageChange(1);
  };

  if (!currentPeriod) {
    return (
      <div className="space-y-4">
        <PageHeader title="Pre-Thesis Topics" />
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <BookOpen className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-sm text-gray-600">Select a period to view topics.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Pre-Thesis Topics" />

      {/* Filter bar */}
      <div className="bg-white rounded-lg shadow-sm px-4 py-3">
        {stats && (
          <div className="flex items-center gap-1.5 text-xs text-gray-500 pb-2 border-b border-gray-100 mb-2">
            <span className="tabular-nums font-medium text-gray-700">{stats.total}</span>
            <span>total</span>
            <span className="text-gray-300">&middot;</span>
            <span className="tabular-nums font-medium text-gray-700">{stats.active}</span>
            <span>active</span>
            <span className="text-gray-300">&middot;</span>
            <span className="tabular-nums font-medium text-gray-700">{stats.full}</span>
            <span>full</span>
          </div>
        )}
        <div className="flex items-center gap-3">
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title, code, instructor..."
              className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
            />
          </div>
          <Dropdown options={statusOptions} value={statusFilter} onChange={setStatusFilter} placeholder="Status" minWidth="160px" />
          <Dropdown options={typeOptions} value={typeFilter} onChange={setTypeFilter} placeholder="Type" minWidth="140px" />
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
                <SortableTableHeader label="Code" field="topicCode" currentSortBy={table.sortBy} currentSortOrder={table.sortOrder} onSort={table.onSort} />
                <SortableTableHeader label="Title" field="title" currentSortBy={table.sortBy} currentSortOrder={table.sortOrder} onSort={table.onSort} />
                <TableHeader>Instructor</TableHeader>
                <TableHeader>Type</TableHeader>
                <TableHeader>Status</TableHeader>
                <SortableTableHeader label="Slots" field="currentStudents" currentSortBy={table.sortBy} currentSortOrder={table.sortOrder} onSort={table.onSort} />
                <TableHeader>Applications</TableHeader>
                <TableHeader>Domains</TableHeader>
                <TableHeader className="w-24 sticky right-0 bg-gray-50 [box-shadow:-4px_0_6px_-4px_rgba(0,0,0,0.06)]" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={9} className="px-4 py-3">
                      <div className="h-5 bg-gray-200 animate-pulse rounded" />
                    </td>
                  </tr>
                ))
              ) : topics.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <div className="py-8 text-center">
                      <BookOpen className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
                      <p className="text-sm text-gray-600">No topics found.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                topics.map((topic) => (
                  <tr key={topic.id} className="group hover:bg-gray-50/50">
                    <td className="px-4 py-2 text-sm text-gray-600 font-mono whitespace-nowrap">{topic.topicCode}</td>
                    <td className="px-4 py-2 text-sm text-gray-900 font-medium max-w-xs truncate" title={topic.title}>
                      {topic.title}
                    </td>
                    <td className="px-4 py-2 text-sm text-gray-600 whitespace-nowrap">{topic.instructor?.fullName ?? '—'}</td>
                    <td className="px-4 py-2 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-md ring-1 ring-inset ${
                        topic.topicType === 'THESIS' ? 'bg-violet-50 text-violet-700 ring-violet-600/10' : 'bg-sky-50 text-sky-700 ring-sky-600/10'
                      }`}>
                        {topic.topicType === 'THESIS' ? 'Thesis' : 'Capstone'}
                      </span>
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap">{getTopicStatusBadge(topic.status)}</td>
                    <td className="px-4 py-2 text-sm text-gray-600 tabular-nums whitespace-nowrap">
                      {topic.currentStudents}/{topic.maxStudents}
                    </td>
                    <td className="px-4 py-2 text-sm text-gray-600 tabular-nums">{topic._count?.applications ?? 0}</td>
                    <td className="px-4 py-2">
                      <div className="flex flex-wrap gap-1">
                        {topic.domains && topic.domains.length > 0 ? (
                          topic.domains.slice(0, 2).map((d) => (
                            <span key={d.id} className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-gray-100 text-gray-600 whitespace-nowrap">
                              {d.name}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                        {topic.domains && topic.domains.length > 2 && (
                          <span className="text-[10px] text-gray-400" title={topic.domains.map((d) => d.name).join(', ')}>+{topic.domains.length - 2}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap sticky right-0 bg-white group-hover:bg-gray-50 [box-shadow:-4px_0_6px_-4px_rgba(0,0,0,0.06)]" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-0.5">
                        <button
                          onClick={() => setEditingTopic(topic)}
                          className="p-1.5 rounded-md text-gray-400 hover:text-[#7C2946] hover:bg-gray-100 transition-colors"
                          title="Edit topic"
                        >
                          <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                        {topic.status !== 'INACTIVE' && (
                          <button
                            onClick={() => setDeactivatingTopic(topic)}
                            className="p-1.5 rounded-md text-gray-400 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                            title="Deactivate topic"
                          >
                            <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </button>
                        )}
                        <button
                          onClick={() => setDeletingTopic(topic)}
                          className="p-1.5 rounded-md text-gray-400 hover:text-[#7C2946] hover:bg-[#7C2946]/5 transition-colors"
                          title="Delete topic"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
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

      {/* Deactivate confirmation */}
      <ConfirmModal
        isOpen={!!deactivatingTopic}
        onClose={() => setDeactivatingTopic(null)}
        onConfirm={async () => {
          if (deactivatingTopic) {
            await deactivateMutation.mutateAsync(deactivatingTopic.id);
            setDeactivatingTopic(null);
          }
        }}
        title="Deactivate Topic"
        message={`Are you sure you want to deactivate "${deactivatingTopic?.title}"? Students will no longer be able to apply. The instructor will be notified.`}
        variant="warning"
        isLoading={deactivateMutation.isPending}
      />

      {/* Delete confirmation */}
      <ConfirmModal
        isOpen={!!deletingTopic}
        onClose={() => setDeletingTopic(null)}
        onConfirm={async () => {
          if (deletingTopic) {
            await deleteMutation.mutateAsync(deletingTopic.id);
            setDeletingTopic(null);
          }
        }}
        title="Delete Topic"
        message={`Are you sure you want to delete "${deletingTopic?.title}"? This will also remove any pending or denied applications. Topics with accepted or verified applications cannot be deleted. The instructor will be notified.`}
        variant="danger"
        isLoading={deleteMutation.isPending}
      />

      {/* Edit modal */}
      {editingTopic && (
        <EditTopicModal
          isOpen={!!editingTopic}
          onClose={() => setEditingTopic(null)}
          topic={editingTopic}
        />
      )}
    </div>
  );
}

// ============ Edit Topic Modal ============

function EditTopicModal({
  isOpen,
  onClose,
  topic,
}: {
  isOpen: boolean;
  onClose: () => void;
  topic: PreThesisTopic;
}) {
  const updateMutation = useAdminUpdateTopic();
  const [form, setForm] = useState({
    title: topic.title,
    description: topic.description,
    maxStudents: topic.maxStudents,
    phase1Requirements: topic.phase1Requirements || '',
    phase2Requirements: topic.phase2Requirements || '',
    prerequisites: topic.prerequisites || '',
  });
  const [domains, setDomains] = useState<{ id: string; name: string }[]>(
    topic.domains || [],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateMutation.mutateAsync({
      id: topic.id,
      data: {
        title: form.title,
        description: form.description,
        maxStudents: form.maxStudents,
        phase1Requirements: form.phase1Requirements || undefined,
        phase2Requirements: form.phase2Requirements || undefined,
        prerequisites: form.prerequisites || undefined,
        domainIds: domains.map((d) => d.id),
      },
    });
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Topic" size="xl">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Topic info bar */}
        <div className="flex items-center gap-3 text-xs text-gray-400 pb-3 border-b border-gray-100">
          <span className="font-mono text-gray-600">{topic.topicCode}</span>
          <span className="text-gray-300">&middot;</span>
          <span>{topic.topicType === 'THESIS' ? 'Thesis' : 'Capstone'}</span>
          <span className="text-gray-300">&middot;</span>
          <span>{topic.instructor?.fullName ?? 'No instructor'}</span>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
            required
          />
        </div>

        <LongTextArea
          label="Description"
          value={form.description}
          onChange={(val) => setForm((prev) => ({ ...prev, description: val }))}
          placeholder="Topic description"
          minRows={3}
          maxRows={10}
          required
        />

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Max Students</label>
          <input
            type="number"
            value={form.maxStudents}
            onChange={(e) => setForm((prev) => ({ ...prev, maxStudents: parseInt(e.target.value) || 1 }))}
            min={topic.currentStudents || 1}
            className="w-32 px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
          />
          {topic.currentStudents > 0 && (
            <p className="text-xs text-gray-400 mt-0.5">Min: {topic.currentStudents} (current enrolled)</p>
          )}
        </div>

        <LongTextArea
          label="Phase 1 Requirements"
          value={form.phase1Requirements}
          onChange={(val) => setForm((prev) => ({ ...prev, phase1Requirements: val }))}
          placeholder="Phase 1 requirements"
          minRows={2}
          maxRows={8}
        />

        <LongTextArea
          label="Phase 2 Requirements"
          value={form.phase2Requirements}
          onChange={(val) => setForm((prev) => ({ ...prev, phase2Requirements: val }))}
          placeholder="Phase 2 requirements"
          minRows={2}
          maxRows={8}
        />

        <LongTextArea
          label="Prerequisites"
          value={form.prerequisites}
          onChange={(val) => setForm((prev) => ({ ...prev, prerequisites: val }))}
          placeholder="Prerequisites for students"
          minRows={2}
          maxRows={8}
        />

        {/* Research Domains */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Research Domains</label>
          <DomainSearchSelect
            selectedDomains={domains}
            onAdd={(domain) => setDomains((prev) => [...prev, domain])}
            onRemove={(id) => setDomains((prev) => prev.filter((d) => d.id !== id))}
          />
          <p className="mt-1 text-xs text-gray-500">
            Used for reviewer and committee member matching.
          </p>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" isLoading={updateMutation.isPending}>
            Save Changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}
