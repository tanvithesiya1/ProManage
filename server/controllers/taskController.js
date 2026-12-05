const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
const Task = require('../models/Task');
const User = require('../models/User');

const resolveTaskScope = (req) => {
  if (req.user.mode !== 'organization') return 'personal';
  const rawScope = req.query?.scope || req.body?.scope;
  return rawScope === 'personal' ? 'personal' : 'organization';
};

const getManagerTeamUserIds = async (req) => {
  const teamUsers = await User.find({
    organizationId: req.user.organizationId,
    isActive: true,
    $or: [
      { _id: req.user.id },
      { managerId: req.user.id }
    ]
  }).select('_id');
  return teamUsers.map((user) => user._id.toString());
};

const buildTaskAccessFilter = async (req, taskScope) => {
  const isPersonalScope = taskScope === 'personal';
  const filter = {};

  if (isPersonalScope) {
    filter.assignedTo = req.user.id;
    filter.organizationId = null;
    return filter;
  }

  filter.organizationId = req.user.organizationId;

  if (req.user.role === 'employee') {
    filter.assignedTo = req.user.id;
  } else if (req.user.role === 'manager') {
    const teamUserIds = await getManagerTeamUserIds(req);
    filter.assignedTo = { $in: teamUserIds };
  }

  return filter;
};

const createTask = async (req, res) => {
  try {
    const { title, description, dueDate, dueTime, priority, assignedTo, comments } = req.body;
    const taskScope = resolveTaskScope(req);
    const isPersonalScope = taskScope === 'personal';

    if (!isPersonalScope && req.user.mode === 'organization' && req.user.role === 'employee') {
      return res.status(403).json({ message: 'Employees cannot create organization tasks' });
    }

    // Personal scoped tasks are always self-assigned and independent from organization.
    const taskAssignedTo = isPersonalScope ? req.user.id : (assignedTo || req.user.id);

    // Validate ObjectId
    if (taskAssignedTo && !mongoose.Types.ObjectId.isValid(taskAssignedTo)) {
      return res.status(400).json({ message: 'Invalid assigned user ID' });
    }

    // Validate assigned user for organization mode
    if (!isPersonalScope && req.user.mode === 'organization' && taskAssignedTo) {
      let validAssigneeQuery = {
        _id: taskAssignedTo,
        organizationId: req.user.organizationId,
        isActive: true
      };

      if (req.user.role === 'manager') {
        validAssigneeQuery = {
          ...validAssigneeQuery,
          $or: [
            { _id: req.user.id },
            { managerId: req.user.id }
          ]
        };
      }

      const assignedUser = await User.findOne(validAssigneeQuery);
      
      if (!assignedUser) {
        return res.status(400).json({ message: 'Invalid assigned user' });
      }
    }

    const initialComments = Array.isArray(comments)
      ? comments
        .filter((comment) => comment && typeof comment.text === 'string' && comment.text.trim())
        .map((comment) => ({
          text: comment.text.trim(),
          createdBy: req.user.id,
          createdAt: new Date()
        }))
      : [];

    const task = await Task.create({
      title,
      description,
      dueDate,
      dueTime,
      priority,
      assignedTo: taskAssignedTo,
      createdBy: req.user.id,
      organizationId: isPersonalScope ? null : req.user.organizationId,
      comments: initialComments
    });

    const populatedTask = await Task.findById(task._id)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email');

    res.status(201).json({ success: true, task: populatedTask });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getTasks = async (req, res) => {
  try {
    const { status, priority, assignedTo, startDate, endDate } = req.query;
    const taskScope = resolveTaskScope(req);
    const filter = await buildTaskAccessFilter(req, taskScope);

    // Apply additional filters
    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (assignedTo && req.user.role !== 'employee' && taskScope !== 'personal') {
      if (!mongoose.Types.ObjectId.isValid(assignedTo)) {
        return res.status(400).json({ message: 'Invalid assigned user ID' });
      }

      if (req.user.role === 'manager') {
        const teamUserIds = await getManagerTeamUserIds(req);
        if (!teamUserIds.includes(assignedTo.toString())) {
          return res.status(403).json({ message: 'Access denied for selected assignee' });
        }
      }

      filter.assignedTo = assignedTo;
    }

    if (startDate || endDate) {
      filter.dueDate = {};
      if (startDate) filter.dueDate.$gte = new Date(startDate);
      if (endDate) filter.dueDate.$lte = new Date(endDate);
    }

    // FIX 8: Pagination — page/limit query params with safe defaults
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(Math.max(1, parseInt(req.query.limit) || 20), 100);
    const skip = (page - 1) * limit;

    const [tasks, totalTasks] = await Promise.all([
      Task.find(filter)
        .populate('assignedTo', 'name email')
        .populate('createdBy', 'name email')
        .sort({ dueDate: 1, dueTime: 1 })
        .skip(skip)
        .limit(limit),
      Task.countDocuments(filter)
    ]);

    res.json({
      success: true,
      tasks,
      page,
      totalPages: Math.ceil(totalTasks / limit),
      totalTasks
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateTask = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid task ID' });
    }
    let updates = { ...req.body };
    const taskScope = resolveTaskScope(req);
    const isPersonalScope = taskScope === 'personal';
    delete updates.scope;
    delete updates.comments;

    const filter = { _id: id, ...(await buildTaskAccessFilter(req, taskScope)) };

    if (isPersonalScope) {
      delete updates.assignedTo;
    }

    if (req.user.role === 'employee' && !isPersonalScope) {
      updates = { status: updates.status }; // Only allow status update
    }

    // Validate assigned user in organization mode
    if (!isPersonalScope && req.user.mode === 'organization' && updates.assignedTo) {
      if (!mongoose.Types.ObjectId.isValid(updates.assignedTo)) {
        return res.status(400).json({ message: 'Invalid assigned user ID' });
      }
      let validAssigneeQuery = {
        _id: updates.assignedTo,
        organizationId: req.user.organizationId,
        isActive: true
      };

      if (req.user.role === 'manager') {
        const teamUserIds = await getManagerTeamUserIds(req);
        if (!teamUserIds.includes(updates.assignedTo.toString())) {
          return res.status(403).json({ message: 'Access denied for selected assignee' });
        }

        validAssigneeQuery = {
          ...validAssigneeQuery,
          $or: [
            { _id: req.user.id },
            { managerId: req.user.id }
          ]
        };
      }

      const assignedUser = await User.findOne(validAssigneeQuery);

      if (!assignedUser) {
        return res.status(400).json({ message: 'Invalid assigned user' });
      }
    }

    // Keep completedAt in sync when updating status
    if (updates.status) {
      if (updates.status === 'completed') {
        updates.completedAt = new Date();
      } else {
        updates.completedAt = null;
      }
    }

    const task = await Task.findOneAndUpdate(filter, updates, {
      new: true,
      runValidators: true
    }).populate('assignedTo', 'name email')
      .populate('createdBy', 'name email');

    if (!task) {
      return res.status(404).json({ message: 'Task not found or access denied' });
    }

    res.json({ success: true, task });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const deleteTask = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid task ID' });
    }
    const taskScope = resolveTaskScope(req);
    const isPersonalScope = taskScope === 'personal';
    const filter = { _id: id, ...(await buildTaskAccessFilter(req, taskScope)) };
    
    if (!isPersonalScope && req.user.role === 'employee') {
      return res.status(403).json({ message: 'Employees cannot delete tasks' });
    }

    const task = await Task.findOneAndDelete(filter);

    if (!task) {
      return res.status(404).json({ message: 'Task not found or access denied' });
    }

    res.json({ success: true, message: 'Task deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const addTimeSession = async (req, res) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid task ID' });
      }
      const { startTime, endTime, duration } = req.body;
      const taskScope = resolveTaskScope(req);
      const filter = { _id: id, ...(await buildTaskAccessFilter(req, taskScope)) };

    const task = await Task.findOne(filter);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    if (new Date(startTime) > new Date(endTime)) {
      return res.status(400).json({ message: 'startTime cannot be after endTime' });
    }

    if (Number(duration) <= 0) {
      return res.status(400).json({ message: 'Duration must be greater than zero' });
    }

    task.timeTracking.sessions.push({ startTime, endTime, duration });
    task.timeTracking.totalTime += duration;
    await task.save();

    const updatedTask = await Task.findById(id)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email');

    res.json({ success: true, task: updatedTask });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getComments = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid task ID' });
    }

    const taskScope = resolveTaskScope(req);
    const filter = await buildTaskAccessFilter(req, taskScope);

    const task = await Task.findOne({ _id: id, ...filter })
      .select('comments')
      .populate('comments.createdBy', 'name email role');

    if (!task) {
      return res.status(404).json({ message: 'Task not found or access denied' });
    }

    res.json({ success: true, comments: task.comments || [] });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const addComment = async (req, res) => {
  try {
    const { id } = req.params;
    const { text } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid task ID' });
    }

    const taskScope = resolveTaskScope(req);
    const filter = await buildTaskAccessFilter(req, taskScope);

    const task = await Task.findOne({ _id: id, ...filter });
    if (!task) {
      return res.status(404).json({ message: 'Task not found or access denied' });
    }

    const newComment = {
      text,
      createdBy: req.user.id,
      createdAt: new Date()
    };

    task.comments.push(newComment);
    await task.save();

    const populatedTask = await Task.findById(task._id)
      .select('comments')
      .populate('comments.createdBy', 'name email role');

    const createdComment = populatedTask.comments[populatedTask.comments.length - 1];

    res.status(201).json({ success: true, comment: createdComment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const deleteComment = async (req, res) => {
  try {
    const { id, commentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(commentId)) {
      return res.status(400).json({ message: 'Invalid ID' });
    }

    const taskScope = resolveTaskScope(req);
    const filter = await buildTaskAccessFilter(req, taskScope);

    const task = await Task.findOne({ _id: id, ...filter });
    if (!task) {
      return res.status(404).json({ message: 'Task not found or access denied' });
    }

    const comment = task.comments.id(commentId);
    if (!comment) {
      return res.status(404).json({ message: 'Comment not found' });
    }

    const isAuthor = String(comment.createdBy) === String(req.user.id);
    const isManagerOrBoss = ['manager', 'boss'].includes(req.user.role);

    if (!isAuthor && !isManagerOrBoss) {
      return res.status(403).json({ message: 'You can only delete your own comments' });
    }

    comment.deleteOne();
    await task.save();

    res.json({ success: true, message: 'Comment deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const uploadAttachments = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid task ID' });
    }

    const taskScope = resolveTaskScope(req);
    const filter = await buildTaskAccessFilter(req, taskScope);

    const task = await Task.findOne({ _id: id, ...filter });
    if (!task) {
      return res.status(404).json({ message: 'Task not found or access denied' });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'No files uploaded' });
    }

    const newAttachments = req.files.map((file) => ({
      filename: file.filename,
      originalName: file.originalname,
      size: file.size,
      uploadedAt: new Date(),
      uploadedBy: req.user.id
    }));

    task.attachments.push(...newAttachments);
    await task.save();

    const populatedTask = await Task.findById(task._id)
      .select('attachments')
      .populate('attachments.uploadedBy', 'name email');

    const attachments = (populatedTask.attachments || []).map((attachment) => ({
      ...attachment.toObject(),
      url: `/uploads/${attachment.filename}`
    }));

    res.status(201).json({ success: true, attachments });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const deleteAttachment = async (req, res) => {
  try {
    const { id, attachmentId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(attachmentId)) {
      return res.status(400).json({ message: 'Invalid ID' });
    }

    const taskScope = resolveTaskScope(req);
    const filter = await buildTaskAccessFilter(req, taskScope);

    const task = await Task.findOne({ _id: id, ...filter });
    if (!task) {
      return res.status(404).json({ message: 'Task not found or access denied' });
    }

    const attachment = task.attachments.id(attachmentId);
    if (!attachment) {
      return res.status(404).json({ message: 'Attachment not found' });
    }

    const isOwner = String(attachment.uploadedBy) === String(req.user.id);
    const isManagerOrBoss = ['manager', 'boss'].includes(req.user.role);
    if (!isOwner && !isManagerOrBoss) {
      return res.status(403).json({ message: 'You can only delete your own attachments' });
    }

    const uploadDir = process.env.UPLOAD_DIR
      ? path.resolve(__dirname, '..', process.env.UPLOAD_DIR)
      : path.join(__dirname, '../uploads');
    const filePath = path.join(uploadDir, attachment.filename);
    if (fs.existsSync(filePath)) {
      try {
        await fs.promises.unlink(filePath);
      } catch (fileError) {
        console.warn('Failed to remove attachment file:', fileError.message);
      }
    }

    attachment.deleteOne();
    await task.save();

    const populatedTask = await Task.findById(task._id)
      .select('attachments')
      .populate('attachments.uploadedBy', 'name email');

    const attachments = (populatedTask.attachments || []).map((item) => ({
      ...item.toObject(),
      url: `/uploads/${item.filename}`
    }));

    res.json({ success: true, attachments });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createTask,
  getTasks,
  updateTask,
  deleteTask,
  addTimeSession,
  getComments,
  addComment,
  deleteComment,
  uploadAttachments,
  deleteAttachment
};
