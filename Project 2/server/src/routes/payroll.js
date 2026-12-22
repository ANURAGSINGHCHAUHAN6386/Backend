const express = require('express');
const { body } = require('express-validator');
const Payroll = require('../models/Payroll');
const Employee = require('../models/Employee');
const Attendance = require('../models/Attendance');
const Leave = require('../models/Leave');
const { protect, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/errorHandler');
const {
  asyncHandler,
  getMonthLabel,
  createAndEmitNotification,
} = require('../utils/helpers');
const { streamSalarySlipPDF } = require('../utils/pdfGenerator');

const router = express.Router();

// GET /api/payroll
router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const { month, year, status, employeeId } = req.query;
    const filter = {};

    if (req.user.role === 'admin') {
      if (employeeId) filter.employee = employeeId;
    } else {
      // Managers & Employees see their own payroll slips
      if (!req.user.employee) return res.json({ success: true, data: [] });
      filter.employee = req.user.employee._id;
    }

    if (month) filter.month = Number(month);
    if (year) filter.year = Number(year);
    if (status && ['Draft', 'Processed', 'Paid'].includes(status)) filter.status = status;

    const records = await Payroll.find(filter)
      .populate({
        path: 'employee',
        select: 'employeeId name email designation avatarColor department',
        populate: { path: 'department', select: 'name code' },
      })
      .sort({ year: -1, month: -1, createdAt: -1 });

    res.json({ success: true, data: records });
  })
);

// GET /api/payroll/:id/slip (PDF salary slip download — bonus)
router.get(
  '/:id/slip',
  protect,
  asyncHandler(async (req, res) => {
    const payroll = await Payroll.findById(req.params.id).populate({
      path: 'employee',
      populate: { path: 'department', select: 'name code' },
    });

    if (!payroll) {
      return res.status(404).json({ success: false, message: 'Payroll record not found.' });
    }

    const isOwner = req.user.employee?._id?.toString() === payroll.employee?._id?.toString();
    if (req.user.role !== 'admin' && !isOwner) {
      return res.status(403).json({ success: false, message: 'Not authorized to download this salary slip.' });
    }

    streamSalarySlipPDF(res, payroll);
  })
);

// GET /api/payroll/:id
router.get(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const payroll = await Payroll.findById(req.params.id).populate({
      path: 'employee',
      populate: { path: 'department', select: 'name code' },
    });

    if (!payroll) {
      return res.status(404).json({ success: false, message: 'Payroll record not found.' });
    }

    const isOwner = req.user.employee?._id?.toString() === payroll.employee?._id?.toString();
    if (req.user.role !== 'admin' && !isOwner) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    res.json({ success: true, data: payroll });
  })
);

// POST /api/payroll (create or update single payroll record)
router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('employee').notEmpty().withMessage('Employee is required'),
    body('month').isInt({ min: 1, max: 12 }).withMessage('Valid month (1-12) is required'),
    body('year').isInt({ min: 2020, max: 2100 }).withMessage('Valid year is required'),
    validate,
  ],
  asyncHandler(async (req, res) => {
    const { employee: empId, month, year, basicSalary, allowances = {}, deductions = {}, notes = '', status = 'Processed' } = req.body;
    const emp = await Employee.findById(empId);
    if (!emp) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }

    const basic = Number(basicSalary ?? emp.salary?.basic ?? 0);
    const alw = {
      hra: Number(allowances.hra ?? emp.salary?.hra ?? 0),
      da: Number(allowances.da ?? emp.salary?.da ?? 0),
      other: Number(allowances.other ?? emp.salary?.otherAllowance ?? 0),
    };
    const ded = {
      pf: Number(deductions.pf ?? emp.salary?.pf ?? 0),
      tax: Number(deductions.tax ?? emp.salary?.tax ?? 0),
      other: Number(deductions.other ?? emp.salary?.otherDeduction ?? 0),
    };

    const grossPay = basic + alw.hra + alw.da + alw.other;
    const totalDeductions = ded.pf + ded.tax + ded.other;
    const netPay = Math.max(0, grossPay - totalDeductions);

    // Count attendance & leaves for that month
    const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
    const startOfMonth = new Date(year, month - 1, 1);
    const endOfMonth = new Date(year, month, 0, 23, 59, 59);

    const [presentDays, approvedLeaves] = await Promise.all([
      Attendance.countDocuments({
        employee: emp._id,
        date: { $regex: `^${monthPrefix}` },
        status: { $in: ['Present', 'Late', 'Half-Day'] },
      }),
      Leave.find({
        employee: emp._id,
        status: 'Approved',
        startDate: { $lte: endOfMonth },
        endDate: { $gte: startOfMonth },
      }),
    ]);

    const leaveDays = approvedLeaves.reduce((sum, l) => sum + (l.days || 0), 0);
    const payPeriodLabel = getMonthLabel(month, year);

    const record = await Payroll.findOneAndUpdate(
      { employee: emp._id, month: Number(month), year: Number(year) },
      {
        $set: {
          payPeriodLabel,
          basicSalary: basic,
          allowances: alw,
          deductions: ded,
          grossPay,
          totalDeductions,
          netPay,
          presentDays,
          leaveDays,
          status,
          paidAt: status === 'Paid' ? new Date() : null,
          generatedBy: req.user._id,
          notes,
        },
      },
      { new: true, upsert: true, runValidators: true }
    ).populate({
      path: 'employee',
      select: 'employeeId name email designation avatarColor department',
      populate: { path: 'department', select: 'name code' },
    });

    if (emp.user) {
      await createAndEmitNotification({
        recipient: emp.user,
        title: `Salary slip available (${payPeriodLabel})`,
        message: `Your payroll for ${payPeriodLabel} has been ${status.toLowerCase()}. Net pay: Rs. ${netPay.toLocaleString('en-IN')}.`,
        type: 'payroll',
        link: '/payroll',
      });
    }

    res.status(201).json({
      success: true,
      message: `Payroll saved for ${emp.name} (${payPeriodLabel}).`,
      data: record,
    });
  })
);

// POST /api/payroll/generate-monthly (bulk generate for all active employees)
router.post(
  '/generate-monthly',
  protect,
  authorize('admin'),
  [
    body('month').isInt({ min: 1, max: 12 }).withMessage('Valid month is required'),
    body('year').isInt({ min: 2020, max: 2100 }).withMessage('Valid year is required'),
    validate,
  ],
  asyncHandler(async (req, res) => {
    const month = Number(req.body.month);
    const year = Number(req.body.year);
    const payPeriodLabel = getMonthLabel(month, year);
    const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
    const startOfMonth = new Date(year, month - 1, 1);
    const endOfMonth = new Date(year, month, 0, 23, 59, 59);

    const employees = await Employee.find({ status: 'Active' });
    let createdCount = 0;
    let skippedCount = 0;

    for (const emp of employees) {
      // eslint-disable-next-line no-await-in-loop
      const exists = await Payroll.exists({ employee: emp._id, month, year });
      if (exists) {
        skippedCount += 1;
        continue;
      }

      const s = emp.salary || {};
      const basic = s.basic || 0;
      const alw = { hra: s.hra || 0, da: s.da || 0, other: s.otherAllowance || 0 };
      const ded = { pf: s.pf || 0, tax: s.tax || 0, other: s.otherDeduction || 0 };
      const grossPay = basic + alw.hra + alw.da + alw.other;
      const totalDeductions = ded.pf + ded.tax + ded.other;
      const netPay = Math.max(0, grossPay - totalDeductions);

      // eslint-disable-next-line no-await-in-loop
      const [presentDays, leaves] = await Promise.all([
        Attendance.countDocuments({
          employee: emp._id,
          date: { $regex: `^${monthPrefix}` },
          status: { $in: ['Present', 'Late', 'Half-Day'] },
        }),
        Leave.find({
          employee: emp._id,
          status: 'Approved',
          startDate: { $lte: endOfMonth },
          endDate: { $gte: startOfMonth },
        }),
      ]);

      const leaveDays = leaves.reduce((sum, l) => sum + (l.days || 0), 0);

      // eslint-disable-next-line no-await-in-loop
      await Payroll.create({
        employee: emp._id,
        month,
        year,
        payPeriodLabel,
        basicSalary: basic,
        allowances: alw,
        deductions: ded,
        grossPay,
        totalDeductions,
        netPay,
        presentDays,
        leaveDays,
        status: 'Processed',
        generatedBy: req.user._id,
        notes: 'Bulk monthly payroll generation.',
      });

      if (emp.user) {
        // eslint-disable-next-line no-await-in-loop
        await createAndEmitNotification({
          recipient: emp.user,
          title: `Salary slip ready (${payPeriodLabel})`,
          message: `Your salary slip for ${payPeriodLabel} has been processed.`,
          type: 'payroll',
          link: '/payroll',
        });
      }

      createdCount += 1;
    }

    res.status(201).json({
      success: true,
      message: `Generated ${createdCount} payroll record(s) for ${payPeriodLabel}${skippedCount ? ` (${skippedCount} already existed)` : ''}.`,
      createdCount,
      skippedCount,
    });
  })
);

// PUT /api/payroll/:id/status
router.put(
  '/:id/status',
  protect,
  authorize('admin'),
  [body('status').isIn(['Draft', 'Processed', 'Paid']).withMessage('Invalid status'), validate],
  asyncHandler(async (req, res) => {
    const payroll = await Payroll.findById(req.params.id).populate('employee', 'user name');
    if (!payroll) {
      return res.status(404).json({ success: false, message: 'Payroll record not found.' });
    }

    payroll.status = req.body.status;
    payroll.paidAt = req.body.status === 'Paid' ? new Date() : null;
    await payroll.save();

    if (req.body.status === 'Paid' && payroll.employee?.user) {
      await createAndEmitNotification({
        recipient: payroll.employee.user,
        title: `Salary credited (${payroll.payPeriodLabel})`,
        message: `Your salary of Rs. ${payroll.netPay.toLocaleString('en-IN')} has been marked as Paid.`,
        type: 'payroll',
        link: '/payroll',
      });
    }

    const populated = await Payroll.findById(payroll._id).populate({
      path: 'employee',
      select: 'employeeId name email designation avatarColor department',
      populate: { path: 'department', select: 'name code' },
    });

    res.json({
      success: true,
      message: `Payroll marked as ${req.body.status}.`,
      data: populated,
    });
  })
);

module.exports = router;
