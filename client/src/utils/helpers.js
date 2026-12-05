import { format, isToday, isTomorrow, isYesterday, isPast, parseISO } from 'date-fns';

// Date formatting utilities
export const formatDate = (date) => {
  if (!date) return '';
  
  const dateObj = typeof date === 'string' ? parseISO(date) : date;
  
  if (isToday(dateObj)) return 'Today';
  if (isTomorrow(dateObj)) return 'Tomorrow';
  if (isYesterday(dateObj)) return 'Yesterday';
  
  return format(dateObj, 'MMM dd, yyyy');
};

export const formatDateTime = (date, time) => {
  if (!date) return '';
  
  const dateObj = typeof date === 'string' ? parseISO(date) : date;
  const dateStr = formatDate(dateObj);
  
  return time ? `${dateStr} at ${time}` : dateStr;
};

export const isOverdue = (date, time, status) => {
  if (status === 'completed') return false;
  
  const dueDate = typeof date === 'string' ? parseISO(date) : date;
  
  if (time) {
    const [hours, minutes] = time.split(':').map(Number);
    dueDate.setHours(hours, minutes, 0, 0);
  }
  
  return isPast(dueDate);
};

// Priority colors
export const getPriorityColor = (priority) => {
  switch (priority) {
    case 'high':
      return 'text-red-500 bg-red-500/10 border-red-500/20';
    case 'medium':
      return 'text-yellow-500 bg-yellow-500/10 border-yellow-500/20';
    case 'low':
      return 'text-green-500 bg-green-500/10 border-green-500/20';
    default:
      return 'text-dark-500 bg-dark-500/10 border-dark-500/20';
  }
};

// Status colors
export const getStatusColor = (status) => {
  switch (status) {
    case 'completed':
      return 'text-green-500 bg-green-500/10 border-green-500/20';
    case 'in-progress':
      return 'text-blue-500 bg-blue-500/10 border-blue-500/20';
    case 'pending':
      return 'text-orange-500 bg-orange-500/10 border-orange-500/20';
    default:
      return 'text-dark-500 bg-dark-500/10 border-dark-500/20';
  }
};

// Capitalize first letter
export const capitalize = (str) => {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
};

// Format role for display
export const formatRole = (role) => {
  switch (role) {
    case 'boss':
      return 'Boss';
    case 'admin':
      return 'Admin';
    case 'manager':
      return 'Manager';
    case 'employee':
      return 'Employee';
    case 'personal':
      return 'Personal User';
    default:
      return capitalize(role);
  }
};

// Generate initials from name
export const getInitials = (name) => {
  if (!name) return 'U';
  return name
    .split(' ')
    .map(word => word.charAt(0))
    .join('')
    .toUpperCase()
    .slice(0, 2);
};

// Validate email
export const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// Validate mobile number
export const isValidMobile = (mobile) => {
  const mobileRegex = /^(\+\d{1,4})?\d{10}$/;
  return mobileRegex.test(mobile);
};

// Generate random color for avatars
export const getAvatarColor = (name) => {
  const colors = [
    'bg-red-500',
    'bg-blue-500',
    'bg-green-500',
    'bg-yellow-500',
    'bg-purple-500',
    'bg-pink-500',
    'bg-indigo-500',
    'bg-teal-500'
  ];
  
  if (!name) return colors[0];
  
  const index = name.charCodeAt(0) % colors.length;
  return colors[index];
};

export const getUserAvatarUrl = (avatar) => {
  if (!avatar) return '';
  if (avatar.startsWith('data:')) return avatar;
  if (/^https?:\/\//i.test(avatar)) return avatar;
  return avatar.startsWith('/') ? avatar : `/${avatar}`;
};

// Debounce function
export const debounce = (func, wait) => {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
};

// Local storage helpers
export const storage = {
  get: (key, defaultValue = null) => {
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : defaultValue;
    } catch {
      return defaultValue;
    }
  },
  
  set: (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error('Error saving to localStorage:', error);
    }
  },
  
  remove: (key) => {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      console.error('Error removing from localStorage:', error);
    }
  }
};
