import { useState, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { usePeriod } from '../../contexts/PeriodContext';
import { useSetNavbarInfo } from '../../contexts/NavbarInfoContext';
import {
  useDefenseCommittees,
  useDefenseCommittee,
  useDeleteDefenseCommittee,
  useRemoveThesisFromCommittee,
} from '../../hooks/useDefenseCommittees';
import PageHeader from '../../components/common/PageHeader';
import TableHeader from '../../components/common/TableHeader';
import Button from '../../components/common/Button';
import ConfirmModal from '../../components/common/ConfirmModal';
import ThesisStatusBadge from '../../components/thesis/ThesisStatusBadge';
import AssignThesesModal from '../../components/admin/AssignThesesModal';
import CommitteeGenerationOverview from '../../components/admin/CommitteeGenerationOverview';
import DraftReviewPanel from '../../components/admin/DraftReviewPanel';
import { exportFromServer } from '../../utils/export';
import { DefenseCommittee, DraftCommittee, CommitteeRole, GenerateDraftResponse } from '../../types';
import {
  Plus,
  ArrowLeft,
  Users,
  FileText,
  Trash2,
  Shield,
  BookOpen,
  Settings,
  Download,
} from 'lucide-react';

const ROLE_COLORS: Record<CommitteeRole, string> = {
  CHAIR: 'bg-indigo-50 text-indigo-700 ring-indigo-600/10',
  SECRETARY: 'bg-blue-50 text-blue-700 ring-blue-600/10',
  MEMBER: 'bg-gray-100 text-gray-600 ring-gray-500/10',
};
const ROLE_LABELS: Record<CommitteeRole, string> = {
  CHAIR: 'Chair',
  SECRETARY: 'Secretary',
  MEMBER: 'Member',
};

function RoleBadge({ role }: { role: CommitteeRole }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-md ring-1 ring-inset ${ROLE_COLORS[role]}`}
    >
      {ROLE_LABELS[role]}
    </span>
  );
}

export default function DefenseCommittees() {
  const { currentPeriod } = usePeriod();

  useSetNavbarInfo('Defense Committees', (
    <div className="space-y-4">
      <p className="text-xs text-gray-500">
        Generate defense committees automatically, then review and finalize. Each committee evaluates theses during a defense session.
      </p>
      <div>
        <p className="text-xs font-semibold text-gray-900 mb-1.5">How it works</p>
        <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
          <li>Configure committee size and theses per committee, then click Generate</li>
          <li>Algorithm groups theses by domain and assigns instructors optimally</li>
          <li>Review the draft: adjust members, roles, positions, move theses</li>
          <li>Assign Chair and Secretary for each committee, then Create All</li>
          <li>All eligible theses transition to Defense Scheduled</li>
          <li>Cannot delete committees or remove theses once grading has started</li>
        </ul>
      </div>
    </div>
  ));
  const [selectedCommitteeId, setSelectedCommitteeId] = useState<string | null>(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [deleteCommitteeId, setDeleteCommitteeId] = useState<string | null>(null);
  const [removeThesis, setRemoveThesis] = useState<{
    committeeId: string;
    thesisId: string;
  } | null>(null);
  const [draftState, setDraftState] = useState<{ drafts: DraftCommittee[]; canApply: boolean; warnings: string[] } | null>(null);
  const [isExportingSummary, setIsExportingSummary] = useState(false);

  const handleExportGradeSummary = useCallback(async () => {
    if (!selectedCommitteeId) return;
    setIsExportingSummary(true);
    try {
      await exportFromServer(
        `/defense-councils/${selectedCommitteeId}/export/grade-summary`,
        {},
        `committee-grade-summary-${selectedCommitteeId}.xlsx`,
      );
      toast.success('Grade summary exported');
    } catch {
      toast.error('Failed to export grade summary');
    } finally {
      setIsExportingSummary(false);
    }
  }, [selectedCommitteeId]);

  const handleGenerated = (result: GenerateDraftResponse) => {
    setDraftState({ drafts: result.councils, canApply: result.canApply, warnings: result.warnings ?? [] });
  };
  const [showConfigView, setShowConfigView] = useState(false);

  const { data: committees, isLoading } = useDefenseCommittees(currentPeriod?.id || '');
  const { data: committeeDetail, isLoading: loadingDetail } = useDefenseCommittee(
    selectedCommitteeId || '',
  );
  const deleteMutation = useDeleteDefenseCommittee();
  const removeMutation = useRemoveThesisFromCommittee();

  const handleDeleteCommittee = async () => {
    if (!deleteCommitteeId) return;
    try {
      await deleteMutation.mutateAsync(deleteCommitteeId);
      setDeleteCommitteeId(null);
      if (selectedCommitteeId === deleteCommitteeId) setSelectedCommitteeId(null);
    } catch {
      // Error handled by interceptor
    }
  };

  const handleRemoveThesis = async () => {
    if (!removeThesis) return;
    try {
      await removeMutation.mutateAsync(removeThesis);
      setRemoveThesis(null);
    } catch {
      // Error handled by interceptor
    }
  };

  // ─── Draft Review View ──────────────────────────────────────
  if (draftState) {
    return (
      <div className="space-y-4">
        <PageHeader title="Defense Committees" />
        <DraftReviewPanel
          drafts={draftState.drafts}
          canApply={draftState.canApply}
          stalenessWarnings={draftState.warnings}
          onUpdateDrafts={(drafts) => setDraftState((prev) => prev ? { ...prev, drafts } : null)}
          onDiscard={() => setDraftState(null)}
          onCreated={() => { setDraftState(null); setShowConfigView(false); }}
        />
      </div>
    );
  }

  // ─── Config View ────────────────────────────────────────────
  if (showConfigView) {
    return (
      <div className="space-y-4">
        <PageHeader title="Defense Committees" />
        <CommitteeGenerationOverview onGenerated={handleGenerated} />
      </div>
    );
  }

  // ─── Detail View ───────────────────────────────────────────
  if (selectedCommitteeId) {
    return (
      <div className="space-y-4">
        <PageHeader title="Defense Committees">
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={handleExportGradeSummary}
              isLoading={isExportingSummary}
              disabled={isExportingSummary}
            >
              <Download className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
              Export Grade Summary
            </Button>
            <Button onClick={() => setShowAssignModal(true)}>
              <Plus className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
              Assign Theses
            </Button>
            <Button variant="danger" onClick={() => setDeleteCommitteeId(selectedCommitteeId)}>
              <Trash2 className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
              Delete
            </Button>
          </div>
        </PageHeader>

        <button
          onClick={() => setSelectedCommitteeId(null)}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#7C2946] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          Back to committees
        </button>

        {loadingDetail ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
          </div>
        ) : !committeeDetail ? (
          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-sm text-gray-600">Committee not found.</p>
          </div>
        ) : (
          <>
            {/* Committee Header */}
            <div className="bg-white rounded-lg shadow-sm px-6 py-4">
              <h2 className="text-lg font-semibold text-gray-900">{committeeDetail.name}</h2>
              <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                <span>{committeeDetail.members.length} members</span>
                <span>·</span>
                <span>{committeeDetail.theses?.length || 0} theses assigned</span>
              </div>
            </div>

            {/* Members */}
            <div className="bg-white rounded-lg shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100">
                <h3 className="text-sm font-semibold text-gray-900">Committee Members</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <TableHeader>Instructor</TableHeader>
                      <TableHeader>Role</TableHeader>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {[...committeeDetail.members]
                      .sort((a, b) => {
                        const order: Record<string, number> = { CHAIR: 0, SECRETARY: 1, MEMBER: 2 };
                        return (order[a.role] ?? 3) - (order[b.role] ?? 3);
                      })
                      .map(member => (
                        <tr key={member.id} className="hover:bg-gray-50/50">
                          <td className="px-4 py-2">
                            <p className="text-sm font-medium text-gray-900 leading-tight">
                              {member.user.academicTitle
                                ? `${member.user.academicTitle} `
                                : ''}
                              {member.user.fullName}
                            </p>
                            {member.user.email && (
                              <p className="text-xs text-gray-500 leading-tight">{member.user.email}</p>
                            )}
                          </td>
                          <td className="px-4 py-2">
                            <RoleBadge role={member.role} />
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Theses */}
            <div className="bg-white rounded-lg shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100">
                <h3 className="text-sm font-semibold text-gray-900">Assigned Theses</h3>
              </div>
              {!committeeDetail.theses || committeeDetail.theses.length === 0 ? (
                <div className="py-8 text-center">
                  <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
                  <p className="text-sm text-gray-600">
                    No theses assigned to this committee yet.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <TableHeader>Students</TableHeader>
                        <TableHeader>Thesis</TableHeader>
                        <TableHeader>Supervisor</TableHeader>
                        <TableHeader>Status</TableHeader>
                        <TableHeader className="w-24" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {committeeDetail.theses.map(ct => {
                        const t = ct.thesis;
                        const isGraded = t.status === 'COMPLETED' || t.status === 'FAILED';
                        return (
                          <tr key={ct.id} className="hover:bg-gray-50/50">
                            <td className="px-4 py-2">
                              <p className="text-sm font-medium text-gray-900 leading-tight">
                                {t.studentName}
                              </p>
                              <p className="text-xs text-gray-500 leading-tight">{t.studentUserId}</p>
                            </td>
                            <td className="px-4 py-2">
                              <p className="text-sm text-gray-900 max-w-xs truncate">
                                {t.thesisTitle || 'Untitled'}
                              </p>
                            </td>
                            <td className="px-4 py-2">
                              <p className="text-sm text-gray-700">
                                {t.instructor?.academicTitle
                                  ? `${t.instructor.academicTitle} `
                                  : ''}
                                {t.instructor?.fullName || '—'}
                              </p>
                            </td>
                            <td className="px-4 py-2">
                              <ThesisStatusBadge status={t.status} size="sm" />
                            </td>
                            <td className="px-4 py-2 whitespace-nowrap">
                              <button
                                onClick={() =>
                                  setRemoveThesis({
                                    committeeId: selectedCommitteeId,
                                    thesisId: ct.thesisId,
                                  })
                                }
                                disabled={isGraded}
                                className={`text-xs font-medium transition-colors ${
                                  isGraded
                                    ? 'text-gray-300 cursor-not-allowed'
                                    : 'text-gray-500 hover:text-[#7C2946]'
                                }`}
                              >
                                Remove
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {showAssignModal && selectedCommitteeId && (
          <AssignThesesModal
            isOpen={showAssignModal}
            onClose={() => setShowAssignModal(false)}
            committeeId={selectedCommitteeId}
          />
        )}

        <ConfirmModal
          isOpen={!!deleteCommitteeId}
          onClose={() => setDeleteCommitteeId(null)}
          onConfirm={handleDeleteCommittee}
          title="Delete Committee"
          message="Are you sure you want to delete this committee? Assigned theses will revert to Eligible for Defense. This cannot be undone."
          variant="danger"
          isLoading={deleteMutation.isPending}
        />

        <ConfirmModal
          isOpen={!!removeThesis}
          onClose={() => setRemoveThesis(null)}
          onConfirm={handleRemoveThesis}
          title="Remove Thesis"
          message="Are you sure you want to remove this thesis from the committee? Its status will revert to Eligible for Defense."
          variant="warning"
          isLoading={removeMutation.isPending}
        />
      </div>
    );
  }

  // ─── List View ─────────────────────────────────────────────
  return (
    <div className="space-y-4">
      <PageHeader title="Defense Committees" />
      <div className="flex justify-end">
        <Button variant="danger" onClick={() => setShowConfigView(true)}>
          <Settings className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
          Generate Committees
        </Button>
      </div>

      {/* Committee List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
        </div>
      ) : !committees || committees.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <Shield className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-sm text-gray-600">No defense committees created yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {committees.map(committee => (
            <CommitteeCard
              key={committee.id}
              committee={committee}
              onClick={() => setSelectedCommitteeId(committee.id)}
            />
          ))}
        </div>
      )}

    </div>
  );
}

// ─── Sub-components ────────────────────────────────────────

const ROLE_ORDER: Record<string, number> = { CHAIR: 0, SECRETARY: 1, MEMBER: 2 };

function CommitteeCard({
  committee,
  onClick,
}: {
  committee: DefenseCommittee;
  onClick: () => void;
}) {
  const sorted = [...committee.members].sort(
    (a, b) => (ROLE_ORDER[a.role] ?? 3) - (ROLE_ORDER[b.role] ?? 3),
  );
  const thesisCount = committee._count?.theses || 0;

  return (
    <button
      onClick={onClick}
      className="bg-white rounded-lg border border-gray-200 p-4 text-left hover:shadow-md hover:border-gray-300 transition-all duration-150"
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-[15px] font-bold text-gray-900">{committee.name}</h3>
        <span className="text-[11px] text-gray-400 font-medium">
          {thesisCount} thesis{thesisCount !== 1 ? 'es' : ''}
        </span>
      </div>

      <div className="space-y-1.5 mb-3">
        {sorted.map(member => (
          <div key={member.id} className="flex items-center gap-2">
            <span className="text-sm text-gray-700 truncate flex-1">
              {member.user.academicTitle ? `${member.user.academicTitle} ` : ''}
              {member.user.fullName}
            </span>
            <RoleBadge role={member.role} />
          </div>
        ))}
      </div>

      <div className="pt-2.5 border-t border-gray-100">
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <Users className="h-3 w-3" strokeWidth={1.5} />
          <span>{committee.members.length} members</span>
          <span>·</span>
          <BookOpen className="h-3 w-3" strokeWidth={1.5} />
          <span>{thesisCount} theses</span>
        </div>
      </div>
    </button>
  );
}
