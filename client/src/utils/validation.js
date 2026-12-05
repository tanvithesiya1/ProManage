export const emailPattern = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;

// Client-side validation utilities

export const validators = {
  email: {
    required: 'Email is required',
    pattern: {
      value: emailPattern,
      message: 'Please enter a valid email address'
    }
  },
  
  password: {
    required: 'Password is required',
    minLength: {
      value: 8,
      message: 'Password must be at least 8 characters'
    },
    pattern: {
      value: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      message: 'Password must contain uppercase, lowercase, and number'
    }
  },
  
  name: {
    required: 'Name is required',
    minLength: {
      value: 2,
      message: 'Name must be at least 2 characters'
    },
    maxLength: {
      value: 50,
      message: 'Name must not exceed 50 characters'
    }
  },
  
  mobile: {
    required: 'Mobile number is required',
    pattern: {
      value: /^\d{10}$/,
      message: 'Enter a valid 10-digit mobile number'
    }
  },
  
  otp: {
    required: 'OTP is required',
    pattern: {
      value: /^\d{6}$/,
      message: 'OTP must be 6 digits'
    }
  }
};

export const sanitizeInput = (input) => {
  if (typeof input !== 'string') return input;
  return input.trim().replace(/[<>]/g, '');
};
