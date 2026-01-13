import { CheckCircle, Clock, FileText, Circle } from 'lucide-react';
import { Thesis, ThesisStatus } from '../../types';

interface ThesisProgressCardProps {
  thesis: Thesis;
}

const statusSteps: { status: ThesisStatus; label: string; description: string }[] = [
  { status: 'IN_PROGRESS', label: 'In Progress', description: 'Working on thesis' },
  { status: 'PHASE1_SUBMITTED', label: 'Phase 1', description: 'Preliminary report submitted' },
  { status: 'PHASE2_SUBMITTED', label: 'Phase 2', description: 'Final report submitted' },
  { status: 'COMPLETED', label: 'Completed', description: 'Thesis finished' },
];

export default function ThesisProgressCard({ thesis }: ThesisProgressCardProps) {
  const currentIndex = statusSteps.findIndex((s) => s.status === thesis.status);

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-6">Progress</h2>

      {/* Progress Steps */}
      <div className="relative">
        {/* Progress Line */}
        <div className="absolute top-5 left-0 right-0 h-0.5 bg-gray-200">
          <div
            className="h-full bg-[#7C2946] transition-all duration-500"
            style={{ width: `${(currentIndex / (statusSteps.length - 1)) * 100}%` }}
          />
        </div>

        {/* Steps */}
        <div className="relative flex justify-between">
          {statusSteps.map((step, index) => {
            const isCompleted = index < currentIndex;
            const isCurrent = index === currentIndex;
            const isPending = index > currentIndex;

            return (
              <div key={step.status} className="flex flex-col items-center">
                {/* Icon */}
                <div
                  className={`relative z-10 flex items-center justify-center w-10 h-10 rounded-full border-2 transition-colors ${
                    isCompleted
                      ? 'bg-[#7C2946] border-[#7C2946]'
                      : isCurrent
                      ? 'bg-white border-[#7C2946]'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  {isCompleted ? (
                    <CheckCircle className="w-5 h-5 text-white" />
                  ) : isCurrent ? (
                    <Clock className="w-5 h-5 text-[#7C2946]" />
                  ) : (
                    <Circle className="w-5 h-5 text-gray-300" />
                  )}
                </div>

                {/* Label */}
                <div className="mt-3 text-center">
                  <p
                    className={`text-sm font-medium ${
                      isCompleted || isCurrent ? 'text-gray-900' : 'text-gray-400'
                    }`}
                  >
                    {step.label}
                  </p>
                  <p
                    className={`text-xs mt-0.5 ${
                      isCompleted || isCurrent ? 'text-gray-500' : 'text-gray-400'
                    }`}
                  >
                    {step.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Phase Timestamps */}
      {(thesis.phase1SubmittedAt || thesis.phase2SubmittedAt || thesis.completedAt) && (
        <div className="mt-6 pt-4 border-t border-gray-100">
          <div className="grid grid-cols-3 gap-4 text-sm">
            {thesis.phase1SubmittedAt && (
              <div>
                <p className="text-gray-500">Phase 1 Submitted</p>
                <p className="font-medium text-gray-900">
                  {new Date(thesis.phase1SubmittedAt).toLocaleDateString()}
                </p>
              </div>
            )}
            {thesis.phase2SubmittedAt && (
              <div>
                <p className="text-gray-500">Phase 2 Submitted</p>
                <p className="font-medium text-gray-900">
                  {new Date(thesis.phase2SubmittedAt).toLocaleDateString()}
                </p>
              </div>
            )}
            {thesis.completedAt && (
              <div>
                <p className="text-gray-500">Completed</p>
                <p className="font-medium text-gray-900">
                  {new Date(thesis.completedAt).toLocaleDateString()}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

