import { useState, useEffect } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import DomainSearchSelect from '../instructor/DomainSearchSelect';
import { useAdminUpdateInstructor } from '../../hooks/useInstructors';
import type { InstructorProfile } from '../../types';

interface EditInstructorModalProps {
  isOpen: boolean;
  onClose: () => void;
  instructor: InstructorProfile;
}

export default function EditInstructorModal({
  isOpen,
  onClose,
  instructor,
}: EditInstructorModalProps) {
  const updateMutation = useAdminUpdateInstructor();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [academicTitle, setAcademicTitle] = useState('');
  const [domains, setDomains] = useState<{ id: string; name: string }[]>([]);

  // Sync form state when instructor changes
  useEffect(() => {
    if (isOpen) {
      setFullName(instructor.fullName);
      setEmail(instructor.email);
      setAcademicTitle(instructor.academicTitle ?? '');
      setDomains(instructor.domains ?? []);
    }
  }, [isOpen, instructor]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const payload: {
      fullName?: string;
      email?: string;
      academicTitle?: string;
      domainIds?: string[];
    } = {};

    if (fullName.trim() !== instructor.fullName) payload.fullName = fullName.trim();
    if (email.trim() !== instructor.email) payload.email = email.trim();
    if (academicTitle.trim() !== (instructor.academicTitle ?? ''))
      payload.academicTitle = academicTitle.trim() || undefined;
    // Always send domainIds so removals are applied
    payload.domainIds = domains.map((d) => d.id);

    if (Object.keys(payload).length === 0) {
      onClose();
      return;
    }

    await updateMutation.mutateAsync({ id: instructor.id, data: payload });
    onClose();
  };

  const inputClass =
    'w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Instructor" size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Full Name <span className="text-[#7C2946]">*</span>
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputClass}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Academic Title
            </label>
            <input
              type="text"
              value={academicTitle}
              onChange={(e) => setAcademicTitle(e.target.value)}
              placeholder="e.g., PGS.TS., TS., THS."
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Email <span className="text-[#7C2946]">*</span>
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Research Domains
          </label>
          <DomainSearchSelect
            selectedDomains={domains}
            onAdd={(d) => setDomains((prev) => [...prev, d])}
            onRemove={(id) => setDomains((prev) => prev.filter((d) => d.id !== id))}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" isLoading={updateMutation.isPending}>
            Save Changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}
