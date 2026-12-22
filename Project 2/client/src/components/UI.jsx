import { X, Loader2 } from 'lucide-react';
import { getInitials } from '../utils/format';

export function Avatar({ name, color = '#4f46e5', size = 'md' }) {
  const sizes = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-9 w-9 text-xs',
    lg: 'h-12 w-12 text-base',
    xl: 'h-16 w-16 text-xl',
  };
  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white shadow-sm ${sizes[size] || sizes.md}`}
      style={{ backgroundColor: color || '#4f46e5' }}
    >
      {getInitials(name)}
    </div>
  );
}

const BADGE_MAP = {
  Active: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Inactive: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  Present: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Late: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  'Half-Day': 'bg-sky-50 text-sky-700 ring-sky-600/20',
  Absent: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  'On Leave': 'bg-violet-50 text-violet-700 ring-violet-600/20',
  Pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  Approved: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Rejected: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  Paid: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Processed: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  Draft: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  Casual: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  Sick: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  Earned: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  admin: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  manager: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  employee: 'bg-slate-100 text-slate-700 ring-slate-500/20',
};

export function Badge({ status, children, className = '' }) {
  const label = children ?? status;
  const style = BADGE_MAP[status] || 'bg-slate-100 text-slate-700 ring-slate-500/20';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${style} ${className}`}
    >
      {label}
    </span>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function StatCard({ title, value, subtitle, icon: Icon, tone = 'indigo' }) {
  const tones = {
    indigo: 'bg-indigo-50 text-indigo-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
    sky: 'bg-sky-50 text-sky-600',
    violet: 'bg-violet-50 text-violet-600',
  };
  return (
    <div className="card p-5 flex items-start justify-between gap-4 hover:shadow-soft transition-shadow">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</p>
        <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 truncate">{value}</p>
        {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {Icon && (
        <div className={`shrink-0 rounded-xl p-2.5 ${tones[tone] || tones.indigo}`}>
          <Icon className="h-5 w-5" />
        </div>
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, size = 'lg', children }) {
  if (!open) return null;
  const widths = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        className={`relative z-10 w-full ${widths[size] || widths.lg} max-h-[90vh] flex flex-col rounded-2xl bg-white shadow-2xl border border-slate-200`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-slate-500">
      <Loader2 className="h-7 w-7 animate-spin text-indigo-600 mb-3" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
      {Icon && (
        <div className="rounded-2xl bg-slate-100 p-3.5 text-slate-400 mb-3">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {description && <p className="mt-1 text-sm text-slate-500 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
