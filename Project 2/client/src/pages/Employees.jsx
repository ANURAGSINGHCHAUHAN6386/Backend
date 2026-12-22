import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Download,
  Edit2,
  Trash2,
  Eye,
  Users,
  Mail,
  Phone,
  Building2,
  Calendar,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { downloadProtectedFile, getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Avatar, Badge, EmptyState, LoadingSpinner, Modal, PageHeader } from '../components/UI';
import { ROLE_LABELS, formatCurrency, formatDate, toInputDate } from '../utils/format';

const EMPTY_FORM = {
  employeeId: '',
  name: '',
  email: '',
  phone: '',
  address: '',
  department: '',
  designation: '',
  manager: '',
  joiningDate: toInputDate(new Date()),
  status: 'Active',
  role: 'employee',
  password: 'Password@123',
  salary: {
    basic: 30000,
    hra: 12000,
    da: 3000,
    otherAllowance: 2000,
    pf: 3600,
    tax: 1500,
    otherDeduction: 0,
  },
};

export default function Employees() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [viewEmp, setViewEmp] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (deptFilter) params.department = deptFilter;
      if (statusFilter) params.status = statusFilter;

      const [empRes, deptRes] = await Promise.all([
        api.get('/employees', { params }),
        api.get('/departments'),
      ]);
      setEmployees(empRes.data.data || []);
      setDepartments(deptRes.data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [search, deptFilter, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(fetchData, 200);
    return () => clearTimeout(timer);
  }, [fetchData]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      department: departments[0]?._id || '',
    });
    setFormOpen(true);
  };

  const openEdit = (emp) => {
    setEditing(emp);
    setForm({
      employeeId: emp.employeeId || '',
      name: emp.name || '',
      email: emp.email || '',
      phone: emp.phone || '',
      address: emp.address || '',
      department: emp.department?._id || '',
      designation: emp.designation || '',
      manager: emp.manager?._id || '',
      joiningDate: toInputDate(emp.joiningDate),
      status: emp.status || 'Active',
      role: emp.user?.role || 'employee',
      password: '',
      salary: {
        basic: emp.salary?.basic ?? 0,
        hra: emp.salary?.hra ?? 0,
        da: emp.salary?.da ?? 0,
        otherAllowance: emp.salary?.otherAllowance ?? 0,
        pf: emp.salary?.pf ?? 0,
        tax: emp.salary?.tax ?? 0,
        otherDeduction: emp.salary?.otherDeduction ?? 0,
      },
    });
    setFormOpen(true);
  };

  const openProfile = async (empId) => {
    setViewLoading(true);
    setViewEmp({ loading: true });
    try {
      const { data } = await api.get(`/employees/${empId}`);
      setViewEmp(data.data);
    } catch (err) {
      toast.error(getApiError(err));
      setViewEmp(null);
    } finally {
      setViewLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form };
      if (editing && !payload.password) delete payload.password;
      if (!payload.manager) payload.manager = null;
      if (!payload.department) payload.department = null;

      if (editing) {
        await api.put(`/employees/${editing._id}`, payload);
        toast.success('Employee record updated.');
      } else {
        const res = await api.post('/employees', payload);
        toast.success(res.data.message || 'Employee added.');
      }
      setFormOpen(false);
      await fetchData();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (emp) => {
    if (!window.confirm(`Delete ${emp.name} (${emp.employeeId}) and all related records?`)) return;
    try {
      await api.delete(`/employees/${emp._id}`);
      toast.success('Employee deleted.');
      await fetchData();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleExportExcel = async () => {
    try {
      await downloadProtectedFile('/employees/export/excel', 'HRMS_Employees.xlsx');
      toast.success('Excel report downloaded.');
    } catch (err) {
      toast.error(getApiError(err, 'Failed to export Excel file.'));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAdmin ? 'Employees' : 'My Team'}
        subtitle={`${employees.length} employee record(s) found`}
        actions={
          isAdmin && (
            <>
              <button onClick={handleExportExcel} className="btn-secondary">
                <Download className="h-4 w-4" />
                Export Excel
              </button>
              <button onClick={openAdd} className="btn-primary">
                <Plus className="h-4 w-4" />
                Add Employee
              </button>
            </>
          )
        }
      />

      {/* Search & Filters */}
      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            className="input pl-10"
            placeholder="Search by name, email, employee ID, or designation..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input sm:w-52"
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d._id} value={d._id}>
              {d.name} ({d.code})
            </option>
          ))}
        </select>
        <select
          className="input sm:w-40"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Status</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading employees..." />
        ) : employees.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No employees found"
            description="Try adjusting your search or filter criteria."
            action={
              isAdmin && (
                <button onClick={openAdd} className="btn-primary">
                  <Plus className="h-4 w-4" /> Add First Employee
                </button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr>
                  <th className="table-th">Employee</th>
                  <th className="table-th">Department</th>
                  <th className="table-th">Role</th>
                  <th className="table-th">Joined</th>
                  {isAdmin && <th className="table-th">Net Salary</th>}
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => (
                  <tr key={emp._id} className="hover:bg-slate-50/70 transition">
                    <td className="table-td">
                      <div className="flex items-center gap-3">
                        <Avatar name={emp.name} color={emp.avatarColor} />
                        <div>
                          <p className="font-semibold text-slate-900">{emp.name}</p>
                          <p className="text-xs text-slate-500">
                            {emp.employeeId} • {emp.designation}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="table-td">
                      <span className="font-medium text-slate-800">
                        {emp.department?.name || 'Unassigned'}
                      </span>
                    </td>
                    <td className="table-td">
                      <Badge status={emp.user?.role || 'employee'}>
                        {ROLE_LABELS[emp.user?.role || 'employee']}
                      </Badge>
                    </td>
                    <td className="table-td text-slate-500">{formatDate(emp.joiningDate)}</td>
                    {isAdmin && (
                      <td className="table-td font-semibold text-slate-800">
                        {formatCurrency(emp.netSalary)}
                      </td>
                    )}
                    <td className="table-td">
                      <Badge status={emp.status} />
                    </td>
                    <td className="table-td text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openProfile(emp._id)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 transition"
                          title="View profile"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              onClick={() => openEdit(emp)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-600 transition"
                              title="Edit"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            {emp._id !== user?.employee?._id && (
                              <button
                                onClick={() => handleDelete(emp)}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition"
                                title="Delete"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Employee Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Employee (${editing.employeeId})` : 'Add New Employee'}
        subtitle="Manage employee profile, department assignment, role, and salary structure."
        size="xl"
      >
        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="label">Employee ID (optional)</label>
              <input
                type="text"
                className="input"
                value={form.employeeId}
                onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                placeholder="Auto-generated"
                disabled={Boolean(editing)}
              />
            </div>
            <div>
              <label className="label">Full Name *</label>
              <input
                type="text"
                required
                className="input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Email *</label>
              <input
                type="email"
                required
                className="input"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Phone</label>
              <input
                type="text"
                className="input"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Department</label>
              <select
                className="input"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
              >
                <option value="">Select Department</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Designation *</label>
              <input
                type="text"
                required
                className="input"
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Reporting Manager</label>
              <select
                className="input"
                value={form.manager}
                onChange={(e) => setForm({ ...form, manager: e.target.value })}
              >
                <option value="">None</option>
                {employees
                  .filter((e) => !editing || e._id !== editing._id)
                  .map((e) => (
                    <option key={e._id} value={e._id}>
                      {e.name} ({e.employeeId})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="label">Joining Date</label>
              <input
                type="date"
                className="input"
                value={form.joiningDate}
                onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Access Role</label>
              <select
                className="input"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="employee">Employee</option>
                <option value="manager">Manager</option>
                <option value="admin">Admin / HR</option>
              </select>
            </div>
            <div>
              <label className="label">Status</label>
              <select
                className="input"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            {!editing && (
              <div>
                <label className="label">Initial Login Password</label>
                <input
                  type="text"
                  className="input"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>
            )}
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="label">Address</label>
              <input
                type="text"
                className="input"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">
              Monthly Salary Structure (INR)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                ['basic', 'Basic Salary'],
                ['hra', 'HRA'],
                ['da', 'DA'],
                ['otherAllowance', 'Other Allowance'],
                ['pf', 'PF Deduction'],
                ['tax', 'Tax (TDS)'],
                ['otherDeduction', 'Other Deduction'],
              ].map(([key, label]) => (
                <div key={key}>
                  <label className="label">{label}</label>
                  <input
                    type="number"
                    min="0"
                    className="input"
                    value={form.salary[key]}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        salary: { ...form.salary, [key]: Number(e.target.value) },
                      })
                    }
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Employee'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Employee Profile Modal */}
      <Modal
        open={Boolean(viewEmp)}
        onClose={() => setViewEmp(null)}
        title="Employee Profile"
        size="lg"
      >
        {viewLoading || viewEmp?.loading ? (
          <LoadingSpinner label="Loading profile..." />
        ) : (
          viewEmp?.employee && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-slate-100">
                <Avatar name={viewEmp.employee.name} color={viewEmp.employee.avatarColor} size="xl" />
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xl font-bold text-slate-900">{viewEmp.employee.name}</h3>
                    <Badge status={viewEmp.employee.status} />
                  </div>
                  <p className="text-sm text-slate-600 mt-0.5">
                    {viewEmp.employee.designation} • {viewEmp.employee.employeeId}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Mail className="h-3.5 w-3.5" /> {viewEmp.employee.email}
                    </span>
                    {viewEmp.employee.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5" /> {viewEmp.employee.phone}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="h-3.5 w-3.5" /> {viewEmp.employee.department?.name || 'Unassigned'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" /> Joined {formatDate(viewEmp.employee.joiningDate)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-sky-50 p-3.5 text-center">
                  <p className="text-xs font-medium text-sky-700">Casual Leave</p>
                  <p className="text-xl font-bold text-sky-900 mt-1">
                    {viewEmp.employee.leaveBalance?.casual ?? 0}
                  </p>
                </div>
                <div className="rounded-xl bg-rose-50 p-3.5 text-center">
                  <p className="text-xs font-medium text-rose-700">Sick Leave</p>
                  <p className="text-xl font-bold text-rose-900 mt-1">
                    {viewEmp.employee.leaveBalance?.sick ?? 0}
                  </p>
                </div>
                <div className="rounded-xl bg-indigo-50 p-3.5 text-center">
                  <p className="text-xs font-medium text-indigo-700">Earned Leave</p>
                  <p className="text-xl font-bold text-indigo-900 mt-1">
                    {viewEmp.employee.leaveBalance?.earned ?? 0}
                  </p>
                </div>
              </div>

              {isAdmin && (
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">
                    Compensation Summary
                  </p>
                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <p className="text-xs text-slate-500">Basic</p>
                      <p className="font-semibold text-slate-900">
                        {formatCurrency(viewEmp.employee.salary?.basic)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Gross Salary</p>
                      <p className="font-semibold text-emerald-700">
                        {formatCurrency(viewEmp.employee.grossSalary)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Net Salary</p>
                      <p className="font-bold text-indigo-700">
                        {formatCurrency(viewEmp.employee.netSalary)}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                  Recent Leave Activity
                </p>
                {viewEmp.recentLeaves?.length === 0 ? (
                  <p className="text-xs text-slate-400">No leave requests recorded.</p>
                ) : (
                  <div className="space-y-2">
                    {viewEmp.recentLeaves?.slice(0, 4).map((l) => (
                      <div key={l._id} className="flex items-center justify-between text-xs bg-slate-50 rounded-lg px-3 py-2">
                        <span>
                          <strong>{l.leaveType}</strong> • {formatDate(l.startDate)} – {formatDate(l.endDate)} ({l.days}d)
                        </span>
                        <Badge status={l.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )
        )}
      </Modal>
    </div>
  );
}
