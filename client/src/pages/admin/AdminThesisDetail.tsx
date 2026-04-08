import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import Button from '../../components/common/Button';
import ConfirmModal from '../../components/common/ConfirmModal';
import ThesisStatusBadge from '../../components/thesis/ThesisStatusBadge';
import AssignReviewerModal from '../../components/admin/AssignReviewerModal';
import { useThesisById } from '../../hooks/useThesis';
import { useThesisGrades } from '../../hooks/useThesisGrades';
import { useThesisReviewer, useRemoveReviewer } from '../../hooks/useThesisReviewers';
import { ArrowLeft, UserPlus, UserMinus } from 'lucide-react';
import type { ThesisStatus } from '../../types';

export default function AdminThesisDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showRemoveModal, setShowRemoveModal] = useState(false);

  const { data: thesis, isLoading: thesisLoading } = useThesisById(id || '');
  const { data: gradeData, isLoading: gradesLoading } = useThesisGrades(id || '');
  const { data: reviewerData } = useThesisReviewer(id || '');
  const removeMutation = useRemoveReviewer();

  if (thesisLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
      </div>
    );
  }

  if (!thesis) {
    return (
      <div className="space-y-4">
        <PageHeader title="Thesis Management" />
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <p className="text-sm text-gray-600">Thesis not found.</p>
        </div>
      </div>
    );
  }

  const handleRemoveReviewer = async () => {
    try {
      await removeMutation.mutateAsync(thesis.id);
      setShowRemoveModal(false);
    } catch {
      // Error toast handled by interceptor
    }
  };

  const reviewer = reviewerData?.reviewer;
  const canAssignReviewer = thesis.status === 'SUBMITTED';
  const canRemoveReviewer = thesis.status === 'PHASE1_GRADING' && !!reviewerData;
  const summary = gradeData?.summary;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Thesis Management"
        badge={<ThesisStatusBadge status={thesis.status} size="sm" />}
      >
        <button
          onClick={() => navigate('/admin/thesis-management')}
          className="flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-[#7C2946] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          Back to list
        </button>
      </PageHeader>

      <div className="max-w-4xl mx-auto space-y-4">
        {/* Thesis Header Card */}
        <div className="bg-white rounded-lg shadow-sm">
          <div className="px-6 py-5">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <h1 className="text-xl font-bold text-gray-900 leading-tight">
                  {thesis.thesisTitle || 'Untitled Thesis'}
                </h1>
                <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
                  <span>Created <span className="text-gray-600 font-medium">{new Date(thesis.createdAt).toLocaleDateString()}</span></span>
                  <span>·</span>
                  <ThesisStatusBadge status={thesis.status} size="sm" />
                </div>
              </div>
            </div>
          </div>

          {/* Stat grid */}
          <div className={`grid ${thesis.student2Name ? 'grid-cols-4' : 'grid-cols-3'} gap-px bg-gray-100 border-t border-gray-100`}>
            <div className="bg-white px-4 py-3">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Student 1</p>
              <p className="text-[13px] text-gray-900 font-medium truncate">{thesis.student1Name}</p>
              <p className="text-[11px] text-gray-400 truncate">{thesis.student1UserId}</p>
            </div>
            {thesis.student2Name && (
              <div className="bg-white px-4 py-3">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Student 2</p>
                <p className="text-[13px] text-gray-900 font-medium truncate">{thesis.student2Name}</p>
                <p className="text-[11px] text-gray-400 truncate">{thesis.student2UserId}</p>
              </div>
            )}
            <div className="bg-white px-4 py-3">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Supervisor</p>
              <p className="text-[13px] text-gray-900 font-medium truncate">
                {thesis.instructor?.fullName || thesis.instructorName || '—'}
              </p>
            </div>
            <div className="bg-white px-4 py-3">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Final Grade</p>
              {gradeData?.thesis?.finalGrade !== null && gradeData?.thesis?.finalGrade !== undefined ? (
                <p className={`text-[13px] font-medium ${gradeData.thesis.finalGrade >= 50 ? 'text-green-700' : 'text-red-700'}`}>
                  {gradeData.thesis.finalGrade.toFixed(1)}
                </p>
              ) : (
                <p className="text-[13px] text-gray-400">—</p>
              )}
            </div>
          </div>
        </div>

        {/* Reviewer Section */}
        <div className="bg-white rounded-lg shadow-sm">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Reviewer</h2>
            <div className="flex items-center gap-2">
              {canAssignReviewer && (
                <Button variant="primary" size="sm" onClick={() => setShowAssignModal(true)}>
                  <UserPlus className="h-3.5 w-3.5 mr-1" strokeWidth={1.5} />
                  Assign Reviewer
                </Button>
              )}
              {canRemoveReviewer && (
                <Button variant="secondary" size="sm" onClick={() => setShowRemoveModal(true)}>
                  <UserMinus className="h-3.5 w-3.5 mr-1" strokeWidth={1.5} />
                  Remove
                </Button>
              )}
            </div>
          </div>
          <div className="px-6 py-4">
            {reviewer ? (
              <div>
                <p className="text-sm font-medium text-gray-900">
                  {reviewer.academicTitle ? `${reviewer.academicTitle} ` : ''}{reviewer.fullName}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">{reviewer.email}</p>
              </div>
            ) : (
              <div className="text-center py-4">
                <UserPlus className="h-8 w-8 text-gray-300 mx-auto mb-2" strokeWidth={1.5} />
                <p className="text-sm text-gray-600">No reviewer assigned.</p>
                {thesis.status === 'SUBMITTED' && (
                  <p className="text-xs text-gray-500 mt-1">Assign a reviewer to start Phase 1 grading.</p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Grade Summary Section */}
        <div className="bg-white rounded-lg shadow-sm">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Grade Summary</h2>
          </div>
          <div className="px-6 py-4">
            {gradesLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7C2946]"></div>
              </div>
            ) : summary && summary.totalGrades > 0 ? (
              <div className="space-y-4">
                {/* Phase 1 Grades */}
                <div>
                  <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">Phase 1 — Supervisor & Reviewer</p>
                  <div className="grid grid-cols-3 gap-px bg-gray-100 rounded-lg overflow-hidden">
                    <div className="bg-white px-3 py-2">
                      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Supervisor</p>
                      <GradeValue score={summary.supervisorScore} />
                    </div>
                    <div className="bg-white px-3 py-2">
                      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Reviewer</p>
                      <GradeValue score={summary.reviewerScore} />
                    </div>
                    <div className="bg-white px-3 py-2">
                      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Phase 1 Avg</p>
                      <GradeValue score={summary.phase1Average} />
                    </div>
                  </div>
                </div>

                {/* Council Grades */}
                {summary.councilGrades.length > 0 && (
                  <div>
                    <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">Phase 2 — Defense Council</p>
                    <div className={`grid ${summary.councilGrades.length === 1 ? 'grid-cols-1' : summary.councilGrades.length === 2 ? 'grid-cols-2' : 'grid-cols-3'} gap-px bg-gray-100 rounded-lg overflow-hidden`}>
                      {summary.councilGrades.map((cg, idx) => (
                        <div key={idx} className="bg-white px-3 py-2">
                          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5 truncate">{cg.graderName}</p>
                          <GradeValue score={cg.score} />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Final Grade */}
                {summary.finalGrade !== null && (
                  <div className="pt-2 border-t border-gray-100">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-gray-900">Final Grade</p>
                      <p className={`text-xl font-bold tabular-nums ${summary.finalGrade >= 50 ? 'text-green-700' : 'text-red-700'}`}>
                        {summary.finalGrade.toFixed(1)}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-4">
                <p className="text-sm text-gray-600">No grades submitted yet.</p>
                <p className="text-xs text-gray-500 mt-1">
                  {gradingHint(thesis.status)}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Goals & Requirements */}
        {(thesis.goals || thesis.agreedRequirements) && (
          <div className="bg-white rounded-lg shadow-sm">
            <div className="px-6 py-4 border-b border-gray-100">
              <h2 className="text-sm font-semibold text-gray-900">Thesis Details</h2>
            </div>
            <div className="px-6 py-4 space-y-4">
              {thesis.goals && (
                <div>
                  <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Goals</p>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{thesis.goals}</p>
                </div>
              )}
              {thesis.agreedRequirements && (
                <div>
                  <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Agreed Requirements</p>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{thesis.agreedRequirements}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Assign Reviewer Modal */}
      {showAssignModal && thesis && (
        <AssignReviewerModal
          isOpen={showAssignModal}
          onClose={() => setShowAssignModal(false)}
          thesis={thesis}
        />
      )}

      {/* Remove Reviewer Confirmation */}
      <ConfirmModal
        isOpen={showRemoveModal}
        onClose={() => setShowRemoveModal(false)}
        onConfirm={handleRemoveReviewer}
        title="Remove Reviewer"
        message="Are you sure you want to remove the reviewer from this thesis? This will revert the thesis status back to Submitted."
        variant="warning"
        isLoading={removeMutation.isPending}
      />
    </div>
  );
}

function GradeValue({ score }: { score: number | null }) {
  if (score === null || score === undefined) {
    return <p className="text-[13px] text-gray-400">—</p>;
  }
  return (
    <p className={`text-[13px] font-medium tabular-nums ${score >= 50 ? 'text-gray-900' : 'text-red-600'}`}>
      {score}
    </p>
  );
}

function gradingHint(status: ThesisStatus): string {
  switch (status) {
    case 'IN_PROGRESS':
      return 'Thesis must be submitted first.';
    case 'SUBMITTED':
      return 'Assign a reviewer to start Phase 1 grading.';
    case 'PHASE1_GRADING':
      return 'Waiting for supervisor and reviewer grades.';
    default:
      return '';
  }
}
