import React, { useState } from "react";
import { Plus, Search } from "lucide-react";
import { useBatchRequirements, useDeleteBatchRequirement } from "../../hooks";
import { FilterBatchRequirementsDto, BatchRequirement } from "../../types";
import Button from "../../components/common/Button";
import Dropdown from "../../components/common/Dropdown";
import BatchRequirementModal from "../../components/admin/BatchRequirementModal";
import BatchRequirementDetailModal from "../../components/admin/BatchRequirementDetailModal";

const BatchRequirements: React.FC = () => {
  const [filters, setFilters] = useState<FilterBatchRequirementsDto>({});
  const [searchTerm, setSearchTerm] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingRequirement, setEditingRequirement] =
    useState<BatchRequirement | null>(null);
  const [viewingRequirement, setViewingRequirement] =
    useState<BatchRequirement | null>(null);
  const { data: requirements = [], isLoading } = useBatchRequirements(filters);
  const deleteRequirement = useDeleteBatchRequirement();

  // Filter requirements by search term
  const filteredRequirements = requirements.filter(
    (req) =>
      req.major.toLowerCase().includes(searchTerm.toLowerCase()) ||
      req.batchYear.toString().includes(searchTerm) ||
      req.curriculumVersion?.toLowerCase().includes(searchTerm.toLowerCase()),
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

  return (
    <div className="space-y-4">
      {/* Header with Search, Filters, and Actions */}
      <div className="flex items-center space-x-3">
        {/* Search */}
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
          onClick={() => setIsCreateModalOpen(true)}
          className="flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" strokeWidth={1.5} />
          <span>Add Requirement</span>
        </Button>
      </div>

      {/* Requirements Table */}
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
          </div>
        ) : filteredRequirements.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-gray-600 text-sm">No batch requirements found.</p>
            <Button onClick={() => setIsCreateModalOpen(true)} className="mt-3">
              Create First Requirement
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Batch/Major
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Credit Requirements
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Formula
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Version
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-20">
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-100">
                {filteredRequirements.map((requirement) => {
                  const minCredits = Math.ceil(
                    (requirement.totalRequiredCredits -
                      requirement.thesisCourseCredits) *
                      requirement.minimumPercentage,
                  );

                  return (
                    <tr key={requirement.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="text-sm font-medium text-gray-900">
                            {requirement.batchYear} Batch
                          </div>
                          <div className="text-sm text-gray-500">
                            {requirement.major}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          Total: {requirement.totalRequiredCredits} credits
                        </div>
                        <div className="text-sm text-gray-500">
                          Thesis: {requirement.thesisCourseCredits} credits
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          ≥ {minCredits} credits
                        </div>
                        <div className="text-sm text-gray-500">
                          ({requirement.minimumPercentage * 100}% of{" "}
                          {requirement.totalRequiredCredits -
                            requirement.thesisCourseCredits}
                          )
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          {requirement.curriculumVersion || "Default"}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <button
                          onClick={() => setViewingRequirement(requirement)}
                          className="text-sm text-[#7C2946] hover:bg-[#7C2946]/10 font-medium px-3 py-1 rounded-md transition-colors"
                        >
                          View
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

      {/* Modals */}
      <BatchRequirementModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />

      <BatchRequirementModal
        isOpen={!!editingRequirement}
        onClose={() => setEditingRequirement(null)}
        requirement={editingRequirement}
      />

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
