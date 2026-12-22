import { useCallback, useEffect, useState } from 'react';
import { Clock, LogIn, LogOut, CheckCircle2, FileBarChart2, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Avatar, Badge, EmptyState, LoadingSpinner, PageHeader } from '../components/UI';
import { MONTHS, formatDate, formatTime } from '../utils/format';

export default function Attendance() {
  const { user } = useAuth();
  const isAdminOrMgr = user?.role === 'admin' || user?.role === 'manager';

  const now = new Date();
  const [tab, setTab] = useState('history'); // 'history' | 'report'
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [statusFilter, setStatusFilter] = useState('');

  const [todayRecord, setTodayRecord] = useState(null);
  const [history, setHistory] = useState([]);
  const [report, setReport] = useState([]);
  const [loading, setLoading] = useState(true);
  const [clockBusy, setClockBusy] = useState(false);

  const loadAttendance = useCallback(async () => {
    setLoading(true);
    try {
      const params = { month, year };
      if (statusFilter) params.status = statusFilter;

      const [todayRes, histRes, repRes] = await Promise.all([
        api.get('/attendance/today'),
        api.get('/attendance', { params }),
        api.get('/attendance/report', { params: { month, year } }),
      ]);
      setTodayRecord(todayRes.data.data);
      setHistory(histRes.data.data || []);
      setReport(repRes.data.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [month, year, statusFilter]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const handleClock = async (type) => {
    setClockBusy(true);
    try {
      const endpoint = type === 'in' ? '/attendance/checkin' : '/attendance/checkout';
      const res = await api.post(endpoint);
      toast.success(res.data.message);
      await loadAttendance();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setClockBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance"
        subtitle="Check in/out daily, inspect attendance history, and generate monthly reports."
      />

      {/* Live Check-In / Check-Out Panel */}
      <div className="card p-6 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 text-white border-0 shadow-soft">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl bg-white/10 p-3.5">
              <Clock className="h-7 w-7 text-indigo-300" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
              <div className="mt-2 flex flex-wrap gap-6 text-sm">
                <div>
                  <span className="block text-[11px] uppercase text-slate-400">Check In</span>
                  <span className="text-lg font-bold">{formatTime(todayRecord?.checkIn)}</span>
                </div>
                <div>
                  <span className="block text-[11px] uppercase text-slate-400">Check Out</span>
                  <span className="text-lg font-bold">{formatTime(todayRecord?.checkOut)}</span>
                </div>
                <div>
                  <span className="block text-[11px] uppercase text-slate-400">Working Hours</span>
                  <span className="text-lg font-bold">{todayRecord?.workingHours || 0} hrs</span>
                </div>
                {todayRecord?.status && (
                  <div>
                    <span className="block text-[11px] uppercase text-slate-400">Status</span>
                    <span className="mt-1 inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold">
                      {todayRecord.status}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="shrink-0">
            {!todayRecord?.checkIn ? (
              <button
                onClick={() => handleClock('in')}
                disabled={clockBusy}
                className="btn-success px-6 py-3 text-sm"
              >
                <LogIn className="h-4 w-4" />
                {clockBusy ? 'Recording...' : 'Check In Now'}
              </button>
            ) : !todayRecord?.checkOut ? (
              <button
                onClick={() => handleClock('out')}
                disabled={clockBusy}
                className="btn-danger px-6 py-3 text-sm"
              >
                <LogOut className="h-4 w-4" />
                {clockBusy ? 'Recording...' : 'Check Out Now'}
              </button>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/20 border border-emerald-400/30 px-4 py-2.5 text-sm font-semibold text-emerald-200">
                <CheckCircle2 className="h-5 w-5" />
                Shift Completed
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tabs + Month/Year Filters */}
      <div className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          <button
            onClick={() => setTab('history')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === 'history' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            Daily Log
          </button>
          <button
            onClick={() => setTab('report')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === 'report' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileBarChart2 className="h-3.5 w-3.5" />
            Monthly Report
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select className="input w-36" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <select className="input w-28" value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          {tab === 'history' && (
            <select
              className="input w-36"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Status</option>
              <option value="Present">Present</option>
              <option value="Late">Late</option>
              <option value="Half-Day">Half-Day</option>
              <option value="Absent">Absent</option>
            </select>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading attendance records..." />
        ) : tab === 'history' ? (
          history.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No attendance records for this period"
              description="Try choosing a different month or clearing filters."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead>
                  <tr>
                    <th className="table-th">Date</th>
                    {isAdminOrMgr && <th className="table-th">Employee</th>}
                    <th className="table-th">Check In</th>
                    <th className="table-th">Check Out</th>
                    <th className="table-th">Working Hours</th>
                    <th className="table-th">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((rec) => (
                    <tr key={rec._id} className="hover:bg-slate-50/70">
                      <td className="table-td font-medium text-slate-900">{formatDate(rec.date)}</td>
                      {isAdminOrMgr && (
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
                      <td className="table-td">{formatTime(rec.checkIn)}</td>
                      <td className="table-td">{formatTime(rec.checkOut)}</td>
                      <td className="table-td font-semibold text-slate-800">
                        {rec.workingHours ? `${rec.workingHours} hrs` : '—'}
                      </td>
                      <td className="table-td">
                        <Badge status={rec.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr>
                  <th className="table-th">Employee</th>
                  <th className="table-th">Department</th>
                  <th className="table-th">Present</th>
                  <th className="table-th">Late</th>
                  <th className="table-th">Half-Day</th>
                  <th className="table-th">Absent</th>
                  <th className="table-th">Total Hours</th>
                  <th className="table-th">Avg Hrs/Day</th>
                </tr>
              </thead>
              <tbody>
                {report.map((row) => (
                  <tr key={row.employee._id} className="hover:bg-slate-50/70">
                    <td className="table-td">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={row.employee.name} color={row.employee.avatarColor} size="sm" />
                        <div>
                          <p className="font-semibold text-slate-900 text-xs">{row.employee.name}</p>
                          <p className="text-[11px] text-slate-500">{row.employee.employeeId}</p>
                        </div>
                      </div>
                    </td>
                    <td className="table-td">{row.employee.department}</td>
                    <td className="table-td font-semibold text-emerald-700">{row.present}</td>
                    <td className="table-td font-semibold text-amber-700">{row.late}</td>
                    <td className="table-td font-semibold text-sky-700">{row.halfDay}</td>
                    <td className="table-td font-semibold text-rose-700">{row.absent}</td>
                    <td className="table-td font-semibold text-slate-900">{row.totalHours} h</td>
                    <td className="table-td text-slate-600">{row.avgHours} h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
