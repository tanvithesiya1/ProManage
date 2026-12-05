const User = require('../models/User');
const Attendance = require('../models/Attendance');
const { getAttendanceDateKey } = require('../utils/attendance');

const getDailyAttendance = async (req, res) => {
  try {
    if (!req.user.organizationId) {
      return res.status(400).json({ success: false, message: 'User not part of any organization' });
    }

    const requestedDate = req.query?.date ? new Date(`${req.query.date}T00:00:00`) : new Date();
    if (Number.isNaN(requestedDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid date. Use YYYY-MM-DD.' });
    }

    const dateKey = req.query?.date || getAttendanceDateKey(requestedDate);

    const baseQuery = {
      organizationId: req.user.organizationId,
      isActive: true,
      role: { $in: ['manager', 'employee'] }
    };

    const visibleUsers = req.user.role === 'manager'
      ? await User.find({
          ...baseQuery,
          $or: [
            { _id: req.user._id, role: 'manager' },
            { managerId: req.user._id, role: 'employee' }
          ]
        })
          .select('name email mobile role jobTitle salary managerId createdAt')
          .lean()
      : await User.find(baseQuery)
          .select('name email mobile role jobTitle salary managerId createdAt')
          .lean();

    const attendanceRows = await Attendance.find({
      organizationId: req.user.organizationId,
      dateKey,
      userId: { $in: visibleUsers.map((user) => user._id) }
    })
      .select('userId firstLoginAt lastLoginAt loginCount status leaveType')
      .lean();

    const attendanceMap = new Map(attendanceRows.map((row) => [String(row.userId), row]));
    const userMap = new Map(visibleUsers.map((user) => [String(user._id), user]));

    const rows = visibleUsers.map((user) => {
      const attendance = attendanceMap.get(String(user._id));
      const manager = user.managerId ? userMap.get(String(user.managerId)) : null;

      return {
        _id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        jobTitle: user.jobTitle || '',
        salary: user.salary || { base: 0, bonus: 0 },
        managerName: user.role === 'employee' ? manager?.name || 'Unassigned' : '',
        firstLoginAt: attendance?.firstLoginAt || null,
        lastLoginAt: attendance?.lastLoginAt || null,
        loginCount: attendance?.loginCount || 0,
        status: attendance?.status === 'leave' ? 'leave' : attendance ? 'present' : 'absent',
        leaveType: attendance?.leaveType || '',
        createdAt: user.createdAt
      };
    }).sort((a, b) => {
      if (a.status !== b.status) return a.status === 'present' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    res.json({
      success: true,
      date: dateKey,
      summary: {
        total: rows.length,
        present: rows.filter((row) => row.status === 'present').length,
        absent: rows.filter((row) => row.status === 'absent').length,
        leave: rows.filter((row) => row.status === 'leave').length
      },
      attendance: rows
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { getDailyAttendance };
