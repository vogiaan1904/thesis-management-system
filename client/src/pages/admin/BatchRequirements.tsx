import React, { useState } from "react";
import { Plus, Search, Edit, Trash2, Eye } from "lucide-react";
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
  const [deletingId, setDeletingId] = useState<string | null>(null);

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
      setDeletingId(id);
      try {
        await deleteRequirement.mutateAsync(id);
      } finally {
        setDeletingId(null);
      }
    }
  };

  const majorOptions = [
    { value: "", label: "All Majors" },
    { value: "ITITIT", label: "Information Technology" },
    { value: "ITITCS", label: "Computer Science" },
    { value: "ITITDS", label: "Data Science" },
    { value: "ITICE", label: "Computer Engineering" },
    { value: "ITINE", label: "Network Engineering" },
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            Batch Credit Requirements
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Configure credit requirements for student batches used in EDUSoft
            verification
          </p>
        </div>
        <Button
          onClick={() => setIsCreateModalOpen(true)}
          className="flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" strokeWidth={1.5} />
          <span>Add Requirement</span>
        </Button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
        <div className="flex items-center space-x-4">
          <div className="flex-1 max-w-md">
            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4"
                strokeWidth={1.5}
              />
              <input
                type="text"
                placeholder="Search by major, year, or version..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-transparent"
              />
            </div>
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

          {(filters.batchYear ||
            filters.major ||
            searchTerm) && (
            <Button
              variant="secondary"
              onClick={() => {
                setFilters({});
                setSearchTerm("");
              }}
            >
              Clear Filters
            </Button>
          )}
        </div>
      </div>

      {/* Requirements Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center">
            <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-[#7C2946]"></div>
            <p className="text-gray-500 mt-2">Loading batch requirements...</p>
          </div>
        ) : filteredRequirements.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-gray-500">No batch requirements found.</p>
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
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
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
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            onClick={() => setViewingRequirement(requirement)}
                            className="text-gray-600 hover:text-gray-900 p-1"
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" strokeWidth={1.5} />
                          </button>
                          <button
                            onClick={() => setEditingRequirement(requirement)}
                            className="text-[#7C2946] hover:text-[#6a2039] p-1"
                            title="Edit"
                          >
                            <Edit className="w-4 h-4" strokeWidth={1.5} />
                          </button>
                          <button
                            onClick={() => handleDelete(requirement.id)}
                            disabled={deletingId === requirement.id}
                            className="text-red-600 hover:text-red-700 p-1 disabled:opacity-50"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                          </button>
                        </div>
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
      />
    </div>
  );
};

export default BatchRequirements;
