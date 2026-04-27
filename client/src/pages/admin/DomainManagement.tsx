import { useState, useEffect, useMemo } from 'react';
import { Globe, Plus, Pencil, X, Search, Power, Layers, Loader2, Sparkles } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import SortableTableHeader from '../../components/common/SortableTableHeader';
import TableHeader from '../../components/common/TableHeader';
import SelectionCheckbox from '../../components/common/SelectionCheckbox';
import TablePagination from '../../components/common/TablePagination';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import Dropdown from '../../components/common/Dropdown';
import ConfirmModal from '../../components/common/ConfirmModal';
import { useTableState } from '../../hooks/useTableState';
import { useDomains, useCreateDomain, useUpdateDomain, useRemoveDomain } from '../../hooks/useDomains';
import {
  useDomainGroups,
  useDomainGroup,
  useCreateDomainGroup,
  useUpdateDomainGroup,
  useDeleteDomainGroup,
} from '../../hooks/useDomainGroups';
import type { Domain, DomainGroup } from '../../types';

type Tab = 'domains' | 'groups';

// ============ Domains Tab ============

function DomainsTab() {
  const table = useTableState({ defaultSortBy: 'name', defaultSortOrder: 'asc' });
  const createDomain = useCreateDomain();
  const updateDomain = useUpdateDomain();
  const removeDomain = useRemoveDomain();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | 'active' | 'inactive'>('');
  const [confirmDeactivateId, setConfirmDeactivateId] = useState<string | null>(null);
  const [showBulkDeactivateModal, setShowBulkDeactivateModal] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      table.onPageChange(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    table.clearSelection();
  }, [search, statusFilter]);

  const { data: response, isLoading } = useDomains({
    includeInactive: true,
    search: search || undefined,
    status: statusFilter || undefined,
    page: table.page,
    limit: 10,
    sortBy: table.sortBy,
    sortOrder: table.sortOrder,
  });

  const domains = response?.data ?? [];
  const meta = response?.meta;

  const { data: allResponse } = useDomains({ includeInactive: true, limit: 1 });
  const { data: activeResponse } = useDomains({ status: 'active', limit: 1 });
  const { data: inactiveResponse } = useDomains({ status: 'inactive', limit: 1 });

  const stats = useMemo(() => ({
    total: allResponse?.meta?.total ?? 0,
    active: activeResponse?.meta?.total ?? 0,
    inactive: inactiveResponse?.meta?.total ?? 0,
  }), [allResponse, activeResponse, inactiveResponse]);

  const statusOptions = useMemo(() => [
    { value: '', label: `All (${stats.total})` },
    { value: 'active', label: `Active (${stats.active})` },
    { value: 'inactive', label: `Inactive (${stats.inactive})` },
  ], [stats]);

  const hasFilters = searchInput || statusFilter;

  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setStatusFilter('');
    table.clearSelection();
    table.onPageChange(1);
  };

  const pageIds = domains.map((d) => d.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => table.selectedIds.has(id));
  const somePageSelected = pageIds.some((id) => table.selectedIds.has(id));
  const selectedActiveDomains = domains.filter(
    (d) => table.selectedIds.has(d.id) && d.isActive
  );

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setIsModalOpen(true);
  };

  const openEdit = (domain: Domain) => {
    setEditingId(domain.id);
    setName(domain.name);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId) {
      await updateDomain.mutateAsync({ id: editingId, data: { name } });
    } else {
      await createDomain.mutateAsync({ name });
    }
    setIsModalOpen(false);
  };

  const handleDeactivate = async (id: string) => {
    await removeDomain.mutateAsync(id);
    setConfirmDeactivateId(null);
  };

  const handleBulkDeactivate = async () => {
    const ids = selectedActiveDomains.map((d) => d.id);
    for (const id of ids) {
      await removeDomain.mutateAsync(id);
    }
    table.clearSelection();
    setShowBulkDeactivateModal(false);
  };

  const handleReactivate = async (id: string) => {
    await updateDomain.mutateAsync({ id, data: { isActive: true } });
  };

  return (
    <>
      {/* Filter Bar */}
      <div className="bg-white rounded-lg shadow-sm px-4 py-3 space-y-2">
        <div className="flex items-center gap-3">
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search domains..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
            />
          </div>
          <Dropdown
            options={statusOptions}
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val as '' | 'active' | 'inactive');
              table.onPageChange(1);
            }}
            placeholder="All"
            minWidth="160px"
          />
          {hasFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center space-x-1 text-xs text-gray-500 hover:text-[#7C2946] px-2 py-1.5 rounded-md hover:bg-gray-50 transition-colors"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Clear</span>
            </button>
          )}
          <div className="ml-auto">
            <Button variant="primary" onClick={openCreate} size="sm">
              <Plus className="h-3.5 w-3.5 mr-1" strokeWidth={1.5} />
              Add Domain
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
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
            onClick={() => setShowBulkDeactivateModal(true)}
            disabled={selectedActiveDomains.length === 0 || removeDomain.isPending}
            className={`flex items-center gap-1 text-xs font-medium px-2 py-1.5 rounded-md transition-colors ${
              selectedActiveDomains.length > 0
                ? 'text-gray-700 hover:text-[#7C2946] hover:bg-gray-50'
                : 'text-gray-300 cursor-not-allowed'
            }`}
          >
            <Power className="h-3 w-3" strokeWidth={1.5} />
            Deactivate ({selectedActiveDomains.length})
          </button>
        </div>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
        </div>
      ) : domains.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <Globe className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-sm text-gray-600">
            {hasFilters ? 'No domains match your filters.' : 'No domains created yet.'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-50">
                <tr>
                  <TableHeader className="w-10">
                    <SelectionCheckbox
                      checked={allPageSelected}
                      indeterminate={somePageSelected && !allPageSelected}
                      onChange={() => table.togglePage(pageIds)}
                    />
                  </TableHeader>
                  <SortableTableHeader
                    label="Name"
                    field="name"
                    currentSortBy={table.sortBy}
                    currentSortOrder={table.sortOrder}
                    onSort={table.onSort}
                  />
                  <TableHeader>Instructors</TableHeader>
                  <SortableTableHeader
                    label="Status"
                    field="isActive"
                    currentSortBy={table.sortBy}
                    currentSortOrder={table.sortOrder}
                    onSort={table.onSort}
                  />
                  <TableHeader />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {domains.map((domain) => {
                  const isSelected = table.selectedIds.has(domain.id);
                  return (
                    <tr
                      key={domain.id}
                      className={isSelected ? 'bg-[#7C2946]/5' : 'hover:bg-gray-50/50'}
                    >
                      <td className="px-4 py-2">
                        <SelectionCheckbox
                          checked={isSelected}
                          onChange={() => table.toggleRow(domain.id)}
                        />
                      </td>
                      <td className="px-4 py-2 text-sm font-medium text-gray-900">
                        <span className="flex items-center gap-1.5">
                          {domain.name}
                          {domain.needsGroupClassification && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-yellow-100 text-yellow-800 text-[10px] font-medium" title="Pending AI group classification">
                              <Sparkles className="h-2.5 w-2.5" strokeWidth={1.5} />
                              Pending AI
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-sm text-gray-600 tabular-nums">{domain._count?.instructors ?? 0}</td>
                      <td className="px-4 py-2">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium ${
                          domain.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                        }`}>
                          {domain.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openEdit(domain)}
                            className="p-1.5 rounded-md text-gray-400 hover:text-[#7C2946] hover:bg-[#7C2946]/5 transition-colors"
                            title="Edit domain"
                          >
                            <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </button>
                          {domain.isActive ? (
                            <button
                              onClick={() => setConfirmDeactivateId(domain.id)}
                              disabled={removeDomain.isPending}
                              className="p-1.5 rounded-md text-gray-400 hover:text-[#7C2946] hover:bg-[#7C2946]/5 transition-colors disabled:text-gray-300 disabled:cursor-not-allowed"
                              title="Deactivate domain"
                            >
                              <Power className="h-3.5 w-3.5" strokeWidth={1.5} />
                            </button>
                          ) : (
                            <button
                              onClick={() => handleReactivate(domain.id)}
                              disabled={updateDomain.isPending}
                              className="p-1.5 rounded-md text-gray-400 hover:text-green-700 hover:bg-green-50 transition-colors disabled:text-gray-300 disabled:cursor-not-allowed"
                              title="Reactivate domain"
                            >
                              <Power className="h-3.5 w-3.5" strokeWidth={1.5} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {meta && (
            <TablePagination
              page={meta.page}
              totalPages={meta.totalPages}
              total={meta.total}
              limit={meta.limit}
              onPageChange={table.onPageChange}
            />
          )}
        </div>
      )}

      {/* Create/Edit Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingId ? 'Edit Domain' : 'Add Domain'} size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" isLoading={createDomain.isPending || updateDomain.isPending}>
              {editingId ? 'Update' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={!!confirmDeactivateId}
        onClose={() => setConfirmDeactivateId(null)}
        onConfirm={() => confirmDeactivateId && handleDeactivate(confirmDeactivateId)}
        title="Deactivate Domain"
        message="Are you sure you want to deactivate this domain? It will no longer appear in domain selections."
        variant="danger"
        isLoading={removeDomain.isPending}
      />

      <ConfirmModal
        isOpen={showBulkDeactivateModal}
        onClose={() => setShowBulkDeactivateModal(false)}
        onConfirm={handleBulkDeactivate}
        title="Bulk Deactivate Domains"
        message={`Deactivate ${selectedActiveDomains.length} domain(s)? They will no longer appear in domain selections.`}
        variant="danger"
        isLoading={removeDomain.isPending}
      />
    </>
  );
}

// ============ Domain Groups Tab ============

function DomainGroupsTab() {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<DomainGroup | null>(null);
  const [detailGroupId, setDetailGroupId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Form state
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');

  // Domain search for adding to group
  const [domainSearch, setDomainSearch] = useState('');
  const [debouncedDomainSearch, setDebouncedDomainSearch] = useState('');
  const [selectedDomainIds, setSelectedDomainIds] = useState<Set<string>>(new Set());

  const createGroup = useCreateDomainGroup();
  const updateGroup = useUpdateDomainGroup();
  const deleteGroup = useDeleteDomainGroup();

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedDomainSearch(domainSearch.trim()), 300);
    return () => clearTimeout(timer);
  }, [domainSearch]);

  const { data: groupsResponse, isLoading } = useDomainGroups({
    search: search || undefined,
    page,
    limit: 10,
  });

  const { data: detailGroup } = useDomainGroup(detailGroupId ?? '');
  const { data: domainResults } = useDomains({
    search: debouncedDomainSearch || undefined,
    status: 'active',
    limit: 50,
  });

  const groups = groupsResponse?.data ?? [];
  const meta = groupsResponse?.meta;

  const openCreate = () => {
    setEditingGroup(null);
    setFormName('');
    setFormDescription('');
    setSelectedDomainIds(new Set());
    setDomainSearch('');
    setIsModalOpen(true);
  };

  const openEditById = async (group: DomainGroup) => {
    setDetailGroupId(group.id);
    setEditingGroup(group);
    setFormName(group.name);
    setFormDescription(group.description ?? '');
    setDomainSearch('');
    setIsModalOpen(true);
  };

  // Load member IDs when detail arrives for edit
  useEffect(() => {
    if (detailGroup && isModalOpen && editingGroup) {
      setSelectedDomainIds(new Set(detailGroup.members?.map((m) => m.domain.id) ?? []));
    }
  }, [detailGroup, isModalOpen, editingGroup]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const domainIds = Array.from(selectedDomainIds);
    if (editingGroup) {
      await updateGroup.mutateAsync({
        id: editingGroup.id,
        data: { name: formName, description: formDescription || undefined, domainIds },
      });
    } else {
      await createGroup.mutateAsync({
        name: formName,
        description: formDescription || undefined,
        domainIds: domainIds.length > 0 ? domainIds : undefined,
      });
    }
    setIsModalOpen(false);
    setDetailGroupId(null);
  };

  const handleDelete = async (id: string) => {
    await deleteGroup.mutateAsync(id);
    setConfirmDeleteId(null);
  };

  const toggleDomainSelection = (domainId: string) => {
    setSelectedDomainIds((prev) => {
      const next = new Set(prev);
      if (next.has(domainId)) {
        next.delete(domainId);
      } else {
        next.add(domainId);
      }
      return next;
    });
  };

  const availableDomains = domainResults?.data ?? [];

  return (
    <>
      {/* Filter Bar */}
      <div className="bg-white rounded-lg shadow-sm px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="relative w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search groups..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
            />
          </div>
          {searchInput && (
            <button
              onClick={() => { setSearchInput(''); setSearch(''); setPage(1); }}
              className="flex items-center space-x-1 text-xs text-gray-500 hover:text-[#7C2946] px-2 py-1.5 rounded-md hover:bg-gray-50 transition-colors"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Clear</span>
            </button>
          )}
          <div className="ml-auto">
            <Button variant="primary" onClick={openCreate} size="sm">
              <Plus className="h-3.5 w-3.5 mr-1" strokeWidth={1.5} />
              Add Group
            </Button>
          </div>
        </div>
      </div>

      {/* Groups Table */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
        </div>
      ) : groups.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <Layers className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-sm text-gray-600">
            {searchInput ? 'No groups match your search.' : 'No domain groups created yet.'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-50">
                <tr>
                  <TableHeader>Name</TableHeader>
                  <TableHeader>Description</TableHeader>
                  <TableHeader>Domains</TableHeader>
                  <TableHeader />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {groups.map((group) => (
                  <tr key={group.id} className="hover:bg-gray-50/50">
                    <td className="px-4 py-2 text-sm font-medium text-gray-900">{group.name}</td>
                    <td className="px-4 py-2 text-sm text-gray-600 max-w-xs truncate">{group.description || '-'}</td>
                    <td className="px-4 py-2 text-sm text-gray-600 tabular-nums">{group._count?.members ?? 0}</td>
                    <td className="px-4 py-2 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => {
                            setDetailGroupId(group.id);
                          }}
                          className="text-sm text-[#7C2946] hover:bg-[#7C2946]/10 font-medium px-3 py-1 rounded-md transition-colors"
                        >
                          View
                        </button>
                        <button
                          onClick={() => openEditById(group)}
                          className="p-1.5 rounded-md text-gray-400 hover:text-[#7C2946] hover:bg-[#7C2946]/5 transition-colors"
                          title="Edit group"
                        >
                          <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(group.id)}
                          className="p-1.5 rounded-md text-gray-400 hover:text-[#7C2946] hover:bg-[#7C2946]/5 transition-colors"
                          title="Delete group"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {meta && (
            <TablePagination
              page={meta.page}
              totalPages={meta.totalPages}
              total={meta.total}
              limit={meta.limit}
              onPageChange={setPage}
            />
          )}
        </div>
      )}

      {/* Group Detail Modal (view) */}
      <Modal
        isOpen={!!detailGroupId && !isModalOpen}
        onClose={() => setDetailGroupId(null)}
        title={detailGroup?.name ?? 'Domain Group'}
        size="lg"
      >
        {detailGroup ? (
          <div className="space-y-4">
            {detailGroup.description && (
              <p className="text-sm text-gray-600">{detailGroup.description}</p>
            )}
            <div>
              <h4 className="text-xs font-medium text-gray-500 mb-2">Member Domains ({detailGroup.members?.length ?? 0})</h4>
              {detailGroup.members && detailGroup.members.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {detailGroup.members.map((m) => (
                    <span
                      key={m.domain.id}
                      className="inline-flex items-center px-2.5 py-1 rounded-md bg-gray-100 text-xs text-gray-700"
                    >
                      {m.domain.name}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500">No domains in this group.</p>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-gray-400" strokeWidth={1.5} />
          </div>
        )}
      </Modal>

      {/* Create/Edit Group Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setDetailGroupId(null); }}
        title={editingGroup ? 'Edit Domain Group' : 'Create Domain Group'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
            <input
              type="text"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946] resize-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Domains ({selectedDomainIds.size} selected)
            </label>
            {/* Selected domain chips */}
            {selectedDomainIds.size > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {Array.from(selectedDomainIds).map((id) => {
                  const domain = availableDomains.find((d) => d.id === id) ??
                    detailGroup?.members?.find((m) => m.domain.id === id)?.domain;
                  return (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#7C2946]/10 text-xs text-[#7C2946]"
                    >
                      {domain?.name ?? id.slice(0, 8)}
                      <button
                        type="button"
                        onClick={() => toggleDomainSelection(id)}
                        className="hover:bg-[#7C2946]/20 rounded-full p-0.5"
                      >
                        <X className="h-2.5 w-2.5" strokeWidth={2} />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
            {/* Domain search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
              <input
                type="text"
                value={domainSearch}
                onChange={(e) => setDomainSearch(e.target.value)}
                placeholder="Search domains to add..."
                className="w-full pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
              />
            </div>
            {debouncedDomainSearch && (
              <div className="border border-gray-200 rounded-md mt-1 max-h-40 overflow-y-auto">
                {availableDomains.length === 0 ? (
                  <div className="px-3 py-2 text-xs text-gray-500">No domains found</div>
                ) : (
                  availableDomains.map((domain) => {
                    const isSelected = selectedDomainIds.has(domain.id);
                    return (
                      <button
                        key={domain.id}
                        type="button"
                        onClick={() => toggleDomainSelection(domain.id)}
                        className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left transition-colors ${
                          isSelected
                            ? 'bg-[#7C2946]/5 text-[#7C2946] font-medium'
                            : 'text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center flex-shrink-0 ${
                          isSelected ? 'bg-[#7C2946] border-[#7C2946]' : 'border-gray-300'
                        }`}>
                          {isSelected && (
                            <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                        </div>
                        {domain.name}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => { setIsModalOpen(false); setDetailGroupId(null); }}>Cancel</Button>
            <Button
              variant="primary"
              type="submit"
              isLoading={createGroup.isPending || updateGroup.isPending}
            >
              {editingGroup ? 'Update' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={!!confirmDeleteId}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={() => confirmDeleteId && handleDelete(confirmDeleteId)}
        title="Delete Domain Group"
        message="Are you sure you want to delete this group? Domain memberships will be removed but domains themselves will remain."
        variant="danger"
        isLoading={deleteGroup.isPending}
      />
    </>
  );
}

// ============ Main Page ============

export default function DomainManagement() {
  const [activeTab, setActiveTab] = useState<Tab>('domains');

  return (
    <div className="space-y-4">
      <PageHeader
        title="Research Domains"
        infoTitle="Domain Groups"
        infoContent={
          <div className="space-y-3">
            <p className="text-xs text-gray-500">
              Domain groups link related research domains together (e.g., "AI" and "Machine Learning" are in the same group).
              This enables the system to recognize adjacent expertise when suggesting reviewers and forming defense committees.
            </p>
            <div>
              <p className="text-xs font-semibold text-gray-900 mb-1">How scoring works</p>
              <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
                <li>Exact domain match: 1.0 points</li>
                <li>Same-group match: 0.5 points</li>
                <li>No match: 0 points</li>
              </ul>
            </div>
          </div>
        }
      />

      {/* Tab Switcher */}
      <div className="flex gap-1 bg-white rounded-lg shadow-sm px-2 py-1.5">
        <button
          onClick={() => setActiveTab('domains')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'domains'
              ? 'bg-[#7C2946]/10 text-[#7C2946]'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          <Globe className="h-3.5 w-3.5" strokeWidth={1.5} />
          Domains
        </button>
        <button
          onClick={() => setActiveTab('groups')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'groups'
              ? 'bg-[#7C2946]/10 text-[#7C2946]'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          <Layers className="h-3.5 w-3.5" strokeWidth={1.5} />
          Groups
        </button>
      </div>

      {activeTab === 'domains' ? <DomainsTab /> : <DomainGroupsTab />}
    </div>
  );
}
