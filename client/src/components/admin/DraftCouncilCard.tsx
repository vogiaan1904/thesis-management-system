import { useState } from 'react';
import { DraftCouncil, DraftCouncilMember, CouncilRole } from '../../types';
import Dropdown from '../common/Dropdown';
import {
  Trash2,
  Plus,
  Search,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  CheckCircle,
} from 'lucide-react';

const ROLES: { value: CouncilRole; label: string; short: string }[] = [
  { value: 'CHAIR', label: 'Chair', short: 'C' },
  { value: 'SECRETARY', label: 'Secretary', short: 'S' },
  { value: 'MEMBER', label: 'Member', short: 'M' },
];

interface Props {
  council: DraftCouncil;
  councilIndex?: number;
  allCouncilNames: string[];
  availableInstructors: {
    id: string;
    fullName: string;
    email: string;
    academicTitle: string | null;
    domains: { id: string; name: string }[];
  }[];
  onUpdate: (updated: DraftCouncil) => void;
  onMoveThesis: (thesisId: string, targetCouncilName: string) => void;
}

export default function DraftCouncilCard({
  council,
  allCouncilNames,
  availableInstructors,
  onUpdate,
  onMoveThesis,
}: Props) {
  const [expanded, setExpanded] = useState(true);
  const [showAddMember, setShowAddMember] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');

  // Validation
  const chairs = council.members.filter((m) => m.role === 'CHAIR');
  const secretaries = council.members.filter((m) => m.role === 'SECRETARY');
  const positions = council.members.map((m) => m.position);
  const hasDuplicatePositions = new Set(positions).size !== positions.length;

  const hasChair = chairs.length === 1;
  const hasSecretary = secretaries.length === 1;
  const validMemberCount =
    council.members.length >= 3 && council.members.length <= 4;
  const isValid =
    hasChair &&
    hasSecretary &&
    !hasDuplicatePositions &&
    validMemberCount;

  const updateName = (name: string) => {
    onUpdate({ ...council, name });
  };

  const updateMemberRole = (userId: string, role: CouncilRole) => {
    onUpdate({
      ...council,
      members: council.members.map((m) =>
        m.userId === userId ? { ...m, role } : m,
      ),
    });
  };

  const updateMemberPosition = (userId: string, position: number) => {
    onUpdate({
      ...council,
      members: council.members.map((m) =>
        m.userId === userId ? { ...m, position } : m,
      ),
    });
  };

  const removeMember = (userId: string) => {
    onUpdate({
      ...council,
      members: council.members.filter((m) => m.userId !== userId),
    });
  };

  const addMember = (instructor: (typeof availableInstructors)[0]) => {
    const usedPositions = new Set(council.members.map((m) => m.position));
    let nextPosition = 1;
    while (usedPositions.has(nextPosition) && nextPosition <= 4) nextPosition++;

    const newMember: DraftCouncilMember = {
      userId: instructor.id,
      fullName: instructor.fullName,
      email: instructor.email,
      academicTitle: instructor.academicTitle,
      domains: instructor.domains,
      role: 'MEMBER',
      position: nextPosition,
      isSupervisor: false,
      score: 0,
    };

    onUpdate({
      ...council,
      members: [...council.members, newMember],
    });
    setShowAddMember(false);
    setMemberSearch('');
  };

  const existingMemberIds = new Set(council.members.map((m) => m.userId));
  const filteredInstructors = availableInstructors.filter(
    (inst) =>
      !existingMemberIds.has(inst.id) &&
      (memberSearch === '' ||
        inst.fullName.toLowerCase().includes(memberSearch.toLowerCase()) ||
        inst.email.toLowerCase().includes(memberSearch.toLowerCase())),
  );

  const usedPositions = new Set(council.members.map((m) => m.position));
  const otherCouncils = allCouncilNames.filter((n) => n !== council.name);

  return (
    <div className="bg-white rounded-lg shadow-sm overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full px-5 py-3 flex items-center justify-between hover:bg-gray-50/50 transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {expanded ? (
            <ChevronDown
              className="h-4 w-4 text-gray-400 flex-shrink-0"
              strokeWidth={1.5}
            />
          ) : (
            <ChevronRight
              className="h-4 w-4 text-gray-400 flex-shrink-0"
              strokeWidth={1.5}
            />
          )}
          <input
            type="text"
            value={council.name}
            onChange={(e) => {
              e.stopPropagation();
              updateName(e.target.value);
            }}
            onClick={(e) => e.stopPropagation()}
            className="text-[15px] font-bold text-gray-900 bg-transparent border-none outline-none focus:ring-0 p-0 min-w-0 flex-1"
          />
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {/* Validation indicator */}
          {isValid ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600">
              <CheckCircle className="h-3 w-3" strokeWidth={2} />
              Ready
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-gray-400">
              <AlertCircle className="h-3 w-3" strokeWidth={2} />
              {!hasChair && !hasSecretary
                ? 'Needs Chair & Secretary'
                : !hasChair
                  ? 'Needs Chair'
                  : !hasSecretary
                    ? 'Needs Secretary'
                    : !validMemberCount
                      ? `${council.members.length} members (need 3-4)`
                      : 'Fix positions'}
            </span>
          )}
          <span className="text-gray-200">|</span>
          <span className="text-xs text-gray-400 tabular-nums">
            {council.members.length} members
          </span>
          <span className="text-gray-200">·</span>
          <span className="text-xs text-gray-400 tabular-nums">
            {council.theses.length} theses
          </span>
          {council.stats.supervisorsIncluded > 0 && (
            <>
              <span className="text-gray-200">·</span>
              <span className="text-[11px] text-emerald-600 font-medium">
                {council.stats.supervisorsIncluded} sup.
              </span>
            </>
          )}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-gray-100">
          {/* Members */}
          <div className="px-5 py-3">
            <p className="text-xs font-medium text-gray-500 mb-2">
              Members
            </p>
            <div className="space-y-0">
              {[...council.members]
                .sort((a, b) => a.position - b.position)
                .map((member) => (
                  <MemberRow
                    key={member.userId}
                    member={member}
                    usedPositions={usedPositions}
                    onRoleChange={(role) =>
                      updateMemberRole(member.userId, role)
                    }
                    onPositionChange={(pos) =>
                      updateMemberPosition(member.userId, pos)
                    }
                    onRemove={() => removeMember(member.userId)}
                  />
                ))}
            </div>

            {/* Add Member */}
            {council.members.length < 4 && (
              <div className="mt-2">
                {showAddMember ? (
                  <div className="rounded-lg border border-gray-200 bg-gray-50/50 p-3 space-y-2">
                    <div className="relative">
                      <Search
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400"
                        strokeWidth={1.5}
                      />
                      <input
                        type="text"
                        value={memberSearch}
                        onChange={(e) => setMemberSearch(e.target.value)}
                        placeholder="Search instructors..."
                        className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                        autoFocus
                      />
                    </div>
                    <div className="max-h-32 overflow-y-auto space-y-0.5">
                      {filteredInstructors.length === 0 ? (
                        <p className="text-xs text-gray-400 py-2 text-center">
                          No instructors found.
                        </p>
                      ) : (
                        filteredInstructors.slice(0, 10).map((inst) => (
                          <button
                            key={inst.id}
                            onClick={() => addMember(inst)}
                            className="w-full text-left px-2.5 py-1.5 text-sm text-gray-700 hover:bg-white rounded-md transition-colors"
                          >
                            <span className="font-medium">
                              {inst.academicTitle
                                ? `${inst.academicTitle} `
                                : ''}
                              {inst.fullName}
                            </span>
                            <span className="text-xs text-gray-400 ml-2">
                              {inst.email}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                    <button
                      onClick={() => {
                        setShowAddMember(false);
                        setMemberSearch('');
                      }}
                      className="text-xs text-gray-500 hover:text-gray-700"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowAddMember(true)}
                    className="flex items-center gap-1 text-xs font-medium text-[#7C2946] hover:text-[#631d38] transition-colors"
                  >
                    <Plus className="h-3 w-3" strokeWidth={1.5} />
                    Add member
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Theses */}
          <div className="px-5 py-3 border-t border-gray-100">
            <p className="text-xs font-medium text-gray-500 mb-2">
              Theses ({council.theses.length})
            </p>
            {council.theses.length === 0 ? (
              <p className="text-xs text-gray-400 py-1">
                No theses in this council.
              </p>
            ) : (
              <div className="space-y-0.5">
                {council.theses.map((thesis) => (
                  <div
                    key={thesis.id}
                    className="flex items-center justify-between gap-3 py-1.5 group"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-gray-900 truncate leading-tight">
                        {thesis.thesisTitle || 'Untitled'}
                      </p>
                      <div className="flex items-center gap-1.5 text-xs text-gray-400 leading-tight">
                        <span className="truncate">
                          {thesis.studentName}
                        </span>
                        <span className="text-gray-300">·</span>
                        <span className="flex-shrink-0">
                          Sup: {thesis.supervisorName}
                        </span>
                        {thesis.reviewerName && (
                          <>
                            <span className="text-gray-300">·</span>
                            <span className="flex-shrink-0">
                              Rev: {thesis.reviewerName}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    {otherCouncils.length > 0 && (
                      <div className="flex-shrink-0">
                        <Dropdown
                          options={otherCouncils.map((n) => ({
                            value: n,
                            label: n,
                          }))}
                          value=""
                          onChange={(targetName) =>
                            onMoveThesis(thesis.id, targetName)
                          }
                          placeholder="Move to..."
                          minWidth="110px"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Member Row ─────────────────────────────────────────

function MemberRow({
  member,
  usedPositions,
  onRoleChange,
  onPositionChange,
  onRemove,
}: {
  member: DraftCouncilMember;
  usedPositions: Set<number>;
  onRoleChange: (role: CouncilRole) => void;
  onPositionChange: (position: number) => void;
  onRemove: () => void;
}) {
  const availablePositions = [1, 2, 3, 4].filter(
    (p) => p === member.position || !usedPositions.has(p),
  );

  return (
    <div className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-b-0 group">
      {/* Position */}
      <div className="flex-shrink-0">
        <Dropdown
          options={availablePositions.map((p) => ({
            value: String(p),
            label: `#${p}`,
          }))}
          value={String(member.position)}
          onChange={(v) => onPositionChange(Number(v))}
          minWidth="56px"
        />
      </div>

      {/* Instructor info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <p className="text-sm font-medium text-gray-900 truncate">
            {member.academicTitle ? `${member.academicTitle} ` : ''}
            {member.fullName}
          </p>
          {member.isSupervisor && (
            <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium rounded bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/10 flex-shrink-0">
              Sup
            </span>
          )}
        </div>
        <p className="text-xs text-gray-400 truncate">{member.email}</p>
      </div>

      {/* Role selector — inline pill buttons */}
      <div className="flex items-center gap-0.5 flex-shrink-0">
        {ROLES.map((r) => {
          const isActive = member.role === r.value;
          return (
            <button
              key={r.value}
              onClick={() => onRoleChange(r.value)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-all ${
                isActive
                  ? r.value === 'CHAIR'
                    ? 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-600/10'
                    : r.value === 'SECRETARY'
                      ? 'bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/10'
                      : 'bg-gray-100 text-gray-700 ring-1 ring-inset ring-gray-500/10'
                  : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'
              }`}
            >
              {r.label}
            </button>
          );
        })}
      </div>

      {/* Remove */}
      <button
        onClick={onRemove}
        className="p-1 text-gray-300 hover:text-[#7C2946] transition-colors flex-shrink-0 opacity-0 group-hover:opacity-100"
      >
        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
      </button>
    </div>
  );
}
