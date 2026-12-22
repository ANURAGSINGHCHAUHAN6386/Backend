const Notification = require('../models/Notification');
const { emitToUser } = require('./socket');

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const AVATAR_COLORS = [
  '#4f46e5', '#0284c7', '#059669', '#d97706', '#dc2626',
  '#7c3aed', '#0d9488', '#db2777', '#2563eb', '#65a30d',
];

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

function formatDateKey(date = new Date()) {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function calculateWorkingHours(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  const diffMs = new Date(checkOut).getTime() - new Date(checkIn).getTime();
  if (diffMs <= 0) return 0;
  return Number((diffMs / (1000 * 60 * 60)).toFixed(2));
}

function determineAttendanceStatus(checkInDate, workingHours = null) {
  const hours = checkInDate.getHours();
  const minutes = checkInDate.getMinutes();
  const isLate = hours > 9 || (hours === 9 && minutes > 30);

  if (workingHours !== null && workingHours > 0 && workingHours < 4.5) {
    return 'Half-Day';
  }
  return isLate ? 'Late' : 'Present';
}

function calculateLeaveDays(startDate, endDate) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  const diffDays = Math.floor((end - start) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(0, diffDays);
}

function getMonthLabel(month, year) {
  const idx = Math.max(0, Math.min(11, Number(month) - 1));
  return `${MONTH_NAMES[idx]} ${year}`;
}

function formatINR(amount) {
  return `Rs. ${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function pickAvatarColor(seed = '') {
  let sum = 0;
  for (let i = 0; i < seed.length; i += 1) {
    sum += seed.charCodeAt(i);
  }
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

async function createAndEmitNotification({ recipient, title, message, type = 'info', link = '' }) {
  if (!recipient) return null;
  try {
    const notification = await Notification.create({
      recipient,
      title,
      message,
      type,
      link,
    });
    emitToUser(recipient, 'notification:new', notification);
    return notification;
  } catch (err) {
    console.error('[NOTIFY] Failed to send notification:', err.message);
    return null;
  }
}

module.exports = {
  MONTH_NAMES,
  asyncHandler,
  formatDateKey,
  calculateWorkingHours,
  determineAttendanceStatus,
  calculateLeaveDays,
  getMonthLabel,
  formatINR,
  pickAvatarColor,
  createAndEmitNotification,
};
