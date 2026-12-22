const express = require('express');
const ExcelJS = require('exceljs');
const { body } = require('express-validator');
const Employee = require('../models/Employee');
const User = require('../models/User');
const Department = require('../models/Department');
const Attendance = require('../models/Attendance');
const Leave = require('../models/Leave');
const Payroll = require('../models/Payroll');
const { protect, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/errorHandler');
const { asyncHandler, pickAvatarColor } = require('../utils/helpers');

const router = express.Router();

// GET /api/employees/export/excel (bonus)
router.get(
  '/export/excel',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const employees = await Employee.find()
      .populate('department', 'name code')
      .populate('manager', 'name employeeId')
      .sort({ employeeId: 1 });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'PulseHR HRMS';
    const sheet = workbook.addWorksheet('Employees');

    sheet.columns = [
      { header: 'Employee ID', key: 'employeeId', width: 14 },
      { header: 'Full Name', key: 'name', width: 24 },
      { header: 'Email', key: 'email', width: 28 },
      { header: 'Phone', key: 'phone', width: 16 },
      { header: 'Department', key: 'department', width: 24 },
      { header: 'Designation', key: 'designation', width: 24 },
      { header: 'Manager', key: 'manager', width: 22 },
      { header: 'Joining Date', key: 'joiningDate', width: 15 },
      { header: 'Basic Salary', key: 'basic', width: 14 },
      { header: 'Gross Salary', key: 'gross', width: 14 },
      { header: 'Net Salary', key: 'net', width: 14 },
      { header: 'Status', key: 'status', width: 12 },
    ];

    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };

    employees.forEach((emp) => {
      sheet.addRow({
        employeeId: emp.employeeId,
        name: emp.name,
        email: emp.email,
        phone: emp.phone || '',
        department: emp.department?.name || 'Unassigned',
        designation: emp.designation,
        manager: emp.manager?.name || '—',
        joiningDate: emp.joiningDate ? new Date(emp.joiningDate).toISOString().slice(0, 10) : '',
        basic: emp.salary?.basic || 0,
        gross: emp.grossSalary,
        net: emp.netSalary,
        status: emp.status,
      });
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="HRMS_Employees.xlsx"');
    await workbook.xlsx.write(res);
    res.end();
  })
);

// GET /api/employees
router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const { search = '', department = '', status = '', page = 1, limit = 50 } = req.query;
    const filter = {};

    // Role scoping
    if (req.user.role === 'employee') {
      if (!req.user.employee) {
        return res.json({ success: true, data: [], pagination: { total: 0, page: 1, pages: 1 } });
      }
      filter._id = req.user.employee._id;
    } else if (req.user.role === 'manager' && req.user.employee) {
      // Managers can see their department & direct reports
      const managedDepts = await Department.find({ manager: req.user.employee._id }).select('_id');
      const deptIds = managedDepts.map((d) => d._id);
      if (req.user.employee.department?._id) {
        deptIds.push(req.user.employee.department._id);
      }
      filter.$or = [
        { department: { $in: deptIds } },
        { manager: req.user.employee._id },
        { _id: req.user.employee._id },
      ];
    }

    if (department) filter.department = department;
    if (status && ['Active', 'Inactive'].includes(status)) filter.status = status;

    if (search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      const searchOr = [
        { name: regex },
        { email: regex },
        { employeeId: regex },
        { designation: regex },
      ];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
        delete filter.$or;
      } else {
        filter.$or = searchOr;
      }
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 50));

    const [employees, total] = await Promise.all([
      Employee.find(filter)
        .populate('department', 'name code')
        .populate('manager', 'name employeeId designation')
        .populate('user', 'role accountStatus lastLoginAt')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      Employee.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: employees,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum) || 1,
      },
    });
  })
);

// GET /api/employees/:id
router.get(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const employee = await Employee.findById(req.params.id)
      .populate('department', 'name code description')
      .populate('manager', 'name employeeId designation email')
      .populate('user', 'role accountStatus lastLoginAt');

    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }

    // Access control: employee can only view self
    if (
      req.user.role === 'employee' &&
      req.user.employee?._id?.toString() !== employee._id.toString()
    ) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    // Attach quick summaries
    const [recentAttendance, recentLeaves, payrollHistory] = await Promise.all([
      Attendance.find({ employee: employee._id }).sort({ date: -1 }).limit(10),
      Leave.find({ employee: employee._id }).sort({ createdAt: -1 }).limit(10),
      req.user.role === 'admin' || req.user.employee?._id?.toString() === employee._id.toString()
        ? Payroll.find({ employee: employee._id }).sort({ year: -1, month: -1 }).limit(6)
        : Promise.resolve([]),
    ]);

    res.json({
      success: true,
      data: {
        employee,
        recentAttendance,
        recentLeaves,
        payrollHistory,
      },
    });
  })
);

// POST /api/employees
router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('designation').trim().notEmpty().withMessage('Designation is required'),
    body('role').optional().isIn(['admin', 'manager', 'employee']).withMessage('Invalid role'),
    body('status').optional().isIn(['Active', 'Inactive']).withMessage('Invalid status'),
    validate,
  ],
  asyncHandler(async (req, res) => {
    const {
      employeeId,
      name,
      email,
      phone,
      address,
      dateOfBirth,
      department,
      designation,
      manager,
      joiningDate,
      salary,
      leaveBalance,
      status = 'Active',
      role = 'employee',
      password = 'Password@123',
    } = req.body;

    const existingEmail = await Employee.findOne({ email });
    if (existingEmail) {
      return res.status(409).json({ success: false, message: 'An employee with this email already exists.' });
    }

    let finalEmpId = employeeId ? employeeId.toUpperCase().trim() : null;
    if (!finalEmpId) {
      const count = await Employee.countDocuments();
      let num = 101 + count;
      // eslint-disable-next-line no-await-in-loop
      while (await Employee.exists({ employeeId: `EMP${num}` })) num += 1;
      finalEmpId = `EMP${num}`;
    } else if (await Employee.exists({ employeeId: finalEmpId })) {
      return res.status(409).json({ success: false, message: `Employee ID ${finalEmpId} is already in use.` });
    }

    const employee = await Employee.create({
      employeeId: finalEmpId,
      name,
      email,
      phone: phone || '',
      address: address || '',
      dateOfBirth: dateOfBirth || null,
      department: department || null,
      designation,
      manager: manager || null,
      joiningDate: joiningDate || new Date(),
      salary: {
        basic: Number(salary?.basic ?? 30000),
        hra: Number(salary?.hra ?? 12000),
        da: Number(salary?.da ?? 3000),
        otherAllowance: Number(salary?.otherAllowance ?? 2000),
        pf: Number(salary?.pf ?? 3600),
        tax: Number(salary?.tax ?? 1500),
        otherDeduction: Number(salary?.otherDeduction ?? 0),
      },
      leaveBalance: {
        casual: Number(leaveBalance?.casual ?? 12),
        sick: Number(leaveBalance?.sick ?? 10),
        earned: Number(leaveBalance?.earned ?? 15),
      },
      status,
      avatarColor: pickAvatarColor(email),
    });

    // Provision linked user account for login
    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({
        name,
        email,
        password,
        role,
        accountStatus: status,
        employee: employee._id,
      });
    } else {
      user.employee = employee._id;
      user.role = role;
      user.accountStatus = status;
      await user.save();
    }

    employee.user = user._id;
    await employee.save();

    const populated = await Employee.findById(employee._id)
      .populate('department', 'name code')
      .populate('manager', 'name employeeId')
      .populate('user', 'role accountStatus');

    res.status(201).json({
      success: true,
      message: `Employee created successfully (default password: ${password}).`,
      data: populated,
    });
  })
);

// PUT /api/employees/:id
router.put(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }

    const isSelf = req.user.employee?._id?.toString() === employee._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isAdmin && !isSelf) {
      return res.status(403).json({ success: false, message: 'Not authorized to update this profile.' });
    }

    // Employees may only update personal contact fields
    if (!isAdmin) {
      if (req.body.phone !== undefined) employee.phone = req.body.phone;
      if (req.body.address !== undefined) employee.address = req.body.address;
      if (req.body.dateOfBirth !== undefined) employee.dateOfBirth = req.body.dateOfBirth || null;
      await employee.save();
      const updated = await Employee.findById(employee._id)
        .populate('department', 'name code')
        .populate('manager', 'name employeeId')
        .populate('user', 'role accountStatus');
      return res.json({ success: true, message: 'Profile updated successfully.', data: updated });
    }

    const fields = ['name', 'email', 'phone', 'address', 'dateOfBirth', 'department', 'designation', 'manager', 'joiningDate', 'status'];
    fields.forEach((field) => {
      if (req.body[field] !== undefined) {
        employee[field] = req.body[field] === '' ? null : req.body[field];
      }
    });

    if (req.body.salary) {
      employee.salary = {
        basic: Number(req.body.salary.basic ?? employee.salary.basic),
        hra: Number(req.body.salary.hra ?? employee.salary.hra),
        da: Number(req.body.salary.da ?? employee.salary.da),
        otherAllowance: Number(req.body.salary.otherAllowance ?? employee.salary.otherAllowance),
        pf: Number(req.body.salary.pf ?? employee.salary.pf),
        tax: Number(req.body.salary.tax ?? employee.salary.tax),
        otherDeduction: Number(req.body.salary.otherDeduction ?? employee.salary.otherDeduction),
      };
    }

    if (req.body.leaveBalance) {
      employee.leaveBalance = {
        casual: Number(req.body.leaveBalance.casual ?? employee.leaveBalance.casual),
        sick: Number(req.body.leaveBalance.sick ?? employee.leaveBalance.sick),
        earned: Number(req.body.leaveBalance.earned ?? employee.leaveBalance.earned),
      };
    }

    await employee.save();

    if (employee.user) {
      const userUpdate = {
        name: employee.name,
        email: employee.email,
        accountStatus: employee.status,
      };
      if (req.body.role && ['admin', 'manager', 'employee'].includes(req.body.role)) {
        userUpdate.role = req.body.role;
      }
      await User.findByIdAndUpdate(employee.user, userUpdate);
    }

    const updated = await Employee.findById(employee._id)
      .populate('department', 'name code')
      .populate('manager', 'name employeeId')
      .populate('user', 'role accountStatus');

    res.json({ success: true, message: 'Employee updated successfully.', data: updated });
  })
);

// DELETE /api/employees/:id
router.delete(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }

    if (req.user.employee?._id?.toString() === employee._id.toString()) {
      return res.status(400).json({ success: false, message: 'You cannot delete your own account.' });
    }

    await Promise.all([
      Attendance.deleteMany({ employee: employee._id }),
      Leave.deleteMany({ employee: employee._id }),
      Payroll.deleteMany({ employee: employee._id }),
      Department.updateMany({ manager: employee._id }, { $set: { manager: null } }),
      Employee.updateMany({ manager: employee._id }, { $set: { manager: null } }),
      employee.user ? User.findByIdAndDelete(employee.user) : Promise.resolve(),
      employee.deleteOne(),
    ]);

    res.json({ success: true, message: 'Employee and related records removed.' });
  })
);

module.exports = router;
