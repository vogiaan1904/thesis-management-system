import React, { useState, useEffect } from "react";
import {
  BatchRequirement,
  CreateBatchRequirementDto,
  UpdateBatchRequirementDto,
} from "../../types";
import {
  useCreateBatchRequirement,
  useUpdateBatchRequirement,
} from "../../hooks";
import Button from "../common/Button";
import Modal from "../common/Modal";

interface BatchRequirementModalProps {
  isOpen: boolean;
  onClose: () => void;
  requirement?: BatchRequirement | null;
  // For create mode: provide batchYear and major instead of requirement
  createForBatchYear?: number;
  createForMajor?: string;
}

const MAJOR_LABELS: Record<string, string> = {
  IT: "Information Technology",
  CS: "Computer Science",
  DS: "Data Science",
  CE: "Computer Engineering",
  NE: "Network Engineering",
};

const BatchRequirementModal: React.FC<BatchRequirementModalProps> = ({
  isOpen,
  onClose,
  requirement,
  createForBatchYear,
  createForMajor,
}) => {
  const isCreateMode = !requirement && createForBatchYear && createForMajor;

  const [formData, setFormData] = useState({
    totalRequiredCredits: 126,
    thesisCourseCredits: 10,
    minimumPercentage: 0.9,
    curriculumVersion: "",
    notes: "",
  });

  const createMutation = useCreateBatchRequirement();
  const updateMutation = useUpdateBatchRequirement();

  useEffect(() => {
    if (requirement) {
      setFormData({
        totalRequiredCredits: requirement.totalRequiredCredits,
        thesisCourseCredits: requirement.thesisCourseCredits,
        minimumPercentage: requirement.minimumPercentage,
        curriculumVersion: requirement.curriculumVersion || "",
        notes: requirement.notes || "",
      });
    } else {
      // Reset to defaults for create mode
      setFormData({
        totalRequiredCredits: 126,
        thesisCourseCredits: 10,
        minimumPercentage: 0.9,
        curriculumVersion: "",
        notes: "",
      });
    }
  }, [requirement, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (isCreateMode) {
        const createData: CreateBatchRequirementDto = {
          batchYear: createForBatchYear,
          major: createForMajor,
          ...formData,
        };
        await createMutation.mutateAsync(createData);
      } else if (requirement) {
        await updateMutation.mutateAsync({
          id: requirement.id,
          data: formData as UpdateBatchRequirementDto,
        });
      }
      onClose();
    } catch {
      // Error handled by hooks
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  const minCredits = Math.ceil(
    (formData.totalRequiredCredits - (formData.thesisCourseCredits || 10)) *
      (formData.minimumPercentage || 0.9),
  );

  if (!requirement && !isCreateMode) return null;

  const displayBatchYear = requirement?.batchYear ?? createForBatchYear;
  const displayMajor = requirement?.major ?? createForMajor;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isCreateMode ? "Create Credit Requirement" : "Edit Credit Requirement"}
      size="lg"
      bodyClassName="p-0"
    >
      <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Batch Information (read-only) */}
              <div className="bg-gray-50 rounded-md p-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="block text-sm font-medium text-gray-500 mb-1">
                      Batch Year
                    </span>
                    <span className="text-lg font-semibold text-gray-900">
                      {displayBatchYear}
                    </span>
                  </div>
                  <div>
                    <span className="block text-sm font-medium text-gray-500 mb-1">
                      Major
                    </span>
                    <span className="text-lg font-semibold text-gray-900">
                      {MAJOR_LABELS[displayMajor ?? ""] || displayMajor}
                    </span>
                  </div>
                </div>
              </div>

              {/* Credit Configuration */}
              <div className="bg-gray-50 rounded-md p-4 space-y-4">
                <h4 className="text-sm font-medium text-gray-900">
                  Credit Configuration
                </h4>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Total Required Credits *
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="200"
                      value={formData.totalRequiredCredits}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          totalRequiredCredits: parseInt(e.target.value) || 0,
                        }))
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Thesis Course Credits
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={formData.thesisCourseCredits}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          thesisCourseCredits: parseInt(e.target.value) || 10,
                        }))
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Minimum Percentage
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    max="1"
                    step="0.05"
                    value={formData.minimumPercentage}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        minimumPercentage: parseFloat(e.target.value) || 0.9,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Percentage of non-thesis credits required (0.9 = 90%)
                  </p>
                </div>

                {/* Formula Preview */}
                <div className="bg-white rounded border border-gray-200 p-3">
                  <p className="text-xs text-gray-600 mb-1">
                    Calculated minimum credits:
                  </p>
                  <p className="text-sm font-medium text-gray-900">
                    ≥ {minCredits} credits
                  </p>
                  <p className="text-xs text-gray-500">
                    Math.ceil(({formData.totalRequiredCredits} -{" "}
                    {formData.thesisCourseCredits}) ×{" "}
                    {formData.minimumPercentage})
                  </p>
                </div>
              </div>

              {/* Optional Fields */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Curriculum Version
                </label>
                <input
                  type="text"
                  value={formData.curriculumVersion}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      curriculumVersion: e.target.value,
                    }))
                  }
                  placeholder="e.g., 2019 Curriculum, Updated 2021"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Notes
                </label>
                <textarea
                  rows={3}
                  value={formData.notes}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, notes: e.target.value }))
                  }
                  placeholder="Additional notes or special considerations..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
                />
              </div>
            </form>
          </div>

          <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
            <Button
              onClick={handleSubmit}
              disabled={isPending}
              className="w-full sm:ml-3 sm:w-auto"
            >
              {isPending ? "Saving..." : isCreateMode ? "Create" : "Update"}
            </Button>
            <Button
              variant="secondary"
              onClick={onClose}
              className="mt-3 w-full sm:mt-0 sm:w-auto"
            >
              Cancel
            </Button>
          </div>
    </Modal>
  );
};

export default BatchRequirementModal;
