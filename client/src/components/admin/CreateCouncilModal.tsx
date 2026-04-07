import { useState, useMemo, useEffect } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import Dropdown from '../common/Dropdown';
import { InstructorProfile, CouncilRole } from '../../types';
import { useInstructors } from '../../hooks/useInstructors';
import { useCreateDefenseCouncil, useCouncilSuggestions } from '../../hooks/useDefenseCouncils';
import { usePeriod } from '../../contexts/PeriodContext';
import { Search, X, Plus, Users, Sparkles } from 'lucide-react';

interface CreateCouncilModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SelectedMember {
  instructor: InstructorProfile;
  role: CouncilRole;
  position: number;
}

const ROLE_OPTIONS = [
  { value: 'CHAIR', label: 'Chair' },
  { value: 'SECRETARY', label: 'Secretary' },
  { value: 'MEMBER', label: 'Member' },
];

const ALL_POSITION_OPTIONS = [
  { value: '1', label: 'Member 1' },
  { value: '2', label: 'Member 2' },
  { value: '3', label: 'Member 3' },
  { value: '4', label: 'Member 4' },
];

export default function CreateCouncilModal({ isOpen, onClose }: CreateCouncilModalProps) {
  const { currentPeriod } = usePeriod();
  const { data: instructors, isLoading: loadingInstructors } = useInstructors();
  const createMutation = useCreateDefenseCouncil();

  const [name, setName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [members, setMembers] = useState<SelectedMember[]>([]);
  const [suggestEnabled, setSuggestEnabled] = useState(false);

  const { data: suggestions, isLoading: loadingSuggestions } = useCouncilSuggestions(
    currentPeriod?.id || '',
    suggestEnabled,
  );

  const selectedIds = useMemo(() => new Set(members.map(m => m.instructor.id)), [members]);

  const filteredInstructors = useMemo((): InstructorProfile[] => {
    const list: InstructorProfile[] = instructors || [];
    return list
      .filter((i: InstructorProfile) => i.isActive && !selectedIds.has(i.id))
      .filter((i: InstructorProfile) => {
        if (!searchQuery) return true;
        const q = searchQuery.toLowerCase();
        return (
          i.fullName.toLowerCase().includes(q) ||
          i.email.toLowerCase().includes(q) ||
          i.domains?.some((d: { id: string; name: string }) => d.name.toLowerCase().includes(q))
        );
      });
  }, [instructors, selectedIds, searchQuery]);

  const addMember = (instructor: InstructorProfile) => {
    if (members.length >= 4) return;
    const usedPositions = new Set(members.map(m => m.position));
    const nextPosition = [1, 2, 3, 4].find(p => !usedPositions.has(p)) || 1;
    const hasChair = members.some(m => m.role === 'CHAIR');
    const hasSecretary = members.some(m => m.role === 'SECRETARY');
    let defaultRole: CouncilRole = 'MEMBER';
    if (!hasChair) defaultRole = 'CHAIR';
    else if (!hasSecretary) defaultRole = 'SECRETARY';
    setMembers([...members, { instructor, role: defaultRole, position: nextPosition }]);
    setSearchQuery('');
  };

  const populateFromSuggestions = useMemo(() => {
    if (!suggestions || suggestions.length < 3 || !instructors) return null;
    const instructorMap = new Map((instructors as InstructorProfile[]).map(i => [i.id, i]));
    const topSuggestions = suggestions
      .filter(s => instructorMap.has(s.id))
      .slice(0, 3);
    if (topSuggestions.length < 3) return null;
    return topSuggestions;
  }, [suggestions, instructors]);

  // Auto-populate when suggestions arrive after first click
  useEffect(() => {
    if (!suggestEnabled || !populateFromSuggestions || !instructors) return;
    const instructorMap = new Map((instructors as InstructorProfile[]).map(i => [i.id, i]));
    const roles: CouncilRole[] = ['CHAIR', 'SECRETARY', 'MEMBER'];
    const newMembers: SelectedMember[] = populateFromSuggestions.map((s, idx) => ({
      instructor: instructorMap.get(s.id)!,
      role: roles[idx],
      position: idx + 1,
    }));
    setMembers(newMembers);
    setSuggestEnabled(false);
  }, [populateFromSuggestions, suggestEnabled, instructors]);

  const handleSuggest = () => {
    setSuggestEnabled(true);
  };

  const removeMember = (index: number) => {
    setMembers(members.filter((_, i) => i !== index));
  };

  const updateMemberRole = (index: number, role: CouncilRole) => {
    setMembers(members.map((m, i) => (i === index ? { ...m, role } : m)));
  };

  const updateMemberPosition = (index: number, position: number) => {
    setMembers(members.map((m, i) => (i === index ? { ...m, position } : m)));
  };

  const chairCount = members.filter(m => m.role === 'CHAIR').length;
  const secretaryCount = members.filter(m => m.role === 'SECRETARY').length;
  const positions = members.map(m => m.position);
  const hasUniquePositions = new Set(positions).size === positions.length;

  const isValid =
    name.trim() &&
    members.length >= 3 &&
    members.length <= 4 &&
    chairCount === 1 &&
    secretaryCount === 1 &&
    hasUniquePositions;

  const validationErrors: string[] = [];
  if (members.length > 0) {
    if (members.length < 3) validationErrors.push('Need at least 3 members');
    if (chairCount !== 1) validationErrors.push('Exactly 1 Chair required');
    if (secretaryCount !== 1) validationErrors.push('Exactly 1 Secretary required');
    if (!hasUniquePositions) validationErrors.push('Each position must be unique');
  }

  const getAvailablePositions = (currentIndex: number) => {
    const currentPos = members[currentIndex].position;
    const usedByOthers = new Set(
      members.filter((_, i) => i !== currentIndex).map(m => m.position),
    );
    return ALL_POSITION_OPTIONS.filter(
      o => Number(o.value) === currentPos || !usedByOthers.has(Number(o.value)),
    );
  };

  const handleSubmit = async () => {
    if (!isValid || !currentPeriod) return;
    try {
      await createMutation.mutateAsync({
        periodId: currentPeriod.id,
        name: name.trim(),
        members: members.map(m => ({
          userId: m.instructor.id,
          role: m.role,
          position: m.position,
        })),
      });
      handleClose();
    } catch {
      // Error handled by interceptor
    }
  };

  const handleClose = () => {
    setName('');
    setSearchQuery('');
    setMembers([]);
    setSuggestEnabled(false);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Create Defense Council" size="xl">
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Council Name</label>
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder='e.g., Council A'
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
          />
        </div>

        {members.length > 0 && (
          <div className="rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-4 py-2 bg-gray-50 border-b border-gray-100">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                Members ({members.length}/4)
              </p>
            </div>
            <div className="divide-y divide-gray-100">
              {members.map((member, index) => (
                <div key={member.instructor.id} className="px-4 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {member.instructor.academicTitle ? `${member.instructor.academicTitle} ` : ''}
                      {member.instructor.fullName}
                    </p>
                    <p className="text-xs text-gray-500 truncate">{member.instructor.email}</p>
                  </div>
                  <Dropdown
                    options={ROLE_OPTIONS}
                    value={member.role}
                    onChange={val => updateMemberRole(index, val as CouncilRole)}
                    minWidth="120px"
                  />
                  <Dropdown
                    options={getAvailablePositions(index)}
                    value={String(member.position)}
                    onChange={val => updateMemberPosition(index, Number(val))}
                    minWidth="90px"
                  />
                  <button
                    onClick={() => removeMember(index)}
                    className="p-1.5 text-gray-400 hover:text-[#7C2946] rounded-md transition-colors"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {validationErrors.length > 0 && (
          <div className="text-xs text-amber-600 space-y-0.5">
            {validationErrors.map((err, i) => (
              <p key={i}>• {err}</p>
            ))}
          </div>
        )}

        {members.length < 4 && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-sm font-medium text-gray-700">Add Members</label>
              <button
                type="button"
                onClick={handleSuggest}
                disabled={loadingSuggestions}
                className="flex items-center gap-1 text-xs font-medium text-[#7C2946] hover:text-[#631d38] transition-colors disabled:opacity-50"
              >
                {loadingSuggestions ? (
                  <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-[#7C2946]" />
                ) : (
                  <Sparkles className="h-3 w-3" strokeWidth={1.5} />
                )}
                Suggest Members
              </button>
            </div>
            <div className="relative mb-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
              <input
                type="text"
                placeholder="Search by name, email, or domain..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
              />
            </div>
            <div className="max-h-48 overflow-y-auto space-y-1">
              {loadingInstructors ? (
                <div className="flex items-center justify-center py-4">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#7C2946]"></div>
                </div>
              ) : filteredInstructors.length === 0 ? (
                <div className="py-4 text-center">
                  <Users className="h-8 w-8 text-gray-300 mx-auto mb-2" strokeWidth={1.5} />
                  <p className="text-xs text-gray-500">No instructors found.</p>
                </div>
              ) : (
                filteredInstructors.map(instructor => (
                  <button
                    key={instructor.id}
                    onClick={() => addMember(instructor)}
                    className="w-full text-left px-3 py-2 rounded-md hover:bg-gray-50 transition-colors flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm text-gray-900 truncate">
                        {instructor.academicTitle ? `${instructor.academicTitle} ` : ''}
                        {instructor.fullName}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <span className="truncate">{instructor.email}</span>
                        {instructor.domains?.length > 0 && (
                          <>
                            <span className="text-gray-300">·</span>
                            <span className="truncate">
                              {instructor.domains.map(d => d.name).join(', ')}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <Plus className="h-3.5 w-3.5 text-gray-400 flex-shrink-0" strokeWidth={1.5} />
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
          <Button variant="secondary" onClick={handleClose} disabled={createMutation.isPending}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            disabled={!isValid}
            isLoading={createMutation.isPending}
          >
            Create Council
          </Button>
        </div>
      </div>
    </Modal>
  );
}
