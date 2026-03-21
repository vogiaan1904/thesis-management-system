import { useState, useCallback, useMemo } from 'react';

interface UseTableStateOptions {
  defaultSortBy?: string;
  defaultSortOrder?: 'asc' | 'desc';
  defaultPage?: number;
}

export function useTableState(options: UseTableStateOptions = {}) {
  const [sortBy, setSortBy] = useState<string | undefined>(options.defaultSortBy);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | undefined>(options.defaultSortOrder);
  const [page, setPage] = useState(options.defaultPage ?? 1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectAllMatching, setSelectAllMatching] = useState(false);

  const onSort = useCallback((field: string, order: 'asc' | 'desc' | undefined) => {
    setSortBy(order ? field : undefined);
    setSortOrder(order);
    setPage(1);
    setSelectedIds(new Set());
    setSelectAllMatching(false);
  }, []);

  const onPageChange = useCallback((newPage: number) => {
    setPage(newPage);
    setSelectedIds(new Set());
    setSelectAllMatching(false);
  }, []);

  const toggleRow = useCallback((id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
    setSelectAllMatching(false);
  }, []);

  const togglePage = useCallback((ids: string[]) => {
    setSelectedIds(prev => {
      const allSelected = ids.every(id => prev.has(id));
      if (allSelected) {
        const next = new Set(prev);
        ids.forEach(id => next.delete(id));
        return next;
      } else {
        const next = new Set(prev);
        ids.forEach(id => next.add(id));
        return next;
      }
    });
    setSelectAllMatching(false);
  }, []);

  const selectAll = useCallback(() => {
    setSelectAllMatching(true);
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
    setSelectAllMatching(false);
  }, []);

  const isSelected = useCallback((id: string) => selectedIds.has(id), [selectedIds]);

  const selectedCount = selectAllMatching ? Infinity : selectedIds.size;

  const resetAll = useCallback(() => {
    setSortBy(options.defaultSortBy);
    setSortOrder(options.defaultSortOrder);
    setPage(options.defaultPage ?? 1);
    setSelectedIds(new Set());
    setSelectAllMatching(false);
  }, [options.defaultSortBy, options.defaultSortOrder, options.defaultPage]);

  return useMemo(() => ({
    sortBy,
    sortOrder,
    page,
    selectedIds,
    selectAllMatching,
    onSort,
    onPageChange,
    toggleRow,
    togglePage,
    selectAll,
    clearSelection,
    isSelected,
    selectedCount,
    resetAll,
  }), [sortBy, sortOrder, page, selectedIds, selectAllMatching, onSort, onPageChange, toggleRow, togglePage, selectAll, clearSelection, isSelected, selectedCount, resetAll]);
}
