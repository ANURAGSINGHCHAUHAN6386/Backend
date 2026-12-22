const express = require('express');
const { body } = require('express-validator');
const Leave = require('../models/Leave');
const Employee = require('../models/Employee');
const Department = require('../models/Department');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/errorHandler');
const {
  asyncHandler,
  calculateLeaveDays,
  createAndEmitNotification,
} = require('../utils/helpers');

const router = express.Router();

// GET /api/leaves/balance
router.get(
  '/balance',
  protect,
  asyncHandler(async (req, res) => {
    const targetId = req.user.role === 'admin' && req.query.employeeId
      ? req.query.employeeId
      : req.user.employee?._id;

    if (!targetId) {
      return res.json({ success: true, data: { casual: 0, sick: 0, earned: 0 } });
    }

    const emp = await Employee.findById(targetId).select('leaveBalance name employeeId');
    if (!emp) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }

    res.json({ success: true, data: emp.leaveBalance });
  })
);

// GET /api/leaves
router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const { status, leaveType, employeeId } = req.query;
    const filter = {};

    if (req.user.role === 'employee') {
      if (!req.user.employee) return res.json({ success: true, data: [] });
      filter.employee = req.user.employee._id;
    } else if (req.user.role === 'manager' && req.user.employee) {
      const managedDepts = await Department.find({ manager: req.user.employee._id }).select('_id');
      const deptIds = managedDepts.map((d) => d._id);
      if (req.user.employee.department?._id) deptIds.push(req.user.employee.department._id);
      const team = await Employee.find({
        $or: [{ department: { $in: deptIds } }, { manager: req.user.employee._id }, { _id: req.user.employee._id }],
      }).select('_id');
      filter.employee = { $in: team.map((t) => t._id) };
    } else if (employeeId) {
      filter.employee = employeeId;
    }

    if (status && ['Pending', 'Approved', 'Rejected'].includes(status)) filter.status = status;
    if (leaveType && ['Casual', 'Sick', 'Earned'].includes(leaveType)) filter.leaveType = leaveType;

    const leaves = await Leave.find(filter)
      .populate({
        path: 'employee',
        select: 'employeeId name designation avatarColor department leaveBalance',
        populate: { path: 'department', select: 'name code' },
      })
      .populate('reviewedBy', 'name email role')
      .sort({ createdAt: -1 });

    res.json({ success: true, data: leaves });
  })
);

// POST /api/leaves
router.post(
  '/',
  protect,
  [
    body('leaveType').isIn(['Casual', 'Sick', 'Earned']).withMessage('Select a valid leave type'),
    body('startDate').notEmpty().withMessage('Start date is required'),
    body('endDate').notEmpty().withMessage('End date is required'),
    body('reason').trim().isLength({ min: 4 }).withMessage('Please provide a brief reason (min 4 chars)'),
    validate,
  ],
  asyncHandler(async (req, res) => {
    if (!req.user.employee) {
      return res.status(400).json({ success: false, message: 'No employee profile linked to this account.' });
    }

    const { leaveType, startDate, endDate, reason } = req.body;
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid date values.' });
    }

    if (end < start) {
      return res.status(400).json({ success: false, message: 'End date cannot be earlier than start date.' });
    }

    const days = calculateLeaveDays(start, end);
    const emp = await Employee.findById(req.user.employee._id).populate('department');
    const balanceKey = leaveType.toLowerCase();
    const available = emp.leaveBalance?.[balanceKey] ?? 0;

    if (days > available) {
      return res.status(400).json({
        success: false,
        message: `Insufficient ${leaveType} leave balance. Available: ${available} day(s), requested: ${days} day(s).`,
      });
    }

    const leave = await Leave.create({
      employee: emp._id,
      leaveType,
      startDate: start,
      endDate: end,
      days,
      reason,
      status: 'Pending',
    });

    // Real-time notifications to Admins & reporting manager
    const admins = await User.find({ role: 'admin', accountStatus: 'Active' }).select('_id');
    const notifyIds = new Set(admins.map((a) => a._id.toString()));

    if (emp.manager) {
      const mgr = await Employee.findById(emp.manager).select('user');
      if (mgr?.user) notifyIds.add(mgr.user.toString());
    }
    notifyIds.delete(req.user._id.toString());

    await Promise.all(
      Array.from(notifyIds).map((recipient) =>
        createAndEmitNotification({
          recipient,
          title: `New ${leaveType} leave request`,
          message: `${emp.name} requested ${days} day(s) of ${leaveType} leave.`,
          type: 'leave',
          link: '/leaves',
        })
      )
    );

    const populated = await Leave.findById(leave._id).populate({
      path: 'employee',
      select: 'employeeId name designation avatarColor department',
      populate: { path: 'department', select: 'name code' },
    });

    res.status(201).json({
      success: true,
      message: 'Leave application submitted successfully.',
      data: populated,
    });
  })
);

// PUT /api/leaves/:id/status
router.put(
  '/:id/status',
  protect,
  authorize('admin', 'manager'),
  [
    body('status').isIn(['Approved', 'Rejected']).withMessage('Status must be Approved or Rejected'),
    body('reviewComment').optional().trim().isLength({ max: 300 }),
    validate,
  ],
  asyncHandler(async (req, res) => {
    const leave = await Leave.findById(req.params.id).populate({
      path: 'employee',
      populate: { path: 'department', select: 'name manager' },
    });

    if (!leave) {
      return res.status(404).json({ success: false, message: 'Leave request not found.' });
    }

    if (leave.status !== 'Pending') {
      return res.status(400).json({
        success: false,
        message: `This leave request has already been ${leave.status.toLowerCase()}.`,
      });
    }

    // Manager scope check: cannot approve own leave or outside team/department
    if (req.user.role === 'manager') {
      if (leave.employee?._id?.toString() === req.user.employee?._id?.toString()) {
        return res.status(403).json({ success: false, message: 'Managers cannot approve their own leave request.' });
      }
      const isDeptMgr = leave.employee?.department?.manager?.toString() === req.user.employee?._id?.toString();
      const isDirectMgr = leave.employee?.manager?.toString() === req.user.employee?._id?.toString();
      const sameDept =
        req.user.employee?.department?._id &&
        leave.employee?.department?._id?.toString() === req.user.employee.department._id.toString();

      if (!isDeptMgr && !isDirectMgr && !sameDept) {
        return res.status(403).json({
          success: false,
          message: 'You can only review leave requests for your own team/department.',
        });
      }
    }

    const { status, reviewComment = '' } = req.body;

    // Deduct balance upon approval
    if (status === 'Approved') {
      const emp = await Employee.findById(leave.employee._id);
      const key = leave.leaveType.toLowerCase();
      const current = emp.leaveBalance?.[key] ?? 0;
      if (current < leave.days) {
        return res.status(400).json({
          success: false,
          message: `Employee only has ${current} ${leave.leaveType} leave day(s) remaining.`,
        });
      }
      emp.leaveBalance[key] = Number((current - leave.days).toFixed(1));
      await emp.save();
    }

    leave.status = status;
    leave.reviewedBy = req.user._id;
    leave.reviewedAt = new Date();
    leave.reviewComment = reviewComment;
    await leave.save();

    // Real-time notification back to employee
    if (leave.employee?.user) {
      await createAndEmitNotification({
        recipient: leave.employee.user,
        title: `Leave request ${status}`,
        message: `Your ${leave.leaveType} leave (${leave.days} day(s)) was ${status.toLowerCase()} by ${req.user.name}.${reviewComment ? ` Note: ${reviewComment}` : ''}`,
        type: 'leave',
        link: '/leaves',
      });
    }

    const populated = await Leave.findById(leave._id)
      .populate({
        path: 'employee',
        select: 'employeeId name designation avatarColor department leaveBalance',
        populate: { path: 'department', select: 'name code' },
      })
      .populate('reviewedBy', 'name email role');

    res.json({
      success: true,
      message: `Leave request ${status.toLowerCase()} successfully.`,
      data: populated,
    });
  })
);

// DELETE /api/leaves/:id (cancel pending leave)
router.delete(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const leave = await Leave.findById(req.params.id);
    if (!leave) {
      return res.status(404).json({ success: false, message: 'Leave request not found.' });
    }

    const isOwner = req.user.employee?._id?.toString() === leave.employee.toString();
    if (req.user.role !== 'admin' && !isOwner) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this request.' });
    }
    if (req.user.role !== 'admin' && leave.status !== 'Pending') {
      return res.status(400).json({ success: false, message: 'Only pending requests can be cancelled.' });
    }

    await leave.deleteOne();
    res.json({ success: true, message: 'Leave request removed.' });
  })
);

module.exports = router;
