const mongoose = require('mongoose');

const payrollSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    year: {
      type: Number,
      required: true,
      min: 2020,
      max: 2100,
    },
    payPeriodLabel: {
      type: String,
      required: true,
    },
    basicSalary: { type: Number, required: true, min: 0 },
    allowances: {
      hra: { type: Number, default: 0, min: 0 },
      da: { type: Number, default: 0, min: 0 },
      other: { type: Number, default: 0, min: 0 },
    },
    deductions: {
      pf: { type: Number, default: 0, min: 0 },
      tax: { type: Number, default: 0, min: 0 },
      other: { type: Number, default: 0, min: 0 },
    },
    grossPay: { type: Number, required: true, min: 0 },
    totalDeductions: { type: Number, required: true, min: 0 },
    netPay: { type: Number, required: true, min: 0 },
    presentDays: { type: Number, default: 0, min: 0 },
    leaveDays: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['Draft', 'Processed', 'Paid'],
      default: 'Processed',
    },
    paidAt: { type: Date, default: null },
    generatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
  },
  { timestamps: true }
);

payrollSchema.index({ employee: 1, month: 1, year: 1 }, { unique: true });
payrollSchema.index({ year: -1, month: -1 });

module.exports = mongoose.model('Payroll', payrollSchema);
