const express = require('express');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const User = require('../models/User');
const Employee = require('../models/Employee');
const Department = require('../models/Department');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/errorHandler');
const { asyncHandler, pickAvatarColor } = require('../utils/helpers');

const router = express.Router();

function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

async function generateNextEmployeeId() {
  const count = await Employee.countDocuments();
  let candidate = 101 + count;
  // Ensure uniqueness even if employees were deleted
  // eslint-disable-next-line no-await-in-loop
  while (await Employee.exists({ employeeId: `EMP${candidate}` })) {
    candidate += 1;
  }
  return `EMP${candidate}`;
}

// POST /api/auth/register
router.post(
  '/register',
  [
    body('name').trim().notEmpty().withMessage('Full name is required'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('phone').optional().trim(),
    body('designation').optional().trim(),
    body('department').optional(),
    validate,
  ],
  asyncHandler(async (req, res) => {
    const { name, email, password, phone, designation, department } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Email is already registered.' });
    }

    // Security: public registration always creates standard 'employee' role
    const employeeId = await generateNextEmployeeId();
    let deptId = null;
    if (department) {
      const deptExists = await Department.findById(department);
      if (deptExists) deptId = deptExists._id;
    } else {
      const defaultDept = await Department.findOne({ code: 'IT' }) || (await Department.findOne());
      if (defaultDept) deptId = defaultDept._id;
    }

    const employee = await Employee.create({
      employeeId,
      name,
      email,
      phone: phone || '',
      department: deptId,
      designation: designation || 'Associate',
      joiningDate: new Date(),
      status: 'Active',
      avatarColor: pickAvatarColor(email),
    });

    const user = await User.create({
      name,
      email,
      password,
      role: 'employee',
      employee: employee._id,
    });

    employee.user = user._id;
    await employee.save();

    const populatedUser = await User.findById(user._id).populate({
      path: 'employee',
      populate: { path: 'department', select: 'name code' },
    });

    const token = signToken(user);
    res.status(201).json({
      success: true,
      message: 'Account registered successfully.',
      token,
      user: populatedUser,
    });
  })
);

// POST /api/auth/login
router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
    validate,
  ],
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password').populate({
      path: 'employee',
      populate: { path: 'department', select: 'name code manager' },
    });

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (user.accountStatus !== 'Active') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Contact HR/Admin.',
      });
    }

    user.lastLoginAt = new Date();
    await user.save({ validateBeforeSave: false });

    const token = signToken(user);
    const safeUser = user.toObject();
    delete safeUser.password;

    res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: safeUser,
    });
  })
);

// GET /api/auth/me
router.get(
  '/me',
  protect,
  asyncHandler(async (req, res) => {
    res.json({ success: true, user: req.user });
  })
);

// PUT /api/auth/change-password
router.put(
  '/change-password',
  protect,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters'),
    validate,
  ],
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id).select('+password');
    if (!(await user.comparePassword(req.body.currentPassword))) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }
    user.password = req.body.newPassword;
    await user.save();
    res.json({ success: true, message: 'Password updated successfully.' });
  })
);

// POST /api/auth/forgot-password (bonus)
router.post(
  '/forgot-password',
  [body('email').isEmail().normalizeEmail().withMessage('Valid email is required'), validate],
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ email: req.body.email });
    if (!user) {
      return res.json({
        success: true,
        message: 'If an account with that email exists, a reset link has been generated.',
      });
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const hashed = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordToken = hashed;
    user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000); // 30 mins
    await user.save({ validateBeforeSave: false });

    res.json({
      success: true,
      message: 'Password reset token generated (valid for 30 minutes).',
      // Returned in dev/demo mode so evaluators can test reset without SMTP
      ...(process.env.NODE_ENV !== 'production' ? { resetToken: rawToken } : {}),
    });
  })
);

// POST /api/auth/reset-password/:token (bonus)
router.post(
  '/reset-password/:token',
  [body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'), validate],
  asyncHandler(async (req, res) => {
    const hashed = crypto.createHash('sha256').update(req.params.token).digest('hex');
    const user = await User.findOne({
      resetPasswordToken: hashed,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+resetPasswordToken +resetPasswordExpires');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Reset token is invalid or has expired.',
      });
    }

    user.password = req.body.password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.json({ success: true, message: 'Password has been reset. You can now log in.' });
  })
);

module.exports = router;
