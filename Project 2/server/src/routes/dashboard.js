const express = require('express');
const Employee = require('../models/Employee');
const Department = require('../models/Department');
const Attendance = require('../models/Attendance');
const Leave = require('../models/Leave');
const Payroll = require('../models/Payroll');
const { protect } = require('../middleware/auth');
const { asyncHandler, formatDateKey, getMonthLabel } = require('../utils/helpers');

const router = express.Router();

// GET /api/dashboard/summary
router.get(
  '/summary',
  protect,
  asyncHandler(async (req, res) => {
    const today = new Date();
    const todayKey = formatDateKey(today);

    // Base counts for Admin/HR
    const [totalEmployees, activeEmployees, inactiveEmployees, totalDepartments, todayAttendance] =
      await Promise.all([
        Employee.countDocuments(),
        Employee.countDocuments({ status: 'Active' }),
        Employee.countDocuments({ status: 'Inactive' }),
        Department.countDocuments(),
        Attendance.find({ date: todayKey }),
      ]);

    const presentToday = todayAttendance.filter((a) =>
      ['Present', 'Late', 'Half-Day'].includes(a.status)
    ).length;
    const lateToday = todayAttendance.filter((a) => a.status === 'Late').length;
    const absentToday = Math.max(0, activeEmployees - presentToday);

    // Department-wise employee count
    const deptAgg = await Employee.aggregate([
      { $match: { status: 'Active' } },
      { $group: { _id: '$department', count: { $sum: 1 } } },
    ]);
    const departments = await Department.find().select('name code').sort({ name: 1 });
    const deptCountMap = new Map(deptAgg.map((d) => [d._id?.toString(), d.count]));
    const departmentBreakdown = departments.map((d) => ({
      name: d.name,
      code: d.code,
      count: deptCountMap.get(d._id.toString()) || 0,
    }));

    // Last 7 working days attendance trend
    const trendDays = [];
    for (let i = 9; i >= 0 && trendDays.length < 7; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      if (d.getDay() === 0 || d.getDay() === 6) continue;
      trendDays.push({
        dateKey: formatDateKey(d),
        label: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      });
    }
    const trendRecords = await Attendance.find({
      date: { $in: trendDays.map((t) => t.dateKey) },
    });

    const attendanceTrend = trendDays.map((t) => {
      const dayRecs = trendRecords.filter((r) => r.date === t.dateKey);
      return {
        label: t.label,
        present: dayRecs.filter((r) => r.status === 'Present').length,
        late: dayRecs.filter((r) => r.status === 'Late' || r.status === 'Half-Day').length,
        absent: dayRecs.filter((r) => r.status === 'Absent').length,
      };
    });

    // Leave distribution
    const leaveAgg = await Leave.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
    const leaveByStatus = { Pending: 0, Approved: 0, Rejected: 0 };
    leaveAgg.forEach((l) => {
      if (leaveByStatus[l._id] !== undefined) leaveByStatus[l._id] = l.count;
    });

    // Latest payroll month summary
    const latestPayroll = await Payroll.findOne().sort({ year: -1, month: -1 }).select('month year payPeriodLabel');
    let payrollSummary = {
      payPeriodLabel: getMonthLabel(today.getMonth() + 1, today.getFullYear()),
      totalGross: 0,
      totalDeductions: 0,
      totalNet: 0,
      employeeCount: 0,
      paidCount: 0,
    };

    if (latestPayroll) {
      const recs = await Payroll.find({ month: latestPayroll.month, year: latestPayroll.year });
      payrollSummary = {
        payPeriodLabel: latestPayroll.payPeriodLabel,
        totalGross: recs.reduce((s, r) => s + r.grossPay, 0),
        totalDeductions: recs.reduce((s, r) => s + r.totalDeductions, 0),
        totalNet: recs.reduce((s, r) => s + r.netPay, 0),
        employeeCount: recs.length,
        paidCount: recs.filter((r) => r.status === 'Paid').length,
      };
    }

    // Recent pending leaves
    const pendingLeaveFilter = { status: 'Pending' };
    if (req.user.role === 'manager' && req.user.employee) {
      const managedDepts = await Department.find({ manager: req.user.employee._id }).select('_id');
      const deptIds = managedDepts.map((d) => d._id);
      if (req.user.employee.department?._id) deptIds.push(req.user.employee.department._id);
      const team = await Employee.find({
        $or: [{ department: { $in: deptIds } }, { manager: req.user.employee._id }],
      }).select('_id');
      pendingLeaveFilter.employee = { $in: team.map((t) => t._id) };
    } else if (req.user.role === 'employee' && req.user.employee) {
      pendingLeaveFilter.employee = req.user.employee._id;
    }

    const recentLeaves = await Leave.find(pendingLeaveFilter)
      .populate({
        path: 'employee',
        select: 'employeeId name designation avatarColor department',
        populate: { path: 'department', select: 'name code' },
      })
      .sort({ createdAt: -1 })
      .limit(5);

    // Self-service snapshot for logged-in user
    let selfSnapshot = null;
    if (req.user.employee) {
      const monthPrefix = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
      const [todayRec, myMonthAtt, myLatestPayroll, myEmployee] = await Promise.all([
        Attendance.findOne({ employee: req.user.employee._id, date: todayKey }),
        Attendance.find({ employee: req.user.employee._id, date: { $regex: `^${monthPrefix}` } }),
        Payroll.findOne({ employee: req.user.employee._id }).sort({ year: -1, month: -1 }),
        Employee.findById(req.user.employee._id).select('leaveBalance salary name employeeId designation'),
      ]);

      selfSnapshot = {
        todayAttendance: todayRec,
        presentDaysThisMonth: myMonthAtt.filter((a) => ['Present', 'Late', 'Half-Day'].includes(a.status)).length,
        hoursThisMonth: Number(myMonthAtt.reduce((s, a) => s + (a.workingHours || 0), 0).toFixed(1)),
        leaveBalance: myEmployee?.leaveBalance || { casual: 0, sick: 0, earned: 0 },
        latestPayroll: myLatestPayroll,
      };
    }

    res.json({
      success: true,
      data: {
        role: req.user.role,
        counts: {
          totalEmployees,
          activeEmployees,
          inactiveEmployees,
          totalDepartments,
          presentToday,
          lateToday,
          absentToday,
          pendingLeaves: leaveByStatus.Pending,
        },
        departmentBreakdown,
        attendanceTrend,
        leaveByStatus,
        payrollSummary,
        recentPendingLeaves: recentLeaves,
        selfSnapshot,
      },
    });
  })
);

module.exports = router;
