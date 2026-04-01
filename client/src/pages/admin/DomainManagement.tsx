import { useState } from 'react';
import { Globe, Plus, Pencil, X } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import { useDomains, useCreateDomain, useUpdateDomain, useRemoveDomain } from '../../hooks/useDomains';

export default function DomainManagement() {
  const { data: domains, isLoading } = useDomains(true);
  const createDomain = useCreateDomain();
  const updateDomain = useUpdateDomain();
  const removeDomain = useRemoveDomain();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setIsModalOpen(true);
  };

  const openEdit = (domain: { id: string; name: string }) => {
    setEditingId(domain.id);
    setName(domain.name);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId) {
      await updateDomain.mutateAsync({ id: editingId, data: { name } });
    } else {
      await createDomain.mutateAsync({ name });
    }
    setIsModalOpen(false);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Research Domains">
        <Button variant="primary" onClick={openCreate}>
          <Plus className="h-4 w-4 mr-1.5" strokeWidth={1.5} />
          Add Domain
        </Button>
      </PageHeader>

      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <table className="min-w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Instructors</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {domains?.map((domain) => (
              <tr key={domain.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 text-sm text-gray-900">{domain.name}</td>
                <td className="px-4 py-3 text-sm text-gray-600">{domain._count?.instructors ?? 0}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${domain.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                    {domain.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button onClick={() => openEdit(domain)} className="text-sm text-[#7C2946] hover:bg-[#7C2946]/10 font-medium px-3 py-1 rounded-md transition-colors">
                    <Pencil className="h-3.5 w-3.5 inline mr-1" strokeWidth={1.5} />Edit
                  </button>
                  {domain.isActive && (
                    <button onClick={() => removeDomain.mutate(domain.id)} className="text-sm text-gray-500 hover:text-[#7C2946] px-3 py-1 rounded-md transition-colors">
                      <X className="h-3.5 w-3.5 inline mr-1" strokeWidth={1.5} />Deactivate
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {(!domains || domains.length === 0) && (
          <div className="p-8 text-center">
            <Globe className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-sm text-gray-600">No domains created yet.</p>
          </div>
        )}
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingId ? 'Edit Domain' : 'Add Domain'} size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" isLoading={createDomain.isPending || updateDomain.isPending}>
              {editingId ? 'Update' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
