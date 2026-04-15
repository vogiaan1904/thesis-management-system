import { useState, useEffect, useMemo } from 'react';
import { Globe, Plus, Pencil, X, Search, Power } from 'lucide-react';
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
import type { Domain } from '../../types';

export default function DomainManagement() {
  const table = useTableState({ defaultSortBy: 'name', defaultSortOrder: 'asc' });
  const createDomain = useCreateDomain();
  const updateDomain = useUpdateDomain();
  const removeDomain = useRemoveDomain();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');

  // Search
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  // Status filter
  const [statusFilter, setStatusFilter] = useState<'' | 'active' | 'inactive'>('');

  // Deactivate confirm
  const [confirmDeactivateId, setConfirmDeactivateId] = useState<string | null>(null);
  const [showBulkDeactivateModal, setShowBulkDeactivateModal] = useState(false);

  // Debounced search — reset page on change
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      table.onPageChange(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Clear selection on filter change
  useEffect(() => {
    table.clearSelection();
  }, [search, statusFilter]);

  // Server-side paginated query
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

  // Stats query (unpaginated counts for dropdown labels)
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

  // Selection helpers
  const pageIds = domains.map((d) => d.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => table.selectedIds.has(id));
  const somePageSelected = pageIds.some((id) => table.selectedIds.has(id));

  // Selected active domains (only active ones can be deactivated)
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
    <div className="space-y-4">
      <PageHeader title="Research Domains">
        <Button variant="primary" onClick={openCreate}>
          <Plus className="h-4 w-4 mr-1.5" strokeWidth={1.5} />
          Add Domain
        </Button>
      </PageHeader>

      {/* Filter Bar */}
      <div className="bg-white rounded-lg shadow-sm px-4 py-3 space-y-2">
        {/* Row 1: Search + filters */}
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
        </div>

        {/* Row 2: Selection + bulk actions */}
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
                      <td className="px-4 py-2 text-sm font-medium text-gray-900">{domain.name}</td>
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

      {/* Single Deactivate Confirmation */}
      <ConfirmModal
        isOpen={!!confirmDeactivateId}
        onClose={() => setConfirmDeactivateId(null)}
        onConfirm={() => confirmDeactivateId && handleDeactivate(confirmDeactivateId)}
        title="Deactivate Domain"
        message="Are you sure you want to deactivate this domain? It will no longer appear in domain selections."
        variant="danger"
        isLoading={removeDomain.isPending}
      />

      {/* Bulk Deactivate Confirmation */}
      <ConfirmModal
        isOpen={showBulkDeactivateModal}
        onClose={() => setShowBulkDeactivateModal(false)}
        onConfirm={handleBulkDeactivate}
        title="Bulk Deactivate Domains"
        message={`Deactivate ${selectedActiveDomains.length} domain(s)? They will no longer appear in domain selections.`}
        variant="danger"
        isLoading={removeDomain.isPending}
      />
    </div>
  );
}
