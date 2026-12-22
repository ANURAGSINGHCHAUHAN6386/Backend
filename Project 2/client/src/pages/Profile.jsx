import { useEffect, useState } from 'react';
import { Save, KeyRound, Mail, Building2, Briefcase, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Avatar, Badge, PageHeader } from '../components/UI';
import { ROLE_LABELS, formatCurrency, formatDate, toInputDate } from '../utils/format';

export default function Profile() {
  const { user, refreshMe } = useAuth();
  const emp = user?.employee;

  const [contact, setContact] = useState({ phone: '', address: '', dateOfBirth: '' });
  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [savingContact, setSavingContact] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    if (emp) {
      setContact({
        phone: emp.phone || '',
        address: emp.address || '',
        dateOfBirth: toInputDate(emp.dateOfBirth),
      });
    }
  }, [emp]);

  const handleSaveContact = async (e) => {
    e.preventDefault();
    if (!emp?._id) return;
    setSavingContact(true);
    try {
      await api.put(`/employees/${emp._id}`, contact);
      await refreshMe();
      toast.success('Profile contact info updated.');
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSavingContact(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwd.newPassword !== pwd.confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setSavingPwd(true);
    try {
      const res = await api.put('/auth/change-password', {
        currentPassword: pwd.currentPassword,
        newPassword: pwd.newPassword,
      });
      toast.success(res.data.message);
      setPwd({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSavingPwd(false);
    }
  };

  const salary = emp?.salary || {};
  const gross = (salary.basic || 0) + (salary.hra || 0) + (salary.da || 0) + (salary.otherAllowance || 0);
  const ded = (salary.pf || 0) + (salary.tax || 0) + (salary.otherDeduction || 0);
  const net = Math.max(0, gross - ded);

  return (
    <div className="space-y-6">
      <PageHeader title="My Profile" subtitle="Manage your personal details and account security." />

      {/* Profile Header Card */}
      <div className="card p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <Avatar name={user?.name} color={emp?.avatarColor || '#4f46e5'} size="xl" />
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-bold text-slate-900">{user?.name}</h2>
            <Badge status={user?.role}>{ROLE_LABELS[user?.role]}</Badge>
            <Badge status={emp?.status || 'Active'} />
          </div>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-slate-400" /> {user?.email}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Briefcase className="h-3.5 w-3.5 text-slate-400" /> {emp?.designation || '—'} ({emp?.employeeId || '—'})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-slate-400" /> {emp?.department?.name || 'Unassigned'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-slate-400" /> Joined {formatDate(emp?.joiningDate)}
            </span>
          </div>
        </div>
        {emp && (
          <div className="rounded-xl bg-indigo-50 px-5 py-3 text-left sm:text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600">
              Monthly Net Pay
            </p>
            <p className="text-xl font-bold text-indigo-900 mt-0.5">{formatCurrency(net)}</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Contact Details */}
        <form onSubmit={handleSaveContact} className="card p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">Contact Information</h3>
          <div>
            <label className="label">Phone Number</label>
            <input
              type="text"
              className="input"
              value={contact.phone}
              onChange={(e) => setContact({ ...contact, phone: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Date of Birth</label>
            <input
              type="date"
              className="input"
              value={contact.dateOfBirth}
              onChange={(e) => setContact({ ...contact, dateOfBirth: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Residential Address</label>
            <textarea
              rows={3}
              className="input"
              value={contact.address}
              onChange={(e) => setContact({ ...contact, address: e.target.value })}
            />
          </div>
          <button type="submit" disabled={savingContact || !emp} className="btn-primary">
            <Save className="h-4 w-4" />
            {savingContact ? 'Saving...' : 'Save Contact Details'}
          </button>
        </form>

        {/* Change Password */}
        <form onSubmit={handleChangePassword} className="card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-indigo-600" />
            <h3 className="text-base font-semibold text-slate-900">Change Password</h3>
          </div>
          <div>
            <label className="label">Current Password</label>
            <input
              type="password"
              required
              className="input"
              value={pwd.currentPassword}
              onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })}
            />
          </div>
          <div>
            <label className="label">New Password</label>
            <input
              type="password"
              required
              minLength={6}
              className="input"
              value={pwd.newPassword}
              onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Confirm New Password</label>
            <input
              type="password"
              required
              minLength={6}
              className="input"
              value={pwd.confirmPassword}
              onChange={(e) => setPwd({ ...pwd, confirmPassword: e.target.value })}
            />
          </div>
          <button type="submit" disabled={savingPwd} className="btn-primary">
            <KeyRound className="h-4 w-4" />
            {savingPwd ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
