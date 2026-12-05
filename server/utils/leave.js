const Attendance = require('../models/Attendance');

const normalizeDateOnly = (value) => {
  const date = value instanceof Date ? new Date(value) : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  date.setHours(0, 0, 0, 0);
  return date;
};

const formatDateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const enumerateLeaveDates = (fromDate, toDate) => {
  const start = normalizeDateOnly(fromDate);
  const end = normalizeDateOnly(toDate);
  if (!start || !end || start > end) return [];

  const dates = [];
  for (let current = new Date(start); current <= end; current.setDate(current.getDate() + 1)) {
    dates.push(new Date(current));
  }
  return dates;
};

const getLeaveDayCount = (fromDate, toDate, isHalfDay = false) => {
  const dates = enumerateLeaveDates(fromDate, toDate);
  if (!dates.length) return 0;
  return isHalfDay ? 0.5 : dates.length;
};

const syncApprovedLeaveAttendance = async ({ leave, user }) => {
  const days = enumerateLeaveDates(leave.fromDate, leave.toDate);
  if (!days.length || !user?.organizationId) return;

  await Promise.all(days.map((date) => Attendance.findOneAndUpdate(
    {
      userId: user._id,
      dateKey: formatDateKey(date)
    },
    {
      $setOnInsert: {
        organizationId: user.organizationId,
        firstLoginAt: date,
        lastLoginAt: date,
        loginCount: 0
      },
      $set: {
        status: 'leave',
        leaveType: leave.type,
        leaveId: leave._id
      }
    },
    {
      upsert: true,
      new: true
    }
  )));
};

module.exports = {
  normalizeDateOnly,
  enumerateLeaveDates,
  getLeaveDayCount,
  syncApprovedLeaveAttendance
};
