import { useCallback, useEffect, useState } from 'react';
import { Building2, Plus, Edit2, Trash2, Users, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Avatar, Badge, EmptyState, LoadingSpinner, Modal, PageHeader } from '../components/UI';

const EMPTY = { name: '', code: '', description: '', manager: '' };

export default function Departments() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const [selectedDept, setSelectedDept] = useState(null);
  const [membersLoading, setMembersLoading] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [deptRes, empRes] = await Promise.all([
        api.get('/departments'),
        isAdmin ? api.get('/employees') : Promise.resolve({ data: { data: [] } }),
      ]);
      setDepartments(deptRes.data.data || []);
      setEmployees(empRes.data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY);
    setFormOpen(true);
  };

  const openEdit = (dept) => {
    setEditing(dept);
    setForm({
      name: dept.name,
      code: dept.code,
      description: dept.description || '',
      manager: dept.manager?._id || '',
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, manager: form.manager || null };
      if (editing) {
        await api.put(`/departments/${editing._id}`, payload);
        toast.success('Department updated.');
      } else {
        await api.post('/departments', payload);
        toast.success('Department created.');
      }
      setFormOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (dept) => {
    if (!window.confirm(`Delete department "${dept.name}"?`)) return;
    try {
      await api.delete(`/departments/${dept._id}`);
      toast.success('Department deleted.');
      await loadData();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const viewMembers = async (deptId) => {
    setMembersLoading(true);
    setSelectedDept({ loading: true });
    try {
      const { data } = await api.get(`/departments/${deptId}`);
      setSelectedDept(data.data);
    } catch (err) {
      toast.error(getApiError(err));
      setSelectedDept(null);
    } finally {
      setMembersLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Departments"
        subtitle="Organize teams, assign department managers, and inspect department-wise rosters."
        actions={
          isAdmin && (
            <button onClick={openAdd} className="btn-primary">
              <Plus className="h-4 w-4" />
              New Department
            </button>
          )
        }
      />

      {loading ? (
        <LoadingSpinner label="Loading departments..." />
      ) : departments.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No departments yet"
          description="Create your first department to organize employees."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {departments.map((dept) => (
            <div key={dept._id} className="card p-5 flex flex-col justify-between gap-4 hover:shadow-soft transition-shadow">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 font-bold text-xs">
                      {dept.code}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{dept.name}</h3>
                      <p className="text-xs text-slate-500">
                        {dept.employeeCount} employee(s) • {dept.activeCount} active
                      </p>
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEdit(dept)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-amber-50 hover:text-amber-600"
                        title="Edit"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(dept)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                <p className="mt-3 text-sm text-slate-600 line-clamp-2 min-h-[40px]">
                  {dept.description || 'No description provided.'}
                </p>

                <div className="mt-4 flex items-center gap-2.5 rounded-xl bg-slate-50 p-3">
                  {dept.manager ? (
                    <>
                      <Avatar name={dept.manager.name} color={dept.manager.avatarColor} size="sm" />
                      <div className="min-w-0">
                        <p className="text-[11px] uppercase tracking-wide text-slate-400 font-semibold">
                          Manager
                        </p>
                        <p className="text-xs font-semibold text-slate-800 truncate">
                          {dept.manager.name}
                        </p>
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-slate-400">No manager assigned</p>
                  )}
                </div>
              </div>

              <button onClick={() => viewMembers(dept._id)} className="btn-secondary w-full text-xs">
                <Eye className="h-3.5 w-3.5" />
                View Employees ({dept.employeeCount})
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Update Department' : 'Create Department'}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="label">Department Name *</label>
              <input
                type="text"
                required
                className="input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Product Engineering"
              />
            </div>
            <div>
              <label className="label">Code *</label>
              <input
                type="text"
                required
                maxLength={12}
                className="input uppercase"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="ENG"
              />
            </div>
          </div>
          <div>
            <label className="label">Description</label>
            <textarea
              rows={3}
              className="input"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Core responsibilities of this department..."
            />
          </div>
          <div>
            <label className="label">Department Manager</label>
            <select
              className="input"
              value={form.manager}
              onChange={(e) => setForm({ ...form, manager: e.target.value })}
            >
              <option value="">Unassigned</option>
              {employees.map((e) => (
                <option key={e._id} value={e._id}>
                  {e.name} — {e.designation}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Department Members Modal */}
      <Modal
        open={Boolean(selectedDept)}
        onClose={() => setSelectedDept(null)}
        title={selectedDept?.name ? `${selectedDept.name} (${selectedDept.code})` : 'Department Team'}
        subtitle={selectedDept?.description}
        size="lg"
      >
        {membersLoading || selectedDept?.loading ? (
          <LoadingSpinner label="Loading team members..." />
        ) : selectedDept?.members?.length === 0 ? (
          <EmptyState icon={Users} title="No employees assigned to this department" />
        ) : (
          <div className="divide-y divide-slate-100">
            {selectedDept?.members?.map((m) => (
              <div key={m._id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3">
                  <Avatar name={m.name} color={m.avatarColor} />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{m.name}</p>
                    <p className="text-xs text-slate-500">
                      {m.employeeId} • {m.designation} • {m.email}
                    </p>
                  </div>
                </div>
                <Badge status={m.status} />
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
