import React from 'react';
import { CheckCircle, Clock, AlertTriangle, TrendingUp, MessageCircle } from 'lucide-react';

const QuickStats = ({ tasks }) => {
  const stats = {
    total: tasks.length,
    completed: tasks.filter(t => t.status === 'completed').length,
    pending: tasks.filter(t => t.status === 'pending').length,
    comments: tasks.reduce((sum, task) => sum + (task.comments?.length || 0), 0),
    overdue: tasks.filter(t => {
      const dueDateTime = new Date(`${t.dueDate} ${t.dueTime}`);
      return dueDateTime < new Date() && t.status !== 'completed';
    }).length
  };

  const completionRate = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

  const statItems = [
    { label: 'Total Tasks', value: stats.total, icon: TrendingUp, color: 'text-blue-500' },
    { label: 'Completed', value: stats.completed, icon: CheckCircle, color: 'text-green-500' },
    { label: 'Pending', value: stats.pending, icon: Clock, color: 'text-yellow-500' },
    { label: 'Comments', value: stats.comments, icon: MessageCircle, color: 'text-cyan-500' },
    { label: 'Overdue', value: stats.overdue, icon: AlertTriangle, color: 'text-red-500' }
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
      {statItems.map((item, index) => (
        <div key={index} className="card p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-dark-500">{item.label}</p>
              <p className="text-2xl font-bold text-dark-800">{item.value}</p>
            </div>
            <item.icon className={`w-8 h-8 ${item.color}`} />
          </div>
        </div>
      ))}
      <div className="col-span-2 lg:col-span-5 card p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-dark-700">Completion Rate</span>
          <span className="text-sm font-bold text-dark-800">{completionRate}%</span>
        </div>
        <div className="w-full bg-dark-300 rounded-full h-2 mt-2">
          <div 
            className="bg-green-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${completionRate}%` }}
          />
        </div>
      </div>
    </div>
  );
};

export default QuickStats;
