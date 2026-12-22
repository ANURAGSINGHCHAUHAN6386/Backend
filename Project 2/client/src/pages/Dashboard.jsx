import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  UserCheck,
  UserX,
  CalendarClock,
  Wallet,
  Clock,
  Building2,
  ArrowRight,
  LogIn,
  LogOut,
  CheckCircle2,
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import toast from 'react-hot-toast';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Avatar, Badge, LoadingSpinner, PageHeader, StatCard } from '../components/UI';
import { formatCurrency, formatDate, formatTime } from '../utils/format';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [clockBusy, setClockBusy] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await api.get('/dashboard/summary');
      setData(res.data.data);
    } catch (err) {
      toast.error(getApiError(err, 'Failed to load dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleClock = async (type) => {
    setClockBusy(true);
    try {
      const endpoint = type === 'in' ? '/attendance/checkin' : '/attendance/checkout';
      const res = await api.post(endpoint);
      toast.success(res.data.message);
      await loadDashboard();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setClockBusy(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading workspace overview..." />;
  if (!data) return null;

  const { counts, departmentBreakdown, attendanceTrend, leaveByStatus, payrollSummary, recentPendingLeaves, selfSnapshot } = data;
  const isAdminOrMgr = user?.role === 'admin' || user?.role === 'manager';
  const todayAtt = selfSnapshot?.todayAttendance;

  const attendanceChartData = {
    labels: attendanceTrend.map((t) => t.label),
    datasets: [
      {
        label: 'Present',
        data: attendanceTrend.map((t) => t.present),
        backgroundColor: '#10b981',
        borderRadius: 6,
      },
      {
        label: 'Late / Half-Day',
        data: attendanceTrend.map((t) => t.late),
        backgroundColor: '#f59e0b',
        borderRadius: 6,
      },
      {
        label: 'Absent',
        data: attendanceTrend.map((t) => t.absent),
        backgroundColor: '#f43f5e',
        borderRadius: 6,
      },
    ],
  };

  const deptColors = ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];
  const deptChartData = {
    labels: departmentBreakdown.map((d) => d.name),
    datasets: [
      {
        data: departmentBreakdown.map((d) => d.count),
        backgroundColor: departmentBreakdown.map((_, idx) => deptColors[idx % deptColors.length]),
        borderWidth: 0,
        hoverOffset: 6,
      },
    ],
  };

  const leaveChartData = {
    labels: ['Pending', 'Approved', 'Rejected'],
    datasets: [
      {
        data: [leaveByStatus.Pending, leaveByStatus.Approved, leaveByStatus.Rejected],
        backgroundColor: ['#f59e0b', '#10b981', '#f43f5e'],
        borderWidth: 0,
      },
    ],
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        subtitle={
          isAdminOrMgr
            ? 'Organization snapshot of workforce attendance, leave queue, and monthly payroll.'
            : 'Track your attendance, leave balance, and latest salary slips.'
        }
        actions={
          <>
            {!todayAtt?.checkIn ? (
              <button
                onClick={() => handleClock('in')}
                disabled={clockBusy}
                className="btn-success"
              >
                <LogIn className="h-4 w-4" />
                {clockBusy ? 'Marking...' : 'Check In Now'}
              </button>
            ) : !todayAtt?.checkOut ? (
              <button
                onClick={() => handleClock('out')}
                disabled={clockBusy}
                className="btn-danger"
              >
                <LogOut className="h-4 w-4" />
                {clockBusy ? 'Marking...' : 'Check Out Now'}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Completed ({todayAtt.workingHours} hrs today)
              </span>
            )}
            <Link to="/leaves" className="btn-secondary">
              Apply Leave
            </Link>
          </>
        }
      />

      {/* Quick Attendance & Self-Service Banner for Employee / Manager */}
      {selfSnapshot && (
        <div className="card p-5 bg-gradient-to-r from-slate-900 to-indigo-950 text-white border-0 shadow-soft">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10">
                <Clock className="h-6 w-6 text-indigo-300" />
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-indigo-300">
                  Today&apos;s Attendance
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                  <span>
                    Check-In: <strong>{formatTime(todayAtt?.checkIn)}</strong>
                  </span>
                  <span>
                    Check-Out: <strong>{formatTime(todayAtt?.checkOut)}</strong>
                  </span>
                  <span>
                    Hours: <strong>{todayAtt?.workingHours || 0} hrs</strong>
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t lg:border-t-0 lg:border-l border-white/15 pt-4 lg:pt-0 lg:pl-6">
              <div>
                <p className="text-[11px] uppercase text-slate-300">Casual Left</p>
                <p className="text-xl font-bold">{selfSnapshot.leaveBalance?.casual ?? 0}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase text-slate-300">Sick Left</p>
                <p className="text-xl font-bold">{selfSnapshot.leaveBalance?.sick ?? 0}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase text-slate-300">Earned Left</p>
                <p className="text-xl font-bold">{selfSnapshot.leaveBalance?.earned ?? 0}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* KPI Row */}
      {isAdminOrMgr ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            title="Total Employees"
            value={counts.totalEmployees}
            subtitle={`${counts.activeEmployees} active • ${counts.inactiveEmployees} inactive`}
            icon={Users}
            tone="indigo"
          />
          <StatCard
            title="Present Today"
            value={counts.presentToday}
            subtitle={`${counts.lateToday} late • ${counts.totalDepartments} departments`}
            icon={UserCheck}
            tone="emerald"
          />
          <StatCard
            title="Absent / Not Checked In"
            value={counts.absentToday}
            subtitle="Active staff pending attendance"
            icon={UserX}
            tone="rose"
          />
          <StatCard
            title="Pending Leaves"
            value={counts.pendingLeaves}
            subtitle="Requests awaiting review"
            icon={CalendarClock}
            tone="amber"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            title="Days Present (Month)"
            value={selfSnapshot?.presentDaysThisMonth ?? 0}
            subtitle="Current month logged days"
            icon={UserCheck}
            tone="emerald"
          />
          <StatCard
            title="Hours Logged (Month)"
            value={`${selfSnapshot?.hoursThisMonth ?? 0} h`}
            subtitle="Calculated from check-in/out"
            icon={Clock}
            tone="indigo"
          />
          <StatCard
            title="Latest Net Salary"
            value={
              selfSnapshot?.latestPayroll
                ? formatCurrency(selfSnapshot.latestPayroll.netPay)
                : '—'
            }
            subtitle={selfSnapshot?.latestPayroll?.payPeriodLabel || 'No slip yet'}
            icon={Wallet}
            tone="sky"
          />
          <StatCard
            title="Total Leave Balance"
            value={
              (selfSnapshot?.leaveBalance?.casual || 0) +
              (selfSnapshot?.leaveBalance?.sick || 0) +
              (selfSnapshot?.leaveBalance?.earned || 0)
            }
            subtitle="Casual + Sick + Earned days"
            icon={CalendarClock}
            tone="amber"
          />
        </div>
      )}

      {/* Charts Section */}
      {isAdminOrMgr && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="card p-5 lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Attendance Trend</h3>
                <p className="text-xs text-slate-500">Last 7 working days breakdown</p>
              </div>
              <Link to="/attendance" className="text-xs font-medium text-indigo-600 hover:underline inline-flex items-center gap-1">
                View report <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="h-64">
              <Bar
                data={attendanceChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } },
                  scales: {
                    x: { stacked: true, grid: { display: false } },
                    y: { stacked: true, beginAtZero: true, ticks: { stepSize: 2 } },
                  },
                }}
              />
            </div>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">By Department</h3>
                <p className="text-xs text-slate-500">Active headcount distribution</p>
              </div>
              <Building2 className="h-4 w-4 text-slate-400" />
            </div>
            <div className="h-52 flex items-center justify-center">
              <Doughnut
                data={deptChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  cutout: '64%',
                  plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, font: { size: 11 } } } },
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Bottom Row: Payroll Summary + Pending Leaves + Leave Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pending Leave Requests */}
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {isAdminOrMgr ? 'Pending Leave Approvals' : 'Your Pending Requests'}
              </h3>
              <p className="text-xs text-slate-500">Latest requests requiring attention</p>
            </div>
            <Link to="/leaves" className="text-xs font-medium text-indigo-600 hover:underline inline-flex items-center gap-1">
              Manage all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {recentPendingLeaves.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">No pending leave requests.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentPendingLeaves.map((leave) => (
                <div key={leave._id} className="flex items-center justify-between gap-4 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={leave.employee?.name} color={leave.employee?.avatarColor} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {leave.employee?.name}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {formatDate(leave.startDate)} – {formatDate(leave.endDate)} • {leave.days} day(s)
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge status={leave.leaveType} />
                    <Badge status={leave.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Monthly Payroll Card / Leave Stats */}
        {isAdminOrMgr ? (
          <div className="card p-5 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-900">Monthly Payroll</h3>
                <Badge status="Processed">{payrollSummary.payPeriodLabel}</Badge>
              </div>
              <p className="text-3xl font-bold tracking-tight text-slate-900">
                {formatCurrency(payrollSummary.totalNet)}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Net payable across {payrollSummary.employeeCount} employee(s)
              </p>

              <div className="mt-4 space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Gross Earnings</span>
                  <span className="font-semibold text-slate-800">{formatCurrency(payrollSummary.totalGross)}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Total Deductions</span>
                  <span className="font-semibold text-rose-600">{formatCurrency(payrollSummary.totalDeductions)}</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-500">Paid Slips</span>
                  <span className="font-semibold text-emerald-600">
                    {payrollSummary.paidCount} / {payrollSummary.employeeCount}
                  </span>
                </div>
              </div>
            </div>

            <Link to="/payroll" className="btn-secondary w-full">
              Open Payroll <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="card p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">Leave Status Overview</h3>
            <p className="text-xs text-slate-500 mb-4">Organization leave distribution</p>
            <div className="h-44">
              <Doughnut
                data={leaveChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  cutout: '65%',
                  plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } },
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
