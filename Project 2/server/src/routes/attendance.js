const express = require('express');
const Attendance = require('../models/Attendance');
const Employee = require('../models/Employee');
const Department = require('../models/Department');
const { protect, authorize } = require('../middleware/auth');
const {
  asyncHandler,
  formatDateKey,
  calculateWorkingHours,
  determineAttendanceStatus,
} = require('../utils/helpers');

const router = express.Router();

// GET /api/attendance/today
router.get(
  '/today',
  protect,
  asyncHandler(async (req, res) => {
    if (!req.user.employee) {
      return res.json({ success: true, data: null });
    }
    const dateKey = formatDateKey(new Date());
    const record = await Attendance.findOne({ employee: req.user.employee._id, date: dateKey });
    res.json({ success: true, data: record });
  })
);

// POST /api/attendance/checkin
router.post(
  '/checkin',
  protect,
  asyncHandler(async (req, res) => {
    if (!req.user.employee) {
      return res.status(400).json({ success: false, message: 'No employee profile linked to this account.' });
    }

    const now = new Date();
    const dateKey = formatDateKey(now);
    const existing = await Attendance.findOne({ employee: req.user.employee._id, date: dateKey });

    if (existing && existing.checkIn) {
      return res.status(400).json({
        success: false,
        message: 'You have already checked in today.',
        data: existing,
      });
    }

    const status = determineAttendanceStatus(now);
    const record = existing
      ? Object.assign(existing, { checkIn: now, status, notes: req.body.notes || existing.notes })
      : new Attendance({
          employee: req.user.employee._id,
          date: dateKey,
          checkIn: now,
          status,
          notes: req.body.notes || '',
        });

    await record.save();
    res.status(201).json({
      success: true,
      message: `Checked in at ${now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} (${status}).`,
      data: record,
    });
  })
);

// POST /api/attendance/checkout
router.post(
  '/checkout',
  protect,
  asyncHandler(async (req, res) => {
    if (!req.user.employee) {
      return res.status(400).json({ success: false, message: 'No employee profile linked to this account.' });
    }

    const now = new Date();
    const dateKey = formatDateKey(now);
    const record = await Attendance.findOne({ employee: req.user.employee._id, date: dateKey });

    if (!record || !record.checkIn) {
      return res.status(400).json({
        success: false,
        message: 'Please check in before checking out.',
      });
    }

    if (record.checkOut) {
      return res.status(400).json({
        success: false,
        message: 'You have already checked out today.',
        data: record,
      });
    }

    record.checkOut = now;
    record.workingHours = calculateWorkingHours(record.checkIn, now);
    record.status = determineAttendanceStatus(record.checkIn, record.workingHours);
    if (req.body.notes) record.notes = req.body.notes;

    await record.save();
    res.json({
      success: true,
      message: `Checked out successfully. Total working hours: ${record.workingHours} hrs.`,
      data: record,
    });
  })
);

// GET /api/attendance/report
router.get(
  '/report',
  protect,
  asyncHandler(async (req, res) => {
    const now = new Date();
    const month = Number(req.query.month) || now.getMonth() + 1;
    const year = Number(req.query.year) || now.getFullYear();
    const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;

    const empFilter = { status: 'Active' };
    if (req.user.role === 'employee' && req.user.employee) {
      empFilter._id = req.user.employee._id;
    } else if (req.user.role === 'manager' && req.user.employee) {
      const managedDepts = await Department.find({ manager: req.user.employee._id }).select('_id');
      const deptIds = managedDepts.map((d) => d._id);
      if (req.user.employee.department?._id) deptIds.push(req.user.employee.department._id);
      empFilter.$or = [{ department: { $in: deptIds } }, { _id: req.user.employee._id }];
    }

    const employees = await Employee.find(empFilter).populate('department', 'name code').sort({ employeeId: 1 });
    const records = await Attendance.find({
      employee: { $in: employees.map((e) => e._id) },
      date: { $regex: `^${monthPrefix}` },
    });

    const summary = employees.map((emp) => {
      const empRecs = records.filter((r) => r.employee.toString() === emp._id.toString());
      const present = empRecs.filter((r) => r.status === 'Present').length;
      const late = empRecs.filter((r) => r.status === 'Late').length;
      const halfDay = empRecs.filter((r) => r.status === 'Half-Day').length;
      const absent = empRecs.filter((r) => r.status === 'Absent').length;
      const totalHours = Number(empRecs.reduce((sum, r) => sum + (r.workingHours || 0), 0).toFixed(2));
      const attended = present + late + halfDay;
      const avgHours = attended > 0 ? Number((totalHours / attended).toFixed(2)) : 0;

      return {
        employee: {
          _id: emp._id,
          employeeId: emp.employeeId,
          name: emp.name,
          designation: emp.designation,
          department: emp.department?.name || 'General',
          avatarColor: emp.avatarColor,
        },
        present,
        late,
        halfDay,
        absent,
        totalDaysLogged: empRecs.length,
        totalHours,
        avgHours,
      };
    });

    res.json({ success: true, month, year, data: summary });
  })
);

// GET /api/attendance
router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const { employeeId, month, year, date, status } = req.query;
    const filter = {};

    if (req.user.role === 'employee') {
      if (!req.user.employee) return res.json({ success: true, data: [] });
      filter.employee = req.user.employee._id;
    } else if (req.user.role === 'manager' && req.user.employee) {
      const managedDepts = await Department.find({ manager: req.user.employee._id }).select('_id');
      const deptIds = managedDepts.map((d) => d._id);
      if (req.user.employee.department?._id) deptIds.push(req.user.employee.department._id);
      const team = await Employee.find({
        $or: [{ department: { $in: deptIds } }, { _id: req.user.employee._id }],
      }).select('_id');
      const teamIds = team.map((t) => t._id.toString());
      if (employeeId && teamIds.includes(employeeId)) {
        filter.employee = employeeId;
      } else {
        filter.employee = { $in: teamIds };
      }
    } else if (employeeId) {
      filter.employee = employeeId;
    }

    if (date) {
      filter.date = date;
    } else if (month && year) {
      filter.date = { $regex: `^${year}-${String(month).padStart(2, '0')}` };
    }

    if (status) filter.status = status;

    const records = await Attendance.find(filter)
      .populate({
        path: 'employee',
        select: 'employeeId name designation avatarColor department',
        populate: { path: 'department', select: 'name code' },
      })
      .sort({ date: -1, createdAt: -1 })
      .limit(200);

    res.json({ success: true, data: records });
  })
);

// POST /api/attendance/mark (Admin manual entry/correction)
router.post(
  '/mark',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const { employee, date, status, notes = '' } = req.body;
    if (!employee || !date || !status) {
      return res.status(400).json({ success: false, message: 'Employee, date, and status are required.' });
    }
    const record = await Attendance.findOneAndUpdate(
      { employee, date },
      { $set: { status, notes } },
      { new: true, upsert: true, runValidators: true }
    ).populate('employee', 'employeeId name designation avatarColor');

    res.json({ success: true, message: 'Attendance record saved.', data: record });
  })
);

module.exports = router;
