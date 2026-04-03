import { useState, useMemo } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { ThesisStatus } from '../../types';
import { useAllTheses } from '../../hooks';
import { useAssignThesesToCouncil } from '../../hooks/useDefenseCouncils';
import { usePeriod } from '../../contexts/PeriodContext';
import { Search, FileText } from 'lucide-react';

interface AssignThesesModalProps {
  isOpen: boolean;
  onClose: () => void;
  councilId: string;
}

export default function AssignThesesModal({ isOpen, onClose, councilId }: AssignThesesModalProps) {
  const { currentPeriod } = usePeriod();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const { data: thesesData, isLoading } = useAllTheses({
    periodId: currentPeriod?.id,
    status: 'ELIGIBLE_FOR_DEFENSE' as ThesisStatus,
    limit: 100,
  });

  const assignMutation = useAssignThesesToCouncil();

  const theses = useMemo(() => {
    const data = thesesData?.data || [];
    if (!searchQuery) return data;
    const q = searchQuery.toLowerCase();
    return data.filter(
      t =>
        t.thesisTitle?.toLowerCase().includes(q) ||
        t.student1Name?.toLowerCase().includes(q) ||
        t.student2Name?.toLowerCase().includes(q) ||
        t.instructor?.fullName?.toLowerCase().includes(q) ||
        t.instructorName?.toLowerCase().includes(q),
    );
  }, [thesesData, searchQuery]);

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const toggleAll = () => {
    if (selectedIds.size === theses.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(theses.map(t => t.id)));
    }
  };

  const handleAssign = async () => {
    if (selectedIds.size === 0) return;
    try {
      await assignMutation.mutateAsync({
        councilId,
        thesisIds: Array.from(selectedIds),
      });
      handleClose();
    } catch {
      // Error handled by interceptor
    }
  };

  const handleClose = () => {
    setSearchQuery('');
    setSelectedIds(new Set());
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Assign Theses to Council" size="2xl">
      <div className="space-y-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
          <input
            type="text"
            placeholder="Search by student name or thesis title..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
          />
        </div>

        {selectedIds.size > 0 && (
          <p className="text-xs text-gray-500">
            {selectedIds.size} thesis{selectedIds.size !== 1 ? 'es' : ''} selected
          </p>
        )}

        <div className="max-h-96 overflow-y-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946]"></div>
            </div>
          ) : theses.length === 0 ? (
            <div className="py-8 text-center">
              <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-sm text-gray-600">No eligible theses available for assignment.</p>
            </div>
          ) : (
            <div>
              <button
                onClick={toggleAll}
                className="w-full text-left px-3 py-2 text-xs font-medium text-gray-500 hover:text-[#7C2946] transition-colors"
              >
                {selectedIds.size === theses.length
                  ? 'Deselect all'
                  : `Select all (${theses.length})`}
              </button>
              <div className="space-y-1">
                {theses.map(thesis => {
                  const isSelected = selectedIds.has(thesis.id);
                  return (
                    <button
                      key={thesis.id}
                      onClick={() => toggleSelect(thesis.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-lg border transition-all ${
                        isSelected
                          ? 'border-[#7C2946]/30 bg-[#7C2946]/5'
                          : 'border-gray-200 hover:border-gray-300 hover:shadow-sm'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {thesis.thesisTitle || 'Untitled'}
                          </p>
                          <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5">
                            <span>{thesis.student1Name}</span>
                            {thesis.student2Name && (
                              <>
                                <span className="text-gray-300">&amp;</span>
                                <span>{thesis.student2Name}</span>
                              </>
                            )}
                            <span className="text-gray-300">·</span>
                            <span>
                              Supervisor:{' '}
                              {thesis.instructor?.fullName || thesis.instructorName || '—'}
                            </span>
                          </div>
                        </div>
                        {isSelected && (
                          <span className="inline-block px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-[#7C2946] text-white rounded flex-shrink-0">
                            Selected
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
          <Button variant="secondary" onClick={handleClose} disabled={assignMutation.isPending}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleAssign}
            disabled={selectedIds.size === 0}
            isLoading={assignMutation.isPending}
          >
            Assign{selectedIds.size > 0 ? ` (${selectedIds.size})` : ''}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
