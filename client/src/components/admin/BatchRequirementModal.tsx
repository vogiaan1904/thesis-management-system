import React, { useState, useEffect } from "react";
import { X } from "lucide-react";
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
import Dropdown from "../common/Dropdown";

interface BatchRequirementModalProps {
  isOpen: boolean;
  onClose: () => void;
  requirement?: BatchRequirement | null;
}

const BatchRequirementModal: React.FC<BatchRequirementModalProps> = ({
  isOpen,
  onClose,
  requirement,
}) => {
  const isEditing = !!requirement;
  const [formData, setFormData] = useState<CreateBatchRequirementDto>({
    batchYear: new Date().getFullYear(),
    major: "",
    totalRequiredCredits: 126,
    thesisCourseCredits: 10,
    minimumPercentage: 0.9,
    curriculumVersion: "",
    notes: "",
  });

  const createMutation = useCreateBatchRequirement();
  const updateMutation = useUpdateBatchRequirement();

  useEffect(() => {
    if (isEditing && requirement) {
      setFormData({
        batchYear: requirement.batchYear,
        major: requirement.major,
        totalRequiredCredits: requirement.totalRequiredCredits,
        thesisCourseCredits: requirement.thesisCourseCredits,
        minimumPercentage: requirement.minimumPercentage,
        curriculumVersion: requirement.curriculumVersion || "",
        notes: requirement.notes || "",
      });
    } else {
      setFormData({
        batchYear: new Date().getFullYear(),
        major: "",
        totalRequiredCredits: 126,
        thesisCourseCredits: 10,
        minimumPercentage: 0.9,
        curriculumVersion: "",
        notes: "",
      });
    }
  }, [isEditing, requirement, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (isEditing && requirement) {
        const { batchYear, major, ...updateData } = formData;
        await updateMutation.mutateAsync({
          id: requirement.id,
          data: updateData as UpdateBatchRequirementDto,
        });
      } else {
        await createMutation.mutateAsync(formData);
      }
      onClose();
    } catch (error) {
      // Error handled by hooks
    }
  };

  const majorOptions = [
    { value: "IT", label: "Information Technology" },
    { value: "CS", label: "Computer Science" },
    { value: "DS", label: "Data Science" },
    { value: "CE", label: "Computer Engineering" },
    { value: "NE", label: "Network Engineering" },
  ];

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 13 }, (_, i) => {
    const year = currentYear - i;
    return { value: year.toString(), label: year.toString() };
  });

  const minCredits = Math.ceil(
    (formData.totalRequiredCredits - (formData.thesisCourseCredits || 10)) *
      (formData.minimumPercentage || 0.9),
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
        <div
          className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
          onClick={onClose}
        ></div>

        <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
          <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium text-gray-900">
                {isEditing
                  ? "Edit Batch Requirement"
                  : "Create Batch Requirement"}
              </h3>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Batch Information */}
              {isEditing ? (
                <div className="bg-gray-50 rounded-md p-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="block text-sm font-medium text-gray-500 mb-1">
                        Batch Year
                      </span>
                      <span className="text-lg font-semibold text-gray-900">
                        {formData.batchYear}
                      </span>
                    </div>
                    <div>
                      <span className="block text-sm font-medium text-gray-500 mb-1">
                        Major
                      </span>
                      <span className="text-lg font-semibold text-gray-900">
                        {majorOptions.find((m) => m.value === formData.major)
                          ?.label || formData.major}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Batch Year *
                    </label>
                    <Dropdown
                      options={yearOptions}
                      value={formData.batchYear.toString()}
                      onChange={(value) =>
                        setFormData((prev) => ({
                          ...prev,
                          batchYear: parseInt(value),
                        }))
                      }
                      placeholder="Select Year"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Major *
                    </label>
                    <Dropdown
                      options={majorOptions}
                      value={formData.major}
                      onChange={(value) =>
                        setFormData((prev) => ({ ...prev, major: value }))
                      }
                      placeholder="Select Major"
                    />
                  </div>
                </div>
              )}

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
              disabled={
                createMutation.isPending ||
                updateMutation.isPending ||
                !formData.major
              }
              className="w-full sm:ml-3 sm:w-auto"
            >
              {createMutation.isPending || updateMutation.isPending
                ? "Saving..."
                : isEditing
                  ? "Update"
                  : "Create"}
            </Button>
            <Button
              variant="secondary"
              onClick={onClose}
              className="mt-3 w-full sm:mt-0 sm:w-auto"
            >
              Cancel
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BatchRequirementModal;
