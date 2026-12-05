import React, { useState, useEffect } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import { 
  TrendingUp, 
  Users, 
  CheckSquare, 
  AlertTriangle,
  Target
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { analyticsAPI, userAPI } from '../utils/api';
import LoadingSpinner from '../components/LoadingSpinner';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

const Analytics = () => {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState(null);
  const [personalAnalytics, setPersonalAnalytics] = useState(null);
  const [teamAnalytics, setTeamAnalytics] = useState(null);
  const [activeView, setActiveView] = useState('personal');
  const [managerFilterId, setManagerFilterId] = useState('');
  const [memberFilterId, setMemberFilterId] = useState('');
  const [managers, setManagers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAnalytics();
  }, []);

  useEffect(() => {
    if (user?.mode === 'organization' && user?.role === 'boss') {
      loadManagers();
    }
    if (user?.mode === 'organization' && ['boss', 'manager'].includes(user?.role)) {
      loadEmployees();
    }
  }, [user?.id, user?.role, user?.mode]);

  useEffect(() => {
    if (user?.mode === 'organization' && ['boss', 'manager'].includes(user?.role)) {
      loadTeamAnalytics(managerFilterId, memberFilterId);
    }
  }, [managerFilterId, memberFilterId]);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      if (user?.mode === 'organization' && ['boss', 'manager'].includes(user?.role)) {
        const [personalResponse, teamResponse] = await Promise.all([
          analyticsAPI.getPersonalAnalytics(),
          analyticsAPI.getOrganizationAnalytics()
        ]);
        setPersonalAnalytics(personalResponse.data.analytics);
        setTeamAnalytics(teamResponse.data.analytics);
      } else {
        const endpoint = user?.mode === 'personal' || user?.role === 'employee'
          ? analyticsAPI.getPersonalAnalytics 
          : analyticsAPI.getOrganizationAnalytics;
        
        const response = await endpoint();
        setAnalytics(response.data.analytics);
      }
    } catch (error) {
      console.error('Error loading analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadManagers = async () => {
    try {
      const response = await userAPI.getOrganizationUsers();
      const managerList = (response.data.users || []).filter(u => u.role === 'manager');
      setManagers(managerList);
    } catch (error) {
      console.error('Error loading managers:', error);
    }
  };

  const loadEmployees = async () => {
    try {
      const response = await userAPI.getOrganizationUsers();
      const employeeList = (response.data.users || []).filter(u => u.role === 'employee');
      setEmployees(employeeList);
    } catch (error) {
      console.error('Error loading employees:', error);
    }
  };

  const loadTeamAnalytics = async (managerId, memberId) => {
    try {
      const params = {};
      if (managerId) params.managerId = managerId;
      if (memberId) params.memberId = memberId;
      const response = await analyticsAPI.getOrganizationAnalytics(
        Object.keys(params).length ? params : undefined
      );
      setTeamAnalytics(response.data.analytics);
    } catch (error) {
      console.error('Error loading team analytics:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!analytics && !personalAnalytics && !teamAnalytics) {
    return (
      <div className="text-center py-12">
        <AlertTriangle className="w-16 h-16 text-red-400 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-dark-600 mb-2">Failed to load analytics</h3>
        <p className="text-dark-500">Please try refreshing the page.</p>
      </div>
    );
  }

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: '#e2e8f0',
        },
      },
    },
    scales: {
      x: {
        ticks: {
          color: '#94a3b8',
        },
        grid: {
          color: '#334155',
        },
      },
      y: {
        ticks: {
          color: '#94a3b8',
        },
        grid: {
          color: '#334155',
        },
      },
    },
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          color: '#e2e8f0',
          padding: 20,
        },
      },
    },
  };

  const renderPersonalAnalytics = (data) => {
    const weeklyTrendData = {
      labels: data.weeklyTrend?.map(item => item.week) || [],
      datasets: [
        {
          label: 'Completed Tasks',
          data: data.weeklyTrend?.map(item => item.completed) || [],
          backgroundColor: '#3b82f6',
          borderColor: '#3b82f6',
          borderWidth: 2,
          fill: false,
        },
      ],
    };

    const statusData = {
      labels: data.tasksByStatus?.map(item => 
        item._id.charAt(0).toUpperCase() + item._id.slice(1).replace('-', ' ')
      ) || [],
      datasets: [
        {
          data: data.tasksByStatus?.map(item => item.count) || [],
          backgroundColor: [
            '#f59e0b',
            '#3b82f6',
            '#10b981',
          ],
          borderWidth: 0,
        },
      ],
    };

    return (
      <>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-dark-500">Total Tasks</p>
                <p className="text-2xl font-bold text-dark-800 mt-1">
                  {data.totalTasks}
                </p>
              </div>
              <div className="w-12 h-12 bg-blue-500/10 rounded-lg flex items-center justify-center">
                <CheckSquare className="w-6 h-6 text-blue-500" />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-dark-500">Completed This Week</p>
                <p className="text-2xl font-bold text-green-500 mt-1">
                  {data.completedThisWeek}
                </p>
              </div>
              <div className="w-12 h-12 bg-green-500/10 rounded-lg flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-green-500" />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-dark-500">Overdue Tasks</p>
                <p className="text-2xl font-bold text-red-500 mt-1">
                  {data.overdueTasks}
                </p>
              </div>
              <div className="w-12 h-12 bg-red-500/10 rounded-lg flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-red-500" />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-dark-500">Completion Rate</p>
                <p className="text-2xl font-bold text-primary-500 mt-1">
                  {data.totalTasks > 0 
                    ? Math.round((data.totalTasks - data.overdueTasks) / data.totalTasks * 100)
                    : 0
                  }%
                </p>
              </div>
              <div className="w-12 h-12 bg-primary-500/10 rounded-lg flex items-center justify-center">
                <Target className="w-6 h-6 text-primary-500" />
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card">
            <h3 className="text-lg font-semibold text-dark-800 mb-4">
              Weekly Completion Trend
            </h3>
            <div className="h-64">
              <Line data={weeklyTrendData} options={chartOptions} />
            </div>
          </div>

          <div className="card">
            <h3 className="text-lg font-semibold text-dark-800 mb-4">
              Task Status Distribution
            </h3>
            <div className="h-64">
              <Doughnut data={statusData} options={doughnutOptions} />
            </div>
          </div>
        </div>
      </>
    );
  };

  const renderTeamAnalytics = (data) => {
    const userPerformanceData = {
      labels: data.userPerformance?.map(user => user.name) || [],
      datasets: [
        {
          label: 'Total Tasks',
          data: data.userPerformance?.map(user => user.total) || [],
          backgroundColor: '#64748b',
        },
        {
          label: 'Completed Tasks',
          data: data.userPerformance?.map(user => user.completed) || [],
          backgroundColor: '#10b981',
        },
        {
          label: 'Overdue Tasks',
          data: data.userPerformance?.map(user => user.overdue) || [],
          backgroundColor: '#ef4444',
        },
      ],
    };

    const priorityData = {
      labels: data.tasksByPriority?.map(item => 
        item._id.charAt(0).toUpperCase() + item._id.slice(1)
      ) || [],
      datasets: [
        {
          data: data.tasksByPriority?.map(item => item.count) || [],
          backgroundColor: [
            '#10b981',
            '#f59e0b',
            '#ef4444',
          ],
          borderWidth: 0,
        },
      ],
    };

    return (
      <>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-dark-500">Team Members</p>
                <p className="text-2xl font-bold text-dark-800 mt-1">
                  {data.totalUsers}
                </p>
              </div>
              <div className="w-12 h-12 bg-blue-500/10 rounded-lg flex items-center justify-center">
                <Users className="w-6 h-6 text-blue-500" />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-dark-500">Total Tasks</p>
                <p className="text-2xl font-bold text-primary-500 mt-1">
                  {data.totalTasks}
                </p>
              </div>
              <div className="w-12 h-12 bg-primary-500/10 rounded-lg flex items-center justify-center">
                <CheckSquare className="w-6 h-6 text-primary-500" />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-dark-500">Completed Tasks</p>
                <p className="text-2xl font-bold text-green-500 mt-1">
                  {data.completedTasks}
                </p>
              </div>
              <div className="w-12 h-12 bg-green-500/10 rounded-lg flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-green-500" />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-dark-500">Completion Rate</p>
                <p className="text-2xl font-bold text-accent-500 mt-1">
                  {data.completionRate}%
                </p>
              </div>
              <div className="w-12 h-12 bg-accent-500/10 rounded-lg flex items-center justify-center">
                <Target className="w-6 h-6 text-accent-500" />
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card">
            <h3 className="text-lg font-semibold text-dark-800 mb-4">
              Team Performance
            </h3>
            <div className="h-80">
              <Bar data={userPerformanceData} options={chartOptions} />
            </div>
          </div>

          <div className="card">
            <h3 className="text-lg font-semibold text-dark-800 mb-4">
              Task Priority Distribution
            </h3>
            <div className="h-80">
              <Doughnut data={priorityData} options={doughnutOptions} />
            </div>
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-dark-800 mb-4">
            Detailed User Performance
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-dark-300">
                  <th className="text-left py-3 px-4 font-medium text-dark-700">User</th>
                  <th className="text-left py-3 px-4 font-medium text-dark-700">Total Tasks</th>
                  <th className="text-left py-3 px-4 font-medium text-dark-700">Completed</th>
                  <th className="text-left py-3 px-4 font-medium text-dark-700">Overdue</th>
                  <th className="text-left py-3 px-4 font-medium text-dark-700">Completion Rate</th>
                </tr>
              </thead>
              <tbody>
                {data.userPerformance?.map((userItem, index) => (
                  <tr key={index} className="border-b border-dark-200">
                    <td className="py-3 px-4 text-dark-800">{userItem.name}</td>
                    <td className="py-3 px-4 text-dark-600">{userItem.total}</td>
                    <td className="py-3 px-4 text-green-500">{userItem.completed}</td>
                    <td className="py-3 px-4 text-red-500">{userItem.overdue}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center">
                        <div className="w-16 bg-dark-300 rounded-full h-2 mr-2">
                          <div 
                            className="bg-primary-500 h-2 rounded-full" 
                            style={{ width: `${userItem.completionRate}%` }}
                          ></div>
                        </div>
                        <span className="text-sm text-dark-600">
                          {Math.round(userItem.completionRate)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-dark-800 mb-4">
            Manager Performance
          </h3>
          {data.managerPerformance?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-dark-300">
                    <th className="text-left py-3 px-4 font-medium text-dark-700">Manager</th>
                    <th className="text-left py-3 px-4 font-medium text-dark-700">Total Tasks</th>
                    <th className="text-left py-3 px-4 font-medium text-dark-700">Completed</th>
                    <th className="text-left py-3 px-4 font-medium text-dark-700">Overdue</th>
                    <th className="text-left py-3 px-4 font-medium text-dark-700">Completion Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {data.managerPerformance.map((managerItem, index) => (
                    <tr key={index} className="border-b border-dark-200">
                      <td className="py-3 px-4 text-dark-800">{managerItem.name}</td>
                      <td className="py-3 px-4 text-dark-600">{managerItem.total}</td>
                      <td className="py-3 px-4 text-green-500">{managerItem.completed}</td>
                      <td className="py-3 px-4 text-red-500">{managerItem.overdue}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center">
                          <div className="w-16 bg-dark-300 rounded-full h-2 mr-2">
                            <div 
                              className="bg-primary-500 h-2 rounded-full" 
                              style={{ width: `${managerItem.completionRate}%` }}
                            ></div>
                          </div>
                          <span className="text-sm text-dark-600">
                            {Math.round(managerItem.completionRate)}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-dark-500">No manager performance data yet.</p>
          )}
        </div>
      </>
    );
  };

  if (user?.mode === 'personal' || user?.role === 'employee') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-dark-800">Personal Analytics</h1>
          <p className="text-dark-500 mt-1">
            Track your productivity and task completion trends
          </p>
        </div>

        {renderPersonalAnalytics(analytics)}
      </div>
    );
  }

  if (user?.mode === 'organization' && ['boss', 'manager'].includes(user?.role)) {
    const activeAnalytics = activeView === 'personal' ? personalAnalytics : teamAnalytics;
    const filteredEmployees = user?.role === 'manager'
      ? employees.filter(e => String(e.managerId) === String(user?.id))
      : managerFilterId
        ? employees.filter(e => String(e.managerId) === String(managerFilterId))
        : employees;
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-dark-800">Analytics Overview</h1>
          <p className="text-dark-500 mt-1">
            Switch between your personal analytics and team performance
          </p>
        </div>

        <div className="flex space-x-2 bg-dark-200 p-1 rounded-lg w-fit">
          <button
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
              activeView === 'personal'
                ? 'bg-dark-100 text-dark-800 shadow-sm'
                : 'text-dark-500 hover:text-dark-700'
            }`}
            onClick={() => setActiveView('personal')}
          >
            Personal
          </button>
          <button
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
              activeView === 'team'
                ? 'bg-dark-100 text-dark-800 shadow-sm'
                : 'text-dark-500 hover:text-dark-700'
            }`}
            onClick={() => setActiveView('team')}
          >
            Team
          </button>
        </div>

        {activeView === 'team' && user?.role === 'boss' && (
          <div className="flex items-center space-x-3">
            <label className="text-sm text-dark-500">Filter by Manager</label>
            <select
              className="input w-56"
              value={managerFilterId}
              onChange={(e) => {
                setManagerFilterId(e.target.value);
                setMemberFilterId('');
              }}
            >
              <option value="">All Managers</option>
              {managers.map((manager) => (
                <option key={manager._id} value={manager._id}>
                  {manager.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {activeView === 'team' && (
          <div className="flex items-center space-x-3">
            <label className="text-sm text-dark-500">
              {user?.role === 'manager' ? 'Filter by Member' : 'Filter by Member'}
            </label>
            <select
              className="input w-56"
              value={memberFilterId}
              onChange={(e) => setMemberFilterId(e.target.value)}
            >
              <option value="">All Members</option>
              {filteredEmployees.map((member) => (
                <option key={member._id} value={member._id}>
                  {member.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {activeView === 'personal' ? renderPersonalAnalytics(activeAnalytics) : renderTeamAnalytics(activeAnalytics)}
      </div>
    );
  }

  return null;
};

export default Analytics;
