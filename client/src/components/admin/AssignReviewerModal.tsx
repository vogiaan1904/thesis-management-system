import { useState } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { Thesis, ReviewerSuggestion } from '../../types';
import { useReviewerSuggestions, useAssignReviewer } from '../../hooks/useThesisReviewers';
import { Search, Users, Globe, Briefcase } from 'lucide-react';

interface AssignReviewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  thesis: Thesis;
}

export default function AssignReviewerModal({ isOpen, onClose, thesis }: AssignReviewerModalProps) {
  const [selectedReviewerId, setSelectedReviewerId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const { data: suggestions, isLoading } = useReviewerSuggestions(isOpen ? thesis.id : '');
  const assignMutation = useAssignReviewer();

  const filteredSuggestions = (suggestions || []).filter((s) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      s.fullName.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q) ||
      s.domains.some((d) => d.name.toLowerCase().includes(q))
    );
  });

  const handleAssign = async () => {
    if (!selectedReviewerId) return;
    try {
      await assignMutation.mutateAsync({ thesisId: thesis.id, reviewerId: selectedReviewerId });
      handleClose();
    } catch {
      // Error toast handled by interceptor
    }
  };

  const handleClose = () => {
    setSelectedReviewerId(null);
    setSearchQuery('');
    onClose();
  };

  const supervisorName = thesis.instructor?.fullName || thesis.instructorName || 'Unknown';

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Assign Reviewer" size="lg">
      <div className="space-y-4">
        {/* Thesis Info */}
        <div className="rounded-lg border border-gray-200 overflow-hidden">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-100">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Thesis Details</p>
          </div>
          <div className="px-4 py-3 space-y-1.5">
            <p className="text-sm font-medium text-gray-900">{thesis.thesisTitle || 'Untitled'}</p>
            <div className="flex items-center gap-3 text-xs text-gray-500">
              <span>Supervisor: <span className="text-gray-700 font-medium">{supervisorName}</span></span>
              <span className="text-gray-300">|</span>
              <span>{thesis.student1Name}{thesis.student2Name ? ` & ${thesis.student2Name}` : ''}</span>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
          <input
            type="text"
            placeholder="Search by name, email, or domain..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
          />
        </div>

        {/* Suggestions List */}
        <div className="max-h-80 overflow-y-auto space-y-2">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946]"></div>
            </div>
          ) : filteredSuggestions.length === 0 ? (
            <div className="py-8 text-center">
              <Users className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-sm text-gray-600">No matching instructors found.</p>
            </div>
          ) : (
            filteredSuggestions.map((suggestion) => (
              <SuggestionCard
                key={suggestion.id}
                suggestion={suggestion}
                isSelected={selectedReviewerId === suggestion.id}
                onSelect={() => setSelectedReviewerId(suggestion.id)}
              />
            ))
          )}
        </div>

        {/* Actions */}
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
            Assign Reviewer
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
}: {
  suggestion: ReviewerSuggestion;
  isSelected: boolean;
  onSelect: () => void;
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

          {/* Domains */}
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

        {/* Stats */}
        <div className="flex-shrink-0 text-right space-y-1">
          <div className="flex items-center gap-1 justify-end">
            <Globe className="h-3 w-3 text-emerald-500" strokeWidth={1.5} />
            <span className="text-xs font-medium text-gray-700">
              {suggestion.domainMatchCount} match{suggestion.domainMatchCount !== 1 ? 'es' : ''}
            </span>
          </div>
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
