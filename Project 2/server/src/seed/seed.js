require('dotenv').config();
const { connectDB, closeDB } = require('../config/db');
const User = require('../models/User');
const Department = require('../models/Department');
const Employee = require('../models/Employee');
const Attendance = require('../models/Attendance');
const Leave = require('../models/Leave');
const Payroll = require('../models/Payroll');
const Notification = require('../models/Notification');
const { formatDateKey, getMonthLabel, pickAvatarColor } = require('../utils/helpers');

async function seedDatabase({ silent = false } = {}) {
  const existingUsers = await User.countDocuments();
  if (existingUsers > 0) {
    if (!silent) console.log('[Seed] Database already contains data. Skipping seed.');
    return false;
  }

  if (!silent) console.log('[Seed] Populating HRMS sample data...');

  // 1. Departments
  const deptDocs = await Department.insertMany([
    {
      name: 'Information Technology',
      code: 'IT',
      description: 'Software engineering, cloud infrastructure, and internal IT operations.',
    },
    {
      name: 'Human Resources',
      code: 'HR',
      description: 'Talent acquisition, employee experience, policies, and payroll operations.',
    },
    {
      name: 'Finance',
      code: 'FIN',
      description: 'Accounting, budgeting, compliance, and financial reporting.',
    },
    {
      name: 'Marketing',
      code: 'MKT',
      description: 'Brand strategy, performance campaigns, content, and growth analytics.',
    },
    {
      name: 'Sales',
      code: 'SLS',
      description: 'Enterprise sales, customer partnerships, and revenue operations.',
    },
  ]);

  const deptByCode = Object.fromEntries(deptDocs.map((d) => [d.code, d]));

  // 2. Employees & Users blueprint
  const staffBlueprint = [
    {
      employeeId: 'EMP101',
      name: 'Ananya Verma',
      email: 'admin@hrms.com',
      password: 'Password@123',
      role: 'admin',
      phone: '9876501001',
      address: '42 Connaught Place, New Delhi',
      dept: 'HR',
      designation: 'HR Director & Admin',
      joiningDate: '2024-03-15',
      salary: { basic: 65000, hra: 26000, da: 6500, otherAllowance: 5000, pf: 7800, tax: 6200, otherDeduction: 0 },
      leaveBalance: { casual: 11, sick: 9, earned: 14 },
    },
    {
      employeeId: 'EMP102',
      name: 'Rohan Malhotra',
      email: 'manager@hrms.com',
      password: 'Password@123',
      role: 'manager',
      phone: '9876501002',
      address: '18 Indiranagar, Bengaluru',
      dept: 'IT',
      designation: 'Engineering Manager',
      joiningDate: '2024-05-01',
      salary: { basic: 58000, hra: 23200, da: 5800, otherAllowance: 4000, pf: 6960, tax: 5100, otherDeduction: 0 },
      leaveBalance: { casual: 10, sick: 10, earned: 12 },
    },
    {
      employeeId: 'EMP103',
      name: 'Rahul Sharma',
      email: 'employee@hrms.com',
      password: 'Password@123',
      role: 'employee',
      phone: '9876543210',
      address: '7B Sector 62, Noida',
      dept: 'IT',
      designation: 'Software Developer',
      joiningDate: '2025-01-10',
      salary: { basic: 36000, hra: 14400, da: 3600, otherAllowance: 2500, pf: 4320, tax: 2100, otherDeduction: 0 },
      leaveBalance: { casual: 9, sick: 8, earned: 13 },
    },
    {
      employeeId: 'EMP104',
      name: 'Priya Nair',
      email: 'priya.nair@hrms.com',
      password: 'Password@123',
      role: 'employee',
      phone: '9876501004',
      address: '211 Koramangala, Bengaluru',
      dept: 'IT',
      designation: 'Frontend Engineer',
      joiningDate: '2025-02-18',
      salary: { basic: 34000, hra: 13600, da: 3400, otherAllowance: 2000, pf: 4080, tax: 1900, otherDeduction: 0 },
      leaveBalance: { casual: 12, sick: 9, earned: 15 },
    },
    {
      employeeId: 'EMP105',
      name: 'Arjun Kapoor',
      email: 'arjun.kapoor@hrms.com',
      password: 'Password@123',
      role: 'manager',
      phone: '9876501005',
      address: '54 Bandra West, Mumbai',
      dept: 'FIN',
      designation: 'Finance Manager',
      joiningDate: '2024-07-08',
      salary: { basic: 54000, hra: 21600, da: 5400, otherAllowance: 3500, pf: 6480, tax: 4600, otherDeduction: 0 },
      leaveBalance: { casual: 10, sick: 10, earned: 14 },
    },
    {
      employeeId: 'EMP106',
      name: 'Sneha Iyer',
      email: 'sneha.iyer@hrms.com',
      password: 'Password@123',
      role: 'employee',
      phone: '9876501006',
      address: '12 Adyar, Chennai',
      dept: 'FIN',
      designation: 'Senior Accountant',
      joiningDate: '2025-04-02',
      salary: { basic: 32000, hra: 12800, da: 3200, otherAllowance: 2000, pf: 3840, tax: 1600, otherDeduction: 0 },
      leaveBalance: { casual: 11, sick: 8, earned: 15 },
    },
    {
      employeeId: 'EMP107',
      name: 'Kabir Mehta',
      email: 'kabir.mehta@hrms.com',
      password: 'Password@123',
      role: 'manager',
      phone: '9876501007',
      address: '89 Baner Road, Pune',
      dept: 'MKT',
      designation: 'Marketing Lead',
      joiningDate: '2024-09-12',
      salary: { basic: 48000, hra: 19200, da: 4800, otherAllowance: 3000, pf: 5760, tax: 3800, otherDeduction: 0 },
      leaveBalance: { casual: 10, sick: 9, earned: 11 },
    },
    {
      employeeId: 'EMP108',
      name: 'Meera Joshi',
      email: 'meera.joshi@hrms.com',
      password: 'Password@123',
      role: 'employee',
      phone: '9876501008',
      address: '30 C-Scheme, Jaipur',
      dept: 'MKT',
      designation: 'Content Strategist',
      joiningDate: '2025-06-15',
      salary: { basic: 28000, hra: 11200, da: 2800, otherAllowance: 1800, pf: 3360, tax: 1100, otherDeduction: 0 },
      leaveBalance: { casual: 12, sick: 10, earned: 15 },
    },
    {
      employeeId: 'EMP109',
      name: 'Vikram Singh',
      email: 'vikram.singh@hrms.com',
      password: 'Password@123',
      role: 'employee',
      phone: '9876501009',
      address: '101 Jubilee Hills, Hyderabad',
      dept: 'SLS',
      designation: 'Account Executive',
      joiningDate: '2025-08-01',
      salary: { basic: 31000, hra: 12400, da: 3100, otherAllowance: 3500, pf: 3720, tax: 1500, otherDeduction: 0 },
      leaveBalance: { casual: 9, sick: 10, earned: 12 },
    },
    {
      employeeId: 'EMP110',
      name: 'Neha Kulkarni',
      email: 'neha.kulkarni@hrms.com',
      password: 'Password@123',
      role: 'employee',
      phone: '9876501010',
      address: '14 Aundh, Pune',
      dept: 'HR',
      designation: 'HR Generalist',
      joiningDate: '2025-05-20',
      salary: { basic: 30000, hra: 12000, da: 3000, otherAllowance: 2000, pf: 3600, tax: 1400, otherDeduction: 0 },
      leaveBalance: { casual: 10, sick: 9, earned: 14 },
    },
  ];

  const createdEmployees = {};
  const createdUsers = {};

  for (const item of staffBlueprint) {
    const dept = deptByCode[item.dept];
    const emp = await Employee.create({
      employeeId: item.employeeId,
      name: item.name,
      email: item.email,
      phone: item.phone,
      address: item.address,
      department: dept._id,
      designation: item.designation,
      joiningDate: new Date(item.joiningDate),
      salary: item.salary,
      leaveBalance: item.leaveBalance,
      status: 'Active',
      avatarColor: pickAvatarColor(item.email),
    });

    const user = await User.create({
      name: item.name,
      email: item.email,
      password: item.password,
      role: item.role,
      accountStatus: 'Active',
      employee: emp._id,
    });

    emp.user = user._id;
    await emp.save();

    createdEmployees[item.employeeId] = emp;
    createdUsers[item.employeeId] = user;
  }

  // 3. Assign department managers & reporting managers
  deptByCode.HR.manager = createdEmployees.EMP101._id;
  deptByCode.IT.manager = createdEmployees.EMP102._id;
  deptByCode.FIN.manager = createdEmployees.EMP105._id;
  deptByCode.MKT.manager = createdEmployees.EMP107._id;
  deptByCode.SLS.manager = createdEmployees.EMP101._id;
  await Promise.all(Object.values(deptByCode).map((d) => d.save()));

  createdEmployees.EMP103.manager = createdEmployees.EMP102._id;
  createdEmployees.EMP104.manager = createdEmployees.EMP102._id;
  createdEmployees.EMP106.manager = createdEmployees.EMP105._id;
  createdEmployees.EMP108.manager = createdEmployees.EMP107._id;
  createdEmployees.EMP109.manager = createdEmployees.EMP101._id;
  createdEmployees.EMP110.manager = createdEmployees.EMP101._id;
  await Promise.all(
    ['EMP103', 'EMP104', 'EMP106', 'EMP108', 'EMP109', 'EMP110'].map((id) =>
      createdEmployees[id].save()
    )
  );

  // 4. Attendance records (past 14 days excluding weekends)
  const attendanceRecords = [];
  const today = new Date();
  const empList = Object.values(createdEmployees);

  for (let offset = 13; offset >= 0; offset -= 1) {
    const day = new Date(today);
    day.setDate(today.getDate() - offset);
    const dayOfWeek = day.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) continue; // skip weekends

    const dateKey = formatDateKey(day);

    empList.forEach((emp, idx) => {
      // Leave Rahul (EMP103) unchecked today so the user can test Check-In immediately!
      if (offset === 0 && emp.employeeId === 'EMP103') return;

      // Simulate realistic absences/late arrivals
      const mod = (offset * 7 + idx * 3) % 17;
      if (mod === 0 && offset > 0) {
        attendanceRecords.push({
          employee: emp._id,
          date: dateKey,
          checkIn: null,
          checkOut: null,
          workingHours: 0,
          status: 'Absent',
          notes: 'Unplanned absence',
        });
        return;
      }

      const checkInHour = mod === 2 || mod === 9 ? 9 : 9;
      const checkInMin = mod === 2 || mod === 9 ? 42 + (idx % 12) : 5 + (idx * 3) % 20;
      const checkIn = new Date(day);
      checkIn.setHours(checkInHour, checkInMin, 0, 0);

      let checkOut = null;
      let workingHours = 0;
      let status = checkInMin > 30 ? 'Late' : 'Present';

      if (offset > 0) {
        checkOut = new Date(day);
        const isHalf = mod === 5;
        checkOut.setHours(isHalf ? 13 : 18, isHalf ? 40 : 10 + (idx * 4) % 25, 0, 0);
        workingHours = Number(((checkOut - checkIn) / (1000 * 60 * 60)).toFixed(2));
        if (isHalf) status = 'Half-Day';
      }

      attendanceRecords.push({
        employee: emp._id,
        date: dateKey,
        checkIn,
        checkOut,
        workingHours,
        status,
      });
    });
  }

  await Attendance.insertMany(attendanceRecords);

  // 5. Leave requests
  const addDays = (base, days) => {
    const d = new Date(base);
    d.setDate(d.getDate() + days);
    d.setHours(0, 0, 0, 0);
    return d;
  };

  await Leave.insertMany([
    {
      employee: createdEmployees.EMP103._id,
      leaveType: 'Casual',
      startDate: addDays(today, 3),
      endDate: addDays(today, 4),
      days: 2,
      reason: 'Attending family wedding out of town.',
      status: 'Pending',
    },
    {
      employee: createdEmployees.EMP104._id,
      leaveType: 'Sick',
      startDate: addDays(today, 1),
      endDate: addDays(today, 1),
      days: 1,
      reason: 'Dental appointment and recovery.',
      status: 'Pending',
    },
    {
      employee: createdEmployees.EMP108._id,
      leaveType: 'Earned',
      startDate: addDays(today, 7),
      endDate: addDays(today, 10),
      days: 4,
      reason: 'Planned annual vacation with family.',
      status: 'Pending',
    },
    {
      employee: createdEmployees.EMP103._id,
      leaveType: 'Sick',
      startDate: addDays(today, -12),
      endDate: addDays(today, -11),
      days: 2,
      reason: 'Seasonal viral fever.',
      status: 'Approved',
      reviewedBy: createdUsers.EMP102._id,
      reviewedAt: addDays(today, -13),
      reviewComment: 'Approved. Take care and rest well.',
    },
    {
      employee: createdEmployees.EMP106._id,
      leaveType: 'Casual',
      startDate: addDays(today, -7),
      endDate: addDays(today, -7),
      days: 1,
      reason: 'Personal banking work.',
      status: 'Approved',
      reviewedBy: createdUsers.EMP105._id,
      reviewedAt: addDays(today, -8),
      reviewComment: 'Approved.',
    },
    {
      employee: createdEmployees.EMP109._id,
      leaveType: 'Casual',
      startDate: addDays(today, -5),
      endDate: addDays(today, -3),
      days: 3,
      reason: 'Short weekend trip extension.',
      status: 'Rejected',
      reviewedBy: createdUsers.EMP101._id,
      reviewedAt: addDays(today, -6),
      reviewComment: 'Quarter-end client review scheduled during these dates.',
    },
  ]);

  // 6. Payroll records (previous 2 months)
  const payrollDocs = [];
  for (let mOffset = 2; mOffset >= 1; mOffset -= 1) {
    const refDate = new Date(today.getFullYear(), today.getMonth() - mOffset, 1);
    const month = refDate.getMonth() + 1;
    const year = refDate.getFullYear();
    const label = getMonthLabel(month, year);

    for (const emp of empList) {
      const s = emp.salary;
      const grossPay = s.basic + s.hra + s.da + s.otherAllowance;
      const totalDeductions = s.pf + s.tax + s.otherDeduction;
      const netPay = Math.max(0, grossPay - totalDeductions);
      payrollDocs.push({
        employee: emp._id,
        month,
        year,
        payPeriodLabel: label,
        basicSalary: s.basic,
        allowances: { hra: s.hra, da: s.da, other: s.otherAllowance },
        deductions: { pf: s.pf, tax: s.tax, other: s.otherDeduction },
        grossPay,
        totalDeductions,
        netPay,
        presentDays: 21 - (mOffset === 1 ? 0 : 1),
        leaveDays: mOffset === 1 ? 1 : 2,
        status: mOffset === 2 ? 'Paid' : 'Processed',
        paidAt: mOffset === 2 ? new Date(year, month, 1) : null,
        generatedBy: createdUsers.EMP101._id,
        notes: 'Standard monthly payroll disbursement.',
      });
    }
  }
  await Payroll.insertMany(payrollDocs);

  // 7. Notifications
  await Notification.insertMany([
    {
      recipient: createdUsers.EMP101._id,
      title: '3 pending leave requests',
      message: 'Employees have submitted new leave requests awaiting review.',
      type: 'leave',
      link: '/leaves',
      isRead: false,
    },
    {
      recipient: createdUsers.EMP101._id,
      title: 'Monthly payroll processed',
      message: 'Payroll for the previous pay cycle has been generated for 10 employees.',
      type: 'payroll',
      link: '/payroll',
      isRead: false,
    },
    {
      recipient: createdUsers.EMP102._id,
      title: 'New IT team leave request',
      message: 'Rahul Sharma requested 2 days of Casual leave.',
      type: 'leave',
      link: '/leaves',
      isRead: false,
    },
    {
      recipient: createdUsers.EMP102._id,
      title: 'Priya Nair applied for Sick leave',
      message: 'Priya Nair requested 1 day of Sick leave awaiting your approval.',
      type: 'leave',
      link: '/leaves',
      isRead: false,
    },
    {
      recipient: createdUsers.EMP103._id,
      title: 'Sick leave approved',
      message: 'Your previous Sick leave request was approved by Rohan Malhotra.',
      type: 'leave',
      link: '/leaves',
      isRead: false,
    },
    {
      recipient: createdUsers.EMP103._id,
      title: 'Salary slip ready',
      message: 'Your latest monthly salary slip is available for PDF download.',
      type: 'payroll',
      link: '/payroll',
      isRead: false,
    },
  ]);

  if (!silent) {
    console.log('[Seed] Seeded 5 departments, 10 employees/users, attendance, leaves, payroll & notifications.');
  }
  return true;
}

if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      await seedDatabase();
    } catch (err) {
      console.error('[Seed] Failed:', err);
      process.exitCode = 1;
    } finally {
      await closeDB();
    }
  })();
}

module.exports = { seedDatabase };
