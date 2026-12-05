import React, { Suspense, useEffect, useRef, useState } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  CheckSquare, 
  BarChart3, 
  Wallet,
  CalendarDays,
  User, 
  Users, 
  LogOut, 
  Menu, 
  X,
  Bell,
  MessageSquare,
  ClipboardList,
  CheckCircle2,
  UserCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { taskAPI } from '../utils/api';
import { getInitials, getAvatarColor, getUserAvatarUrl, storage } from '../utils/helpers';
import LoadingSpinner from './LoadingSpinner';

const Layout = () => {
  const notificationVersion = 'v2';
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationTasks, setNotificationTasks] = useState([]);
  const [readNotificationIds, setReadNotificationIds] = useState([]);
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const notificationRef = useRef(null);
  const isManager = user?.mode === 'organization' && user?.role === 'manager';

  useEffect(() => {
    document.body.classList.add('compact');
    return () => document.body.classList.remove('compact');
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target)) {
        setNotificationsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const loadNotificationTasks = async () => {
      if (user?.mode !== 'organization') {
        setNotificationTasks([]);
        return;
      }

      try {
        const response = await taskAPI.getTasks({ scope: 'organization' });
        setNotificationTasks(response.data.tasks || []);
      } catch (error) {
        console.error('Error loading notification activity:', error);
      }
    };

    loadNotificationTasks();
  }, [user?.id, user?.mode, user?.role, location.pathname]);

  useEffect(() => {
    if (!user?.id) {
      setReadNotificationIds([]);
      return;
    }

    const readKey = `notifications_read_${notificationVersion}_${user.id}`;
    setReadNotificationIds(storage.get(readKey, []));
  }, [notificationVersion, user?.id]);

  const navigation = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Analytics', href: '/analytics', icon: BarChart3 },
    { name: 'Profile', href: '/profile', icon: User },
  ];

  if (user?.mode === 'organization') {
    navigation.splice(1, 0, { name: isManager ? 'Team Tasks' : 'Organization Tasks', href: '/tasks', icon: CheckSquare });
    navigation.splice(2, 0, { name: 'Personal Tasks', href: '/personal-tasks', icon: CheckSquare });
    navigation.splice(4, 0, { name: 'Leave', href: '/leave', icon: CalendarDays });
    navigation.splice(-1, 0, { name: 'Salary', href: '/salary', icon: Wallet });
  } else {
    navigation.splice(1, 0, { name: 'Tasks', href: '/tasks', icon: CheckSquare });
  }

  // Add Employees pages for organization users with appropriate roles
  if (user?.mode === 'organization' && ['boss', 'manager'].includes(user?.role)) {
    navigation.splice(-1, 0, { name: 'Employees', href: '/employees', icon: Users });
    navigation.splice(-1, 0, { name: 'Attendance', href: '/attendance', icon: UserCheck });
  }
  if (user?.mode === 'organization' && user?.role === 'boss') {
    navigation.splice(-1, 0, { name: 'Unassigned Employees', href: '/unassigned-employees', icon: Users });
  }
  if (user?.role === 'admin') {
    const salaryIndex = navigation.findIndex((item) => item.href === '/salary');
    if (salaryIndex >= 0) {
      navigation.splice(salaryIndex, 1);
    }
    navigation.splice(-1, 0, { name: 'Organizations', href: '/admin-organizations', icon: Users });
    navigation.splice(-1, 0, { name: 'Personal Users', href: '/admin-personal-users', icon: Users });
  }

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const markNotificationsAsRead = (ids) => {
    if (!user?.id || !ids.length) return;

    const key = `notifications_read_${notificationVersion}_${user.id}`;
    setReadNotificationIds((currentIds) => {
      const next = Array.from(new Set([...currentIds, ...ids]));
      storage.set(key, next);
      return next;
    });
  };

  const handleNotificationClick = (notification) => {
    markNotificationsAsRead([notification.id]);
    setNotificationsOpen(false);
    navigate('/tasks', {
      state: {
        notificationTaskId: notification.taskId
      }
    });
  };

  const handleOpenNotifications = () => setNotificationsOpen((prev) => !prev);

  const isActive = (href) => location.pathname === href;

  const getAssignedId = (task) => {
    const assigned = task.assignedTo;
    if (!assigned) return null;
    return typeof assigned === 'string' ? assigned : assigned._id;
  };

  const formatActivityTime = (value) => {
    if (!value) return 'Just now';

    const date = new Date(value);
    const diffMs = Date.now() - date.getTime();
    const diffMinutes = Math.max(Math.floor(diffMs / (1000 * 60)), 0);

    if (diffMinutes < 1) return 'Just now';
    if (diffMinutes < 60) return `${diffMinutes} min ago`;

    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours} hr${diffHours > 1 ? 's' : ''} ago`;

    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;

    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const allNotifications = user?.mode !== 'organization'
    ? []
    : notificationTasks
      .flatMap((task) => {
        const createdById = typeof task.createdBy === 'string' ? task.createdBy : task.createdBy?._id;
        const assignedId = getAssignedId(task);
        const assignedName = task.assignedTo?.name || 'a team member';
        const creatorName = task.createdBy?.name || 'Someone';
        const isAssignedToMe = String(assignedId) === String(user?.id);
        const isCreatedByMe = String(createdById) === String(user?.id);

        // Only generate notifications for tasks relevant to me
        const isRelevant = isAssignedToMe || isCreatedByMe;
        if (!isRelevant) return [];

        const taskEvents = [];

        // Someone assigned a task to me (I didn't create it myself)
        if (isAssignedToMe && !isCreatedByMe) {
          taskEvents.push({
            id: `task-assigned-${task._id}`,
            taskId: task._id,
            timestamp: task.createdAt,
            icon: ClipboardList,
            iconClass: 'text-blue-400 bg-blue-500/10',
            title: 'New task assigned to you',
            description: `"${task.title}" assigned by ${creatorName}`
          });
        }

        // Task was completed
        if (task.status === 'completed' && task.completedAt) {
          // If I created it and someone else completed it → notify me
          // If it was assigned to me → notify me
          const completedByOther = isCreatedByMe && !isAssignedToMe;
          const completedMine = isAssignedToMe;
          if (completedByOther || completedMine) {
            taskEvents.push({
              id: `task-completed-${task._id}`,
              taskId: task._id,
              timestamp: task.completedAt,
              icon: CheckCircle2,
              iconClass: 'text-green-400 bg-green-500/10',
              title: completedByOther
                ? `${assignedName} completed a task`
                : 'Your task was marked complete',
              description: `"${task.title}"`
            });
          }
        }

        // Comments on tasks relevant to me
        if (Array.isArray(task.comments)) {
          task.comments.forEach((comment, index) => {
            const commentAuthorId = typeof comment.createdBy === 'string' ? comment.createdBy : comment.createdBy?._id;
            const isMyComment = String(commentAuthorId) === String(user?.id);
            // Skip my own comments
            if (isMyComment) return;

            const authorName = comment.createdBy?.name || 'Someone';
            const text = comment.text?.trim() || 'A new comment was added';
            const snippet = text.length > 60 ? `${text.slice(0, 60)}...` : text;

            taskEvents.push({
              id: `comment-${task._id}-${comment._id || index}`,
              taskId: task._id,
              timestamp: comment.createdAt,
              icon: MessageSquare,
              iconClass: 'text-cyan-400 bg-cyan-500/10',
              title: `${authorName} commented on a task`,
              description: `"${task.title}": ${snippet}`
            });
          });
        }

        return taskEvents;
      })
      .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));

  // When panel opens, mark all current notifications as read so the badge
  // stays in sync even if some older items are outside the visible list.
  useEffect(() => {
    if (!notificationsOpen || !user?.id) return;
    const unreadIds = allNotifications
      .map((item) => item.id)
      .filter((id) => !readNotificationIds.includes(id));
    if (unreadIds.length > 0) markNotificationsAsRead(unreadIds);
  }, [allNotifications, notificationsOpen, readNotificationIds, user?.id]);

  const unreadNotifications = allNotifications.filter(
    (item) => !readNotificationIds.includes(item.id)
  );
  const visibleNotifications = allNotifications.slice(0, 8);
  const userAvatarUrl = getUserAvatarUrl(user?.avatar);

  return (
    <div className="flex h-screen bg-dark-200">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black bg-opacity-50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div className={`
        fixed inset-y-0 left-0 z-50 w-64 bg-dark-100 border-r border-dark-300 transform transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-0
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex h-16 items-center justify-between border-b-2 border-dark-300 px-4 shadow-[0_1px_0_rgba(148,163,184,0.06)]">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-primary-500 rounded-lg flex items-center justify-center">
                <CheckSquare className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-dark-800">ProManage</span>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1 rounded-md hover:bg-dark-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* User info */}
          <div className="p-4 border-b border-dark-300">
            <div className="flex items-center space-x-3">
              {userAvatarUrl ? (
                <img
                  src={userAvatarUrl}
                  alt={user?.name || 'Profile'}
                  className="w-10 h-10 rounded-full object-cover border border-dark-300"
                />
              ) : (
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-medium ${getAvatarColor(user?.name)}`}>
                  {getInitials(user?.name)}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-dark-800 truncate">
                  {user?.name}
                </p>
                <p className="text-xs text-dark-500 truncate">
                  {user?.role === 'admin' ? 'Admin' :
                   user?.role === 'boss' ? 'Boss' : 
                   user?.role === 'manager' ? 'Manager' :
                   user?.role === 'employee' ? 'Employee' : 'Personal User'}
                </p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto px-3 py-4 flex flex-col">
            <div className="space-y-1">
              {navigation.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.name}
                    to={item.href}
                    className={`
                      flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors
                      ${isActive(item.href)
                        ? 'bg-primary-500 text-white'
                        : 'text-dark-600 hover:bg-dark-200 hover:text-dark-800'
                      }
                    `}
                    onClick={() => setSidebarOpen(false)}
                  >
                    <Icon className="w-5 h-5 mr-3" />
                    {item.name}
                  </Link>
                );
              })}
            </div>

            <div className="mt-auto pt-4">
              <div className="border-t border-dark-300 pt-4">
                <button
                  onClick={handleLogout}
                  className="flex items-center w-full px-3 py-2 text-sm font-medium text-red-400 rounded-lg hover:bg-red-500/10 hover:text-red-300 transition-colors"
                >
                  <LogOut className="w-5 h-5 mr-3" />
                  Logout
                </button>
              </div>
            </div>
          </nav>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="h-16 shrink-0 border-b-2 border-dark-300 bg-dark-100 px-4 shadow-[0_1px_0_rgba(148,163,184,0.06)]">
          <div className="flex h-full items-center justify-between">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-md hover:bg-dark-200"
            >
              <Menu className="w-5 h-5" />
            </button>
            
            <div className="flex items-center space-x-4 ml-auto">
              <div className="text-base font-medium text-dark-600">
                {user?.mode === 'organization' && user?.organizationId && (
                  <span>Organization Mode</span>
                )}
                {user?.mode === 'personal' && (
                  <span>Personal Mode</span>
                )}
              </div>

              {user?.mode === 'organization' && (
                <div className="relative" ref={notificationRef}>
                  <button
                    type="button"
                    onClick={() => handleOpenNotifications()}
                    className="relative flex h-10 w-10 items-center justify-center rounded-lg bg-dark-200 text-dark-700 transition-colors hover:bg-dark-300 hover:text-dark-800"
                    aria-label="Open notifications"
                  >
                    <Bell className="w-5 h-5" />
                    {unreadNotifications.length > 0 && (
                      <span className="absolute -right-1 -top-1 min-w-[18px] h-[18px] rounded-full bg-red-500 px-1 text-[10px] font-semibold leading-[18px] text-white text-center">
                        {unreadNotifications.length > 9 ? '9+' : unreadNotifications.length}
                      </span>
                    )}
                  </button>

                  {notificationsOpen && (
                    <div className="absolute right-0 top-12 z-50 w-[360px] max-w-[calc(100vw-2rem)] rounded-2xl border border-dark-300 bg-dark-100 shadow-2xl shadow-black/30">
                      <div className="flex items-center justify-between border-b border-dark-300 px-4 py-3">
                        <div>
                          <h3 className="text-sm font-semibold text-dark-800">Notifications</h3>
                          <p className="text-xs text-dark-500 mt-1">Recent account and team activity</p>
                        </div>
                        <Bell className="w-4 h-4 text-dark-500" />
                      </div>

                      <div className="max-h-[420px] overflow-y-auto p-3 space-y-3">
                        {visibleNotifications.length > 0 ? (
                          visibleNotifications.map((item) => {
                            const Icon = item.icon;
                            const isUnread = !readNotificationIds.includes(item.id);

                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => handleNotificationClick(item)}
                                className={`flex w-full items-start gap-3 rounded-xl p-3 text-left transition-colors hover:bg-dark-300 ${
                                  isUnread ? 'bg-dark-200 ring-1 ring-primary-500/30' : 'bg-dark-200/70'
                                }`}
                              >
                                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${item.iconClass}`}>
                                  <Icon className="w-4 h-4" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-2">
                                      <p className="text-sm font-medium text-dark-800">{item.title}</p>
                                      {isUnread && <span className="w-2 h-2 rounded-full bg-primary-500" />}
                                    </div>
                                    <span className="text-xs text-dark-500 whitespace-nowrap">
                                      {formatActivityTime(item.timestamp)}
                                    </span>
                                  </div>
                                  <p className="mt-1 text-sm text-dark-500 break-words">
                                    {item.description}
                                  </p>
                                </div>
                              </button>
                            );
                          })
                        ) : (
                          <div className="rounded-xl border border-dashed border-dark-300 bg-dark-200/60 p-4">
                            <p className="text-sm text-dark-500">
                              No new notifications yet. Task assignments, comments, and updates will show here.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-auto p-4">
          <Suspense fallback={
            <div className="flex items-center justify-center h-64">
              <LoadingSpinner size="lg" />
            </div>
          }>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
};

export default Layout;
