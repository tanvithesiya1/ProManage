const Task = require('../models/Task');
const User = require('../models/User');

const buildScopedTaskMatch = (req, orgObjectId, teamUserIds) => {
  if (req.user.role === 'manager') {
    return { organizationId: orgObjectId, assignedTo: { $in: teamUserIds } };
  }

  if (req.user.role === 'boss' && teamUserIds) {
    return { organizationId: orgObjectId, assignedTo: { $in: teamUserIds } };
  }

  return { organizationId: orgObjectId };
};

const getPersonalAnalytics = async (req, res) => {
  try {
    const userId = req.user.id;
    const now = new Date();
    const startOfWeek = new Date(now.setDate(now.getDate() - now.getDay()));
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);

    // Convert userId to ObjectId
    const mongoose = require('mongoose');
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    const userObjectId = new mongoose.Types.ObjectId(userId);

    // Tasks completed this week
    const completedThisWeek = await Task.countDocuments({
      assignedTo: userObjectId,
      status: 'completed',
      completedAt: { $gte: startOfWeek, $lte: endOfWeek }
    });

    // Total tasks
    const totalTasks = await Task.countDocuments({ assignedTo: userObjectId });

    // Overdue tasks
    const overdueTasks = await Task.countDocuments({
      assignedTo: userObjectId,
      status: { $ne: 'completed' },
      dueDate: { $lt: new Date() }
    });

    // Tasks by status
    const tasksByStatus = await Task.aggregate([
      { $match: { assignedTo: userObjectId } },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    // Weekly completion trend (last 4 weeks)
    const weeklyTrend = [];
    for (let i = 3; i >= 0; i--) {
      const weekStart = new Date();
      weekStart.setDate(weekStart.getDate() - (i * 7) - weekStart.getDay());
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);

      const completed = await Task.countDocuments({
        assignedTo: userObjectId,
        status: 'completed',
        completedAt: { $gte: weekStart, $lte: weekEnd }
      });

      weeklyTrend.push({
        week: `Week ${4 - i}`,
        completed
      });
    }

    res.json({
      success: true,
      analytics: {
        completedThisWeek,
        totalTasks,
        overdueTasks,
        tasksByStatus: tasksByStatus.length > 0 ? tasksByStatus : [
          { _id: 'pending', count: 0 },
          { _id: 'in-progress', count: 0 },
          { _id: 'completed', count: 0 }
        ],
        weeklyTrend
      }
    });
  } catch (error) {
    console.error('Personal analytics error:', error);
    res.status(500).json({ message: error.message });
  }
};

const getOrganizationAnalytics = async (req, res) => {
  try {
    const organizationId = req.user.organizationId;
    const mongoose = require('mongoose');
    if (!mongoose.Types.ObjectId.isValid(organizationId) || !mongoose.Types.ObjectId.isValid(req.user.id)) {
      return res.status(400).json({ message: 'Invalid ID' });
    }
    const orgObjectId = new mongoose.Types.ObjectId(organizationId);
    const requesterId = new mongoose.Types.ObjectId(req.user.id);

    let teamUserIds = null;
    let managerIds = null;
    let managerFilterId = null;
    let memberFilterId = null;

    if (req.user.role === 'manager') {
      const teamUsers = await User.find({
        organizationId: orgObjectId,
        isActive: true,
        role: 'employee',
        managerId: requesterId
      }).select('_id');
      teamUserIds = teamUsers.map(user => user._id);
      managerIds = [requesterId];
      if (req.query.memberId) {
        if (!mongoose.Types.ObjectId.isValid(req.query.memberId)) {
          return res.status(400).json({ message: 'Invalid member ID' });
        }
        memberFilterId = new mongoose.Types.ObjectId(req.query.memberId);
        if (!teamUserIds.find(id => String(id) === String(memberFilterId))) {
          return res.status(400).json({ message: 'Member not found in your team' });
        }
        teamUserIds = [memberFilterId];
      }
    } else if (req.user.role === 'boss' && req.query.managerId) {
      if (!mongoose.Types.ObjectId.isValid(req.query.managerId)) {
        return res.status(400).json({ message: 'Invalid manager ID' });
      }
      managerFilterId = new mongoose.Types.ObjectId(req.query.managerId);
      const managerExists = await User.findOne({
        _id: managerFilterId,
        organizationId: orgObjectId,
        role: 'manager',
        isActive: true
      });
      if (!managerExists) {
        return res.status(400).json({ message: 'Manager not found in your organization' });
      }
      const teamUsers = await User.find({
        organizationId: orgObjectId,
        isActive: true,
        role: 'employee',
        managerId: managerFilterId
      }).select('_id');
      teamUserIds = teamUsers.map(user => user._id);
      managerIds = [managerFilterId];
      if (req.query.memberId) {
        if (!mongoose.Types.ObjectId.isValid(req.query.memberId)) {
          return res.status(400).json({ message: 'Invalid member ID' });
        }
        memberFilterId = new mongoose.Types.ObjectId(req.query.memberId);
        if (!teamUserIds.find(id => String(id) === String(memberFilterId))) {
          return res.status(400).json({ message: 'Member not found under this manager' });
        }
        teamUserIds = [memberFilterId];
      }
    } else if (req.user.role === 'boss' && req.query.memberId) {
      if (!mongoose.Types.ObjectId.isValid(req.query.memberId)) {
        return res.status(400).json({ message: 'Invalid member ID' });
      }
      memberFilterId = new mongoose.Types.ObjectId(req.query.memberId);
      const member = await User.findOne({
        _id: memberFilterId,
        organizationId: orgObjectId,
        role: 'employee',
        isActive: true
      });
      if (!member) {
        return res.status(400).json({ message: 'Member not found in your organization' });
      }
      teamUserIds = [memberFilterId];
      if (member.managerId) {
        managerIds = [member.managerId];
      }
    } else if (req.user.role === 'boss') {
      const managers = await User.find({
        organizationId: orgObjectId,
        isActive: true,
        role: 'manager'
      }).select('_id');
      managerIds = managers.map(user => user._id);
    }

    const scopedTaskMatch = buildScopedTaskMatch(req, orgObjectId, teamUserIds);

    // Total users in organization
    const totalUsers = teamUserIds
      ? teamUserIds.length
      : req.user.role === 'manager'
        ? await User.countDocuments({
            organizationId: orgObjectId,
            isActive: true,
            role: 'employee',
            managerId: requesterId
          })
        : await User.countDocuments({
            organizationId: orgObjectId,
            isActive: true,
            role: { $ne: 'boss' }
          });

    // Total tasks
    const totalTasks = await Task.countDocuments(scopedTaskMatch);

    // Completed tasks
    const completedTasks = await Task.countDocuments({
      ...scopedTaskMatch,
      status: 'completed'
    });

    // Overdue tasks
    const overdueTasks = await Task.countDocuments({
      ...scopedTaskMatch,
      status: { $ne: 'completed' },
      dueDate: { $lt: new Date() }
    });

    // User-wise performance
    const userPerformance = await Task.aggregate([
      { $match: scopedTaskMatch },
      {
        $group: {
          _id: '$assignedTo',
          total: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
          },
          overdue: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$status', 'completed'] },
                    { $lt: ['$dueDate', new Date()] }
                  ]
                },
                1,
                0
              ]
            }
          }
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user'
        }
      },
      {
        $project: {
          userId: '$_id',
          name: { $arrayElemAt: ['$user.name', 0] },
          role: { $arrayElemAt: ['$user.role', 0] },
          total: 1,
          completed: 1,
          overdue: 1,
          completionRate: {
            $multiply: [{ $divide: ['$completed', '$total'] }, 100]
          }
        }
      }
    ]);

    const managerPerformance = managerIds && managerIds.length > 0
      ? await Task.aggregate([
          {
            $match: {
              organizationId: orgObjectId,
              assignedTo: { $in: managerIds }
            }
          },
          {
            $group: {
              _id: '$assignedTo',
              total: { $sum: 1 },
              completed: {
                $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
              },
              overdue: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $ne: ['$status', 'completed'] },
                        { $lt: ['$dueDate', new Date()] }
                      ]
                    },
                    1,
                    0
                  ]
                }
              }
            }
          },
          {
            $lookup: {
              from: 'users',
              localField: '_id',
              foreignField: '_id',
              as: 'user'
            }
          },
          {
            $project: {
              userId: '$_id',
              name: { $arrayElemAt: ['$user.name', 0] },
              total: 1,
              completed: 1,
              overdue: 1,
              completionRate: {
                $multiply: [{ $divide: ['$completed', '$total'] }, 100]
              }
            }
          }
        ])
      : [];

    // Tasks by priority
    const tasksByPriority = await Task.aggregate([
      { $match: scopedTaskMatch },
      { $group: { _id: '$priority', count: { $sum: 1 } } }
    ]);

    res.json({
      success: true,
      analytics: {
        totalUsers,
        totalTasks,
        completedTasks,
        overdueTasks,
        completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        userPerformance,
        managerPerformance,
        tasksByPriority: tasksByPriority.length > 0 ? tasksByPriority : [
          { _id: 'low', count: 0 },
          { _id: 'medium', count: 0 },
          { _id: 'high', count: 0 }
        ]
      }
    });
  } catch (error) {
    console.error('Organization analytics error:', error);
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getPersonalAnalytics,
  getOrganizationAnalytics
};
