import React from "react";
import { X, Calendar, GraduationCap, Calculator, FileText } from "lucide-react";
import { BatchRequirement } from "../../types";

interface BatchRequirementDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  requirement: BatchRequirement | null;
}

const BatchRequirementDetailModal: React.FC<
  BatchRequirementDetailModalProps
> = ({ isOpen, onClose, requirement }) => {
  if (!isOpen || !requirement) return null;

  const minCredits = Math.ceil(
    (requirement.totalRequiredCredits - requirement.thesisCourseCredits) *
      requirement.minimumPercentage,
  );

  const majorNames = {
    ITITIT: "Information Technology",
    ITITCS: "Computer Science",
    ITITDS: "Data Science",
    ITICE: "Computer Engineering",
    ITINE: "Network Engineering",
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
        <div
          className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
          onClick={onClose}
        ></div>

        <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-2xl sm:w-full">
          <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-medium text-gray-900">
                Batch Requirement Details
              </h3>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>

            <div className="space-y-6">
              {/* Basic Information */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h4 className="text-sm font-semibold text-gray-900 mb-3 flex items-center">
                  <GraduationCap className="w-4 h-4 mr-2" strokeWidth={1.5} />
                  Basic Information
                </h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-500">Batch Year:</span>
                    <div className="font-medium text-gray-900">
                      {requirement.batchYear}
                    </div>
                  </div>
                  <div>
                    <span className="text-gray-500">Major:</span>
                    <div className="font-medium text-gray-900">
                      {majorNames[
                        requirement.major as keyof typeof majorNames
                      ] || requirement.major}
                    </div>
                  </div>
                  <div>
                    <span className="text-gray-500">Curriculum Version:</span>
                    <div className="font-medium text-gray-900">
                      {requirement.curriculumVersion || "Default"}
                    </div>
                  </div>
                </div>
              </div>

              {/* Credit Configuration */}
              <div className="bg-blue-50 rounded-lg p-4">
                <h4 className="text-sm font-semibold text-gray-900 mb-3 flex items-center">
                  <Calculator className="w-4 h-4 mr-2" strokeWidth={1.5} />
                  Credit Configuration
                </h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-500">
                      Total Required Credits:
                    </span>
                    <div className="font-semibold text-gray-900 text-lg">
                      {requirement.totalRequiredCredits}
                    </div>
                  </div>
                  <div>
                    <span className="text-gray-500">
                      Thesis Course Credits:
                    </span>
                    <div className="font-semibold text-gray-900 text-lg">
                      {requirement.thesisCourseCredits}
                    </div>
                  </div>
                  <div>
                    <span className="text-gray-500">Minimum Percentage:</span>
                    <div className="font-semibold text-gray-900 text-lg">
                      {(requirement.minimumPercentage * 100).toFixed(0)}%
                    </div>
                  </div>
                  <div>
                    <span className="text-gray-500">Calculated Minimum:</span>
                    <div className="font-semibold text-[#7C2946] text-lg">
                      ≥ {minCredits} credits
                    </div>
                  </div>
                </div>
              </div>

              {/* Formula Breakdown */}
              <div className="bg-green-50 rounded-lg p-4">
                <h4 className="text-sm font-semibold text-gray-900 mb-3">
                  Credit Verification Formula
                </h4>
                <div className="space-y-2">
                  <div className="text-sm text-gray-700">
                    <span className="font-mono bg-white px-2 py-1 rounded">
                      minimumCredits = Math.ceil((totalRequiredCredits -
                      thesisCourseCredits) × minimumPercentage)
                    </span>
                  </div>
                  <div className="text-sm text-gray-700">
                    <span className="font-mono bg-white px-2 py-1 rounded">
                      minimumCredits = Math.ceil((
                      {requirement.totalRequiredCredits} -{" "}
                      {requirement.thesisCourseCredits}) ×{" "}
                      {requirement.minimumPercentage})
                    </span>
                  </div>
                  <div className="text-sm text-gray-700">
                    <span className="font-mono bg-white px-2 py-1 rounded">
                      minimumCredits = Math.ceil(
                      {requirement.totalRequiredCredits -
                        requirement.thesisCourseCredits}{" "}
                      × {requirement.minimumPercentage})
                    </span>
                  </div>
                  <div className="text-sm text-gray-700">
                    <span className="font-mono bg-white px-2 py-1 rounded text-[#7C2946] font-semibold">
                      minimumCredits = {minCredits}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-gray-600 mt-2">
                  Students from this batch/major need at least{" "}
                  <strong>{minCredits} credits</strong> to be eligible for
                  thesis registration.
                </p>
              </div>

              {/* Notes */}
              {requirement.notes && (
                <div className="bg-yellow-50 rounded-lg p-4">
                  <h4 className="text-sm font-semibold text-gray-900 mb-3 flex items-center">
                    <FileText className="w-4 h-4 mr-2" strokeWidth={1.5} />
                    Notes
                  </h4>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap">
                    {requirement.notes}
                  </p>
                </div>
              )}

              {/* Metadata */}
              <div className="border-t pt-4">
                <h4 className="text-sm font-semibold text-gray-900 mb-3 flex items-center">
                  <Calendar className="w-4 h-4 mr-2" strokeWidth={1.5} />
                  Metadata
                </h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-500">Created By:</span>
                    <div className="font-medium text-gray-900">
                      {requirement.createdBy}
                    </div>
                  </div>
                  <div>
                    <span className="text-gray-500">Created At:</span>
                    <div className="font-medium text-gray-900">
                      {new Date(requirement.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <span className="text-gray-500">Last Updated:</span>
                    <div className="font-medium text-gray-900">
                      {new Date(requirement.updatedAt).toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <span className="text-gray-500">Requirement ID:</span>
                    <div className="font-mono text-gray-700 text-xs">
                      {requirement.id}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-gray-50 px-4 py-3 sm:px-6">
            <button
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2 text-sm font-normal text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BatchRequirementDetailModal;
