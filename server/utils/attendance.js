const Attendance = require('../models/Attendance');

const ATTENDANCE_TIMEZONE = process.env.ATTENDANCE_TIMEZONE || 'Asia/Kolkata';

const getDateKeyParts = (date = new Date(), timeZone = ATTENDANCE_TIMEZONE) => {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });

  const parts = formatter.formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;

  return { year, month, day };
};

const getAttendanceDateKey = (date = new Date(), timeZone = ATTENDANCE_TIMEZONE) => {
  const { year, month, day } = getDateKeyParts(date, timeZone);
  return `${year}-${month}-${day}`;
};

const recordDailyAttendance = async (user, timestamp = new Date()) => {
  if (!user?.organizationId || !['boss', 'manager', 'employee'].includes(user.role)) {
    return null;
  }

  const dateKey = getAttendanceDateKey(timestamp);
  const existing = await Attendance.findOne({ userId: user._id, dateKey });
  if (existing?.status === 'leave') {
    return existing;
  }

  return Attendance.findOneAndUpdate(
    { userId: user._id, dateKey },
    {
      $setOnInsert: {
        organizationId: user.organizationId,
        firstLoginAt: timestamp
      },
      $set: {
        lastLoginAt: timestamp,
        status: 'present',
        leaveType: '',
        leaveId: null
      },
      $inc: {
        loginCount: 1
      }
    },
    {
      upsert: true,
      new: true
    }
  );
};

module.exports = {
  ATTENDANCE_TIMEZONE,
  getAttendanceDateKey,
  recordDailyAttendance
};
