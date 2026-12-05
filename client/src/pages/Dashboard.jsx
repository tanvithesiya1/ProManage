import React, { useState, useEffect } from 'react';
import {
  CheckSquare,
  Clock,
  AlertTriangle,
  TrendingUp,
  Users,
  Plus,
  Calendar,
  Target,
  FileText
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { useAuth } from '../context/AuthContext';
import { taskAPI, analyticsAPI, userAPI } from '../utils/api';
import { formatDate, isOverdue, getPriorityColor, getStatusColor } from '../utils/helpers';
import LoadingSpinner from '../components/LoadingSpinner';
import TaskModal from '../components/TaskModal';
import TaskDetailsModal from '../components/TaskDetailsModal';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

const Dashboard = () => {
  const { user } = useAuth();
  const isManager = user?.mode === 'organization' && user?.role === 'manager';
  const organizationLabel = isManager ? 'Team' : 'Organization';
  const [tasks, setTasks] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [orgUsers, setOrgUsers] = useState([]);
  const [teamFilterUserId, setTeamFilterUserId] = useState('');
  const [teamFilterManagerId, setTeamFilterManagerId] = useState('');
  const [selectedTask, setSelectedTask] = useState(null);
  const [selectedUserPanel, setSelectedUserPanel] = useState('today');
  const [selectedOrgPanel, setSelectedOrgPanel] = useState('orgToday');
  const [expandedOrgPanels, setExpandedOrgPanels] = useState({});
  const [teamTasksExpanded, setTeamTasksExpanded] = useState(false);
  const [todayTasksExpanded, setTodayTasksExpanded] = useState(false);
  const [overdueSummaryExpanded, setOverdueSummaryExpanded] = useState(false);
  const currentTaskScope = user?.mode === 'organization' ? 'organization' : 'personal';
  const isOrganizationScope = currentTaskScope === 'organization';

  useEffect(() => {
    loadDashboardData();
  }, [user?.id, user?.mode, user?.role, currentTaskScope]);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const analyticsRequest = user?.mode === 'organization' && ['boss', 'manager'].includes(user?.role)
        ? analyticsAPI.getOrganizationAnalytics()
        : analyticsAPI.getPersonalAnalytics();
      const orgUsersRequest = user?.mode === 'organization' && ['boss', 'manager'].includes(user?.role)
        ? userAPI.getOrganizationUsers()
        : Promise.resolve({ data: { users: [] } });

      const [tasksResult, analyticsResult, usersResult] = await Promise.allSettled([
        taskAPI.getTasks(user?.mode === 'organization' ? { scope: currentTaskScope } : undefined),
        analyticsRequest,
        orgUsersRequest
      ]);

      if (tasksResult.status === 'fulfilled') {
        setTasks(tasksResult.value.data.tasks || []);
      } else {
        console.error('Error loading dashboard tasks:', tasksResult.reason);
        setTasks([]);
      }

      if (analyticsResult.status === 'fulfilled') {
        setAnalytics(analyticsResult.value.data.analytics || null);
      } else {
        console.error('Error loading dashboard analytics:', analyticsResult.reason);
        setAnalytics(null);
      }

      if (usersResult.status === 'fulfilled') {
        setOrgUsers(usersResult.value.data.users || []);
      } else {
        console.error('Error loading dashboard users:', usersResult.reason);
        setOrgUsers([]);
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTaskCreated = (newTask) => {
    setTasks((prev) => [newTask, ...prev]);
    setShowTaskModal(false);
    loadDashboardData();
  };

  const handleTaskUpdated = (updatedTask) => {
    setTasks((prev) => prev.map((task) => (
      task._id === updatedTask._id ? updatedTask : task
    )));
    setSelectedTask(updatedTask);
    setEditingTask(null);
    loadDashboardData();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const getAssignedId = (task) => {
    if (!task) return null;
    const assigned = task.assignedTo;
    if (!assigned) return null;
    return typeof assigned === 'string' ? assigned : assigned._id;
  };

  const todayTasks = tasks.filter((task) => {
    const today = new Date().toDateString();
    const taskDate = new Date(task.dueDate).toDateString();
    return taskDate === today && task.status !== 'completed';
  });

  const overdueTasks = tasks.filter((task) =>
    isOverdue(task.dueDate, task.dueTime, task.status)
  );

  const recentTasks = tasks
    .filter((task) => task.status !== 'completed')
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .slice(0, 5);

  const myTasks = tasks.filter((task) => String(getAssignedId(task)) === String(user?.id));
  const focusTasks = user?.mode === 'organization' ? myTasks : tasks;
  const focusTodayTasks = focusTasks.filter((task) => {
    const today = new Date().toDateString();
    const taskDate = new Date(task.dueDate).toDateString();
    return taskDate === today && task.status !== 'completed';
  });
  const focusOverdueTasks = focusTasks.filter((task) =>
    isOverdue(task.dueDate, task.dueTime, task.status)
  );
  const focusCompletedTasks = focusTasks.filter((task) => task.status === 'completed');
  const focusTodoTasks = focusTasks.filter((task) => task.status !== 'completed');

  const teamUserIds = user?.mode === 'organization' && user?.role === 'manager'
    ? orgUsers
      .filter((u) => u.role === 'employee' && String(u.managerId) === String(user?.id))
      .map((u) => String(u._id))
    : orgUsers.filter((u) => u.role !== 'boss').map((u) => String(u._id));

  const managerScopedUsers = user?.role === 'boss' && teamFilterManagerId
    ? orgUsers.filter((u) => String(u.managerId) === String(teamFilterManagerId))
    : orgUsers.filter((u) => u.role !== 'boss');

  const teamUserIdsWithManagerFilter = user?.role === 'boss' && teamFilterManagerId
    ? managerScopedUsers.map((u) => String(u._id))
    : teamUserIds;

  const teamTasks = user?.mode === 'organization'
    ? tasks.filter((task) => teamUserIdsWithManagerFilter.includes(String(getAssignedId(task))))
    : [];

  const teamActiveTasks = teamTasks.filter((task) => task.status !== 'completed');
  const filteredTeamTasks = teamFilterUserId
    ? teamActiveTasks.filter((task) => String(getAssignedId(task)) === String(teamFilterUserId))
    : teamActiveTasks;
  const organizationTodayTasks = tasks.filter((task) => {
    const today = new Date().toDateString();
    const taskDate = new Date(task.dueDate).toDateString();
    return taskDate === today && task.status !== 'completed';
  });
  const organizationOverdueTasks = tasks.filter((task) =>
    isOverdue(task.dueDate, task.dueTime, task.status)
  );
  const organizationCompletedTasks = tasks.filter((task) => task.status === 'completed');
  const organizationTotalTasks = tasks;

  const selectedUserPanelTasks = {
    today: focusTodayTasks,
    overdue: focusOverdueTasks,
    completed: focusCompletedTasks,
    todo: focusTodoTasks
  };

  const selectedOrgPanelTasks = {
    orgToday: organizationTodayTasks,
    orgOverdue: organizationOverdueTasks,
    orgCompleted: organizationCompletedTasks,
    orgTotal: organizationTotalTasks
  };

  const selectedUserPanelTitle = {
    today: "Today's Tasks",
    overdue: 'Overdue Tasks',
    completed: 'Completed Tasks',
    todo: 'Tasks To Do'
  };

  const selectedOrgPanelTitle = {
    orgToday: `${organizationLabel} Today's Tasks`,
    orgOverdue: `${organizationLabel} Overdue Tasks`,
    orgCompleted: `${organizationLabel} Completed Tasks`,
    orgTotal: `All ${organizationLabel} Tasks`
  };
  const overdueAlertTitle = user?.mode === 'organization' && ['boss', 'manager'].includes(user?.role)
    ? `Your organization has ${overdueTasks.length} overdue task${overdueTasks.length > 1 ? 's' : ''}`
    : `You have ${overdueTasks.length} overdue task${overdueTasks.length > 1 ? 's' : ''}`;

  const handleSelectTask = (task) => {
    setSelectedTask(task);
  };

  const handleEditTask = (task) => {
    setSelectedTask(null);
    setEditingTask(task);
  };

  const handleSelectUserPanel = (panelKey) => {
    setSelectedUserPanel(panelKey);
  };

  const handleSelectOrgPanel = (panelKey) => {
    setSelectedOrgPanel(panelKey);
  };

  const handleViewMore = (panelType, panelKey) => {
    if (panelType === 'org') {
      setSelectedOrgPanel(panelKey);
      setExpandedOrgPanels((current) => ({ ...current, [panelKey]: true }));
      return;
    }

    if (panelKey === 'today') {
      setSelectedUserPanel(panelKey);
      setTodayTasksExpanded(true);
      return;
    }

    setSelectedUserPanel(panelKey);
  };

  const canManageTask = () => {
    if (!isOrganizationScope) return true;
    if (user?.mode === 'personal') return true;
    if (user?.role === 'boss') return true;
    if (user?.role === 'manager') return true;
    return false;
  };

  const teamProgressData = {
    labels: (analytics?.userPerformance || []).map((member) => member.name),
    datasets: [
      {
        label: 'Completion %',
        data: (analytics?.userPerformance || []).map((member) => Math.round(member.completionRate || 0)),
        backgroundColor: '#3b82f6'
      }
    ]
  };

  const teamProgressOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false }
    },
    scales: {
      x: {
        ticks: { color: '#94a3b8' },
        grid: { color: '#334155' }
      },
      y: {
        ticks: { color: '#94a3b8' },
        grid: { color: '#334155' },
        max: 100
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-dark-800">
            Welcome back, {user?.name}!
          </h1>
          <p className="text-dark-500 mt-1">
            Here&apos;s what&apos;s happening with your tasks today.
          </p>
        </div>
        {canManageTask() && (
          <button
            onClick={() => setShowTaskModal(true)}
            className="btn btn-primary"
          >
            <Plus className="w-4 h-4 mr-2" />
            New Task
          </button>
        )}
      </div>

      <div>
        <h2 className="text-lg font-semibold text-dark-800">Your Overview</h2>
        <p className="text-sm text-dark-500 mt-1">Your personal task summary.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <button
          type="button"
          className={`card text-left transition-all ${selectedUserPanel === 'today' ? 'ring-2 ring-primary-500' : 'hover:border-primary-500/40'}`}
          onClick={() => handleSelectUserPanel('today')}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-dark-500">Today&apos;s Tasks</p>
              <p className="text-2xl font-bold text-dark-800 mt-1">
                {focusTodayTasks.length}
              </p>
            </div>
            <div className="w-12 h-12 bg-blue-500/10 rounded-lg flex items-center justify-center">
              <Calendar className="w-6 h-6 text-blue-500" />
            </div>
          </div>
        </button>

        <button
          type="button"
          className={`card text-left transition-all ${selectedUserPanel === 'overdue' ? 'ring-2 ring-primary-500' : 'hover:border-primary-500/40'}`}
          onClick={() => handleSelectUserPanel('overdue')}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-dark-500">Overdue</p>
              <p className="text-2xl font-bold text-red-500 mt-1">
                {focusOverdueTasks.length}
              </p>
            </div>
            <div className="w-12 h-12 bg-red-500/10 rounded-lg flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-red-500" />
            </div>
          </div>
        </button>

        <button
          type="button"
          className={`card text-left transition-all ${selectedUserPanel === 'completed' ? 'ring-2 ring-primary-500' : 'hover:border-primary-500/40'}`}
          onClick={() => handleSelectUserPanel('completed')}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-dark-500">Completed</p>
              <p className="text-2xl font-bold text-green-500 mt-1">
                {focusCompletedTasks.length}
              </p>
            </div>
            <div className="w-12 h-12 bg-green-500/10 rounded-lg flex items-center justify-center">
              <CheckSquare className="w-6 h-6 text-green-500" />
            </div>
          </div>
        </button>

        <button
          type="button"
          className={`card text-left transition-all ${selectedUserPanel === 'todo' ? 'ring-2 ring-primary-500' : 'hover:border-primary-500/40'}`}
          onClick={() => handleSelectUserPanel('todo')}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-dark-500">To Do</p>
              <p className="text-2xl font-bold text-primary-500 mt-1">
                {focusTodoTasks.length}
              </p>
            </div>
            <div className="w-12 h-12 bg-primary-500/10 rounded-lg flex items-center justify-center">
              <Target className="w-6 h-6 text-primary-500" />
            </div>
          </div>
        </button>
      </div>

      <div>
        <h2 className="text-lg font-semibold text-dark-800">Your Tasks</h2>
        <p className="text-sm text-dark-500 mt-1">Your task list based on the selected summary.</p>
      </div>

      <div className="grid grid-cols-1 gap-6">
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-dark-800">{selectedUserPanelTitle[selectedUserPanel]}</h2>
              <p className="text-xs text-dark-500 mt-1">Click any task below to view its full details.</p>
            </div>
            <FileText className="w-5 h-5 text-dark-500" />
          </div>

          {selectedUserPanelTasks[selectedUserPanel]?.length ? (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {selectedUserPanelTasks[selectedUserPanel].map((task) => (
                <button
                  key={task._id}
                  type="button"
                  onClick={() => handleSelectTask(task)}
                  className={`w-full rounded-lg border p-3 text-left transition-colors ${
                    selectedTask?._id === task._id
                      ? 'border-primary-500 bg-primary-500/10'
                      : 'border-dark-300 bg-dark-200 hover:border-primary-500/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-medium text-dark-800 truncate">{task.title}</h3>
                      <p className="text-sm text-dark-500 mt-1">
                        {formatDate(task.dueDate)} at {task.dueTime}
                      </p>
                    </div>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getPriorityColor(task.priority)}`}>
                      {task.priority}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-dark-300 bg-dark-200/60 p-6 text-center">
              <p className="text-dark-500">No tasks available in this section.</p>
            </div>
          )}
        </div>
      </div>

      {user?.mode === 'organization' && ['boss', 'manager'].includes(user?.role) && (
        <div className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold text-dark-800">{organizationLabel} Overview</h2>
            <p className="text-sm text-dark-500 mt-1">
              {isManager ? 'Quick summary for your team.' : 'Quick summary for the whole organization.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <button
              type="button"
              className={`card text-left transition-all ${selectedOrgPanel === 'orgToday' ? 'ring-2 ring-cyan-500' : 'hover:border-cyan-500/40'}`}
              onClick={() => handleSelectOrgPanel('orgToday')}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-dark-500">{isManager ? 'Team Today' : 'Org Today'}</p>
                  <p className="text-2xl font-bold text-dark-800 mt-1">
                    {organizationTodayTasks.length}
                  </p>
                </div>
                <div className="w-12 h-12 bg-cyan-500/10 rounded-lg flex items-center justify-center">
                  <Calendar className="w-6 h-6 text-cyan-400" />
                </div>
              </div>
            </button>

            <button
              type="button"
              className={`card text-left transition-all ${selectedOrgPanel === 'orgOverdue' ? 'ring-2 ring-rose-500' : 'hover:border-rose-500/40'}`}
              onClick={() => handleSelectOrgPanel('orgOverdue')}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-dark-500">{isManager ? 'Team Overdue' : 'Org Overdue'}</p>
                  <p className="text-2xl font-bold text-rose-400 mt-1">
                    {organizationOverdueTasks.length}
                  </p>
                </div>
                <div className="w-12 h-12 bg-rose-500/10 rounded-lg flex items-center justify-center">
                  <AlertTriangle className="w-6 h-6 text-rose-400" />
                </div>
              </div>
            </button>

            <button
              type="button"
              className={`card text-left transition-all ${selectedOrgPanel === 'orgCompleted' ? 'ring-2 ring-emerald-500' : 'hover:border-emerald-500/40'}`}
              onClick={() => handleSelectOrgPanel('orgCompleted')}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-dark-500">{isManager ? 'Team Completed' : 'Org Completed'}</p>
                  <p className="text-2xl font-bold text-emerald-400 mt-1">
                    {organizationCompletedTasks.length}
                  </p>
                </div>
                <div className="w-12 h-12 bg-emerald-500/10 rounded-lg flex items-center justify-center">
                  <CheckSquare className="w-6 h-6 text-emerald-400" />
                </div>
              </div>
            </button>

            <button
              type="button"
              className={`card text-left transition-all ${selectedOrgPanel === 'orgTotal' ? 'ring-2 ring-amber-500' : 'hover:border-amber-500/40'}`}
              onClick={() => handleSelectOrgPanel('orgTotal')}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-dark-500">{isManager ? 'Team Total' : 'Org Total'}</p>
                  <p className="text-2xl font-bold text-amber-400 mt-1">
                    {organizationTotalTasks.length}
                  </p>
                </div>
                <div className="w-12 h-12 bg-amber-500/10 rounded-lg flex items-center justify-center">
                  <Users className="w-6 h-6 text-amber-400" />
                </div>
              </div>
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {user?.mode === 'organization' && ['boss', 'manager'].includes(user?.role) ? (
          <>
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-lg font-semibold text-dark-800">{selectedOrgPanelTitle[selectedOrgPanel]}</h2>
                  <p className="text-xs text-dark-500 mt-1">
                    {isManager ? 'Team task list for the selected overview card.' : 'Organization task list for the selected overview card.'}
                  </p>
                </div>
                <Users className="w-5 h-5 text-dark-500" />
              </div>

              {selectedOrgPanelTasks[selectedOrgPanel]?.length ? (
                <div className="space-y-3">
                  {(expandedOrgPanels[selectedOrgPanel]
                    ? selectedOrgPanelTasks[selectedOrgPanel]
                    : selectedOrgPanelTasks[selectedOrgPanel].slice(0, 4)
                  ).map((task) => (
                    <button
                      key={task._id}
                      type="button"
                      onClick={() => handleSelectTask(task)}
                      className={`w-full rounded-lg border p-3 text-left transition-colors ${
                        selectedTask?._id === task._id
                          ? 'border-primary-500 bg-primary-500/10'
                          : 'border-dark-300 bg-dark-200 hover:border-primary-500/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <h3 className="font-medium text-dark-800 truncate">{task.title}</h3>
                          <p className="text-sm text-dark-500 mt-1">
                            {formatDate(task.dueDate)} at {task.dueTime}
                          </p>
                        </div>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getPriorityColor(task.priority)}`}>
                          {task.priority}
                        </span>
                      </div>
                    </button>
                  ))}
                  {selectedOrgPanelTasks[selectedOrgPanel].length > 4 && !expandedOrgPanels[selectedOrgPanel] && (
                    <button
                      type="button"
                      onClick={() => handleViewMore('org', selectedOrgPanel)}
                      className="w-full text-sm text-primary-500 text-center pt-2 hover:text-primary-400 transition-colors"
                    >
                      +{selectedOrgPanelTasks[selectedOrgPanel].length - 4} more tasks
                    </button>
                  )}
                  {selectedOrgPanelTasks[selectedOrgPanel].length > 4 && expandedOrgPanels[selectedOrgPanel] && (
                    <button
                      type="button"
                      onClick={() => setExpandedOrgPanels((current) => ({ ...current, [selectedOrgPanel]: false }))}
                      className="w-full text-sm text-dark-500 text-center pt-2 hover:text-dark-400 transition-colors"
                    >
                      Show less
                    </button>
                  )}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-dark-300 bg-dark-200/60 p-6 text-center">
                  <p className="text-dark-500">
                    {isManager ? 'No team tasks available in this section.' : 'No organization tasks available in this section.'}
                  </p>
                </div>
              )}
            </div>

            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-lg font-semibold text-dark-800">Team Tasks</h2>
                  <p className="text-xs text-dark-500 mt-1">Track tasks across your team</p>
                </div>
                <div className="flex items-center space-x-2">
                  {user?.role === 'boss' && (
                    <select
                      className="input text-xs"
                      value={teamFilterManagerId}
                      onChange={(e) => {
                        setTeamFilterManagerId(e.target.value);
                        setTeamFilterUserId('');
                      }}
                    >
                      <option value="">All Managers</option>
                      {orgUsers
                        .filter((u) => u.role === 'manager')
                        .map((manager) => (
                          <option key={manager._id} value={manager._id}>
                            {manager.name}
                          </option>
                        ))}
                    </select>
                  )}
                  <select
                    className="input text-xs"
                    value={teamFilterUserId}
                    onChange={(e) => setTeamFilterUserId(e.target.value)}
                  >
                    <option value="">All Members</option>
                    {managerScopedUsers
                      .filter((u) => (user?.role === 'manager'
                        ? u.role === 'employee' && String(u.managerId) === String(user?.id)
                        : u.role !== 'boss'))
                      .map((member) => (
                        <option key={member._id} value={member._id}>
                          {member.name}
                        </option>
                      ))}
                  </select>
                  <TrendingUp className="w-5 h-5 text-dark-500" />
                </div>
              </div>

              {filteredTeamTasks.length === 0 ? (
                <div className="text-center py-8">
                  <Calendar className="w-12 h-12 text-dark-400 mx-auto mb-3" />
                  <p className="text-dark-500">No team tasks yet</p>
                  <p className="text-sm text-dark-400 mt-1">Your team is all clear.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {(teamTasksExpanded ? filteredTeamTasks : filteredTeamTasks.slice(0, 4)).map((task) => (
                    <button
                      key={task._id}
                      type="button"
                      onClick={() => handleSelectTask(task)}
                      className={`flex w-full items-center justify-between rounded-lg p-3 text-left transition-colors ${
                        selectedTask?._id === task._id
                          ? 'bg-primary-500/10 border border-primary-500'
                          : 'bg-dark-200 border border-transparent hover:border-primary-500/40'
                      }`}
                    >
                      <div className="flex-1">
                        <h3 className="font-medium text-dark-800 truncate">{task.title}</h3>
                        <p className="text-sm text-dark-500 mt-1">
                          {formatDate(task.dueDate)} at {task.dueTime}
                        </p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getPriorityColor(task.priority)}`}>
                          {task.priority}
                        </span>
                      </div>
                    </button>
                  ))}
                  {filteredTeamTasks.length > 4 && !teamTasksExpanded && (
                    <button
                      type="button"
                      onClick={() => setTeamTasksExpanded(true)}
                      className="w-full text-sm text-primary-500 text-center pt-2 hover:text-primary-400 transition-colors"
                    >
                      +{filteredTeamTasks.length - 4} more tasks
                    </button>
                  )}
                  {filteredTeamTasks.length > 4 && teamTasksExpanded && (
                    <button
                      type="button"
                      onClick={() => setTeamTasksExpanded(false)}
                      className="w-full text-sm text-dark-500 text-center pt-2 hover:text-dark-400 transition-colors"
                    >
                      Show less
                    </button>
                  )}
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-dark-800">Today&apos;s Tasks</h2>
                <Clock className="w-5 h-5 text-dark-500" />
              </div>

              {todayTasks.length === 0 ? (
                <div className="text-center py-8">
                  <CheckSquare className="w-12 h-12 text-dark-400 mx-auto mb-3" />
                  <p className="text-dark-500">No tasks for today</p>
                  <p className="text-sm text-dark-400 mt-1">Great job staying on top of things!</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {(todayTasksExpanded ? todayTasks : todayTasks.slice(0, 3)).map((task) => (
                    <button
                      key={task._id}
                      type="button"
                      onClick={() => handleSelectTask(task)}
                      className={`flex w-full items-center justify-between rounded-lg p-3 text-left transition-colors ${
                        selectedTask?._id === task._id
                          ? 'bg-primary-500/10 border border-primary-500'
                          : 'bg-dark-200 border border-transparent hover:border-primary-500/40'
                      }`}
                    >
                      <div className="flex-1">
                        <h3 className="font-medium text-dark-800 truncate">{task.title}</h3>
                        <p className="text-sm text-dark-500 mt-1">Due at {task.dueTime}</p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getPriorityColor(task.priority)}`}>
                          {task.priority}
                        </span>
                      </div>
                    </button>
                  ))}
                  {todayTasks.length > 3 && !todayTasksExpanded && (
                    <button
                      type="button"
                      onClick={() => handleViewMore('user', 'today')}
                      className="w-full text-sm text-primary-500 text-center pt-2 hover:text-primary-400 transition-colors"
                    >
                      +{todayTasks.length - 3} more tasks
                    </button>
                  )}
                  {todayTasks.length > 3 && todayTasksExpanded && (
                    <button
                      type="button"
                      onClick={() => setTodayTasksExpanded(false)}
                      className="w-full text-sm text-dark-500 text-center pt-2 hover:text-dark-400 transition-colors"
                    >
                      Show less
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-dark-800">Upcoming Tasks</h2>
                <TrendingUp className="w-5 h-5 text-dark-500" />
              </div>

              {recentTasks.length === 0 ? (
                <div className="text-center py-8">
                  <Calendar className="w-12 h-12 text-dark-400 mx-auto mb-3" />
                  <p className="text-dark-500">No upcoming tasks</p>
                  <p className="text-sm text-dark-400 mt-1">Time to plan your next moves!</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {recentTasks.map((task) => (
                    <button
                      key={task._id}
                      type="button"
                      onClick={() => handleSelectTask(task)}
                      className={`flex w-full items-center justify-between rounded-lg p-3 text-left transition-colors ${
                        selectedTask?._id === task._id
                          ? 'bg-primary-500/10 border border-primary-500'
                          : 'bg-dark-200 border border-transparent hover:border-primary-500/40'
                      }`}
                    >
                      <div className="flex-1">
                        <h3 className="font-medium text-dark-800 truncate">{task.title}</h3>
                        <p className="text-sm text-dark-500 mt-1">
                          {formatDate(task.dueDate)} at {task.dueTime}
                        </p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getStatusColor(task.status)}`}>
                          {task.status.replace('-', ' ')}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {user?.mode === 'organization' && ['boss', 'manager'].includes(user?.role) && (
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-dark-800">Team Progress Snapshot</h2>
              <p className="text-xs text-dark-500 mt-1">Completion rate by member</p>
            </div>
            <Users className="w-5 h-5 text-dark-500" />
          </div>

          {analytics?.userPerformance?.length ? (
            <div className="h-72">
              <Bar data={teamProgressData} options={teamProgressOptions} />
            </div>
          ) : (
            <p className="text-sm text-dark-500">No team performance data yet.</p>
          )}
        </div>
      )}

      {overdueTasks.length > 0 && (
        <div className="card bg-red-500/5 border-red-500/20">
          <div className="flex items-start space-x-3">
            <AlertTriangle className="w-6 h-6 text-red-500 mt-0.5" />
            <div className="flex-1">
              <h3 className="font-medium text-red-400 mb-2">
                {overdueAlertTitle}
              </h3>
              <div className="space-y-2">
                {(overdueSummaryExpanded ? overdueTasks : overdueTasks.slice(0, 2)).map((task) => (
                  <button
                    key={task._id}
                    type="button"
                    onClick={() => {
                      handleSelectUserPanel('overdue');
                      handleSelectTask(task);
                    }}
                    className="block text-left text-sm text-red-300 hover:text-red-200 transition-colors"
                  >
                    <span className="font-medium">{task.title}</span> - Due {formatDate(task.dueDate)} at {task.dueTime}
                  </button>
                ))}
                {overdueTasks.length > 2 && !overdueSummaryExpanded && (
                  <button
                    type="button"
                    onClick={() => setOverdueSummaryExpanded(true)}
                    className="block text-left text-sm text-red-400 hover:text-red-300 transition-colors"
                  >
                    +{overdueTasks.length - 2} more overdue tasks
                  </button>
                )}
                {overdueTasks.length > 2 && overdueSummaryExpanded && (
                  <button
                    type="button"
                    onClick={() => setOverdueSummaryExpanded(false)}
                    className="block text-left text-sm text-red-400 hover:text-red-300 transition-colors"
                  >
                    Show less
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showTaskModal && (
        <TaskModal
          onClose={() => setShowTaskModal(false)}
          onTaskCreated={handleTaskCreated}
          taskScope={currentTaskScope}
        />
      )}

      {editingTask && (
        <TaskModal
          task={editingTask}
          onClose={() => setEditingTask(null)}
          onTaskUpdated={handleTaskUpdated}
          taskScope={currentTaskScope}
        />
      )}

      {selectedTask && (
        <TaskDetailsModal
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onEdit={handleEditTask}
          canEdit={canManageTask()}
          taskScope={currentTaskScope}
          currentUser={user}
        />
      )}
    </div>
  );
};

export default Dashboard;
