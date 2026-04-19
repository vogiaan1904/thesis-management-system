import { useState, useEffect } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { ReviewerSuggestion, InstructorProfile } from '../../types';
import { useBulkReviewerSuggestions, useBulkAssignReviewer } from '../../hooks/useThesisReviewers';
import { useSearchInstructors } from '../../hooks/useInstructors';
import { Search, Users, Globe, Briefcase } from 'lucide-react';

interface BulkAssignReviewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  thesisIds: string[];
  onSuccess?: () => void;
}

export default function BulkAssignReviewerModal({
  isOpen,
  onClose,
  thesisIds,
  onSuccess,
}: BulkAssignReviewerModalProps) {
  const [selectedReviewerId, setSelectedReviewerId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const isSearching = debouncedSearch.trim().length > 0;

  const { data: suggestions, isLoading: suggestionsLoading } = useBulkReviewerSuggestions(
    isOpen ? thesisIds : []
  );
  const { data: searchResults, isLoading: searchLoading } = useSearchInstructors(
    debouncedSearch,
    isOpen && isSearching
  );
  const assignMutation = useBulkAssignReviewer();

  const isLoading = isSearching ? searchLoading : suggestionsLoading;

  // Map InstructorProfile[] to the same shape as ReviewerSuggestion[] for display
  const displayList: ReviewerSuggestion[] = isSearching
    ? (searchResults || []).map((inst: InstructorProfile) => ({
        id: inst.id,
        userId: inst.userId,
        fullName: inst.fullName,
        email: inst.email,
        academicTitle: inst.academicTitle,
        domains: inst.domains,
        domainMatchCount: 0,
        domainGroupMatchCount: 0,
        domainScore: 0,
        currentWorkload: inst._count?.reviewerAssignments ?? 0,
        _count: { reviewerAssignments: inst._count?.reviewerAssignments ?? 0 },
      }))
    : (suggestions || []);

  const handleAssign = async () => {
    if (!selectedReviewerId) return;
    try {
      await assignMutation.mutateAsync({
        thesisIds,
        reviewerId: selectedReviewerId,
      });
      handleClose();
      onSuccess?.();
    } catch {
      // Error toast handled by interceptor
    }
  };

  const handleClose = () => {
    setSelectedReviewerId(null);
    setSearchQuery('');
    setDebouncedSearch('');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Bulk Assign Reviewer" size="lg">
      <div className="space-y-4">
        <div className="rounded-lg border border-gray-200 overflow-hidden">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-100">
            <p className="text-xs font-medium text-gray-500">Assignment Summary</p>
          </div>
          <div className="px-4 py-3">
            <p className="text-sm text-gray-700">
              Assign a single reviewer to <span className="font-semibold text-gray-900">{thesisIds.length}</span> selected thesis(es).
              All theses must be in <span className="font-medium text-blue-700">Submitted</span> status.
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {isSearching
                ? 'Showing instructors matching your search.'
                : 'Suggestions are ranked by domain overlap across all supervisors and current workload.'}
            </p>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
          <input
            type="text"
            placeholder="Search by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
          />
        </div>

        <div className="max-h-80 overflow-y-auto space-y-2">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946]"></div>
            </div>
          ) : displayList.length === 0 ? (
            <div className="py-8 text-center">
              <Users className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-sm text-gray-600">No matching instructors found.</p>
            </div>
          ) : (
            displayList.map((suggestion) => (
              <SuggestionCard
                key={suggestion.id}
                suggestion={suggestion}
                isSelected={selectedReviewerId === suggestion.id}
                onSelect={() => setSelectedReviewerId(suggestion.id)}
                showDomainMatch={!isSearching}
              />
            ))
          )}
        </div>

        <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
          <Button variant="secondary" onClick={handleClose} disabled={assignMutation.isPending}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleAssign}
            disabled={!selectedReviewerId}
            isLoading={assignMutation.isPending}
          >
            Assign to {thesisIds.length} Thesis(es)
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function SuggestionCard({
  suggestion,
  isSelected,
  onSelect,
  showDomainMatch,
}: {
  suggestion: ReviewerSuggestion;
  isSelected: boolean;
  onSelect: () => void;
  showDomainMatch: boolean;
}) {
  return (
    <button
      onClick={onSelect}
      className={`w-full text-left px-4 py-3 rounded-lg border transition-all ${
        isSelected
          ? 'border-[#7C2946]/30 bg-[#7C2946]/5'
          : 'border-gray-200 hover:border-gray-300 hover:shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium text-gray-900">
              {suggestion.academicTitle ? `${suggestion.academicTitle} ` : ''}{suggestion.fullName}
            </p>
            {isSelected && (
              <span className="inline-block px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-[#7C2946] text-white rounded">
                Selected
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 mt-0.5">{suggestion.email}</p>

          {suggestion.domains.length > 0 && (
            <div className="flex items-center gap-1.5 mt-2 flex-wrap">
              <Globe className="h-3 w-3 text-gray-400 flex-shrink-0" strokeWidth={1.5} />
              {suggestion.domains.map((d) => (
                <span
                  key={d.id}
                  className="inline-block px-1.5 py-0.5 text-[11px] font-medium rounded bg-gray-100 text-gray-600"
                >
                  {d.name}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex-shrink-0 text-right space-y-1">
          {showDomainMatch && (
            <div className="flex items-center gap-1 justify-end">
              <Globe className="h-3 w-3 text-emerald-500" strokeWidth={1.5} />
              <span className="text-xs font-medium text-gray-700">
                {suggestion.domainMatchCount} exact{suggestion.domainGroupMatchCount > 0 ? ` + ${suggestion.domainGroupMatchCount} related` : ''}
              </span>
            </div>
          )}
          <div className="flex items-center gap-1 justify-end">
            <Briefcase className="h-3 w-3 text-blue-500" strokeWidth={1.5} />
            <span className="text-xs font-medium text-gray-700">
              {suggestion.currentWorkload} thesis{suggestion.currentWorkload !== 1 ? 'es' : ''}
            </span>
          </div>
        </div>
      </div>
    </button>
  );
}
