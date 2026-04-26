import { useState } from 'react';
import { usePeriod } from '../../contexts/PeriodContext';
import { useSetNavbarInfo } from '../../contexts/NavbarInfoContext';
import {
  useDefenseCouncils,
  useDefenseCouncil,
  useDeleteDefenseCouncil,
  useRemoveThesisFromCouncil,
} from '../../hooks/useDefenseCouncils';
import PageHeader from '../../components/common/PageHeader';
import TableHeader from '../../components/common/TableHeader';
import Button from '../../components/common/Button';
import ConfirmModal from '../../components/common/ConfirmModal';
import ThesisStatusBadge from '../../components/thesis/ThesisStatusBadge';
import AssignThesesModal from '../../components/admin/AssignThesesModal';
import CouncilGenerationOverview from '../../components/admin/CouncilGenerationOverview';
import DraftReviewPanel from '../../components/admin/DraftReviewPanel';
import { DefenseCouncil, DraftCouncil, CouncilRole } from '../../types';
import {
  Plus,
  ArrowLeft,
  Users,
  FileText,
  Trash2,
  Shield,
  BookOpen,
  ChevronRight,
  Settings,
} from 'lucide-react';

const ROLE_COLORS: Record<CouncilRole, string> = {
  CHAIR: 'bg-indigo-50 text-indigo-700 ring-indigo-600/10',
  SECRETARY: 'bg-blue-50 text-blue-700 ring-blue-600/10',
  MEMBER: 'bg-gray-100 text-gray-600 ring-gray-500/10',
};
const ROLE_LABELS: Record<CouncilRole, string> = {
  CHAIR: 'Chair',
  SECRETARY: 'Secretary',
  MEMBER: 'Member',
};

function RoleBadge({ role }: { role: CouncilRole }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-md ring-1 ring-inset ${ROLE_COLORS[role]}`}
    >
      {ROLE_LABELS[role]}
    </span>
  );
}

export default function DefenseCouncils() {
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
  const [selectedCouncilId, setSelectedCouncilId] = useState<string | null>(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [deleteCouncilId, setDeleteCouncilId] = useState<string | null>(null);
  const [removeThesis, setRemoveThesis] = useState<{
    councilId: string;
    thesisId: string;
  } | null>(null);
  const [draftCouncils, setDraftCouncils] = useState<DraftCouncil[] | null>(null);
  const [showConfigView, setShowConfigView] = useState(false);

  const { data: councils, isLoading } = useDefenseCouncils(currentPeriod?.id || '');
  const { data: councilDetail, isLoading: loadingDetail } = useDefenseCouncil(
    selectedCouncilId || '',
  );
  const deleteMutation = useDeleteDefenseCouncil();
  const removeMutation = useRemoveThesisFromCouncil();

  const handleDeleteCouncil = async () => {
    if (!deleteCouncilId) return;
    try {
      await deleteMutation.mutateAsync(deleteCouncilId);
      setDeleteCouncilId(null);
      if (selectedCouncilId === deleteCouncilId) setSelectedCouncilId(null);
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

  // ─── Breadcrumb helper ───────────────────────────────────
  const Breadcrumb = ({ items }: { items: { label: string; onClick?: () => void }[] }) => (
    <div className="flex items-center gap-1 text-xs">
      {items.map((item, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight className="h-3 w-3 text-gray-400" strokeWidth={1.5} />}
          {item.onClick ? (
            <button
              onClick={item.onClick}
              className="text-gray-500 hover:text-[#7C2946] transition-colors"
            >
              {item.label}
            </button>
          ) : (
            <span className="text-gray-700 font-medium">{item.label}</span>
          )}
        </span>
      ))}
    </div>
  );

  // ─── Draft Review View ──────────────────────────────────────
  if (draftCouncils) {
    return (
      <div className="space-y-4">
        <PageHeader title="Defense Committees" />
        <Breadcrumb items={[
          { label: 'Committee list', onClick: () => { setDraftCouncils(null); setShowConfigView(false); } },
          { label: 'Committee Configuration', onClick: () => setDraftCouncils(null) },
          { label: 'Committee Draft' },
        ]} />
        <DraftReviewPanel
          drafts={draftCouncils}
          onUpdateDrafts={setDraftCouncils}
          onDiscard={() => setDraftCouncils(null)}
          onCreated={() => { setDraftCouncils(null); setShowConfigView(false); }}
        />
      </div>
    );
  }

  // ─── Config View ────────────────────────────────────────────
  if (showConfigView) {
    return (
      <div className="space-y-4">
        <PageHeader title="Defense Committees" />
        <Breadcrumb items={[
          { label: 'Committee list', onClick: () => setShowConfigView(false) },
          { label: 'Committee Configuration' },
        ]} />
        <CouncilGenerationOverview onGenerated={setDraftCouncils} />
      </div>
    );
  }

  // ─── Detail View ───────────────────────────────────────────
  if (selectedCouncilId) {
    return (
      <div className="space-y-4">
        <PageHeader title="Defense Councils">
          <div className="flex items-center gap-2">
            <Button onClick={() => setShowAssignModal(true)}>
              <Plus className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
              Assign Theses
            </Button>
            <Button variant="danger" onClick={() => setDeleteCouncilId(selectedCouncilId)}>
              <Trash2 className="h-3.5 w-3.5 mr-1.5" strokeWidth={1.5} />
              Delete
            </Button>
          </div>
        </PageHeader>

        <button
          onClick={() => setSelectedCouncilId(null)}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#7C2946] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          Back to committees
        </button>

        {loadingDetail ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
          </div>
        ) : !councilDetail ? (
          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-sm text-gray-600">Committee not found.</p>
          </div>
        ) : (
          <>
            {/* Committee Header */}
            <div className="bg-white rounded-lg shadow-sm px-6 py-4">
              <h2 className="text-lg font-semibold text-gray-900">{councilDetail.name}</h2>
              <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                <span>{councilDetail.members.length} members</span>
                <span>·</span>
                <span>{councilDetail.theses?.length || 0} theses assigned</span>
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
                      <TableHeader>Position</TableHeader>
                      <TableHeader>Instructor</TableHeader>
                      <TableHeader>Role</TableHeader>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {[...councilDetail.members]
                      .sort((a, b) => a.position - b.position)
                      .map(member => (
                        <tr key={member.id} className="hover:bg-gray-50/50">
                          <td className="px-4 py-2">
                            <span className="text-sm font-medium text-gray-900">
                              Member {member.position}
                            </span>
                          </td>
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
              {!councilDetail.theses || councilDetail.theses.length === 0 ? (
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
                      {councilDetail.theses.map(ct => {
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
                                    councilId: selectedCouncilId,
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

        {showAssignModal && selectedCouncilId && (
          <AssignThesesModal
            isOpen={showAssignModal}
            onClose={() => setShowAssignModal(false)}
            councilId={selectedCouncilId}
          />
        )}

        <ConfirmModal
          isOpen={!!deleteCouncilId}
          onClose={() => setDeleteCouncilId(null)}
          onConfirm={handleDeleteCouncil}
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
      <PageHeader title="Defense Committees">
        <button
          onClick={() => setShowConfigView(true)}
          className="flex items-center gap-1.5 text-xs font-medium text-gray-700 hover:text-[#7C2946] hover:bg-gray-50 px-3 py-1.5 rounded-md transition-colors"
        >
          <Settings className="h-3.5 w-3.5" strokeWidth={1.5} />
          Generate Committees
        </button>
      </PageHeader>

      {/* Committee List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
        </div>
      ) : !councils || councils.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <Shield className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-sm text-gray-600">No defense committees created yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {councils.map(council => (
            <CouncilCard
              key={council.id}
              council={council}
              onClick={() => setSelectedCouncilId(council.id)}
            />
          ))}
        </div>
      )}

    </div>
  );
}

// ─── Sub-components ────────────────────────────────────────

function CouncilCard({
  council,
  onClick,
}: {
  council: DefenseCouncil;
  onClick: () => void;
}) {
  const sorted = [...council.members].sort((a, b) => a.position - b.position);
  const thesisCount = council._count?.theses || 0;

  return (
    <button
      onClick={onClick}
      className="bg-white rounded-lg border border-gray-200 p-4 text-left hover:shadow-md hover:border-gray-300 transition-all duration-150"
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-[15px] font-bold text-gray-900">{council.name}</h3>
        <span className="text-[11px] text-gray-400 font-medium">
          {thesisCount} thesis{thesisCount !== 1 ? 'es' : ''}
        </span>
      </div>

      <div className="space-y-1.5 mb-3">
        {sorted.map(member => (
          <div key={member.id} className="flex items-center gap-2">
            <span className="text-xs text-gray-400 w-10 flex-shrink-0 tabular-nums">
              #{member.position}
            </span>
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
          <span>{council.members.length} members</span>
          <span>·</span>
          <BookOpen className="h-3 w-3" strokeWidth={1.5} />
          <span>{thesisCount} theses</span>
        </div>
      </div>
    </button>
  );
}
