import React, { useEffect, useRef, useState } from 'react';
import { 
  Plus, 
  Calendar, 
  Edit, 
  Trash2,
  CheckSquare,
  AlertTriangle,
  LayoutGrid,
  List,
  MessageCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { taskAPI, userAPI } from '../utils/api';
import { 
  formatDateTime, 
  isOverdue, 
  getPriorityColor, 
  getStatusColor,
  getInitials,
  getAvatarColor
} from '../utils/helpers';
import { exportToCSV } from '../utils/export';
import LoadingSpinner from '../components/LoadingSpinner';
import TaskModal from '../components/TaskModal';
import KanbanBoard from '../components/KanbanBoard';
import QuickActions from '../components/QuickActions';
import ActionDialog from '../components/ActionDialog';
import toast from 'react-hot-toast';
import { useLocation, useNavigate } from 'react-router-dom';

const Tasks = ({
  forcedScope = null,
  pageTitle = 'Tasks',
  pageDescription = 'Manage and track your tasks efficiently'
}) => {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [filteredTasks, setFilteredTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [taskToDelete, setTaskToDelete] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState('list');
  const [quickFilter, setQuickFilter] = useState('');
  const [defaultStatus, setDefaultStatus] = useState('pending');
  const [filters, setFilters] = useState({
    status: '',
    priority: '',
    assignedTo: ''
  });
  const [managerFilterId, setManagerFilterId] = useState('');
  const [highlightTaskId, setHighlightTaskId] = useState('');
  const highlightTimeoutRef = useRef(null);
  const currentTaskScope =
    user?.mode === 'organization'
      ? (forcedScope || 'organization')
      : 'personal';
  const isOrganizationScope = currentTaskScope === 'organization';
  const isManagerOrganizationScope =
    user?.mode === 'organization' &&
    user?.role === 'manager' &&
    isOrganizationScope;

  useEffect(() => {
    loadTasks();
    if (
      isOrganizationScope &&
      user?.mode === 'organization' &&
      ['boss', 'manager'].includes(user?.role)
    ) {
      loadUsers();
    }
  }, [user?.id, user?.mode, user?.role, isOrganizationScope, forcedScope]);

  useEffect(() => {
    filterTasks();
  }, [tasks, searchTerm, quickFilter, filters, managerFilterId, users, currentTaskScope, user?.id, user?.mode, user?.role, isManagerOrganizationScope]);

  useEffect(() => {
    const notificationTaskId = location.state?.notificationTaskId;
    if (!notificationTaskId) return;

    setSearchTerm('');
    setQuickFilter('');
    setManagerFilterId('');
    setFilters({
      status: '',
      priority: '',
      assignedTo: ''
    });
    setViewMode('list');
  }, [location.state]);

  useEffect(() => {
    const notificationTaskId = location.state?.notificationTaskId;
    if (!notificationTaskId || loading) return;

    const targetTask = tasks.find((task) => task._id === notificationTaskId);
    if (!targetTask) return;

    setHighlightTaskId(notificationTaskId);
    const element = document.getElementById(`task-card-${notificationTaskId}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    if (highlightTimeoutRef.current) {
      clearTimeout(highlightTimeoutRef.current);
    }
    highlightTimeoutRef.current = setTimeout(() => {
      setHighlightTaskId('');
    }, 2500);

    navigate(location.pathname, { replace: true, state: {} });
  }, [tasks, loading, location, navigate]);

  useEffect(() => () => {
    if (highlightTimeoutRef.current) {
      clearTimeout(highlightTimeoutRef.current);
    }
  }, []);

  const loadTasks = async () => {
    try {
      setLoading(true);
      const params = user?.mode === 'organization' ? { scope: currentTaskScope } : undefined;
      const response = await taskAPI.getTasks(params);
      setTasks(response.data.tasks);
    } catch (error) {
      console.error('Error loading tasks:', error);
      toast.error('Failed to load tasks');
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = async () => {
    try {
      const response = await userAPI.getOrganizationUsers();
      setUsers(response.data.users);
    } catch (error) {
      console.error('Error loading users:', error);
    }
  };

  const filterTasks = () => {
    let filtered = tasks;
    const getAssignedId = (task) => task.assignedTo?._id || task.assignedTo;

    if (isManagerOrganizationScope) {
      const managerVisibleUserIds = new Set([
        String(user?.id),
        ...users
          .filter((u) => u.role === 'employee' && String(u.managerId) === String(user?.id))
          .map((u) => String(u._id))
      ]);

      filtered = filtered.filter((task) => managerVisibleUserIds.has(String(getAssignedId(task))));
    }

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(task =>
        task.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.description?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Quick filters
    if (quickFilter) {
      const today = new Date();
      const weekStart = new Date(today.setDate(today.getDate() - today.getDay()));
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);

      switch (quickFilter) {
        case 'today':
          filtered = filtered.filter(task => {
            const taskDate = new Date(task.dueDate);
            return taskDate.toDateString() === new Date().toDateString();
          });
          break;
        case 'week':
          filtered = filtered.filter(task => {
            const taskDate = new Date(task.dueDate);
            return taskDate >= weekStart && taskDate <= weekEnd;
          });
          break;
        case 'high':
          filtered = filtered.filter(task => task.priority === 'high');
          break;
        case 'overdue':
          filtered = filtered.filter(task => isOverdue(task.dueDate, task.dueTime, task.status));
          break;
      }
    }

    // Status filter
    if (filters.status) {
      filtered = filtered.filter(task => task.status === filters.status);
    }

    // Priority filter
    if (filters.priority) {
      filtered = filtered.filter(task => task.priority === filters.priority);
    }

    // Manager filter (boss only)
    if (managerFilterId && user?.role === 'boss' && isOrganizationScope) {
      const managerTeamIds = users
        .filter(u => u.role === 'employee' && String(u.managerId) === String(managerFilterId))
        .map(u => String(u._id));
      managerTeamIds.push(String(managerFilterId));
      filtered = filtered.filter(task => managerTeamIds.includes(String(getAssignedId(task))));
    }

    // Assigned to filter
    if (filters.assignedTo) {
      filtered = filtered.filter(task => String(getAssignedId(task)) === String(filters.assignedTo));
    }

    // Sort by due date
    filtered.sort((a, b) => {
      const dateA = new Date(a.dueDate + ' ' + a.dueTime);
      const dateB = new Date(b.dueDate + ' ' + b.dueTime);
      return dateA - dateB;
    });

    // For boss: exclude their own tasks from the team list (shown separately above)
    if (user?.role === 'boss' && isOrganizationScope) {
      filtered = filtered.filter(task => String(getAssignedId(task)) !== String(user?.id));
    }

    setFilteredTasks(filtered);
  };

  const handleTaskCreated = (newTask) => {
    setTasks(prev => [newTask, ...prev]);
    setShowTaskModal(false);
  };

  const handleTaskUpdated = (updatedTask) => {
    setTasks(prev => prev.map(task => 
      task._id === updatedTask._id ? updatedTask : task
    ));
    setEditingTask(null);
  };

  const handleEditTask = (task) => {
    setEditingTask(task);
  };

  const handleDeleteTask = async (taskId) => {
    try {
      await taskAPI.deleteTask(taskId, { scope: currentTaskScope });
      setTasks(prev => prev.filter(task => task._id !== taskId));
      toast.success('Task deleted successfully');
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to delete task';
      toast.error(message);
    } finally {
      setTaskToDelete(null);
    }
  };

  const handleStatusChange = async (taskId, newStatus) => {
    try {
      const response = await taskAPI.updateTask(taskId, { status: newStatus }, { scope: currentTaskScope });
      setTasks(prev => prev.map(task => 
        task._id === taskId ? response.data.task : task
      ));
      toast.success('Task status updated');
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to update task';
      toast.error(message);
    }
  };

  const clearFilters = () => {
    setSearchTerm('');
    setQuickFilter('');
    setManagerFilterId('');
    setFilters({
      status: '',
      priority: '',
      assignedTo: ''
    });
  };

  const handleNewTask = (status = 'pending') => {
    setDefaultStatus(status);
    setShowTaskModal(true);
  };

  const handleExport = () => {
    exportToCSV(filteredTasks, 'tasks-export');
    toast.success('Tasks exported successfully!');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const canManageTask = () => {
    if (!isOrganizationScope) return true;
    if (user?.mode === 'personal') return true;
    if (user?.role === 'boss') return true;
    if (user?.role === 'manager') return true;
    return false;
  };

  const canDeleteTask = () => {
    return canManageTask();
  };

  const canChangeTaskStatus = (task) => {
    const assignedId = task.assignedTo?._id || task.assignedTo;
    if (canManageTask()) return true;
    if (isOrganizationScope && user?.role === 'employee' && String(assignedId) === String(user?.id)) return true;
    return false;
  };

  const managers = users.filter(u => u.role === 'manager');
  const assignees = user?.role === 'boss' && managerFilterId
    ? [
        ...users.filter(u => u.role === 'employee' && String(u.managerId) === String(managerFilterId)),
        ...users.filter(u => String(u._id) === String(managerFilterId))
      ]
    : user?.role === 'boss'
      ? users
      : users.filter(u =>
          String(u._id) === String(user?.id) ||
          (u.role === 'employee' && String(u.managerId) === String(user?.id))
        );

  return (
    <div className="space-y-6 pb-24">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-dark-800">{pageTitle}</h1>
          <p className="text-dark-500 mt-1">
            {pageDescription}
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setViewMode(viewMode === 'list' ? 'kanban' : 'list')}
            className="btn btn-secondary"
            title={`Switch to ${viewMode === 'list' ? 'Kanban' : 'List'} view`}
          >
            {viewMode === 'list' ? <LayoutGrid className="w-4 h-4" /> : <List className="w-4 h-4" />}
          </button>
          {canManageTask() && (
            <button
              onClick={() => handleNewTask()}
              className="btn btn-primary"
            >
              <Plus className="w-4 h-4 mr-2" />
              New Task
            </button>
          )}
        </div>
      </div>

      {/* Boss's own tasks — pinned at top */}
      {user?.role === 'boss' && isOrganizationScope && (() => {
        const myTasks = tasks
          .filter(t => String(t.assignedTo?._id || t.assignedTo) === String(user?.id))
          .sort((a, b) => new Date(a.dueDate + ' ' + (a.dueTime || '')) - new Date(b.dueDate + ' ' + (b.dueTime || '')));
        if (myTasks.length === 0) return null;
        return (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-dark-500 uppercase tracking-wide">My Tasks</h2>
            {myTasks.map((task) => (
              <div
                key={task._id}
                id={`task-card-${task._id}`}
                className={`card p-4 border-l-4 border-primary-500 ${
                  highlightTaskId === task._id ? 'ring-2 ring-primary-500 shadow-lg shadow-primary-500/10' : ''
                } ${
                  isOverdue(task.dueDate, task.dueTime, task.status) ? 'border-red-500/30 bg-red-500/5' : ''
                }`}
              >
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  <div className="md:col-span-4">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-dark-800 truncate">{task.title}</h3>
                      {task.comments?.length > 0 && (
                        <span className="inline-flex items-center text-xs text-dark-500 bg-dark-200 border border-dark-300 px-2 py-0.5 rounded-full">
                          <MessageCircle className="w-3 h-3 mr-1" />{task.comments.length}
                        </span>
                      )}
                      {isOverdue(task.dueDate, task.dueTime, task.status) && <AlertTriangle className="w-4 h-4 text-red-500" />}
                    </div>
                    {task.description && <p className="text-xs text-dark-500 mt-1 truncate">{task.description}</p>}
                  </div>
                  <div className="md:col-span-2 text-xs text-dark-500">
                    <div className="flex items-center"><Calendar className="w-3.5 h-3.5 mr-1" />{formatDateTime(task.dueDate, task.dueTime)}</div>
                  </div>
                  <div className="md:col-span-2 text-xs text-dark-500">
                    <div className="flex items-center">
                      <div className={`w-5 h-5 rounded-full flex items-center justify-center text-white text-[10px] font-medium mr-2 ${getAvatarColor(user.name)}`}>
                        {getInitials(user.name)}
                      </div>
                      <span className="truncate">{user.name} (You)</span>
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    {task.status !== 'completed' ? (
                      <select
                        value={task.status}
                        onChange={(e) => handleStatusChange(task._id, e.target.value)}
                        className="text-xs border border-dark-300 rounded px-2 py-1 bg-dark-100"
                      >
                        <option value="pending">Pending</option>
                        <option value="in-progress">In Progress</option>
                        <option value="completed">Completed</option>
                      </select>
                    ) : (
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${getStatusColor(task.status)}`}>
                        {task.status.replace('-', ' ')}
                      </span>
                    )}
                  </div>
                  <div className="md:col-span-1">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${getPriorityColor(task.priority)}`}>
                      {task.priority}
                    </span>
                  </div>
                  <div className="md:col-span-1 flex items-center justify-start md:justify-end space-x-2">
                    <button onClick={() => handleEditTask(task)} className="p-2 text-dark-500 hover:text-primary-500 hover:bg-primary-500/10 rounded-lg transition-colors" title="Edit task">
                      <Edit className="w-4 h-4" />
                    </button>
                    <button onClick={() => setTaskToDelete(task._id)} className="p-2 text-dark-500 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors" title="Delete task">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        );
      })()}

      {/* Team Tasks — filters + list */}
      {user?.role === 'boss' && isOrganizationScope && (
        <h2 className="text-sm font-semibold text-dark-500 uppercase tracking-wide">Team Tasks</h2>
      )}

      {/* Filters */}
      <div className="card">
        <div className="flex flex-col lg:flex-row gap-4">
          {/* Search */}
          <div className="flex-1">
            <div className="relative">
              <input
                type="text"
                placeholder="Search tasks..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="input"
              />
            </div>
          </div>

          {/* Status Filter */}
          <select
            value={filters.status}
            onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
            className="input lg:w-40 max-h-40 overflow-y-auto"
            size="1"
          >
            <option value="">All Status</option>
            <option value="pending">Pending</option>
            <option value="in-progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>

          {/* Priority Filter */}
          <select
            value={filters.priority}
            onChange={(e) => setFilters(prev => ({ ...prev, priority: e.target.value }))}
            className="input lg:w-40 max-h-40 overflow-y-auto"
            size="1"
          >
            <option value="">All Priority</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>

          {/* Manager Filter (Boss only) */}
          {user?.mode === 'organization' && isOrganizationScope && user?.role === 'boss' && (
            <select
              value={managerFilterId}
              onChange={(e) => {
                setManagerFilterId(e.target.value);
                setFilters(prev => ({ ...prev, assignedTo: '' }));
              }}
              className="input lg:w-48 max-h-40 overflow-y-auto"
              size="1"
            >
              <option value="">All Managers</option>
              {managers.map((manager) => (
                <option key={manager._id} value={manager._id}>
                  {manager.name}
                </option>
              ))}
            </select>
          )}

          {/* Assigned To Filter (Organization mode) */}
          {user?.mode === 'organization' && isOrganizationScope && ['boss', 'manager'].includes(user?.role) && (
            <select
              value={filters.assignedTo}
              onChange={(e) => setFilters(prev => ({ ...prev, assignedTo: e.target.value }))}
              className="input lg:w-48 max-h-40 overflow-y-auto"
              size="1"
            >
              <option value="">All Assignees</option>
              {assignees.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name}
                </option>
              ))}
            </select>
          )}

          {/* Clear Filters */}
          <button
            onClick={clearFilters}
            className="btn btn-secondary lg:w-auto"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Tasks Content */}
      {viewMode === 'kanban' ? (
        <KanbanBoard 
          tasks={filteredTasks}
          onTaskUpdated={handleTaskUpdated}
          onNewTask={handleNewTask}
          user={user}
          onEditTask={handleEditTask}
          onDeleteTask={handleDeleteTask}
          canEditTask={canManageTask}
          canDeleteTask={canDeleteTask}
          canCreateTask={canManageTask()}
          taskScope={currentTaskScope}
          showAssignee={isOrganizationScope}
        />
      ) : (
        <div className="space-y-3">
          <div className="space-y-3">
            {filteredTasks.length === 0 ? (
              <div className="card text-center py-8">
                <CheckSquare className="w-16 h-16 text-dark-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-dark-600 mb-2">No tasks found</h3>
                <p className="text-dark-500">
                  {tasks.length === 0 
                    ? "You don't have any tasks yet. Create your first task to get started!"
                    : "No tasks match your current filters. Try adjusting your search criteria."
                  }
                </p>
              </div>
            ) : (
              <>
                <div className="hidden md:grid grid-cols-12 gap-4 text-xs text-dark-500 px-4">
                  <div className="col-span-4">Task</div>
                  <div className="col-span-2">Due</div>
                  <div className="col-span-2">Assignee</div>
                  <div className="col-span-2">Status</div>
                  <div className="col-span-1">Priority</div>
                  <div className="col-span-1 text-right">Actions</div>
                </div>

                {filteredTasks.map((task) => (
                  <div
                    key={task._id}
                    id={`task-card-${task._id}`}
                    className={`card hover:shadow-md transition-shadow p-4 ${
                      highlightTaskId === task._id
                        ? 'ring-2 ring-primary-500 shadow-lg shadow-primary-500/10'
                        : ''
                    } ${
                      isOverdue(task.dueDate, task.dueTime, task.status) 
                        ? 'border-red-500/30 bg-red-500/5' 
                        : ''
                    }`}
                  >
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                      <div className="md:col-span-4">
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-semibold text-dark-800 truncate">
                            {task.title}
                          </h3>
                          {task.comments?.length > 0 && (
                            <span className="inline-flex items-center text-xs text-dark-500 bg-dark-200 border border-dark-300 px-2 py-0.5 rounded-full">
                              <MessageCircle className="w-3 h-3 mr-1" />
                              {task.comments.length}
                            </span>
                          )}
                          {isOverdue(task.dueDate, task.dueTime, task.status) && (
                            <AlertTriangle className="w-4 h-4 text-red-500" />
                          )}
                        </div>
                        {task.description && (
                          <p className="text-xs text-dark-500 mt-1 truncate">{task.description}</p>
                        )}
                      </div>

                      <div className="md:col-span-2 text-xs text-dark-500">
                        <div className="flex items-center">
                          <Calendar className="w-3.5 h-3.5 mr-1" />
                          {formatDateTime(task.dueDate, task.dueTime)}
                        </div>
                      </div>

                      <div className="md:col-span-2 text-xs text-dark-500">
                        {isOrganizationScope && task.assignedTo ? (
                          <div className="flex items-center">
                            <div className={`w-5 h-5 rounded-full flex items-center justify-center text-white text-[10px] font-medium mr-2 ${getAvatarColor(task.assignedTo.name)}`}>
                              {getInitials(task.assignedTo.name)}
                            </div>
                            <span className="truncate">{task.assignedTo.name}</span>
                          </div>
                        ) : (
                          <span>-</span>
                        )}
                      </div>

                      <div className="md:col-span-2">
                        {task.status !== 'completed' && canChangeTaskStatus(task) ? (
                          <select
                            value={task.status}
                            onChange={(e) => handleStatusChange(task._id, e.target.value)}
                            className="text-xs border border-dark-300 rounded px-2 py-1 bg-dark-100"
                          >
                            <option value="pending">Pending</option>
                            <option value="in-progress">In Progress</option>
                            <option value="completed">Completed</option>
                          </select>
                        ) : (
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${getStatusColor(task.status)}`}>
                            {task.status.replace('-', ' ')}
                          </span>
                        )}
                      </div>

                      <div className="md:col-span-1">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${getPriorityColor(task.priority)}`}>
                          {task.priority}
                        </span>
                      </div>

                      <div className="md:col-span-1 flex items-center justify-start md:justify-end space-x-2">
                        {canManageTask() && (
                          <button
                            onClick={() => handleEditTask(task)}
                            className="p-2 text-dark-500 hover:text-primary-500 hover:bg-primary-500/10 rounded-lg transition-colors"
                            title="Edit task"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                        )}

                        {canDeleteTask(task) && (
                          <button
                            onClick={() => setTaskToDelete(task._id)}
                            className="p-2 text-dark-500 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors"
                            title="Delete task"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}

      {/* Quick Actions Toolbar */}
      <QuickActions
        onNewTask={() => setShowTaskModal(true)}
        onToggleView={() => setViewMode(viewMode === 'list' ? 'kanban' : 'list')}
        viewMode={viewMode}
        onExport={handleExport}
        onQuickFilter={setQuickFilter}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        canCreateTask={canManageTask()}
      />

      {/* Task Modals */}
      {showTaskModal && (
        <TaskModal
          onClose={() => {
            setShowTaskModal(false);
            setDefaultStatus('pending');
          }}
          onTaskCreated={handleTaskCreated}
          defaultStatus={defaultStatus}
          taskScope={currentTaskScope}
        />
      )}

      {editingTask && (
        <TaskModal
          task={editingTask}
          onClose={() => setEditingTask(null)}
          onTaskUpdated={handleTaskUpdated}
          taskScope={editingTask?.organizationId ? 'organization' : 'personal'}
        />
      )}

      <ActionDialog
        open={!!taskToDelete}
        title="Delete Task"
        message="Are you sure you want to delete this task?"
        confirmLabel="Delete"
        confirmVariant="danger"
        onCancel={() => setTaskToDelete(null)}
        onConfirm={() => handleDeleteTask(taskToDelete)}
      />
    </div>
  );
};

export default Tasks;
