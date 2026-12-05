import React, { useState } from 'react';
import { Plus, Edit, Trash2, Paperclip, MessageCircle } from 'lucide-react';
import { taskAPI } from '../utils/api';
import { getPriorityColor, getInitials, getAvatarColor, formatDate } from '../utils/helpers';
import toast from 'react-hot-toast';

const KanbanBoard = ({ tasks, onTaskUpdated, onNewTask, user, onEditTask, onDeleteTask, canEditTask, canDeleteTask, canCreateTask = true, taskScope = 'personal', showAssignee = true }) => {
  const [draggedTask, setDraggedTask] = useState(null);

  const columns = [
    {
      id: 'pending',
      title: 'To Do',
      color: 'border-dark-300 bg-dark-100/90',
      badge: 'bg-dark-300 text-dark-800'
    },
    {
      id: 'in-progress',
      title: 'In Progress',
      color: 'border-dark-300 bg-dark-100/90',
      badge: 'bg-dark-300 text-dark-800'
    },
    {
      id: 'completed',
      title: 'Done',
      color: 'border-dark-300 bg-dark-100/90',
      badge: 'bg-dark-300 text-dark-800'
    }
  ];

  const getTasksByStatus = (status) => {
    return tasks.filter(task => task.status === status);
  };

  const handleDragStart = (e, task) => {
    setDraggedTask(task);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = async (e, newStatus) => {
    e.preventDefault();
    if (!draggedTask || draggedTask.status === newStatus) return;

    try {
      const response = await taskAPI.updateTask(
        draggedTask._id,
        { status: newStatus },
        { scope: taskScope }
      );
      onTaskUpdated(response.data.task);
      toast.success(`Task moved to ${newStatus.replace('-', ' ')}`);
    } catch (error) {
      toast.error('Failed to update task');
    } finally {
      setDraggedTask(null);
    }
  };

  const TaskCard = ({ task }) => (
    <div
      draggable
      onDragStart={(e) => handleDragStart(e, task)}
      className="mb-3 cursor-move rounded-xl border border-dark-300 bg-dark-100 p-3 shadow-sm transition-all duration-200 group hover:-translate-y-0.5 hover:border-primary-500/30 hover:shadow-lg hover:shadow-black/10"
    >
      <div className="flex items-start justify-between mb-2">
        <h4 className="flex-1 text-sm font-medium text-dark-800">{task.title}</h4>
        <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {canEditTask(task) && (
            <button
              onClick={() => onEditTask(task)}
              className="rounded p-1 text-dark-500 hover:bg-primary-500/10 hover:text-primary-500"
              title="Edit task"
            >
              <Edit className="w-3 h-3" />
            </button>
          )}
          {canDeleteTask(task) && (
            <button
              onClick={() => onDeleteTask(task._id)}
              className="rounded p-1 text-dark-500 hover:bg-red-500/10 hover:text-red-500"
              title="Delete task"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
      {task.description && (
        <p className="mb-2 line-clamp-2 text-xs text-dark-500">{task.description}</p>
      )}
      <div className="mb-2 flex items-center gap-3 text-xs text-dark-500">
        {task.attachments && task.attachments.length > 0 && (
          <div className="flex items-center">
            <Paperclip className="w-3 h-3 mr-1" />
            {task.attachments.length} file{task.attachments.length > 1 ? 's' : ''}
          </div>
        )}
        {task.comments?.length > 0 && (
          <div className="flex items-center">
            <MessageCircle className="w-3 h-3 mr-1" />
            {task.comments.length}
          </div>
        )}
      </div>
      <div className="flex items-center justify-between">
        <span className={`rounded border px-2 py-1 text-xs ${getPriorityColor(task.priority)}`}>
          {task.priority}
        </span>
        {showAssignee && user?.mode === 'organization' && (
          <div className={`w-5 h-5 rounded-full flex items-center justify-center text-white text-xs ${getAvatarColor(task.assignedTo.name)}`}>
            {getInitials(task.assignedTo.name)}
          </div>
        )}
      </div>
      <div className="mt-2 text-xs text-dark-500">
        Due: {formatDate(task.dueDate)}
      </div>
    </div>
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {columns.map(column => (
        <div
          key={column.id}
          className={`min-h-96 rounded-2xl border p-4 ${column.color}`}
          onDragOver={handleDragOver}
          onDrop={(e) => handleDrop(e, column.id)}
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-dark-800">{column.title}</h3>
            <span className={`rounded-full px-2 py-1 text-xs font-medium ${column.badge}`}>
              {getTasksByStatus(column.id).length}
            </span>
          </div>
          <div className="space-y-3">
            {getTasksByStatus(column.id).map(task => (
              <TaskCard key={task._id} task={task} />
            ))}
          </div>
          {canCreateTask && (
            <button
              onClick={() => onNewTask(column.id)}
              className="mt-3 w-full rounded-xl border-2 border-dashed border-dark-400/70 p-2 text-dark-500 transition-colors hover:border-primary-500/50 hover:bg-primary-500/5 hover:text-primary-500"
            >
              <Plus className="w-4 h-4 mx-auto" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
};

export default KanbanBoard;
