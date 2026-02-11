// components/LayoutWrapper.jsx
'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import api from '../lib/api';

export default function LayoutWrapper({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const isAuthPage = pathname === '/login' || pathname === '/register';
  const [isAuthenticated, setIsAuthenticated] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const tokenCheckInterval = useRef(null);
  const lastValidation = useRef(0);
  const isLoggingOut = useRef(false);

  const logout = async (showMessage = true) => {
    if (isLoggingOut.current) return;
    isLoggingOut.current = true;

    const refreshToken = localStorage.getItem('refreshToken');
    
    // Try to logout on server
    if (refreshToken) {
      try {
        await api.logout(refreshToken);
      } catch (error) {
        console.error('Logout API call failed:', error);
      }
    }

    // Clear all local data
    localStorage.clear();
    setIsAuthenticated(false);
    
    if (showMessage) {
      toast.error('Session expired. Please login again.');
    }
    
    router.push('/login');
    isLoggingOut.current = false;
  };

  const isTokenExpired = (token) => {
    if (!token) return true;
    
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const exp = payload.exp * 1000;
      const now = Date.now();
      
      // Token expires in less than 2 minutes - consider it expired
      return exp - now < 2 * 60 * 1000;
    } catch (error) {
      console.error('Error checking token expiration:', error);
      return true;
    }
  };

  const validateToken = async () => {
    try {
      await api.validateToken();
      return true;
    } catch (error) {
      console.error('Token validation failed:', error);
      return false;
    }
  };

  useEffect(() => {
    const checkAuthentication = async () => {
      // Don't check auth on login/register pages
      if (isAuthPage) {
        setIsAuthenticated(false);
        setIsLoading(false);
        return;
      }

      const token = localStorage.getItem('token');
      
      if (!token) {
        setIsAuthenticated(false);
        setIsLoading(false);
        router.push('/login');
        return;
      }

      // Check if we recently validated (within last 3 minutes)
      const now = Date.now();
      const timeSinceLastValidation = now - lastValidation.current;
      
      if (timeSinceLastValidation < 3 * 60 * 1000 && isAuthenticated !== null) {
        // Skip validation if we checked recently and are already authenticated
        setIsLoading(false);
        return;
      }

      try {
        // First check token expiration client-side
        if (isTokenExpired(token)) {
          console.log('Token expired, will attempt refresh via interceptor...');
          // Don't logout immediately - let the interceptor handle refresh
          // Just validate to trigger the interceptor
          const isValid = await validateToken();
          if (!isValid) {
            await logout(true);
            setIsLoading(false);
            return;
          }
        }

        // Validate with server
        const isValid = await validateToken();
        
        if (isValid) {
          lastValidation.current = now;
          setIsAuthenticated(true);
        } else {
          await logout(true);
        }
      } catch (error) {
        console.error('Authentication check failed:', error);
        // The interceptor will handle token refresh
        // Only logout if the error persists after interceptor tries
        if (error.response?.status === 401 || error.code === 'ECONNABORTED') {
          await logout(true);
        }
      } finally {
        setIsLoading(false);
      }
    };

    checkAuthentication();
  }, [pathname, isAuthPage, router]);

  // Set up periodic token check (every 10 minutes)
  useEffect(() => {
    if (isAuthPage || !isAuthenticated) {
      if (tokenCheckInterval.current) {
        clearInterval(tokenCheckInterval.current);
        tokenCheckInterval.current = null;
      }
      return;
    }

    // Clear any existing interval
    if (tokenCheckInterval.current) {
      clearInterval(tokenCheckInterval.current);
    }

    // Check token every 10 minutes in background
    tokenCheckInterval.current = setInterval(async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        await logout(false);
        return;
      }

      // Only check expiration, let interceptor handle refresh
      if (isTokenExpired(token)) {
        console.log('Background check: Token expired, triggering validation...');
        try {
          await validateToken();
        } catch (error) {
          console.error('Background validation failed:', error);
        }
      }
    }, 10 * 60 * 1000); // 10 minutes

    return () => {
      if (tokenCheckInterval.current) {
        clearInterval(tokenCheckInterval.current);
      }
    };
  }, [isAuthenticated, isAuthPage]);

  // Handle visibility change - check token when user returns to tab
  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (!document.hidden && isAuthenticated && !isAuthPage) {
        const token = localStorage.getItem('token');
        if (!token) {
          await logout(false);
          return;
        }

        // Check if token needs refresh
        if (isTokenExpired(token)) {
          console.log('Tab visible, token expired, validating...');
          try {
            await validateToken();
          } catch (error) {
            console.error('Validation on visibility change failed:', error);
          }
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isAuthenticated, isAuthPage]);

  // If on auth pages, render them directly
  if (isAuthPage) {
    return (
      <>
        <ToastContainer theme="colored" position="top-right" />
        {children}
      </>
    );
  }

  // Check for token immediately
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  
  // If no token, don't render anything
  if (!token) {
    return null;
  }

  // Show loading only on initial check
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-700 bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <ToastContainer theme="colored" position="top-right" />
      <Navbar logout={logout} />
      <div className="flex">
        <Sidebar />
        <main className="flex-1">{children}</main>
      </div>
    </>
  );
}