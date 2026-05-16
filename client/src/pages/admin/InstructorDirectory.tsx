import { useState } from 'react';
import { Users, UserPlus, Pencil } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import TableHeader from '../../components/common/TableHeader';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import EditInstructorModal from '../../components/admin/EditInstructorModal';
import { useInstructors, usePreRegisterInstructor } from '../../hooks/useInstructors';
import { usePeriod } from '../../contexts/PeriodContext';
import type { InstructorProfile } from '../../types';

export default function InstructorDirectory() {
  const { currentPeriod } = usePeriod();
  const { data: instructors, isLoading } = useInstructors(currentPeriod?.id);
  const preRegister = usePreRegisterInstructor();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState({ userId: '', fullName: '', email: '', academicTitle: '' });
  const [editingInstructor, setEditingInstructor] = useState<InstructorProfile | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await preRegister.mutateAsync({
      ...form,
      academicTitle: form.academicTitle || undefined,
    });
    setIsModalOpen(false);
    setForm({ userId: '', fullName: '', email: '', academicTitle: '' });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Instructor Directory">
        <Button variant="primary" onClick={() => setIsModalOpen(true)}>
          <UserPlus className="h-4 w-4 mr-1.5" strokeWidth={1.5} />
          Pre-Register Instructor
        </Button>
      </PageHeader>

      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-gray-50">
              <tr>
                <TableHeader>ID</TableHeader>
                <TableHeader>Name</TableHeader>
                <TableHeader>Title</TableHeader>
                <TableHeader>Email</TableHeader>
                <TableHeader>Domains</TableHeader>
                <TableHeader title={currentPeriod ? `Theses supervised in ${currentPeriod.code}` : 'Theses (all periods)'}>
                  Theses{currentPeriod ? ` (${currentPeriod.code})` : ''}
                </TableHeader>
                <TableHeader title={currentPeriod ? `Reviewer assignments in ${currentPeriod.code}` : 'Reviews (all periods)'}>
                  Reviews{currentPeriod ? ` (${currentPeriod.code})` : ''}
                </TableHeader>
                <TableHeader title={currentPeriod ? `Committee memberships in ${currentPeriod.code}` : 'Committees (all periods)'}>
                  Committees{currentPeriod ? ` (${currentPeriod.code})` : ''}
                </TableHeader>
                <TableHeader className="w-12 sticky right-0 bg-gray-50 [box-shadow:-4px_0_6px_-4px_rgba(0,0,0,0.06)]" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {instructors?.map((instructor) => (
                <tr key={instructor.id} className="group hover:bg-gray-50/50">
                  <td className="px-4 py-2 text-sm text-gray-600 whitespace-nowrap">{instructor.userId}</td>
                  <td className="px-4 py-2 text-sm text-gray-900 font-medium whitespace-nowrap">{instructor.fullName}</td>
                  <td className="px-4 py-2 text-sm text-gray-600 whitespace-nowrap">{instructor.academicTitle || '—'}</td>
                  <td className="px-4 py-2 text-sm text-gray-600 whitespace-nowrap">{instructor.email}</td>
                  <td className="px-4 py-2">
                    {instructor.domains.length > 0 ? (
                      <div className="flex flex-wrap gap-1" title={instructor.domains.map((d) => d.name).join(', ')}>
                        {instructor.domains.slice(0, 3).map((d) => (
                          <span key={d.id} className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-[#7C2946]/10 text-[#7C2946] whitespace-nowrap">
                            {d.name}
                          </span>
                        ))}
                        {instructor.domains.length > 3 && (
                          <span className="text-xs text-gray-400 self-center">+{instructor.domains.length - 3}</span>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400">No domains</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-sm text-gray-600 tabular-nums whitespace-nowrap">{instructor._count?.thesesAsInstructor ?? 0}</td>
                  <td className="px-4 py-2 text-sm text-gray-600 tabular-nums whitespace-nowrap">{instructor._count?.reviewerAssignments ?? 0}</td>
                  <td className="px-4 py-2 text-sm text-gray-600 tabular-nums whitespace-nowrap">{instructor._count?.councilMemberships ?? 0}</td>
                  <td className="px-4 py-2 whitespace-nowrap sticky right-0 bg-white group-hover:bg-gray-50 [box-shadow:-4px_0_6px_-4px_rgba(0,0,0,0.06)]">
                    <button
                      onClick={() => setEditingInstructor(instructor)}
                      className="p-1.5 rounded-md text-gray-400 hover:text-[#7C2946] hover:bg-gray-100 transition-colors"
                      title="Edit instructor"
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {(!instructors || instructors.length === 0) && (
          <div className="p-8 text-center">
            <Users className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-sm text-gray-600">No instructors registered yet.</p>
          </div>
        )}
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Pre-Register Instructor" size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">User ID *</label>
            <input
              type="text"
              value={form.userId}
              onChange={(e) => setForm(prev => ({ ...prev, userId: e.target.value }))}
              placeholder="e.g., GV001"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
            <input
              type="text"
              value={form.fullName}
              onChange={(e) => setForm(prev => ({ ...prev, fullName: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Organization Email *</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm(prev => ({ ...prev, email: e.target.value }))}
              placeholder="name@hcmiu.edu.vn"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Academic Title</label>
            <input
              type="text"
              value={form.academicTitle}
              onChange={(e) => setForm(prev => ({ ...prev, academicTitle: e.target.value }))}
              placeholder="e.g., PGS.TS., TS., THS."
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" isLoading={preRegister.isPending}>
              Pre-Register
            </Button>
          </div>
        </form>
      </Modal>

      {editingInstructor && (
        <EditInstructorModal
          isOpen={!!editingInstructor}
          onClose={() => setEditingInstructor(null)}
          instructor={editingInstructor}
        />
      )}
    </div>
  );
}
