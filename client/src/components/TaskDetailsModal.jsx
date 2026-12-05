import React, { useEffect, useState } from 'react';
import { X, Calendar, Clock, Flag, User, MessageSquare, Paperclip, CheckCircle2, Edit } from 'lucide-react';
import { taskAPI } from '../utils/api';
import { formatDate, getPriorityColor, getStatusColor } from '../utils/helpers';
import LoadingSpinner from './LoadingSpinner';

const TaskDetailsModal = ({
  task,
  onClose,
  onEdit,
  canEdit = false,
  taskScope = 'personal',
  currentUser
}) => {
  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(false);

  useEffect(() => {
    const loadComments = async () => {
      if (!task?._id) return;

      try {
        setCommentsLoading(true);
        const response = await taskAPI.getComments(task._id, { scope: taskScope });
        setComments(response.data.comments || []);
      } catch (error) {
        console.error('Error loading task comments:', error);
        setComments([]);
      } finally {
        setCommentsLoading(false);
      }
    };

    loadComments();
  }, [task?._id, taskScope]);

  if (!task) return null;

  const getUploadsBase = () => {
    const apiBase = import.meta.env.VITE_API_URL || '';
    return apiBase ? apiBase.replace(/\/api\/?$/, '') : '';
  };

  const assignedToName = task.assignedTo?.name || currentUser?.name || 'Unassigned';
  const createdByName = task.createdBy?.name || 'Unknown';
  const attachments = task.attachments || [];

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content max-w-2xl max-h-[90vh] overflow-hidden flex flex-col"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-6 flex-shrink-0">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-primary-500">Task Details</p>
            <h2 className="text-2xl font-semibold text-dark-800 mt-2">{task.title}</h2>
            <p className="text-sm text-dark-500 mt-2">
              {task.description || 'No description added for this task.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-dark-200 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-gray-200">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl bg-dark-200 border border-dark-300 p-4">
              <div className="flex items-center gap-2 text-dark-500 text-sm">
                <Calendar className="w-4 h-4" />
                Due Date
              </div>
              <p className="text-dark-800 font-medium mt-2">{formatDate(task.dueDate)}</p>
            </div>

            <div className="rounded-xl bg-dark-200 border border-dark-300 p-4">
              <div className="flex items-center gap-2 text-dark-500 text-sm">
                <Clock className="w-4 h-4" />
                Due Time
              </div>
              <p className="text-dark-800 font-medium mt-2">{task.dueTime || 'Not set'}</p>
            </div>

            <div className="rounded-xl bg-dark-200 border border-dark-300 p-4">
              <div className="flex items-center gap-2 text-dark-500 text-sm">
                <Flag className="w-4 h-4" />
                Priority
              </div>
              <span className={`inline-flex mt-2 px-2.5 py-1 rounded-full text-xs font-medium border ${getPriorityColor(task.priority)}`}>
                {task.priority}
              </span>
            </div>

            <div className="rounded-xl bg-dark-200 border border-dark-300 p-4">
              <div className="flex items-center gap-2 text-dark-500 text-sm">
                <CheckCircle2 className="w-4 h-4" />
                Status
              </div>
              <span className={`inline-flex mt-2 px-2.5 py-1 rounded-full text-xs font-medium border ${getStatusColor(task.status)}`}>
                {task.status?.replace('-', ' ')}
              </span>
            </div>

            <div className="rounded-xl bg-dark-200 border border-dark-300 p-4">
              <div className="flex items-center gap-2 text-dark-500 text-sm">
                <User className="w-4 h-4" />
                Assigned To
              </div>
              <p className="text-dark-800 font-medium mt-2">{assignedToName}</p>
            </div>

            <div className="rounded-xl bg-dark-200 border border-dark-300 p-4">
              <div className="flex items-center gap-2 text-dark-500 text-sm">
                <User className="w-4 h-4" />
                Created By
              </div>
              <p className="text-dark-800 font-medium mt-2">{createdByName}</p>
            </div>
          </div>

          <div className="mt-6 rounded-xl bg-dark-200 border border-dark-300 p-4">
            <div className="flex items-center gap-2 text-dark-700 text-sm font-medium">
              <Paperclip className="w-4 h-4" />
              Attachments
            </div>

            {attachments.length > 0 ? (
              <div className="mt-3 space-y-2">
                {attachments.map((attachment) => {
                  const url = `${getUploadsBase()}/uploads/${attachment.filename}`;
                  return (
                    <a
                      key={attachment._id || attachment.filename}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between rounded-lg border border-dark-300 bg-dark-100 px-3 py-2 text-sm text-dark-600 hover:text-primary-500 transition-colors"
                    >
                      <span className="truncate">{attachment.originalName || attachment.filename}</span>
                      <span className="text-xs text-dark-500 ml-3 whitespace-nowrap">
                        {attachment.size ? `${(attachment.size / 1024).toFixed(1)} KB` : ''}
                      </span>
                    </a>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-dark-500 mt-3">No attachments added.</p>
            )}
          </div>

          <div className="mt-6 rounded-xl bg-dark-200 border border-dark-300 p-4">
            <div className="flex items-center gap-2 text-dark-700 text-sm font-medium">
              <MessageSquare className="w-4 h-4" />
              Comments
            </div>

            {commentsLoading ? (
              <div className="flex items-center gap-2 mt-3 text-sm text-dark-500">
                <LoadingSpinner size="sm" />
                Loading comments...
              </div>
            ) : comments.length > 0 ? (
              <div className="mt-3 space-y-3">
                {comments.map((comment) => (
                  <div key={comment._id} className="rounded-lg border border-dark-300 bg-dark-100 p-3">
                    <div className="flex items-center justify-between gap-4 text-xs text-dark-500">
                      <span>{comment.createdBy?.name || 'User'}</span>
                      <span>{new Date(comment.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="text-sm text-dark-700 mt-2 whitespace-pre-wrap">{comment.text}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-dark-500 mt-3">No comments yet.</p>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 flex-shrink-0 border-t border-dark-300 mt-4">
          {canEdit && (
            <button
              type="button"
              onClick={() => onEdit?.(task)}
              className="btn btn-primary"
            >
              <Edit className="w-4 h-4 mr-2" />
              Edit Task
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="btn btn-secondary"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default TaskDetailsModal;
