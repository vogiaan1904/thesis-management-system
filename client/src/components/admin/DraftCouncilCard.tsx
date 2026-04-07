import { useState } from 'react';
import { DraftCouncil, DraftCouncilMember, CouncilRole } from '../../types';
import Dropdown from '../common/Dropdown';
import { Trash2, Plus, Search, ChevronDown, ChevronUp } from 'lucide-react';

const ROLE_OPTIONS = [
  { value: 'MEMBER', label: 'Member' },
  { value: 'CHAIR', label: 'Chair' },
  { value: 'SECRETARY', label: 'Secretary' },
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

  const warnings: string[] = [];
  if (chairs.length !== 1) warnings.push('Must have exactly 1 Chair');
  if (secretaries.length !== 1) warnings.push('Must have exactly 1 Secretary');
  if (hasDuplicatePositions) warnings.push('Duplicate positions');
  if (council.members.length < 3) warnings.push('Minimum 3 members');
  if (council.members.length > 4) warnings.push('Maximum 4 members');

  const isValid = warnings.length === 0;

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
    <div
      className={`bg-white rounded-lg border ${
        isValid ? 'border-gray-200' : 'border-amber-300'
      } overflow-hidden`}
    >
      {/* Header */}
      <div className="px-4 py-3 flex items-center justify-between bg-gray-50/50 border-b border-gray-100">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            onClick={() => setExpanded(!expanded)}
            className="p-0.5 text-gray-400 hover:text-gray-600"
          >
            {expanded ? (
              <ChevronUp className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <ChevronDown className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>
          <input
            type="text"
            value={council.name}
            onChange={(e) => updateName(e.target.value)}
            className="text-[15px] font-bold text-gray-900 bg-transparent border-none outline-none focus:ring-0 p-0 min-w-0 flex-1"
          />
        </div>
        <div className="flex items-center gap-3 text-xs text-gray-400 flex-shrink-0">
          <span>{council.members.length} members</span>
          <span>·</span>
          <span>{council.theses.length} theses</span>
          {council.stats.supervisorsIncluded > 0 && (
            <>
              <span>·</span>
              <span className="text-emerald-600">
                {council.stats.supervisorsIncluded} supervisor
                {council.stats.supervisorsIncluded > 1 ? 's' : ''} included
              </span>
            </>
          )}
        </div>
      </div>

      {expanded && (
        <div className="p-4 space-y-4">
          {/* Warnings */}
          {warnings.length > 0 && (
            <div className="flex items-start gap-2 text-xs text-amber-700 bg-amber-50 rounded-md px-3 py-2">
              <div className="space-y-0.5">
                {warnings.map((w, i) => (
                  <p key={i}>• {w}</p>
                ))}
              </div>
            </div>
          )}

          {/* Members */}
          <div>
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">
              Members
            </p>
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-16">
                      Pos
                    </th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Instructor
                    </th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-36">
                      Role
                    </th>
                    <th className="px-3 py-2 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {[...council.members]
                    .sort((a, b) => a.position - b.position)
                    .map((member) => (
                      <tr key={member.userId} className="hover:bg-gray-50/50">
                        <td className="px-3 py-2">
                          <Dropdown
                            options={[1, 2, 3, 4]
                              .filter(
                                (p) =>
                                  p === member.position ||
                                  !usedPositions.has(p),
                              )
                              .map((p) => ({
                                value: String(p),
                                label: `#${p}`,
                              }))}
                            value={String(member.position)}
                            onChange={(v) =>
                              updateMemberPosition(member.userId, Number(v))
                            }
                            minWidth="60px"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-gray-900 truncate">
                                {member.academicTitle
                                  ? `${member.academicTitle} `
                                  : ''}
                                {member.fullName}
                              </p>
                              <p className="text-xs text-gray-400 truncate">
                                {member.email}
                              </p>
                            </div>
                            {member.isSupervisor && (
                              <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium rounded bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/10 flex-shrink-0">
                                Supervisor
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <Dropdown
                            options={ROLE_OPTIONS}
                            value={member.role}
                            onChange={(v) =>
                              updateMemberRole(
                                member.userId,
                                v as CouncilRole,
                              )
                            }
                            minWidth="120px"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <button
                            onClick={() => removeMember(member.userId)}
                            className="p-1 text-gray-400 hover:text-[#7C2946] transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            {/* Add Member */}
            {council.members.length < 4 && (
              <div className="mt-2">
                {showAddMember ? (
                  <div className="border border-gray-200 rounded-md p-3 space-y-2">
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
                        className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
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
                            className="w-full text-left px-2 py-1.5 text-sm text-gray-700 hover:bg-gray-50 rounded-md transition-colors"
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
          <div>
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">
              Theses ({council.theses.length})
            </p>
            {council.theses.length === 0 ? (
              <p className="text-xs text-gray-400 py-2">
                No theses in this council.
              </p>
            ) : (
              <div className="space-y-1">
                {council.theses.map((thesis) => (
                  <div
                    key={thesis.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-md hover:bg-gray-50"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-gray-900 truncate">
                        {thesis.thesisTitle || 'Untitled'}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-gray-400">
                        <span>{thesis.student1Name}</span>
                        {thesis.student2Name && (
                          <>
                            <span>·</span>
                            <span>{thesis.student2Name}</span>
                          </>
                        )}
                        <span>·</span>
                        <span>Sup: {thesis.supervisorName}</span>
                      </div>
                    </div>
                    {otherCouncils.length > 0 && (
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
                        minWidth="120px"
                      />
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
