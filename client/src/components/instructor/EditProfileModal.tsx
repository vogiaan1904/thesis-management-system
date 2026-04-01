import { useState, useEffect } from "react";
import Modal from "../common/Modal";
import Button from "../common/Button";
import Dropdown from "../common/Dropdown";
import DomainSearchSelect from "./DomainSearchSelect";
import { useUpdateInstructorProfile } from "../../hooks/useInstructors";
import { InstructorProfile } from "../../types";

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: InstructorProfile;
}

const ACADEMIC_TITLES = [
  { value: "", label: "None" },
  { value: "Prof.", label: "Prof." },
  { value: "Assoc. Prof.", label: "Assoc. Prof." },
  { value: "Ph.D.", label: "Ph.D." },
  { value: "M.Sc.", label: "M.Sc." },
];

export default function EditProfileModal({
  isOpen,
  onClose,
  profile,
}: EditProfileModalProps) {
  const [academicTitle, setAcademicTitle] = useState(
    profile.academicTitle || ""
  );
  const [selectedDomains, setSelectedDomains] = useState<
    { id: string; name: string }[]
  >(profile.domains.map((d) => ({ id: d.id, name: d.name })));

  const updateProfile = useUpdateInstructorProfile();

  useEffect(() => {
    if (isOpen) {
      setAcademicTitle(profile.academicTitle || "");
      setSelectedDomains(
        profile.domains.map((d) => ({ id: d.id, name: d.name }))
      );
    }
  }, [isOpen, profile]);

  const handleAddDomain = (domain: { id: string; name: string }) => {
    setSelectedDomains((prev) => {
      if (prev.some((d) => d.id === domain.id)) return prev;
      return [...prev, domain];
    });
  };

  const handleRemoveDomain = (domainId: string) => {
    setSelectedDomains((prev) => prev.filter((d) => d.id !== domainId));
  };

  const handleSubmit = async () => {
    await updateProfile.mutateAsync({
      academicTitle: academicTitle || undefined,
      domainIds: selectedDomains.map((d) => d.id),
    });
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Profile" size="md">
      <div className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Academic Title
          </label>
          <Dropdown
            options={ACADEMIC_TITLES}
            value={academicTitle}
            onChange={setAcademicTitle}
            placeholder="Select title..."
            minWidth="100%"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Research Domains
          </label>
          <DomainSearchSelect
            selectedDomains={selectedDomains}
            onAdd={handleAddDomain}
            onRemove={handleRemoveDomain}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            isLoading={updateProfile.isPending}
            disabled={updateProfile.isPending}
          >
            Save Changes
          </Button>
        </div>
      </div>
    </Modal>
  );
}
