import React, { useState, useMemo } from "react";
import { Plus, Calculator, Trash2 } from "lucide-react";
import {
  useBatchRequirements,
  useDeleteBatchRequirement,
  useCreateBatchYear,
  useDeleteBatchYear,
} from "../../hooks";
import { BatchRequirement } from "../../types";
import Button from "../../components/common/Button";
import Dropdown from "../../components/common/Dropdown";
import Modal from "../../components/common/Modal";
import ConfirmModal from "../../components/common/ConfirmModal";
import BatchRequirementModal from "../../components/admin/BatchRequirementModal";
import BatchRequirementDetailModal from "../../components/admin/BatchRequirementDetailModal";
import PageHeader from '../../components/common/PageHeader';

const MAJORS = ["CE", "CS", "DS", "IT", "NE"] as const;

const MAJOR_HEADER_COLORS: Record<string, string> = {
  CE: "text-emerald-700",
  CS: "text-violet-700",
  DS: "text-amber-700",
  IT: "text-sky-700",
  NE: "text-rose-700",
};

const MAJOR_CELL_HOVER: Record<string, string> = {
  CE: "hover:bg-emerald-50/60",
  CS: "hover:bg-violet-50/60",
  DS: "hover:bg-amber-50/60",
  IT: "hover:bg-sky-50/60",
  NE: "hover:bg-rose-50/60",
};

const BatchRequirements: React.FC = () => {
  const [isAddBatchOpen, setIsAddBatchOpen] = useState(false);
  const [selectedBatchYear, setSelectedBatchYear] = useState(
    new Date().getFullYear().toString(),
  );
  const [editingRequirement, setEditingRequirement] =
    useState<BatchRequirement | null>(null);
  const [viewingRequirement, setViewingRequirement] =
    useState<BatchRequirement | null>(null);
  const [deletingBatchYear, setDeletingBatchYear] = useState<number | null>(
    null,
  );
  const [creatingFor, setCreatingFor] = useState<{
    batchYear: number;
    major: string;
  } | null>(null);
  const { data: requirements = [], isLoading } = useBatchRequirements({});
  const deleteRequirement = useDeleteBatchRequirement();
  const createBatchYear = useCreateBatchYear();
  const deleteBatchYear = useDeleteBatchYear();

  // Build matrix: year → major → requirement
  const { years, matrix } = useMemo(() => {
    const map = new Map<number, Map<string, BatchRequirement>>();
    requirements.forEach((req) => {
      if (!map.has(req.batchYear)) map.set(req.batchYear, new Map());
      map.get(req.batchYear)!.set(req.major, req);
    });
    const sortedYears = Array.from(map.keys()).sort((a, b) => b - a);
    return { years: sortedYears, matrix: map };
  }, [requirements]);

  const existingYears = useMemo(
    () => new Set(requirements.map((r) => r.batchYear)),
    [requirements],
  );

  const handleDeleteRequirement = async (id: string) => {
    if (
      window.confirm(
        "Are you sure you want to delete this batch requirement? This action cannot be undone.",
      )
    ) {
      await deleteRequirement.mutateAsync(id);
    }
  };

  const handleDeleteBatchYear = async () => {
    if (deletingBatchYear === null) return;
    try {
      await deleteBatchYear.mutateAsync(deletingBatchYear);
      setDeletingBatchYear(null);
    } catch {
      // Error handled by hooks
    }
  };

  const handleAddBatch = async () => {
    try {
      await createBatchYear.mutateAsync(parseInt(selectedBatchYear));
      setIsAddBatchOpen(false);
    } catch {
      // Error handled by hooks
    }
  };

  const currentYear = new Date().getFullYear();
  const batchYearOptions = Array.from({ length: 13 }, (_, i) => {
    const year = currentYear - i;
    return { value: year.toString(), label: year.toString() };
  });

  return (
    <div className="space-y-4">
      <PageHeader title="Batch Credit Requirements">
        <Button
          onClick={() => setIsAddBatchOpen(true)}
          className="flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" strokeWidth={1.5} />
          <span>Add Batch Year</span>
        </Button>
      </PageHeader>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
        </div>
      ) : requirements.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-12 text-center">
          <Calculator
            className="h-12 w-12 text-gray-300 mx-auto mb-3"
            strokeWidth={1.5}
          />
          <p className="text-gray-600 text-sm">
            No batch requirements found.
          </p>
          <p className="text-gray-400 text-xs mt-1">
            Add a batch year to create credit thresholds for all majors.
          </p>
          <Button
            onClick={() => setIsAddBatchOpen(true)}
            className="mt-4"
          >
            <Plus className="w-4 h-4 mr-1.5" strokeWidth={1.5} />
            Add Batch Year
          </Button>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="w-28 px-5 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Batch
                  </th>
                  {MAJORS.map((major) => (
                    <th
                      key={major}
                      className={`px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider ${MAJOR_HEADER_COLORS[major]}`}
                    >
                      {major}
                    </th>
                  ))}
                  <th className="w-14 px-3 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {years.map((year) => {
                  const yearMajors = matrix.get(year);
                  const majorCount = yearMajors?.size || 0;

                  return (
                    <tr key={year} className="group">
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className="text-sm font-semibold text-gray-900 tabular-nums">
                          {year}
                        </span>
                        <span className="text-xs text-gray-400 ml-1.5">
                          {majorCount}/{MAJORS.length}
                        </span>
                      </td>
                      {MAJORS.map((major) => {
                        const req = yearMajors?.get(major);
                        if (!req) {
                          return (
                            <td
                              key={major}
                              className="px-4 py-4 text-center"
                            >
                              <button
                                onClick={() =>
                                  setCreatingFor({ batchYear: year, major })
                                }
                                className="inline-flex items-center justify-center w-8 h-8 rounded-md text-gray-300 hover:text-[#7C2946] hover:bg-[#7C2946]/5 transition-colors"
                                title={`Add credit requirement for ${major} batch ${year}`}
                              >
                                <Plus
                                  className="h-4 w-4"
                                  strokeWidth={1.5}
                                />
                              </button>
                            </td>
                          );
                        }
                        const nonThesis =
                          req.totalRequiredCredits - req.thesisCourseCredits;
                        const minCredits = Math.ceil(
                          nonThesis * req.minimumPercentage,
                        );
                        return (
                          <td
                            key={major}
                            onClick={() => setViewingRequirement(req)}
                            className={`px-4 py-4 text-center cursor-pointer transition-colors ${MAJOR_CELL_HOVER[major]}`}
                          >
                            <p className="text-sm font-semibold text-gray-900 tabular-nums">
                              ≥ {minCredits}
                            </p>
                            <p className="text-xs text-gray-400 tabular-nums mt-0.5">
                              {req.totalRequiredCredits} cr ·{" "}
                              {Math.round(req.minimumPercentage * 100)}%
                            </p>
                          </td>
                        );
                      })}
                      <td className="px-3 py-4 text-center">
                        <button
                          onClick={() => setDeletingBatchYear(year)}
                          className="p-1.5 text-gray-300 hover:text-[#7C2946] rounded-md opacity-0 group-hover:opacity-100 transition-all"
                          title={`Delete all requirements for batch ${year}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Delete Batch Year Confirm Modal */}
      <ConfirmModal
        isOpen={deletingBatchYear !== null}
        onClose={() => setDeletingBatchYear(null)}
        onConfirm={handleDeleteBatchYear}
        title="Delete Batch Year"
        message={
          <>
            Are you sure you want to delete <strong>all</strong> credit
            requirements for batch{" "}
            <strong>{deletingBatchYear}</strong>? This will remove requirements
            for all majors and cannot be undone.
          </>
        }
        confirmText="Delete Batch"
        variant="danger"
        isLoading={deleteBatchYear.isPending}
      />

      {/* Add Batch Year Modal */}
      <Modal
        isOpen={isAddBatchOpen}
        onClose={() => setIsAddBatchOpen(false)}
        title="Add Batch Year"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Select a batch year to create credit requirements for all majors
            (CE, CS, DS, IT, NE) with default values. You can edit each
            major's requirements afterwards.
          </p>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Batch Year
            </label>
            <Dropdown
              options={batchYearOptions}
              value={selectedBatchYear}
              onChange={setSelectedBatchYear}
              placeholder="Select Year"
            />
            {existingYears.has(parseInt(selectedBatchYear)) && (
              <p className="text-xs text-[#7C2946] mt-1.5">
                Requirements already exist for batch {selectedBatchYear}.
              </p>
            )}
          </div>

          <div className="flex justify-end space-x-3 pt-2 border-t border-gray-100">
            <Button
              variant="outline"
              onClick={() => setIsAddBatchOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleAddBatch}
              disabled={
                createBatchYear.isPending ||
                existingYears.has(parseInt(selectedBatchYear))
              }
              isLoading={createBatchYear.isPending}
            >
              Create
            </Button>
          </div>
        </div>
      </Modal>

      {/* Edit/Create Modal */}
      <BatchRequirementModal
        isOpen={!!editingRequirement || !!creatingFor}
        onClose={() => {
          setEditingRequirement(null);
          setCreatingFor(null);
        }}
        requirement={editingRequirement}
        createForBatchYear={creatingFor?.batchYear}
        createForMajor={creatingFor?.major}
      />

      {/* Detail Modal */}
      <BatchRequirementDetailModal
        isOpen={!!viewingRequirement}
        onClose={() => setViewingRequirement(null)}
        requirement={viewingRequirement}
        onEdit={(req) => {
          setViewingRequirement(null);
          setEditingRequirement(req);
        }}
        onDelete={(id) => {
          setViewingRequirement(null);
          handleDeleteRequirement(id);
        }}
      />
    </div>
  );
};

export default BatchRequirements;
