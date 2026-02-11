'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../lib/api';
import { toast } from 'react-toastify';

import { 
  Menu, 
  X, 
  Home, 
  BarChart, 
  UserCheck2, 
  LucideMenuSquare, 
  UserSquareIcon, 
  Settings, 
  LogOut, 
  Database, 
  ChevronDown,
  ChevronUp,
  Package,
  Plus,
  Palette,
  BarChart3
} from 'lucide-react';

export default function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [isClient, setIsClient] = useState(false);
  const [inventoryExpanded, setInventoryExpanded] = useState(false);
  const role = typeof window !== 'undefined' ? localStorage.getItem('role') : null;

  // Handle SSR
  useEffect(() => {
    setIsClient(true);
    // Auto-expand inventory if on any inventory page
    if (pathname.startsWith('/products') || pathname.startsWith('/product') || pathname.startsWith('/colors')) {
      setInventoryExpanded(true);
    }
  }, [pathname]);

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout', {
        refreshToken: localStorage.getItem('refreshToken'),
      });

      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('userid');
      localStorage.removeItem('role');
      localStorage.removeItem('shopId');

      setIsOpen(false);
      router.push('/login');
      toast.info('Logged out successfully', {
        position: 'top-right',
      });
    } catch (error) {
      console.error('Logout failed:', error);
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('userid');
      localStorage.removeItem('role');
      localStorage.removeItem('shopId');

      setIsOpen(false);
      router.push('/login');
      toast.error('Logout failed, but session cleared', {
        position: 'top-right',
      });
    }
  };

  const toggleSidebar = () => setIsOpen(!isOpen);
  const toggleInventory = () => setInventoryExpanded(!inventoryExpanded);

  // Inventory sub-links
  const inventoryLinks = [
    { href: '/products', label: 'Manage Inventory', icon: <Plus size={18} /> },
    { href: '/product', label: 'Manage Product', icon: <Package size={18} /> },
    { href: '/colors', label: 'Manage  Colors', icon: <Palette size={18} /> },
    { href: '/products/items', label: 'Manage Quantity', icon: <BarChart3 size={18} /> },
  ];

  let mainLinks = [
    { href: '/dashboard', label: 'Dashboard', icon: <Home size={20} /> },
    { href: '/payments', label: 'Record Management', icon: <Database size={20} /> },
    { href: '/customers', label: 'Customer Management', icon: <UserCheck2 size={20} /> },
    { href: '/reports', label: 'Reports', icon: <BarChart size={20} /> },
    { href: '/categories', label: 'Category Management', icon: <LucideMenuSquare size={20} /> },
  ];

  const bottomLinks = [
    { href: '/user', label: 'User Management', icon: <UserSquareIcon size={20} /> },
    { href: '/settings', label: 'Settings', icon: <Settings size={20} /> },
    { href: '#', label: 'Logout', icon: <LogOut size={20} />, onClick: handleLogout },
  ];

  // Filter links based on role
  let filteredBottomLinks = bottomLinks;
  if (role !== 'superadmin') {
    filteredBottomLinks = bottomLinks.filter(link => link.href !== '/user' && link.href !== '/settings');
  }

  return (
    <>
      {/* Mobile Menu Toggle Button */}
      <button
        onClick={toggleSidebar}
        className="md:hidden fixed top-4 right-4 z-50 p-3 bg-blue-600 text-white rounded-lg shadow-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
        aria-label={isOpen ? 'Close menu' : 'Open menu'}
      >
        {isOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Sidebar */}
      <AnimatePresence>
        <motion.aside
          initial={{ x: '100%' }}
          animate={isOpen || (isClient && window.innerWidth >= 768) ? { x: 0 } : { x: '100%' }}
          exit={{ x: '100%' }}
          transition={{ type: 'tween', duration: 0.3 }}
          className="fixed md:sticky top-0 right-0 h-screen w-64 bg-gray-900 shadow-lg z-40 border-l border-gray-700 overflow-y-auto"
          style={{ paddingTop: 'env(safe-area-inset-top)' }}
        >
          <div className="p-6 flex flex-col min-h-full">
            {/* Logo/Title */}
            <div className="mb-8 flex items-center gap-3">
              <img
                src="/logo.png"
                alt="FinanceHub Logo"
                className="h-10 w-10 rounded-lg"
              />
              <div>
                <h2 className="text-xl font-bold text-white">
                  Sharplogicians
                </h2>
              </div>
            </div>

            {/* Navigation Links */}
            <nav className="space-y-2 flex-1">
              {/* Main Links */}
              <ul className="space-y-2">
                {mainLinks.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className={`flex items-center p-3 rounded-lg transition-colors duration-200 ${
                        pathname === link.href
                          ? 'bg-blue-600 text-white'
                          : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                      }`}
                      onClick={() => setIsOpen(false)}
                    >
                      <span className="mr-3">
                        {link.icon}
                      </span>
                      <span className="font-medium text-sm">{link.label}</span>
                    </Link>
                  </li>
                ))}
                

                {/* Inventory Management with Dropdown */}
                <li>
                  <button
                    onClick={toggleInventory}
                    className={`flex items-center justify-between w-full p-3 rounded-lg transition-colors duration-200 ${
                      pathname.startsWith('/products') || pathname.startsWith('/product') || pathname.startsWith('/colors')
                        ? 'bg-blue-600 text-white'
                        : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center">
                      <span className="mr-3">
                        <Database size={20} />
                      </span>
                      
                      <span className="font-medium text-sm">Inventory Management</span>
                    </div>
                    {inventoryExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>

                  {/* Inventory Sub-menu */}
                  <AnimatePresence>
                    {inventoryExpanded && (
                      <motion.ul
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="ml-4 mt-1 space-y-1 overflow-hidden"
                      >
                        {inventoryLinks.map((subLink) => (
                          <li key={subLink.href}>
                            <Link
                              href={subLink.href}
                              className={`flex items-center p-2 pl-8 rounded-lg transition-colors duration-200 text-sm ${
                                pathname === subLink.href
                                  ? 'bg-blue-500 text-white'
                                  : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                              }`}
                              onClick={() => setIsOpen(false)}
                            >
                              <span className="mr-2">
                                {subLink.icon}
                              </span>
                              <span>{subLink.label}</span>
                            </Link>
                          </li>
                        ))}
                      </motion.ul>
                    )}
                  </AnimatePresence>
                </li>
              </ul>

              {/* Bottom Links */}
              <ul className="space-y-2 pt-4 border-t border-gray-700 mt-4">
                {filteredBottomLinks.map((link) => (
                  <li key={link.href}>
                    {link.onClick ? (
                      <button
                        onClick={link.onClick}
                        className={`flex items-center w-full p-3 rounded-lg transition-colors duration-200 text-left ${
                          pathname === link.href
                            ? 'bg-blue-600 text-white'
                            : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                        }`}
                      >
                        <span className="mr-3">
                          {link.icon}
                        </span>
                        <span className="font-medium text-sm">{link.label}</span>
                      </button>
                    ) : (
                      <Link
                        href={link.href}
                        className={`flex items-center p-3 rounded-lg transition-colors duration-200 ${
                          pathname === link.href
                            ? 'bg-blue-600 text-white'
                            : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                        }`}
                        onClick={() => setIsOpen(false)}
                      >
                        <span className="mr-3">
                          {link.icon}
                        </span>
                        <span className="font-medium text-sm">{link.label}</span>
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>

            {/* Footer */}
            <div className="mt-6 pt-6 border-t border-gray-700">
              <p className="text-xs text-gray-400 text-center">
                © 2025 Sharplogicians
              </p>
            </div>
          </div>
        </motion.aside>

        {/* Overlay for mobile */}
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black bg-opacity-50 md:hidden z-30"
            onClick={toggleSidebar}
          />
        )}
      </AnimatePresence>
    </>
  );
}