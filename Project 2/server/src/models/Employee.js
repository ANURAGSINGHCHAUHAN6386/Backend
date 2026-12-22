const mongoose = require('mongoose');

const salaryStructureSchema = new mongoose.Schema(
  {
    basic: { type: Number, required: true, min: 0, default: 30000 },
    hra: { type: Number, min: 0, default: 12000 },
    da: { type: Number, min: 0, default: 3000 },
    otherAllowance: { type: Number, min: 0, default: 2000 },
    pf: { type: Number, min: 0, default: 3600 },
    tax: { type: Number, min: 0, default: 1800 },
    otherDeduction: { type: Number, min: 0, default: 0 },
  },
  { _id: false }
);

const leaveBalanceSchema = new mongoose.Schema(
  {
    casual: { type: Number, min: 0, default: 12 },
    sick: { type: Number, min: 0, default: 10 },
    earned: { type: Number, min: 0, default: 15 },
  },
  { _id: false }
);

const employeeSchema = new mongoose.Schema(
  {
    employeeId: {
      type: String,
      required: [true, 'Employee ID is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    name: {
      type: String,
      required: [true, 'Employee name is required'],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    dateOfBirth: {
      type: Date,
      default: null,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    designation: {
      type: String,
      required: [true, 'Designation is required'],
      trim: true,
      maxlength: 100,
    },
    manager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
    },
    joiningDate: {
      type: Date,
      required: [true, 'Joining date is required'],
      default: Date.now,
    },
    salary: {
      type: salaryStructureSchema,
      default: () => ({}),
    },
    leaveBalance: {
      type: leaveBalanceSchema,
      default: () => ({}),
    },
    status: {
      type: String,
      enum: ['Active', 'Inactive'],
      default: 'Active',
    },
    avatarColor: {
      type: String,
      default: '#4f46e5',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

employeeSchema.virtual('grossSalary').get(function grossSalary() {
  const s = this.salary || {};
  return (s.basic || 0) + (s.hra || 0) + (s.da || 0) + (s.otherAllowance || 0);
});

employeeSchema.virtual('netSalary').get(function netSalary() {
  const s = this.salary || {};
  const gross = (s.basic || 0) + (s.hra || 0) + (s.da || 0) + (s.otherAllowance || 0);
  const ded = (s.pf || 0) + (s.tax || 0) + (s.otherDeduction || 0);
  return Math.max(0, gross - ded);
});

employeeSchema.index({ name: 'text', email: 'text', employeeId: 'text', designation: 'text' });

module.exports = mongoose.model('Employee', employeeSchema);
