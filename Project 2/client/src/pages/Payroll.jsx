import { useCallback, useEffect, useState } from 'react';
import { Wallet, Download, Plus, Sparkles, CheckCircle2, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { downloadProtectedFile, getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Avatar, Badge, EmptyState, LoadingSpinner, Modal, PageHeader, StatCard } from '../components/UI';
import { MONTHS, formatCurrency, formatDate } from '../utils/format';

export default function Payroll() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const now = new Date();
  const [month, setMonth] = useState('');
  const [year, setYear] = useState(now.getFullYear());
  const [statusFilter, setStatusFilter] = useState('');

  const [records, setRecords] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkForm, setBulkForm] = useState({ month: now.getMonth() + 1, year: now.getFullYear() });

  const [singleOpen, setSingleOpen] = useState(false);
  const [singleForm, setSingleForm] = useState({
    employee: '',
    month: now.getMonth() + 1,
    year: now.getFullYear(),
    status: 'Processed',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const [previewSlip, setPreviewSlip] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (month) params.month = month;
      if (year) params.year = year;
      if (statusFilter) params.status = statusFilter;

      const [payRes, empRes] = await Promise.all([
        api.get('/payroll', { params }),
        isAdmin ? api.get('/employees') : Promise.resolve({ data: { data: [] } }),
      ]);
      setRecords(payRes.data.data || []);
      setEmployees(empRes.data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [month, year, statusFilter, isAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleBulkGenerate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post('/payroll/generate-monthly', bulkForm);
      toast.success(res.data.message);
      setBulkOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSingleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post('/payroll', singleForm);
      toast.success(res.data.message);
      setSingleOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkPaid = async (rec) => {
    try {
      const res = await api.put(`/payroll/${rec._id}/status`, { status: 'Paid' });
      toast.success(res.data.message);
      await loadData();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleDownloadSlip = async (rec) => {
    try {
      const fallback = `SalarySlip_${rec.employee?.employeeId || 'EMP'}_${rec.year}_${rec.month}.pdf`;
      await downloadProtectedFile(`/payroll/${rec._id}/slip`, fallback);
      toast.success('PDF salary slip downloaded.');
    } catch (err) {
      toast.error(getApiError(err, 'Failed to download PDF slip.'));
    }
  };

  const totalNet = records.reduce((s, r) => s + r.netPay, 0);
  const totalGross = records.reduce((s, r) => s + r.grossPay, 0);
  const totalDed = records.reduce((s, r) => s + r.totalDeductions, 0);
  const paidCount = records.filter((r) => r.status === 'Paid').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payroll & Salary Slips"
        subtitle={
          isAdmin
            ? 'Calculate earnings & deductions, run monthly payroll, and export PDF salary slips.'
            : 'View your monthly compensation history and download PDF salary slips.'
        }
        actions={
          isAdmin && (
            <>
              <button onClick={() => setSingleOpen(true)} className="btn-secondary">
                <Plus className="h-4 w-4" />
                Single Entry
              </button>
              <button onClick={() => setBulkOpen(true)} className="btn-primary">
                <Sparkles className="h-4 w-4" />
                Run Monthly Payroll
              </button>
            </>
          )
        }
      />

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Gross Earnings"
          value={formatCurrency(totalGross)}
          subtitle={`Across ${records.length} slip(s)`}
          icon={Wallet}
          tone="indigo"
        />
        <StatCard
          title="Total Deductions"
          value={formatCurrency(totalDed)}
          subtitle="PF + Tax + Other"
          icon={Wallet}
          tone="rose"
        />
        <StatCard
          title="Total Net Payable"
          value={formatCurrency(totalNet)}
          subtitle="Filtered payroll total"
          icon={Wallet}
          tone="emerald"
        />
        <StatCard
          title="Disbursed Slips"
          value={`${paidCount} / ${records.length}`}
          subtitle="Marked as Paid"
          icon={CheckCircle2}
          tone="sky"
        />
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap items-center gap-3">
        <select className="input w-40" value={month} onChange={(e) => setMonth(e.target.value)}>
          <option value="">All Months</option>
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </select>
        <select className="input w-28" value={year} onChange={(e) => setYear(e.target.value)}>
          <option value="">All Years</option>
          {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        <select
          className="input w-36"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Status</option>
          <option value="Draft">Draft</option>
          <option value="Processed">Processed</option>
          <option value="Paid">Paid</option>
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading payroll history..." />
        ) : records.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No payroll records found"
            description={
              isAdmin
                ? 'Run monthly payroll to automatically calculate slips for all active employees.'
                : 'Your salary slips will appear here once HR processes monthly payroll.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr>
                  <th className="table-th">Pay Period</th>
                  {isAdmin && <th className="table-th">Employee</th>}
                  <th className="table-th">Basic</th>
                  <th className="table-th">Gross</th>
                  <th className="table-th">Deductions</th>
                  <th className="table-th">Net Pay</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.map((rec) => (
                  <tr key={rec._id} className="hover:bg-slate-50/70">
                    <td className="table-td font-semibold text-slate-900">{rec.payPeriodLabel}</td>
                    {isAdmin && (
                      <td className="table-td">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={rec.employee?.name} color={rec.employee?.avatarColor} size="sm" />
                          <div>
                            <p className="font-semibold text-slate-900 text-xs">{rec.employee?.name}</p>
                            <p className="text-[11px] text-slate-500">
                              {rec.employee?.employeeId} • {rec.employee?.department?.code || '—'}
                            </p>
                          </div>
                        </div>
                      </td>
                    )}
                    <td className="table-td">{formatCurrency(rec.basicSalary)}</td>
                    <td className="table-td text-emerald-700 font-medium">{formatCurrency(rec.grossPay)}</td>
                    <td className="table-td text-rose-600 font-medium">{formatCurrency(rec.totalDeductions)}</td>
                    <td className="table-td font-bold text-slate-900">{formatCurrency(rec.netPay)}</td>
                    <td className="table-td">
                      <Badge status={rec.status} />
                    </td>
                    <td className="table-td text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {isAdmin && rec.status !== 'Paid' && (
                          <button
                            onClick={() => handleMarkPaid(rec)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Mark Paid
                          </button>
                        )}
                        <button
                          onClick={() => setPreviewSlip(rec)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
                          title="Preview slip"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDownloadSlip(rec)}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <Download className="h-3.5 w-3.5" /> PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bulk Generate Modal */}
      <Modal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="Run Monthly Payroll"
        subtitle="Automatically generates salary slips for all active employees using their salary structure."
        size="sm"
      >
        <form onSubmit={handleBulkGenerate} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Month</label>
              <select
                className="input"
                value={bulkForm.month}
                onChange={(e) => setBulkForm({ ...bulkForm, month: Number(e.target.value) })}
              >
                {MONTHS.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Year</label>
              <input
                type="number"
                min={2020}
                max={2100}
                className="input"
                value={bulkForm.year}
                onChange={(e) => setBulkForm({ ...bulkForm, year: Number(e.target.value) })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setBulkOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Generating...' : 'Generate Payroll'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Single Entry Modal */}
      <Modal
        open={singleOpen}
        onClose={() => setSingleOpen(false)}
        title="Generate / Update Employee Payroll"
        size="md"
      >
        <form onSubmit={handleSingleCreate} className="space-y-4">
          <div>
            <label className="label">Employee *</label>
            <select
              required
              className="input"
              value={singleForm.employee}
              onChange={(e) => setSingleForm({ ...singleForm, employee: e.target.value })}
            >
              <option value="">Select Employee</option>
              {employees.map((e) => (
                <option key={e._id} value={e._id}>
                  {e.name} ({e.employeeId}) — Net {formatCurrency(e.netSalary)}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label">Month</label>
              <select
                className="input"
                value={singleForm.month}
                onChange={(e) => setSingleForm({ ...singleForm, month: Number(e.target.value) })}
              >
                {MONTHS.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Year</label>
              <input
                type="number"
                className="input"
                value={singleForm.year}
                onChange={(e) => setSingleForm({ ...singleForm, year: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="label">Status</label>
              <select
                className="input"
                value={singleForm.status}
                onChange={(e) => setSingleForm({ ...singleForm, status: e.target.value })}
              >
                <option value="Draft">Draft</option>
                <option value="Processed">Processed</option>
                <option value="Paid">Paid</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label">Notes</label>
            <input
              type="text"
              className="input"
              value={singleForm.notes}
              onChange={(e) => setSingleForm({ ...singleForm, notes: e.target.value })}
              placeholder="Optional remarks..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSingleOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Saving...' : 'Save Payroll'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Salary Slip Preview Modal */}
      <Modal
        open={Boolean(previewSlip)}
        onClose={() => setPreviewSlip(null)}
        title={`Salary Slip — ${previewSlip?.payPeriodLabel || ''}`}
        subtitle={`${previewSlip?.employee?.name} (${previewSlip?.employee?.employeeId})`}
        size="lg"
      >
        {previewSlip && (
          <div className="space-y-5">
            <div className="rounded-xl bg-slate-900 p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-indigo-300">Net Payable Salary</p>
                <p className="text-3xl font-bold mt-1">{formatCurrency(previewSlip.netPay)}</p>
                <p className="text-xs text-slate-300 mt-1">
                  Present: {previewSlip.presentDays}d • Approved Leaves: {previewSlip.leaveDays}d
                </p>
              </div>
              <div className="text-left sm:text-right">
                <Badge status={previewSlip.status} />
                {previewSlip.paidAt && (
                  <p className="text-xs text-slate-300 mt-2">Paid on {formatDate(previewSlip.paidAt)}</p>
                )}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 p-4 space-y-2 text-sm">
                <h4 className="text-xs font-bold uppercase tracking-wide text-emerald-700 mb-2">Earnings</h4>
                <div className="flex justify-between">
                  <span className="text-slate-600">Basic Salary</span>
                  <span className="font-medium">{formatCurrency(previewSlip.basicSalary)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">HRA</span>
                  <span className="font-medium">{formatCurrency(previewSlip.allowances?.hra)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">DA</span>
                  <span className="font-medium">{formatCurrency(previewSlip.allowances?.da)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Other Allowances</span>
                  <span className="font-medium">{formatCurrency(previewSlip.allowances?.other)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-2 font-bold text-slate-900">
                  <span>Gross Earnings</span>
                  <span>{formatCurrency(previewSlip.grossPay)}</span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 space-y-2 text-sm">
                <h4 className="text-xs font-bold uppercase tracking-wide text-rose-700 mb-2">Deductions</h4>
                <div className="flex justify-between">
                  <span className="text-slate-600">Provident Fund (PF)</span>
                  <span className="font-medium">{formatCurrency(previewSlip.deductions?.pf)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Income Tax (TDS)</span>
                  <span className="font-medium">{formatCurrency(previewSlip.deductions?.tax)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Other Deductions</span>
                  <span className="font-medium">{formatCurrency(previewSlip.deductions?.other)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-2 font-bold text-rose-700 mt-auto">
                  <span>Total Deductions</span>
                  <span>{formatCurrency(previewSlip.totalDeductions)}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setPreviewSlip(null)} className="btn-secondary">
                Close
              </button>
              <button onClick={() => handleDownloadSlip(previewSlip)} className="btn-primary">
                <Download className="h-4 w-4" />
                Download PDF Slip
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
