import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { X, Calendar, Clock, Flag, User, Paperclip } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { taskAPI, userAPI } from '../utils/api';
import LoadingSpinner from './LoadingSpinner';
import toast from 'react-hot-toast';

const TaskModal = ({ task = null, onClose, onTaskCreated, onTaskUpdated, taskScope = 'personal', defaultStatus = 'pending' }) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState([]);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [attachments, setAttachments] = useState(task?.attachments || []);
  const [attachmentsUploading, setAttachmentsUploading] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const isEditing = !!task;
  const isOrganizationScope = taskScope === 'organization';
  const isEmployeeOrganizationUser = isOrganizationScope && user?.mode === 'organization' && user?.role === 'employee';

  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm({
    defaultValues: {
      title: task?.title || '',
      description: task?.description || '',
      dueDate: task?.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] : '',
      dueTime: task?.dueTime || '',
      priority: task?.priority || 'medium',
      status: task?.status || defaultStatus,
      assignedTo: task?.assignedTo?._id || user?.id
    }
  });

  useEffect(() => {
    // Load organization users if in organization mode
    if (isOrganizationScope && user?.mode === 'organization' && ['boss', 'manager'].includes(user?.role)) {
      loadUsers();
    }
  }, [isOrganizationScope, user]);

  useEffect(() => {
    if (isEditing) {
      loadComments();
    } else {
      setComments([]);
    }
  }, [isEditing, task?._id, taskScope]);

  useEffect(() => {
    setAttachments(task?.attachments || []);
  }, [task?._id]);

  const loadUsers = async () => {
    try {
      const response = await userAPI.getOrganizationUsers();
      setUsers(response.data.users);
    } catch (error) {
      console.error('Error loading users:', error);
    }
  };

  const loadComments = async () => {
    try {
      setCommentsLoading(true);
      const response = await taskAPI.getComments(task._id, { scope: taskScope });
      setComments(response.data.comments || []);
    } catch (error) {
      console.error('Error loading comments:', error);
    } finally {
      setCommentsLoading(false);
    }
  };

  const handleAddComment = async () => {
    const text = commentText.trim();
    if (!text) {
      toast.error('Comment cannot be empty');
      return;
    }
    if (!isEditing) {
      const draftComment = {
        _id: `draft_${Date.now()}`,
        text,
        createdBy: { _id: user?.id, name: user?.name },
        createdAt: new Date().toISOString(),
        isDraft: true
      };
      setComments((prev) => [...prev, draftComment]);
      setCommentText('');
      return;
    }
    try {
      setCommentSubmitting(true);
      const response = await taskAPI.addComment(task._id, { text }, { scope: taskScope });
      setComments((prev) => [...prev, response.data.comment]);
      setCommentText('');
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to add comment';
      toast.error(message);
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (!isEditing) {
      setComments((prev) => prev.filter((c) => c._id !== commentId));
      return;
    }
    try {
      await taskAPI.deleteComment(task._id, commentId, { scope: taskScope });
      setComments((prev) => prev.filter((c) => c._id !== commentId));
      toast.success('Comment deleted');
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to delete comment';
      toast.error(message);
    }
  };

  const getUploadsBase = () => {
    const apiBase = import.meta.env.VITE_API_URL || '';
    return apiBase ? apiBase.replace(/\/api\/?$/, '') : '';
  };

  const handleUploadAttachments = async (taskId) => {
    if (selectedFiles.length === 0) return null;
    try {
      setAttachmentsUploading(true);
      const formData = new FormData();
      selectedFiles.forEach((file) => formData.append('files', file));
      const response = await taskAPI.uploadAttachments(taskId, formData, { scope: taskScope });
      const uploaded = response.data.attachments || [];
      setAttachments(uploaded);
      setSelectedFiles([]);
      return uploaded;
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to upload attachments';
      toast.error(message);
      return null;
    } finally {
      setAttachmentsUploading(false);
    }
  };

  const handleDeleteAttachment = async (attachmentId) => {
    try {
      const response = await taskAPI.deleteAttachment(task._id, attachmentId, { scope: taskScope });
      setAttachments(response.data.attachments || []);
      toast.success('Attachment deleted');
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to delete attachment';
      toast.error(message);
    }
  };

  const onSubmit = async (data) => {
    try {
      setLoading(true);

      const payload = {
        ...data,
        scope: taskScope,
        status: data.status || defaultStatus
      };

      if (isEmployeeOrganizationUser) {
        payload.assignedTo = user?.id;
      }

      if (!isEditing && comments.length > 0) {
        payload.comments = comments.map((comment) => ({ text: comment.text }));
      }

      let savedTask;
      if (isEditing) {
        const response = await taskAPI.updateTask(task._id, payload, { scope: taskScope });
        toast.success('Task updated successfully!');
        savedTask = response.data.task;
      } else {
        const response = await taskAPI.createTask(payload);
        toast.success('Task created successfully!');
        savedTask = response.data.task;
      }

      if (selectedFiles.length > 0 && savedTask?._id) {
        const uploadedAttachments = await handleUploadAttachments(savedTask._id);
        if (uploadedAttachments) {
          savedTask = { ...savedTask, attachments: uploadedAttachments };
        }
      }

      if (isEditing) {
        onTaskUpdated?.(savedTask);
      } else {
        onTaskCreated?.(savedTask);
      }
    } catch (error) {
      const message = error.response?.data?.message || 'Something went wrong';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const priorityOptions = [
    { value: 'low', label: 'Low', color: 'text-green-500' },
    { value: 'medium', label: 'Medium', color: 'text-yellow-500' },
    { value: 'high', label: 'High', color: 'text-red-500' }
  ];

  const statusOptions = [
    { value: 'pending', label: 'Pending' },
    { value: 'in-progress', label: 'In Progress' },
    { value: 'completed', label: 'Completed' }
  ];

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content max-w-lg max-h-[90vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between mb-6 flex-shrink-0">
          <h2 className="text-xl font-semibold text-dark-800">
            {isEditing ? 'Edit Task' : 'Create New Task'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-dark-200 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <div className="flex-1 overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-gray-200">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {/* Title */}
            <div>
              <label className="block text-sm font-medium text-dark-700 mb-2">
                Task Title *
              </label>
              <input
                {...register('title', {
                  required: 'Task title is required',
                  maxLength: {
                    value: 100,
                    message: 'Title cannot exceed 100 characters'
                  }
                })}
                type="text"
                className="input"
                placeholder="Enter task title"
              />
              {errors.title && (
                <p className="mt-1 text-sm text-red-400">{errors.title.message}</p>
              )}
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-dark-700 mb-2">
                Description
              </label>
              <textarea
                {...register('description', {
                  maxLength: {
                    value: 500,
                    message: 'Description cannot exceed 500 characters'
                  }
                })}
                rows={3}
                className="input resize-none"
                placeholder="Enter task description (optional)"
              />
              {errors.description && (
                <p className="mt-1 text-sm text-red-400">{errors.description.message}</p>
              )}
            </div>

            {/* Due Date and Time */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-dark-700 mb-2">
                  <Calendar className="w-4 h-4 inline mr-1" />
                  Due Date *
                </label>
                <input
                  {...register('dueDate', {
                    required: 'Due date is required'
                  })}
                  type="date"
                  className="input"
                  min={new Date().toISOString().split('T')[0]}
                />
                {errors.dueDate && (
                  <p className="mt-1 text-sm text-red-400">{errors.dueDate.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-dark-700 mb-2">
                  <Clock className="w-4 h-4 inline mr-1" />
                  Due Time *
                </label>
                <input
                  {...register('dueTime', {
                    required: 'Due time is required'
                  })}
                  type="time"
                  className="input"
                />
                {errors.dueTime && (
                  <p className="mt-1 text-sm text-red-400">{errors.dueTime.message}</p>
                )}
              </div>
            </div>

            {/* Priority */}
            <div>
              <label className="block text-sm font-medium text-dark-700 mb-2">
                <Flag className="w-4 h-4 inline mr-1" />
                Priority
              </label>
              <select {...register('priority')} className="input">
                {priorityOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Status (only for editing) */}
            {isEditing && (
              <div>
                <label className="block text-sm font-medium text-dark-700 mb-2">
                  Status
                </label>
                <select {...register('status')} className="input">
                  {statusOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* File Attachments */}
            <div>
              <label className="block text-sm font-medium text-dark-700 mb-2">
                <Paperclip className="w-4 h-4 inline mr-1" />
                Attachments
              </label>
              <input
                type="file"
                multiple
                className="input"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  const maxSize = 10 * 1024 * 1024;
                  const validFiles = [];
                  files.forEach((file) => {
                    if (file.size > maxSize) {
                      toast.error(`${file.name} exceeds 10MB limit`);
                      return;
                    }
                    validFiles.push(file);
                  });
                  setSelectedFiles(validFiles);
                }}
              />
              <p className="text-xs text-dark-500 mt-1">Max 10MB per file. Images, PDFs, and documents allowed.</p>
              {selectedFiles.length > 0 && (
                <div className="mt-2">
                  <p className="text-sm text-dark-600">Selected files:</p>
                  <ul className="text-xs text-dark-500">
                    {selectedFiles.map((file, index) => (
                      <li key={index}>- {file.name} ({(file.size / 1024).toFixed(1)} KB)</li>
                    ))}
                  </ul>
                </div>
              )}
              {attachments.length > 0 && (
                <div className="mt-3 space-y-2">
                  <p className="text-sm text-dark-600">Existing attachments:</p>
                  {attachments.map((attachment) => {
                    const url = `${getUploadsBase()}/uploads/${attachment.filename}`;
                    return (
                      <div key={attachment._id} className="flex items-center justify-between text-xs text-dark-500 bg-dark-200 border border-dark-300 rounded-lg px-3 py-2">
                        <a href={url} target="_blank" rel="noreferrer" className="truncate hover:text-primary-500">
                          {attachment.originalName || attachment.filename}
                        </a>
                        <div className="flex items-center gap-2">
                          <span>{attachment.size ? `${(attachment.size / 1024).toFixed(1)} KB` : ''}</span>
                          {isEditing && (
                            <button
                              type="button"
                              onClick={() => handleDeleteAttachment(attachment._id)}
                              className="text-red-500 hover:text-red-600"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Assigned To (for organization mode) */}
            {isOrganizationScope && user?.mode === 'organization' && ['boss', 'manager'].includes(user?.role) && (
              <div>
                <label className="block text-sm font-medium text-dark-700 mb-2">
                  <User className="w-4 h-4 inline mr-1" />
                  Assign To
                </label>
                <select {...register('assignedTo')} className="input">
                  {users.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {isEmployeeOrganizationUser && (
              <div>
                <label className="block text-sm font-medium text-dark-700 mb-2">
                  <User className="w-4 h-4 inline mr-1" />
                  Assign To
                </label>
                <div className="input flex items-center text-dark-600">
                  {user?.name || 'You'} (self)
                </div>
              </div>
            )}

            {/* Comments (only for editing) */}
            {true && (
              <div className="pt-2 border-t border-dark-300">
                <label className="block text-sm font-medium text-dark-700 mb-2">
                  Comments
                </label>

                {isEditing && commentsLoading ? (
                  <div className="flex items-center gap-2 text-sm text-dark-500">
                    <LoadingSpinner size="sm" />
                    Loading comments...
                  </div>
                ) : (
                  <div className="space-y-3 max-h-44 overflow-y-auto pr-1">
                    {comments.length === 0 ? (
                      <p className="text-sm text-dark-500">No comments yet. Start the discussion.</p>
                    ) : (
                      comments.map((comment) => {
                        const isOwner = comment.createdBy?._id === user?.id || comment.createdBy === user?.id;
                        const canDelete = isOwner || ['boss', 'manager'].includes(user?.role);
                        return (
                          <div key={comment._id} className="bg-dark-100 border border-dark-300 rounded-lg p-3">
                            <div className="flex items-center justify-between">
                              <p className="text-xs text-dark-500">
                                {comment.createdBy?.name || 'User'} - {new Date(comment.createdAt).toLocaleString()} {comment.isDraft ? '- Draft' : ''}
                              </p>
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteComment(comment._id)}
                                  className="text-xs text-red-500 hover:text-red-600"
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                            <p className="text-sm text-dark-700 mt-1 whitespace-pre-wrap">{comment.text}</p>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    className="input flex-1"
                    placeholder="Write a comment..."
                    maxLength={300}
                  />
                  <button
                    type="button"
                    onClick={handleAddComment}
                    className="btn btn-primary"
                    disabled={commentSubmitting}
                  >
                    {commentSubmitting ? 'Posting...' : 'Post'}
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>

        {/* Actions */}
        <div className="flex justify-end space-x-3 pt-4 flex-shrink-0 border-t border-dark-300 mt-4">
          <button
            type="button"
            onClick={onClose}
            className="btn btn-secondary"
            disabled={loading}
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit(onSubmit)}
            className="btn btn-primary"
            disabled={loading || attachmentsUploading}
          >
            {loading ? (
              <LoadingSpinner size="sm" />
            ) : (
              isEditing ? 'Update Task' : 'Create Task'
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default TaskModal;
