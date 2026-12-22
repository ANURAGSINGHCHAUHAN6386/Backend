const express = require('express');
const { body } = require('express-validator');
const Department = require('../models/Department');
const Employee = require('../models/Employee');
const { protect, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/errorHandler');
const { asyncHandler } = require('../utils/helpers');

const router = express.Router();

// GET /api/departments
router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const [departments, counts] = await Promise.all([
      Department.find().populate('manager', 'name employeeId email designation avatarColor').sort({ name: 1 }),
      Employee.aggregate([
        { $group: { _id: '$department', total: { $sum: 1 }, active: { $sum: { $cond: [{ $eq: ['$status', 'Active'] }, 1, 0] } } } },
      ]),
    ]);

    const countMap = new Map(counts.map((c) => [c._id?.toString(), c]));

    const result = departments.map((d) => {
      const stat = countMap.get(d._id.toString()) || { total: 0, active: 0 };
      return {
        ...d.toObject(),
        employeeCount: stat.total,
        activeCount: stat.active,
      };
    });

    res.json({ success: true, data: result });
  })
);

// GET /api/departments/:id
router.get(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const department = await Department.findById(req.params.id).populate(
      'manager',
      'name employeeId email designation avatarColor'
    );
    if (!department) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }

    const members = await Employee.find({ department: department._id })
      .select('employeeId name email phone designation status avatarColor joiningDate')
      .sort({ name: 1 });

    res.json({
      success: true,
      data: {
        ...department.toObject(),
        members,
      },
    });
  })
);

// POST /api/departments
router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('name').trim().notEmpty().withMessage('Department name is required'),
    body('code').trim().notEmpty().withMessage('Department code is required').isLength({ max: 12 }),
    validate,
  ],
  asyncHandler(async (req, res) => {
    const { name, code, description = '', manager = null } = req.body;
    const dept = await Department.create({
      name,
      code: code.toUpperCase(),
      description,
      manager: manager || null,
    });
    const populated = await Department.findById(dept._id).populate(
      'manager',
      'name employeeId email designation avatarColor'
    );
    res.status(201).json({
      success: true,
      message: 'Department created successfully.',
      data: { ...populated.toObject(), employeeCount: 0, activeCount: 0 },
    });
  })
);

// PUT /api/departments/:id
router.put(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const dept = await Department.findById(req.params.id);
    if (!dept) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }
    if (req.body.name !== undefined) dept.name = req.body.name;
    if (req.body.code !== undefined) dept.code = req.body.code.toUpperCase();
    if (req.body.description !== undefined) dept.description = req.body.description;
    if (req.body.manager !== undefined) dept.manager = req.body.manager || null;
    if (req.body.isActive !== undefined) dept.isActive = Boolean(req.body.isActive);

    await dept.save();
    const populated = await Department.findById(dept._id).populate(
      'manager',
      'name employeeId email designation avatarColor'
    );
    const employeeCount = await Employee.countDocuments({ department: dept._id });
    const activeCount = await Employee.countDocuments({ department: dept._id, status: 'Active' });

    res.json({
      success: true,
      message: 'Department updated successfully.',
      data: { ...populated.toObject(), employeeCount, activeCount },
    });
  })
);

// DELETE /api/departments/:id
router.delete(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const dept = await Department.findById(req.params.id);
    if (!dept) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }
    const assignedCount = await Employee.countDocuments({ department: dept._id });
    if (assignedCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete department with ${assignedCount} assigned employee(s). Reassign them first.`,
      });
    }
    await dept.deleteOne();
    res.json({ success: true, message: 'Department deleted successfully.' });
  })
);

module.exports = router;
