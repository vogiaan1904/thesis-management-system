import React from "react";
import { Calendar, GraduationCap, Calculator, FileText, Edit, Trash2 } from "lucide-react";
import { BatchRequirement } from "../../types";
import Modal from "../common/Modal";
import Button from "../common/Button";

interface BatchRequirementDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  requirement: BatchRequirement | null;
  onEdit?: (requirement: BatchRequirement) => void;
  onDelete?: (id: string) => void;
}

const BatchRequirementDetailModal: React.FC<
  BatchRequirementDetailModalProps
> = ({ isOpen, onClose, requirement, onEdit, onDelete }) => {
  if (!requirement) return null;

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
    <Modal isOpen={isOpen} onClose={onClose} title="Batch Requirement Details" size="2xl">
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
              <span className="text-gray-500">Total Required Credits:</span>
              <div className="font-semibold text-gray-900 text-lg">
                {requirement.totalRequiredCredits}
              </div>
            </div>
            <div>
              <span className="text-gray-500">Thesis Course Credits:</span>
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
                minimumCredits = (totalRequiredCredits -
                thesisCourseCredits) × minimumPercentage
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
        <div className="border-t border-gray-100 pt-4">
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

        {/* Action Buttons */}
        {(onDelete || onEdit) && (
          <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
            {onDelete && (
              <Button
                variant="danger"
                onClick={() => onDelete(requirement.id)}
              >
                <Trash2 className="h-4 w-4 mr-2" strokeWidth={1.5} />
                Delete
              </Button>
            )}
            {onEdit && (
              <Button
                variant="primary"
                onClick={() => {
                  onEdit(requirement);
                  onClose();
                }}
              >
                <Edit className="h-4 w-4 mr-2" strokeWidth={1.5} />
                Edit
              </Button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};

export default BatchRequirementDetailModal;
