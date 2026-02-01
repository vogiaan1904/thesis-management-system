import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { FileText, User, Users, BookOpen, ArrowLeft, Calendar, Mail, Phone, Edit, AlertTriangle } from 'lucide-react';
import { useMyThesis } from '../../hooks/useThesis';
import { usePeriod } from '../../contexts/PeriodContext';
import { useAuth } from '../../contexts/AuthContext';
import ThesisProgressCard from '../../components/thesis/ThesisProgressCard';
import ThesisDeadlineBanner from '../../components/thesis/ThesisDeadlineBanner';
import SubmissionForm from '../../components/thesis/SubmissionForm';
import SubmissionList from '../../components/thesis/SubmissionList';
import RegistrationFormSignatures from '../../components/student/RegistrationFormSignatures';
import { Card, CardHeader, CardBody } from '../../components/common/Card';

export default function MyThesis() {
  const { currentPeriod } = usePeriod();
  const { user } = useAuth();
  const { data: thesis, isLoading, refetch } = useMyThesis(currentPeriod?.id);

  // Extract the current student's registration from the registrations array
  // For team theses, the API returns `registrations` (array) instead of `registration` (single)
  // We find the registration that belongs to the current logged-in student
  const currentStudentRegistration = useMemo(() => {
    // First check if single registration exists (legacy/single-student flow)
    if (thesis?.registration) {
      return thesis.registration;
    }

    // For team theses, find the current student's registration from the array
    if (thesis?.registrations && thesis.registrations.length > 0 && user?.id) {
      // Find registration matching the current user's database ID
      const found = thesis.registrations.find(reg => reg.studentId === user.id);
      if (found) {
        return {
          id: found.id,
          status: found.status,
          student: found.student,
          topic: found.topic,
        };
      }
      // Fallback: use the first registration if no match found
      const first = thesis.registrations[0];
      return {
        id: first.id,
        status: first.status,
        student: first.student,
        topic: first.topic,
      };
    }

    return null;
  }, [thesis?.registration, thesis?.registrations, user?.id]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946] mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading thesis...</p>
        </div>
      </div>
    );
  }

  if (!thesis) {
    return (
      <div className="max-w-2xl mx-auto py-20 text-center">
        <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">No Active Thesis</h2>
        <p className="text-gray-600 mb-6">
          You don't have a verified thesis registration yet. Once your registration is
          verified, you'll be able to track your progress and submit deliverables here.
        </p>
        <Link
          to="/student"
          className="inline-flex items-center px-4 py-2 bg-[#7C2946] text-white rounded-lg hover:bg-[#6a2039] transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          View Applications
        </Link>
      </div>
    );
  }

  // Use thesis.period directly for deadlines (always available from API response)
  const deadlines = {
    phase1Deadline: thesis.period?.phase1Deadline,
    phase2Deadline: thesis.period?.phase2Deadline,
  };

  const phase1Submissions = thesis.submissions?.filter((s) => s.phase === 1) || [];
  const phase2Submissions = thesis.submissions?.filter((s) => s.phase === 2) || [];

  // Determine which phase is active
  const isPhase1Active = thesis.status === 'IN_PROGRESS';
  const isPhase2Active = thesis.status === 'PHASE1_SUBMITTED';
  const isCompleted = thesis.status === 'COMPLETED' || thesis.status === 'PHASE2_SUBMITTED';

  // Check if submissions are allowed based on deadlines
  const now = new Date();
  const phase1DeadlinePassed = deadlines.phase1Deadline
    ? now > new Date(deadlines.phase1Deadline)
    : false;
  const phase2DeadlinePassed = deadlines.phase2Deadline
    ? now > new Date(deadlines.phase2Deadline)
    : false;

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        to="/student"
        className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900"
      >
        <ArrowLeft className="w-4 h-4 mr-1" />
        Back to Dashboard
      </Link>

      {/* Deadline Banner */}
      <ThesisDeadlineBanner deadlines={deadlines} currentStatus={thesis.status} />

      {/* Progress Card */}
      <ThesisProgressCard thesis={thesis} />

      {/* Thesis Topic Overview - Combined Topic + Contact Info */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">Thesis Topic Overview</h2>
            <Link
              to={`/thesis/${thesis.id}/edit`}
              className="flex items-center space-x-1 text-sm text-[#7C2946] hover:text-[#5a1f33]"
            >
              <Edit className="h-4 w-4" strokeWidth={1.5} />
              <span>Edit Information</span>
            </Link>
          </div>
        </CardHeader>
        <CardBody>
          <div className="space-y-6">
            {/* Thesis Project Title */}
            <div>
              <h3 className="text-lg font-medium text-gray-900">
                {thesis.thesisTitle || thesis.registration?.topic?.titleVn}
              </h3>
              {thesis.registration?.topic?.titleEn && (
                <p className="text-gray-600 italic">
                  {thesis.registration.topic.titleEn}
                </p>
              )}
            </div>

            {/* Project Details */}
            {(thesis.goals || thesis.agreedRequirements) && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-3">
                {thesis.goals && (
                  <div>
                    <h4 className="text-sm font-semibold text-gray-700 mb-1">Goals & Objectives</h4>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{thesis.goals}</p>
                  </div>
                )}
                {thesis.agreedRequirements && (
                  <div>
                    <h4 className="text-sm font-semibold text-gray-700 mb-1">Agreed Requirements</h4>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{thesis.agreedRequirements}</p>
                  </div>
                )}
              </div>
            )}

            {/* Topic Metadata */}
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="flex items-center space-x-2">
                <BookOpen className="w-4 h-4 text-gray-400" />
                <span className="text-gray-600">
                  Code: {thesis.registration?.topic?.topicCode}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <Calendar className="w-4 h-4 text-gray-400" />
                <span className="text-gray-600">
                  Semester: {thesis.registration?.topic?.periodRef?.code}
                </span>
              </div>
            </div>

            {/* Instructor */}
            {thesis.registration?.topic?.instructor && (
              <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <div className="h-10 w-10 rounded-full bg-[#7C2946]/10 flex items-center justify-center">
                  <User className="h-5 w-5 text-[#7C2946]" />
                </div>
                <div>
                  <p className="font-medium text-gray-900">
                    {thesis.registration.topic.instructor.fullName}
                  </p>
                  <p className="text-sm text-gray-500">
                    {thesis.registration.topic.instructor.email}
                  </p>
                </div>
              </div>
            )}

            {/* Students Section */}
            <div className="border-t pt-4">
              <h4 className="text-sm font-medium text-gray-700 mb-3">Students & Contact Information</h4>

              {/* Contact Info Warning */}
              {(!thesis.student1PersonalEmail || !thesis.student1Phone) && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4">
                  <div className="flex items-start space-x-3">
                    <AlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" strokeWidth={1.5} />
                    <div>
                      <p className="text-sm font-medium text-amber-800">
                        Contact information incomplete
                      </p>
                      <p className="text-xs text-amber-700 mt-0.5">
                        Please add your email and phone number by clicking "Edit Information" above.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Student 1 */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="flex items-center space-x-2 mb-3">
                    <User className="h-4 w-4 text-[#7C2946]" strokeWidth={1.5} />
                    <span className="text-xs font-medium text-gray-500 uppercase">Student 1 (Primary)</span>
                  </div>
                  <p className="text-sm font-medium text-gray-900">{thesis.student1Name}</p>
                  <p className="text-xs text-gray-600 mb-2">{thesis.student1UserId}</p>
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2 text-xs">
                      <Mail className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
                      <span className={thesis.student1PersonalEmail ? 'text-gray-700' : 'text-gray-400 italic'}>
                        {thesis.student1PersonalEmail || 'No email provided'}
                      </span>
                    </div>
                    <div className="flex items-center space-x-2 text-xs">
                      <Phone className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
                      <span className={thesis.student1Phone ? 'text-gray-700' : 'text-gray-400 italic'}>
                        {thesis.student1Phone || 'No phone provided'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Student 2 (if exists) */}
                {thesis.student2Id && (
                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="flex items-center space-x-2 mb-3">
                      <Users className="h-4 w-4 text-[#7C2946]" strokeWidth={1.5} />
                      <span className="text-xs font-medium text-gray-500 uppercase">Student 2</span>
                    </div>
                    <p className="text-sm font-medium text-gray-900">{thesis.student2Name}</p>
                    <p className="text-xs text-gray-600 mb-2">{thesis.student2UserId}</p>
                    <div className="space-y-1">
                      <div className="flex items-center space-x-2 text-xs">
                        <Mail className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
                        <span className={thesis.student2PersonalEmail ? 'text-gray-700' : 'text-gray-400 italic'}>
                          {thesis.student2PersonalEmail || 'No email provided'}
                        </span>
                      </div>
                      <div className="flex items-center space-x-2 text-xs">
                        <Phone className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
                        <span className={thesis.student2Phone ? 'text-gray-700' : 'text-gray-400 italic'}>
                          {thesis.student2Phone || 'No phone provided'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Phase Requirements */}
            {(thesis.registration?.topic?.phase1Requirements ||
              thesis.registration?.topic?.phase2Requirements) && (
              <div className="border-t pt-4 space-y-3">
                {thesis.registration?.topic?.phase1Requirements && (
                  <div>
                    <h4 className="text-sm font-medium text-gray-700">
                      Phase 1 Requirements
                    </h4>
                    <p className="text-sm text-gray-600 whitespace-pre-line">
                      {thesis.registration.topic.phase1Requirements}
                    </p>
                  </div>
                )}
                {thesis.registration?.topic?.phase2Requirements && (
                  <div>
                    <h4 className="text-sm font-medium text-gray-700">
                      Phase 2 Requirements
                    </h4>
                    <p className="text-sm text-gray-600 whitespace-pre-line">
                      {thesis.registration.topic.phase2Requirements}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </CardBody>
      </Card>

      {/* Registration Form & Signatures */}
      {currentStudentRegistration?.id ? (
        <RegistrationFormSignatures
          registrationId={currentStudentRegistration.id}
          registrationStatus={currentStudentRegistration.status || 'VERIFIED'}
        />
      ) : (
        <Card>
          <CardBody>
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <div className="flex items-start space-x-3">
                <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" strokeWidth={1.5} />
                <div>
                  <p className="text-sm font-medium text-amber-800">
                    Registration Form Not Available
                  </p>
                  <p className="text-xs text-amber-700 mt-1">
                    The registration form and signature functionality is not available for this thesis.
                    This may be because the thesis registration has not been properly linked.
                    Please contact your instructor or admin for assistance.
                  </p>
                </div>
              </div>
            </div>
          </CardBody>
        </Card>
      )}

      {/* Phase Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Phase 1 */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">
                Phase 1: Preliminary Report
              </h2>
              {deadlines.phase1Deadline && (
                <span className="text-sm text-gray-500">
                  Due: {new Date(deadlines.phase1Deadline).toLocaleDateString()}
                </span>
              )}
            </div>
          </CardHeader>
          <CardBody>
            {/* Submissions */}
            <div className="mb-4">
              <h3 className="text-sm font-medium text-gray-700 mb-2">Submissions</h3>
              <SubmissionList
                submissions={phase1Submissions}
                thesisId={thesis.id}
                canDelete={isPhase1Active && !phase1DeadlinePassed}
              />
            </div>

            {/* Submission Form */}
            {isPhase1Active && (
              <div className="pt-4 border-t">
                <h3 className="text-sm font-medium text-gray-700 mb-3">
                  Add New Submission
                </h3>
                <SubmissionForm
                  thesisId={thesis.id}
                  phase={1}
                  onSuccess={() => refetch()}
                  disabled={phase1DeadlinePassed}
                />
                {phase1DeadlinePassed && (
                  <p className="text-sm text-red-600 mt-2">
                    Deadline has passed. Submissions are no longer accepted.
                  </p>
                )}
              </div>
            )}

            {!isPhase1Active && thesis.status !== 'IN_PROGRESS' && (
              <div className="pt-4 border-t">
                <p className="text-sm text-green-600 flex items-center">
                  <FileText className="w-4 h-4 mr-2" />
                  Phase 1 completed
                </p>
              </div>
            )}
          </CardBody>
        </Card>

        {/* Phase 2 */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">
                Phase 2: Final Report
              </h2>
              {deadlines.phase2Deadline && (
                <span className="text-sm text-gray-500">
                  Due: {new Date(deadlines.phase2Deadline).toLocaleDateString()}
                </span>
              )}
            </div>
          </CardHeader>
          <CardBody>
            {/* Submissions */}
            <div className="mb-4">
              <h3 className="text-sm font-medium text-gray-700 mb-2">Submissions</h3>
              <SubmissionList
                submissions={phase2Submissions}
                thesisId={thesis.id}
                canDelete={isPhase2Active && !phase2DeadlinePassed}
              />
            </div>

            {/* Submission Form */}
            {isPhase2Active && (
              <div className="pt-4 border-t">
                <h3 className="text-sm font-medium text-gray-700 mb-3">
                  Add New Submission
                </h3>
                <SubmissionForm
                  thesisId={thesis.id}
                  phase={2}
                  onSuccess={() => refetch()}
                  disabled={phase2DeadlinePassed}
                />
                {phase2DeadlinePassed && (
                  <p className="text-sm text-red-600 mt-2">
                    Deadline has passed. Submissions are no longer accepted.
                  </p>
                )}
              </div>
            )}

            {thesis.status === 'IN_PROGRESS' && (
              <div className="pt-4 border-t">
                <p className="text-sm text-gray-500">
                  Complete Phase 1 to unlock Phase 2 submissions.
                </p>
              </div>
            )}

            {isCompleted && (
              <div className="pt-4 border-t">
                <p className="text-sm text-green-600 flex items-center">
                  <FileText className="w-4 h-4 mr-2" />
                  Phase 2 completed
                </p>
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Notes Section */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold text-gray-900">Personal Notes</h2>
        </CardHeader>
        <CardBody>
          <p className="text-sm text-gray-500 mb-2">
            Keep track of your progress with personal notes (only visible to you).
          </p>
          <textarea
            value={thesis.notes || ''}
            placeholder="Add your personal notes here..."
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
            rows={4}
            readOnly
          />
          <p className="text-xs text-gray-400 mt-1">
            Note editing feature coming soon.
          </p>
        </CardBody>
      </Card>
    </div>
  );
}

