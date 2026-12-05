import React, { createContext, useContext, useReducer, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { authAPI, userAPI } from '../utils/api';
import { getTabToken, setTabToken, removeTabToken } from '../utils/authStorage';

const AuthContext = createContext();

const normalizeUser = (user) => {
  if (!user) return user;
  const id = user.id || user._id;
  return { ...user, id, _id: id };
};

const initialState = {
  user: null,
  token: getTabToken(),
  loading: true,
  isAuthenticated: false
};

const authReducer = (state, action) => {
  switch (action.type) {
    case 'LOGIN_SUCCESS':
      setTabToken(action.payload.token);
      return {
        ...state,
        user: normalizeUser(action.payload.user),
        token: action.payload.token,
        isAuthenticated: true,
        loading: false
      };
    case 'LOGOUT':
      removeTabToken();
      return {
        ...state,
        user: null,
        token: null,
        isAuthenticated: false,
        loading: false
      };
    case 'LOAD_USER':
      return {
        ...state,
        user: normalizeUser(action.payload),
        isAuthenticated: true,
        loading: false
      };
    case 'AUTH_ERROR':
      removeTabToken();
      return {
        ...state,
        user: null,
        token: null,
        isAuthenticated: false,
        loading: false
      };
    case 'SET_LOADING':
      return {
        ...state,
        loading: action.payload
      };
    default:
      return state;
  }
};

export const AuthProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);

  // Set axios default header
  useEffect(() => {
    if (state.token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${state.token}`;
    } else {
      delete axios.defaults.headers.common['Authorization'];
    }
  }, [state.token]);

  // Load user on app start
  useEffect(() => {
    if (state.token) {
      loadUser();
    } else {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, []);

  const loadUser = async () => {
    try {
      const response = await userAPI.getMe();
      dispatch({ type: 'LOAD_USER', payload: response.data.user });
    } catch (error) {
      dispatch({ type: 'AUTH_ERROR' });
    }
  };

  const login = async (email, password, otp = null) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      const response = await authAPI.login({ email, password, otp });
      
      // If OTP is required
      if (response.data.requiresOTP) {
        dispatch({ type: 'SET_LOADING', payload: false });
        return { success: false, requiresOTP: true, message: response.data.message };
      }
      
      dispatch({
        type: 'LOGIN_SUCCESS',
        payload: {
          user: response.data.user,
          token: response.data.token
        }
      });
      
      console.log('Login successful, user:', response.data.user);
      toast.success('Login successful!');
      return { success: true };
    } catch (error) {
      dispatch({ type: 'AUTH_ERROR' });
      const message = error.response?.data?.message || 'Login failed';
      toast.error(message);
      return { success: false, message };
    }
  };

  const register = async (userData) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      const response = await authAPI.register(userData);
      
      // If OTP is required
      if (response.data.requiresOTP) {
        dispatch({ type: 'SET_LOADING', payload: false });
        return { success: false, requiresOTP: true, message: response.data.message };
      }
      
      dispatch({
        type: 'LOGIN_SUCCESS',
        payload: {
          user: response.data.user,
          token: response.data.token
        }
      });
      
      toast.success('Registration successful!');
      return { success: true };
    } catch (error) {
      dispatch({ type: 'AUTH_ERROR' });
      const message = error.response?.data?.message || 'Registration failed';
      toast.error(message);
      return { success: false, message };
    }
  };

  const verifyOTP = async (email, otp) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      const response = await authAPI.verifyOTP({ email, otp });
      dispatch({
        type: 'LOGIN_SUCCESS',
        payload: {
          user: response.data.user,
          token: response.data.token
        }
      });
      toast.success('OTP verified! Welcome.');
      return { success: true };
    } catch (error) {
      dispatch({ type: 'SET_LOADING', payload: false });
      const message = error.response?.data?.message || 'OTP verification failed';
      toast.error(message);
      return { success: false, message };
    }
  };

  const requestOTP = async (email) => {
    try {
      await authAPI.requestOTP({ email });
      toast.success('OTP sent again.');
      return { success: true };
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to resend OTP';
      toast.error(message);
      return { success: false, message };
    }
  };

  const requestPasswordReset = async (mobile) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      await authAPI.forgotPassword({ mobile });
      dispatch({ type: 'SET_LOADING', payload: false });
      toast.success('OTP sent to your mobile number.');
      return { success: true };
    } catch (error) {
      dispatch({ type: 'SET_LOADING', payload: false });
      const message = error.response?.data?.message || 'Failed to send OTP';
      toast.error(message);
      return { success: false, message };
    }
  };

  const resetPassword = async (mobile, otp, newPassword) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      await authAPI.resetPassword({ mobile, otp, newPassword });
      dispatch({ type: 'SET_LOADING', payload: false });
      toast.success('Password reset successfully.');
      return { success: true };
    } catch (error) {
      dispatch({ type: 'SET_LOADING', payload: false });
      const message = error.response?.data?.message || 'Failed to reset password';
      toast.error(message);
      return { success: false, message };
    }
  };

  const logout = async () => {
    try {
      await authAPI.logout();
    } catch (error) {
      // If logout fails, still clear client auth state to avoid stuck sessions
      console.error('Logout request failed:', error?.response?.data?.message || error?.message);
    } finally {
      dispatch({ type: 'LOGOUT' });
      toast.success('Logged out successfully');
    }
  };

  const updateUser = (userData) => {
    dispatch({ type: 'LOAD_USER', payload: userData });
  };

  const value = {
    ...state,
    login,
    register,
    verifyOTP,
    requestOTP,
    requestPasswordReset,
    resetPassword,
    logout,
    loadUser,
    updateUser
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
