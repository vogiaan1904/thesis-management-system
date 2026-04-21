import React from "react";
import { FileText, Edit, Trash2 } from "lucide-react";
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

const MAJOR_NAMES: Record<string, string> = {
  IT: "Information Technology",
  CS: "Computer Science",
  DS: "Data Science",
  CE: "Computer Engineering",
  NE: "Network Engineering",
};

const MAJOR_COLORS: Record<string, string> = {
  IT: "bg-sky-50 text-sky-700 ring-sky-600/10",
  CS: "bg-violet-50 text-violet-700 ring-violet-600/10",
  DS: "bg-amber-50 text-amber-700 ring-amber-600/10",
  CE: "bg-emerald-50 text-emerald-700 ring-emerald-600/10",
  NE: "bg-rose-50 text-rose-700 ring-rose-600/10",
};

const BatchRequirementDetailModal: React.FC<
  BatchRequirementDetailModalProps
> = ({ isOpen, onClose, requirement, onEdit, onDelete }) => {
  if (!requirement) return null;

  const nonThesis = requirement.totalRequiredCredits - requirement.thesisCourseCredits;
  const minCredits = Math.ceil(nonThesis * requirement.minimumPercentage);
  const pct = Math.round(requirement.minimumPercentage * 100);
  const majorColor = MAJOR_COLORS[requirement.major] || "bg-gray-50 text-gray-700 ring-gray-600/10";
  const majorName = MAJOR_NAMES[requirement.major] || requirement.major;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Batch Requirement Details">
      <div className="space-y-5">
        {/* Identity header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className={`inline-flex items-center px-2.5 py-1 text-sm font-semibold rounded-md ring-1 ring-inset ${majorColor}`}>
              {requirement.major}
            </span>
            <div>
              <h3 className="text-base font-bold text-gray-900">Batch {requirement.batchYear} · {majorName}</h3>
              <p className="text-xs text-gray-500 mt-0.5">{requirement.curriculumVersion || "Default curriculum"}</p>
            </div>
          </div>
        </div>

        {/* Hero threshold */}
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <p className="text-3xl font-bold text-gray-900 tabular-nums tracking-tight">
            ≥ {minCredits}
            <span className="text-base font-medium text-gray-400 ml-1.5">credits required</span>
          </p>
          <p className="text-sm text-gray-500 mt-1">
            {pct}% of {nonThesis} non-thesis credits to be eligible for thesis registration
          </p>
        </div>

        {/* Credit breakdown */}
        <div className="grid grid-cols-4 gap-px bg-gray-100 rounded-lg overflow-hidden">
          <div className="bg-white px-3 py-3 text-center">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Total Credits</p>
            <p className="text-xl font-bold text-gray-900 tabular-nums">{requirement.totalRequiredCredits}</p>
          </div>
          <div className="bg-white px-3 py-3 text-center">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Thesis Credits</p>
            <p className="text-xl font-bold text-gray-900 tabular-nums">{requirement.thesisCourseCredits}</p>
          </div>
          <div className="bg-white px-3 py-3 text-center">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Non-Thesis</p>
            <p className="text-xl font-bold text-gray-900 tabular-nums">{nonThesis}</p>
          </div>
          <div className="bg-white px-3 py-3 text-center">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Threshold</p>
            <p className="text-xl font-bold text-[#7C2946] tabular-nums">{pct}%</p>
          </div>
        </div>

        {/* Formula */}
        <div className="rounded-lg border border-gray-200 overflow-hidden">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-100">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Verification Formula</p>
          </div>
          <div className="px-4 py-3">
            <code className="text-sm text-gray-700 font-mono">
              min = ({requirement.totalRequiredCredits} − {requirement.thesisCourseCredits}) × {pct}% = <span className="font-bold text-[#7C2946]">{minCredits}</span>
            </code>
          </div>
        </div>

        {/* Notes */}
        {requirement.notes && (
          <div className="rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-4 py-2 bg-gray-50 border-b border-gray-100 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-gray-400" strokeWidth={1.5} />
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Notes</p>
            </div>
            <div className="px-4 py-3">
              <p className="text-sm text-gray-700 whitespace-pre-wrap">{requirement.notes}</p>
            </div>
          </div>
        )}

        {/* Metadata */}
        <div className="flex items-center gap-4 text-xs text-gray-400 pt-1">
          <span>Created by <span className="text-gray-600 font-medium">{requirement.createdBy}</span></span>
          <span>·</span>
          <span>{new Date(requirement.createdAt).toLocaleDateString()}</span>
          {requirement.updatedAt !== requirement.createdAt && (
            <>
              <span>·</span>
              <span>Updated {new Date(requirement.updatedAt).toLocaleDateString()}</span>
            </>
          )}
        </div>

        {/* Actions */}
        {(onDelete || onEdit) && (
          <div className="flex items-center justify-end space-x-3 pt-3 border-t border-gray-100">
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
