import React, { useState, useMemo } from "react";
import { Plus, Search, GraduationCap, Calculator } from "lucide-react";
import {
  useBatchRequirements,
  useDeleteBatchRequirement,
  useCreateBatchYear,
} from "../../hooks";
import { FilterBatchRequirementsDto, BatchRequirement } from "../../types";
import Button from "../../components/common/Button";
import Dropdown from "../../components/common/Dropdown";
import Modal from "../../components/common/Modal";
import BatchRequirementModal from "../../components/admin/BatchRequirementModal";
import BatchRequirementDetailModal from "../../components/admin/BatchRequirementDetailModal";

const MAJOR_COLORS: Record<string, string> = {
  IT: "bg-sky-50 text-sky-700 ring-sky-600/10",
  CS: "bg-violet-50 text-violet-700 ring-violet-600/10",
  DS: "bg-amber-50 text-amber-700 ring-amber-600/10",
  CE: "bg-emerald-50 text-emerald-700 ring-emerald-600/10",
  NE: "bg-rose-50 text-rose-700 ring-rose-600/10",
};

const BatchRequirements: React.FC = () => {
  const [filters, setFilters] = useState<FilterBatchRequirementsDto>({});
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddBatchOpen, setIsAddBatchOpen] = useState(false);
  const [selectedBatchYear, setSelectedBatchYear] = useState(
    new Date().getFullYear().toString(),
  );
  const [editingRequirement, setEditingRequirement] =
    useState<BatchRequirement | null>(null);
  const [viewingRequirement, setViewingRequirement] =
    useState<BatchRequirement | null>(null);
  const { data: requirements = [], isLoading } = useBatchRequirements(filters);
  const deleteRequirement = useDeleteBatchRequirement();
  const createBatchYear = useCreateBatchYear();

  const filteredRequirements = requirements.filter(
    (req) =>
      req.major.toLowerCase().includes(searchTerm.toLowerCase()) ||
      req.batchYear.toString().includes(searchTerm) ||
      req.curriculumVersion?.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const groupedByYear = useMemo(() => {
    const groups: Record<number, BatchRequirement[]> = {};
    filteredRequirements.forEach((req) => {
      if (!groups[req.batchYear]) groups[req.batchYear] = [];
      groups[req.batchYear].push(req);
    });
    return Object.entries(groups)
      .sort(([a], [b]) => Number(b) - Number(a))
      .map(([year, items]) => ({
        year: Number(year),
        items: items.sort((a, b) => a.major.localeCompare(b.major)),
      }));
  }, [filteredRequirements]);

  const existingYears = useMemo(
    () => new Set(requirements.map((r) => r.batchYear)),
    [requirements],
  );

  const handleDelete = async (id: string) => {
    if (
      window.confirm(
        "Are you sure you want to delete this batch requirement? This action cannot be undone.",
      )
    ) {
      await deleteRequirement.mutateAsync(id);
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

  const majorOptions = [
    { value: "", label: "All Majors" },
    { value: "IT", label: "Information Technology" },
    { value: "CS", label: "Computer Science" },
    { value: "DS", label: "Data Science" },
    { value: "CE", label: "Computer Engineering" },
    { value: "NE", label: "Network Engineering" },
  ];

  const currentYear = new Date().getFullYear();
  const yearOptions = [
    { value: "", label: "All Years" },
    ...Array.from({ length: 13 }, (_, i) => {
      const year = currentYear - i;
      return { value: year.toString(), label: year.toString() };
    }),
  ];

  const batchYearOptions = Array.from({ length: 13 }, (_, i) => {
    const year = currentYear - i;
    return { value: year.toString(), label: year.toString() };
  });

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center space-x-3">
        <div className="relative flex-1">
          <Search
            className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4"
            strokeWidth={1.5}
          />
          <input
            type="text"
            placeholder="Search by major, year, or version..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#7C2946]/20 focus:border-[#7C2946]"
          />
        </div>

        <Dropdown
          options={yearOptions}
          value={filters.batchYear?.toString() || ""}
          onChange={(value) =>
            setFilters((prev) => ({
              ...prev,
              batchYear: value ? parseInt(value) : undefined,
            }))
          }
          placeholder="Filter by Year"
          minWidth="150px"
        />

        <Dropdown
          options={majorOptions}
          value={filters.major || ""}
          onChange={(value) =>
            setFilters((prev) => ({ ...prev, major: value || undefined }))
          }
          placeholder="Filter by Major"
          minWidth="200px"
        />

        {(filters.batchYear || filters.major || searchTerm) && (
          <button
            onClick={() => {
              setFilters({});
              setSearchTerm("");
            }}
            className="text-sm text-[#7C2946] hover:text-[#631d38] font-medium whitespace-nowrap"
          >
            Clear filters
          </button>
        )}

        <Button
          onClick={() => setIsAddBatchOpen(true)}
          className="flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" strokeWidth={1.5} />
          <span>Add Batch Requirement</span>
        </Button>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
        </div>
      ) : filteredRequirements.length === 0 ? (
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
            Add Batch Requirement
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedByYear.map(({ year, items }) => (
            <div key={year}>
              {/* Year group header */}
              <div className="flex items-center gap-2 mb-2">
                <GraduationCap
                  className="h-4 w-4 text-gray-400"
                  strokeWidth={1.5}
                />
                <h3 className="text-sm font-semibold text-gray-900">
                  Batch {year}
                </h3>
                <span className="text-xs text-gray-400">
                  {items.length} {items.length === 1 ? "major" : "majors"}
                </span>
                <div className="flex-1 border-t border-gray-100 ml-2" />
              </div>

              {/* Cards grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {items.map((requirement) => {
                  const nonThesis =
                    requirement.totalRequiredCredits -
                    requirement.thesisCourseCredits;
                  const minCredits = Math.ceil(
                    nonThesis * requirement.minimumPercentage,
                  );
                  const pct = Math.round(
                    requirement.minimumPercentage * 100,
                  );
                  const majorColor =
                    MAJOR_COLORS[requirement.major] ||
                    "bg-gray-50 text-gray-700 ring-gray-600/10";

                  return (
                    <button
                      key={requirement.id}
                      onClick={() => setViewingRequirement(requirement)}
                      className="bg-white rounded-lg border border-gray-200 p-4 text-left hover:shadow-md hover:border-gray-300 transition-all duration-150 group"
                    >
                      {/* Card header */}
                      <div className="flex items-center justify-between mb-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 text-xs font-semibold rounded-md ring-1 ring-inset ${majorColor}`}
                        >
                          {requirement.major}
                        </span>
                        <span className="text-[11px] text-gray-400 font-medium">
                          {requirement.curriculumVersion || "Default"}
                        </span>
                      </div>

                      {/* Threshold — hero number */}
                      <div className="mb-3">
                        <p className="text-2xl font-bold text-gray-900 tabular-nums tracking-tight">
                          ≥ {minCredits}
                          <span className="text-sm font-medium text-gray-400 ml-1">
                            credits
                          </span>
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {pct}% of {nonThesis} non-thesis credits
                        </p>
                      </div>

                      {/* Footer stats */}
                      <div className="flex items-center gap-3 pt-2.5 border-t border-gray-100">
                        <div className="flex-1">
                          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                            Total
                          </p>
                          <p className="text-sm font-semibold text-gray-900 tabular-nums">
                            {requirement.totalRequiredCredits}
                          </p>
                        </div>
                        <div className="w-px h-6 bg-gray-100" />
                        <div className="flex-1">
                          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                            Thesis
                          </p>
                          <p className="text-sm font-semibold text-gray-900 tabular-nums">
                            {requirement.thesisCourseCredits}
                          </p>
                        </div>
                        <div className="w-px h-6 bg-gray-100" />
                        <div className="flex-1">
                          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                            Threshold
                          </p>
                          <p className="text-sm font-semibold text-gray-900 tabular-nums">
                            {pct}%
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Batch Year Modal */}
      <Modal
        isOpen={isAddBatchOpen}
        onClose={() => setIsAddBatchOpen(false)}
        title="Add Batch Requirement"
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

      {/* Edit Modal */}
      <BatchRequirementModal
        isOpen={!!editingRequirement}
        onClose={() => setEditingRequirement(null)}
        requirement={editingRequirement}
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
          handleDelete(id);
        }}
      />
    </div>
  );
};

export default BatchRequirements;
