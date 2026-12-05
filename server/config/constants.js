module.exports = {
  PASSWORD_MIN_LENGTH: 8,
  PASSWORD_REGEX: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/,
  PASSWORD_ERROR_MESSAGE: 'Password must be at least 8 characters with uppercase, lowercase, number, and special character',

  OTP_LENGTH: 6,
  OTP_EXPIRY_MINUTES: 5,
  OTP_MAX_ATTEMPTS: 3,

  AUTH_RATE_LIMIT_WINDOW_MS: 15 * 60 * 1000,
  AUTH_RATE_LIMIT_MAX: 5,
  OTP_RATE_LIMIT_WINDOW_MS: 15 * 60 * 1000,
  OTP_RATE_LIMIT_MAX: 3,
  API_RATE_LIMIT_WINDOW_MS: 15 * 60 * 1000,
  API_RATE_LIMIT_MAX: 100,

  MAX_LOGIN_ATTEMPTS: 5,
  ACCOUNT_LOCK_DURATION_MINUTES: 30,

  JSON_BODY_LIMIT: '5mb',
  URL_ENCODED_LIMIT: '5mb',

  TASK_TITLE_MAX_LENGTH: 100,
  TASK_DESCRIPTION_MAX_LENGTH: 500,
  COMMENT_MAX_LENGTH: 300,

  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,

  ROLES: {
    PERSONAL: 'personal',
    BOSS: 'boss',
    MANAGER: 'manager',
    EMPLOYEE: 'employee',
    ADMIN: 'admin'
  },

  TASK_STATUS: {
    PENDING: 'pending',
    IN_PROGRESS: 'in-progress',
    COMPLETED: 'completed'
  },

  TASK_PRIORITY: {
    LOW: 'low',
    MEDIUM: 'medium',
    HIGH: 'high'
  },

  LATE_LEAVE_PENALTY: 100,
  WORKING_DAYS_PER_MONTH: 30
};
