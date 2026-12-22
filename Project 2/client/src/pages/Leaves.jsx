import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Plus, CheckCircle2, XCircle, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Avatar, Badge, EmptyState, LoadingSpinner, Modal, PageHeader } from '../components/UI';
import { formatDate, toInputDate } from '../utils/format';

export default function Leaves() {
  const { user } = useAuth();
  const canReview = user?.role === 'admin' || user?.role === 'manager';

  const [leaves, setLeaves] = useState([]);
  const [balance, setBalance] = useState({ casual: 0, sick: 0, earned: 0 });
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [applyOpen, setApplyOpen] = useState(false);
  const [form, setForm] = useState({
    leaveType: 'Casual',
    startDate: toInputDate(new Date()),
    endDate: toInputDate(new Date()),
    reason: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const [reviewModal, setReviewModal] = useState(null); // { leave, action }
  const [reviewComment, setReviewComment] = useState('');

  const loadLeaves = useCallback(async () => {
    setLoading(true);
    try {
      const params = statusFilter ? { status: statusFilter } : {};
      const [leaveRes, balRes] = await Promise.all([
        api.get('/leaves', { params }),
        api.get('/leaves/balance'),
      ]);
      setLeaves(leaveRes.data.data || []);
      setBalance(balRes.data.data || { casual: 0, sick: 0, earned: 0 });
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadLeaves();
  }, [loadLeaves]);

  const handleApply = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post('/leaves', form);
      toast.success(res.data.message);
      setApplyOpen(false);
      setForm({ leaveType: 'Casual', startDate: toInputDate(new Date()), endDate: toInputDate(new Date()), reason: '' });
      await loadLeaves();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewModal) return;
    setSubmitting(true);
    try {
      const res = await api.put(`/leaves/${reviewModal.leave._id}/status`, {
        status: reviewModal.action,
        reviewComment,
      });
      toast.success(res.data.message);
      setReviewModal(null);
      setReviewComment('');
      await loadLeaves();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (leave) => {
    if (!window.confirm('Cancel this leave request?')) return;
    try {
      await api.delete(`/leaves/${leave._id}`);
      toast.success('Leave request cancelled.');
      await loadLeaves();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Management"
        subtitle={
          canReview
            ? 'Apply for leave, track balances, and review team leave requests.'
            : 'Apply for leave, view balances, and track approval status.'
        }
        actions={
          <button onClick={() => setApplyOpen(true)} className="btn-primary">
            <Plus className="h-4 w-4" />
            Apply Leave
          </button>
        }
      />

      {/* Leave Balance Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-5 border-l-4 border-l-sky-500">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Casual Leave</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {balance.casual} <span className="text-sm font-normal text-slate-500">days left</span>
          </p>
        </div>
        <div className="card p-5 border-l-4 border-l-rose-500">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Sick Leave</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {balance.sick} <span className="text-sm font-normal text-slate-500">days left</span>
          </p>
        </div>
        <div className="card p-5 border-l-4 border-l-indigo-500">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Earned Leave</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {balance.earned} <span className="text-sm font-normal text-slate-500">days left</span>
          </p>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {['', 'Pending', 'Approved', 'Rejected'].map((st) => (
          <button
            key={st || 'all'}
            onClick={() => setStatusFilter(st)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition border ${
              statusFilter === st
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {st || 'All Requests'}
          </button>
        ))}
      </div>

      {/* Leave Requests Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading leave requests..." />
        ) : leaves.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="No leave requests found"
            description="Submit a new leave application to get started."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr>
                  {canReview && <th className="table-th">Employee</th>}
                  <th className="table-th">Leave Type</th>
                  <th className="table-th">Duration</th>
                  <th className="table-th">Days</th>
                  <th className="table-th">Reason</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {leaves.map((l) => {
                  const isOwn = l.employee?._id === user?.employee?._id;
                  const canApproveThis =
                    canReview && l.status === 'Pending' && (user?.role === 'admin' || !isOwn);

                  return (
                    <tr key={l._id} className="hover:bg-slate-50/70">
                      {canReview && (
                        <td className="table-td">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={l.employee?.name} color={l.employee?.avatarColor} size="sm" />
                            <div>
                              <p className="font-semibold text-slate-900 text-xs">{l.employee?.name}</p>
                              <p className="text-[11px] text-slate-500">
                                {l.employee?.department?.code || '—'} • {l.employee?.employeeId}
                              </p>
                            </div>
                          </div>
                        </td>
                      )}
                      <td className="table-td">
                        <Badge status={l.leaveType} />
                      </td>
                      <td className="table-td text-xs">
                        {formatDate(l.startDate)} – {formatDate(l.endDate)}
                      </td>
                      <td className="table-td font-semibold text-slate-800">{l.days}</td>
                      <td className="table-td max-w-[240px] truncate" title={l.reason}>
                        <p className="truncate text-slate-700">{l.reason}</p>
                        {l.reviewComment && (
                          <p className="text-[11px] text-slate-400 truncate mt-0.5">
                            Note: {l.reviewComment}
                          </p>
                        )}
                      </td>
                      <td className="table-td">
                        <Badge status={l.status} />
                      </td>
                      <td className="table-td text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {canApproveThis && (
                            <>
                              <button
                                onClick={() => setReviewModal({ leave: l, action: 'Approved' })}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                              </button>
                              <button
                                onClick={() => setReviewModal({ leave: l, action: 'Rejected' })}
                                className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition"
                              >
                                <XCircle className="h-3.5 w-3.5" /> Reject
                              </button>
                            </>
                          )}
                          {(isOwn || user?.role === 'admin') && l.status === 'Pending' && (
                            <button
                              onClick={() => handleCancel(l)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                              title="Cancel request"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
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

      {/* Apply Leave Modal */}
      <Modal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Apply for Leave"
        subtitle="Your balance will be deducted once your request is approved."
        size="md"
      >
        <form onSubmit={handleApply} className="space-y-4">
          <div>
            <label className="label">Leave Type *</label>
            <select
              className="input"
              value={form.leaveType}
              onChange={(e) => setForm({ ...form, leaveType: e.target.value })}
            >
              <option value="Casual">Casual Leave ({balance.casual} available)</option>
              <option value="Sick">Sick Leave ({balance.sick} available)</option>
              <option value="Earned">Earned Leave ({balance.earned} available)</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Start Date *</label>
              <input
                type="date"
                required
                className="input"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              />
            </div>
            <div>
              <label className="label">End Date *</label>
              <input
                type="date"
                required
                className="input"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label">Reason *</label>
            <textarea
              rows={3}
              required
              minLength={4}
              className="input"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="Briefly describe the reason for your leave..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setApplyOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Approve / Reject Confirmation Modal */}
      <Modal
        open={Boolean(reviewModal)}
        onClose={() => {
          setReviewModal(null);
          setReviewComment('');
        }}
        title={`${reviewModal?.action === 'Approved' ? 'Approve' : 'Reject'} Leave Request`}
        subtitle={
          reviewModal
            ? `${reviewModal.leave.employee?.name} • ${reviewModal.leave.leaveType} (${reviewModal.leave.days} day(s))`
            : ''
        }
        size="sm"
      >
        <form onSubmit={handleReviewSubmit} className="space-y-4">
          <div>
            <label className="label">Reviewer Comment (optional)</label>
            <textarea
              rows={3}
              className="input"
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Add a brief note for the employee..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReviewModal(null)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={reviewModal?.action === 'Approved' ? 'btn-success' : 'btn-danger'}
            >
              {submitting ? 'Saving...' : `Confirm ${reviewModal?.action}`}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
