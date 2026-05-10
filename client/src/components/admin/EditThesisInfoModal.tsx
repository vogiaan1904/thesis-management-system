import { useState, useEffect } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import LongTextArea from '../common/LongTextArea';
import DomainSearchSelect from '../instructor/DomainSearchSelect';
import { useAdminUpdateThesisInfo } from '../../hooks/useThesis';
import type { Thesis } from '../../types';

interface EditThesisInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  thesis: Thesis;
}

export default function EditThesisInfoModal({
  isOpen,
  onClose,
  thesis,
}: EditThesisInfoModalProps) {
  const updateMutation = useAdminUpdateThesisInfo();

  const [thesisTitle, setThesisTitle] = useState('');
  const [goals, setGoals] = useState('');
  const [agreedRequirements, setAgreedRequirements] = useState('');
  const [notes, setNotes] = useState('');
  const [studentPersonalEmail, setStudentPersonalEmail] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [domains, setDomains] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    if (isOpen) {
      setThesisTitle(thesis.thesisTitle ?? '');
      setGoals(thesis.goals ?? '');
      setAgreedRequirements(thesis.agreedRequirements ?? '');
      setNotes(thesis.notes ?? '');
      setStudentPersonalEmail(thesis.studentPersonalEmail ?? '');
      setStudentPhone(thesis.studentPhone ?? '');
      setDomains(thesis.domains ?? []);
    }
  }, [isOpen, thesis]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateMutation.mutateAsync({
      thesisId: thesis.id,
      data: {
        thesisTitle: thesisTitle.trim() || undefined,
        goals: goals.trim() || undefined,
        agreedRequirements: agreedRequirements.trim() || undefined,
        notes: notes.trim() || undefined,
        studentPersonalEmail: studentPersonalEmail.trim() || undefined,
        studentPhone: studentPhone.trim() || undefined,
        domainIds: domains.map((d) => d.id),
      },
    });
    onClose();
  };

  const inputClass =
    'w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Thesis Information" size="xl">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Thesis Title <span className="text-[#7C2946]">*</span>
          </label>
          <input
            type="text"
            value={thesisTitle}
            onChange={(e) => setThesisTitle(e.target.value)}
            className={inputClass}
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Goals</label>
          <LongTextArea
            value={goals}
            onChange={setGoals}
            label=""
            minRows={3}
            maxRows={8}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Agreed Requirements
          </label>
          <LongTextArea
            value={agreedRequirements}
            onChange={setAgreedRequirements}
            label=""
            minRows={3}
            maxRows={8}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
          <LongTextArea
            value={notes}
            onChange={setNotes}
            label=""
            minRows={2}
            maxRows={5}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Student Personal Email
            </label>
            <input
              type="email"
              value={studentPersonalEmail}
              onChange={(e) => setStudentPersonalEmail(e.target.value)}
              placeholder="personal@email.com"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Student Phone
            </label>
            <input
              type="text"
              value={studentPhone}
              onChange={(e) => setStudentPhone(e.target.value)}
              placeholder="e.g., 0912345678"
              className={inputClass}
            />
          </div>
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
