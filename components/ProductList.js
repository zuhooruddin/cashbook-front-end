'use client';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { 
  PlusCircle, Edit, Trash2, X, Search, Package, 
  TrendingUp, TrendingDown, Eye, Filter, RefreshCw,
  AlertTriangle, DollarSign, Hash, Palette, Archive,
  Download, FileText, Building2
} from 'lucide-react';
import debounce from 'lodash/debounce';

export default function ProductList({ products: initialProducts }) {
  const [products, setProducts] = useState(initialProducts || []);
  const [allProducts, setAllProducts] = useState([]);
  const [shops, setShops] = useState([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [limit] = useState(100);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedItemLogs, setSelectedItemLogs] = useState([]);
  const [showLogsModal, setShowLogsModal] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState(null);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  
  // Filter states - Added shop filter
  const [filters, setFilters] = useState({
    category: '',
    stockStatus: '',
    minQuantity: '',
    maxQuantity: '',
    color: '',
    shelf: '',
    minDiscount: '',
    maxDiscount: '',
    shopId: '', // NEW: Shop filter
  });
  
  const [totals, setTotals] = useState({
    totalQuantity: 0,
    totalCostPrice: 0,
    totalRetailPrice: 0,
    totalSalePrice: 0,
  });
  
  const router = useRouter();
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;

  const getStockStatus = (quantity, maxStock) => {
    if (!maxStock) return { status: 'unknown', color: 'gray' };
    const percentage = (quantity / maxStock) * 100;
    if (percentage <= 20) return { status: 'critical', color: 'red' };
    if (percentage <= 50) return { status: 'low', color: 'yellow' };
    return { status: 'good', color: 'green' };
  };

  // Client-side filtering function - Added shop filter
  const applyClientFilters = (items) => {
    let filtered = [...items];

    // Search filter (multiple fields including shop)
    if (search.trim()) {
      const searchLower = search.toLowerCase();
      filtered = filtered.filter(item => {
        const productName = item.productId?.name?.toLowerCase() || '';
        const category = item.category?.toLowerCase() || '';
        const color = item.color?.toLowerCase() || '';
        const shelf = item.shelf?.toLowerCase() || '';
        const barcode = item.barcode?.toLowerCase() || '';
        const shopName = item.shopId?.name?.toLowerCase() || '';
        
        return productName.includes(searchLower) ||
               category.includes(searchLower) ||
               color.includes(searchLower) ||
               shelf.includes(searchLower) ||
               barcode.includes(searchLower) ||
               shopName.includes(searchLower);
      });
    }

    // Shop filter
    if (filters.shopId) {
      filtered = filtered.filter(item => item.shopId?._id === filters.shopId);
    }

    // Category filter
    if (filters.category) {
      filtered = filtered.filter(item => item.category === filters.category);
    }

    // Stock status filter
    if (filters.stockStatus) {
      filtered = filtered.filter(item => {
        const stockStatus = getStockStatus(item.quantity, item.maxStock);
        return stockStatus.status === filters.stockStatus;
      });
    }

    // Quantity filters
    if (filters.minQuantity) {
      filtered = filtered.filter(item => item.quantity >= parseInt(filters.minQuantity));
    }
    if (filters.maxQuantity) {
      filtered = filtered.filter(item => item.quantity <= parseInt(filters.maxQuantity));
    }

    // Color filter
    if (filters.color) {
      const colorLower = filters.color.toLowerCase();
      filtered = filtered.filter(item => 
        item.color?.toLowerCase().includes(colorLower)
      );
    }

    // Shelf filter
    if (filters.shelf) {
      const shelfLower = filters.shelf.toLowerCase();
      filtered = filtered.filter(item => 
        item.shelf?.toLowerCase().includes(shelfLower)
      );
    }

    // Discount filters
    if (filters.minDiscount) {
      filtered = filtered.filter(item => item.discountPercentage >= parseInt(filters.minDiscount));
    }
    if (filters.maxDiscount) {
      filtered = filtered.filter(item => item.discountPercentage <= parseInt(filters.maxDiscount));
    }

    return filtered;
  };

  // Calculate totals
  const calculateTotals = (items) => {
    return items.reduce(
      (acc, item) => {
        const quantity = item.quantity || 0;
        const costPrice = item.productId?.costPrice || 0;
        const retailPrice = item.productId?.retailPrice || 0;
        const discountPercentage = item.discountPercentage || 0;
        const salePrice = retailPrice - (retailPrice * discountPercentage) / 100;

        acc.totalQuantity += quantity;
        acc.totalCostPrice += quantity * costPrice;
        acc.totalRetailPrice += quantity * retailPrice;
        acc.totalSalePrice += quantity * salePrice;

        return acc;
      },
      { totalQuantity: 0, totalCostPrice: 0, totalRetailPrice: 0, totalSalePrice: 0 }
    );
  };

  // Fetch all products and shops
  const fetchAllProducts = async () => {
    setIsLoading(true);
    try {
      const [itemsResponse, shopsResponse] = await Promise.all([
        axios.get(`${process.env.NEXT_PUBLIC_API_URL}/items`, {
          params: { page: 1, limit: 10000 },
          headers: { Authorization: `Bearer ${token}` },
        }),
        axios.get(`${process.env.NEXT_PUBLIC_API_URL}/items/shops`, {
          headers: { Authorization: `Bearer ${token}` },
        })
      ]);
      
      setAllProducts(itemsResponse.data.items);
      setShops(shopsResponse.data.shops || []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to fetch items');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchAllProducts();
    } else {
      router.push('/auth/signin');
    }
  }, [token, router]);

  // Apply filters and update display
  useEffect(() => {
    if (allProducts.length > 0) {
      const filtered = applyClientFilters(allProducts);
      const newTotals = calculateTotals(filtered);
      setTotals(newTotals);
      
      // Pagination
      const startIndex = (page - 1) * limit;
      const endIndex = startIndex + limit;
      const paginated = filtered.slice(startIndex, endIndex);
      
      setProducts(paginated);
      setTotalPages(Math.ceil(filtered.length / limit));
    }
  }, [allProducts, search, filters, page, limit]);

  const fetchItemLogs = async (itemId) => {
    try {
      const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/items/audit-logs`, {
        params: { entityId: itemId, limit: 10, page: 1 },
        headers: { Authorization: `Bearer ${token}` },
      });
      setSelectedItemLogs(res.data.logs);
      setShowLogsModal(true);
    } catch (error) {
      toast.error(
        error.response?.status === 404
          ? 'No logs found for this item'
          : error.response?.data?.message || 'Failed to fetch audit logs'
      );
    }
  };

  const handleDelete = async (id) => {
    if (confirm('Are you sure you want to delete this item?')) {
      try {
        await axios.delete(`${process.env.NEXT_PUBLIC_API_URL}/items/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        toast.success('Item deleted successfully!');
        fetchAllProducts();
      } catch (error) {
        toast.error(error.response?.data?.message || 'Failed to delete item');
      }
    }
  };

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setPage(newPage);
    }
  };

  const calculateSalePrice = (retailPrice, discountPercentage) =>
    (retailPrice - (retailPrice * discountPercentage) / 100).toFixed(2);

  const closeModal = () => {
    setShowLogsModal(false);
    setSelectedItemLogs([]);
    setSelectedItemId(null);
  };

  const applyFilters = () => {
    setPage(1);
    setShowFilterModal(false);
    toast.success('Filters applied!');
  };

  const clearFilters = () => {
    setFilters({
      category: '',
      stockStatus: '',
      minQuantity: '',
      maxQuantity: '',
      color: '',
      shelf: '',
      minDiscount: '',
      maxDiscount: '',
      shopId: '',
    });
    setSearch('');
    setPage(1);
    toast.info('All filters cleared');
  };

  const exportToPDF = () => {
    setIsExporting(true);
    try {
      const filtered = applyClientFilters(allProducts);
      const pdfContent = generatePDFContent(filtered);
      
      const blob = new Blob([pdfContent], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `inventory-report-${new Date().toISOString().split('T')[0]}.html`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      toast.success('Report exported successfully! Open the file and use Ctrl+P to print as PDF');
    } catch (error) {
      toast.error('Failed to export report');
      console.error(error);
    } finally {
      setIsExporting(false);
    }
  };

  const generatePDFContent = (items) => {
    const reportTotals = calculateTotals(items);
    const selectedShop = shops.find(s => s._id === filters.shopId);
    const activeFiltersList = [
      search && `Search: "${search}"`,
      filters.shopId && `Shop: ${selectedShop?.name || 'Unknown'}`,
      filters.category && `Category: ${filters.category}`,
      filters.stockStatus && `Stock: ${filters.stockStatus}`,
      filters.color && `Color: ${filters.color}`,
      filters.shelf && `Shelf: ${filters.shelf}`,
      (filters.minQuantity || filters.maxQuantity) && 
        `Qty: ${filters.minQuantity || '0'}-${filters.maxQuantity || '∞'}`,
      (filters.minDiscount || filters.maxDiscount) && 
        `Discount: ${filters.minDiscount || '0'}%-${filters.maxDiscount || '100'}%`
    ].filter(Boolean).join(' | ');

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Inventory Report - ${new Date().toLocaleDateString()}</title>
  <style>
    @page { size: A4 landscape; margin: 15mm; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1a1a1a; line-height: 1.4; background: white; }
    .container { max-width: 100%; padding: 20px; }
    .header { text-align: center; margin-bottom: 25px; padding-bottom: 15px; border-bottom: 4px solid #4F46E5; }
    .header h1 { color: #4F46E5; font-size: 28px; font-weight: 700; margin-bottom: 5px; }
    .header .subtitle { color: #6b7280; font-size: 14px; margin-top: 5px; }
    .meta-info { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 15px 20px; border-radius: 8px; margin-bottom: 20px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; }
    .meta-item { display: flex; flex-direction: column; }
    .meta-label { font-size: 11px; opacity: 0.9; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }
    .meta-value { font-size: 13px; margin-top: 3px; font-weight: 500; }
    .summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; margin-bottom: 25px; }
    .summary-card { background: white; border: 2px solid #e5e7eb; border-radius: 8px; padding: 15px; text-align: center; box-shadow: 0 2px 4px rgba(0,0,0,0.05); }
    .summary-card.highlight { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; border: none; }
    .summary-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 600; margin-bottom: 8px; opacity: 0.8; }
    .summary-card.highlight .summary-label { opacity: 0.95; }
    .summary-value { font-size: 22px; font-weight: 700; color: #1f2937; }
    .summary-card.highlight .summary-value { color: white; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); border-radius: 8px; overflow: hidden; }
    thead { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; }
    th { padding: 12px 8px; text-align: left; font-size: 10px; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; }
    td { padding: 10px 8px; border-bottom: 1px solid #e5e7eb; font-size: 10px; vertical-align: middle; }
    tbody tr:nth-child(even) { background: #f9fafb; }
    tbody tr:hover { background: #f3f4f6; }
    .product-name { font-weight: 700; color: #1f2937; font-size: 11px; }
    .barcode { color: #6b7280; font-size: 9px; margin-top: 2px; }
    .badge { display: inline-block; padding: 3px 8px; border-radius: 12px; font-size: 9px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.3px; }
    .badge-critical { background: #fee2e2; color: #991b1b; }
    .badge-low { background: #fef3c7; color: #92400e; }
    .badge-good { background: #d1fae5; color: #065f46; }
    .badge-category { background: #dbeafe; color: #1e40af; }
    .badge-shop { background: #fce7f3; color: #831843; }
    .badge-discount { background: #fed7aa; color: #9a3412; }
    .color-indicator { display: inline-flex; align-items: center; gap: 5px; }
    .color-box { width: 12px; height: 12px; border-radius: 3px; border: 1.5px solid #d1d5db; display: inline-block; }
    .price { font-weight: 700; color: #059669; }
    .footer { margin-top: 30px; padding-top: 20px; border-top: 2px solid #e5e7eb; text-align: center; }
    .company-name { font-weight: 700; color: #4F46E5; font-size: 12px; margin-bottom: 5px; }
    @media print {
      body { margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .no-print { display: none !important; }
    }
    .print-button { position: fixed; bottom: 30px; right: 30px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; border: none; padding: 15px 30px; border-radius: 50px; cursor: pointer; font-size: 15px; font-weight: 700; box-shadow: 0 10px 25px rgba(102, 126, 234, 0.5); z-index: 1000; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>📦 INVENTORY REPORT</h1>
      <div class="subtitle">Comprehensive Product Analysis & Stock Summary</div>
      <div class="subtitle" style="margin-top: 3px; font-weight: 600;">
        Generated: ${new Date().toLocaleString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
      </div>
    </div>
    
    <div class="meta-info">
      <div class="meta-item">
        <span class="meta-label">📊 Total Records</span>
        <span class="meta-value">${items.length} Items</span>
      </div>
      <div class="meta-item">
        <span class="meta-label">🔍 Filters Applied</span>
        <span class="meta-value">${activeFiltersList || 'None - Showing All Data'}</span>
      </div>
      <div class="meta-item">
        <span class="meta-label">💰 Total Value</span>
        <span class="meta-value">PKR ${reportTotals.totalSalePrice.toLocaleString('en-US', { maximumFractionDigits: 0 })}</span>
      </div>
    </div>

    <div class="summary-grid">
      <div class="summary-card highlight">
        <div class="summary-label">📦 Total Quantity</div>
        <div class="summary-value">${reportTotals.totalQuantity.toLocaleString()}</div>
      </div>
      <div class="summary-card">
        <div class="summary-label">💵 Cost Value</div>
        <div class="summary-value">PKR ${reportTotals.totalCostPrice.toLocaleString('en-US', { maximumFractionDigits: 0 })}</div>
      </div>
      <div class="summary-card">
        <div class="summary-label">🏷️ Retail Value</div>
        <div class="summary-value">PKR ${reportTotals.totalRetailPrice.toLocaleString('en-US', { maximumFractionDigits: 0 })}</div>
      </div>
      <div class="summary-card">
        <div class="summary-label">💰 Sale Value</div>
        <div class="summary-value">PKR ${reportTotals.totalSalePrice.toLocaleString('en-US', { maximumFractionDigits: 0 })}</div>
      </div>
    </div>
    
    <table>
      <thead>
        <tr>
          <th style="width: 3%;">#</th>
          <th style="width: 15%;">Product</th>
          <th style="width: 10%;">Shop</th>
          <th style="width: 7%;">Category</th>
          <th style="width: 7%;">Stock</th>
          <th style="width: 7%;">Status</th>
          <th style="width: 8%;">Cost</th>
          <th style="width: 8%;">Retail</th>
          <th style="width: 6%;">Disc</th>
          <th style="width: 9%;">Sale</th>
          <th style="width: 10%;">Color</th>
          <th style="width: 10%;">Shelf</th>
        </tr>
      </thead>
      <tbody>
        ${items.map((item, index) => {
          const stockStatus = getStockStatus(item.quantity, item.maxStock);
          const salePrice = item.productId?.retailPrice ? calculateSalePrice(item.productId.retailPrice, item.discountPercentage) : 'N/A';
          
          return `
            <tr>
              <td style="text-align: center; font-weight: 600; color: #6b7280;">${index + 1}</td>
              <td>
                <div class="product-name">${item.productId?.name || 'N/A'}</div>
                <div class="barcode">📋 ${item.barcode || 'No barcode'}</div>
              </td>
              <td>
                ${item.isSuperadminItem 
                  ? '<span class="badge badge-shop">🌐 GLOBAL</span>' 
                  : `<span class="badge badge-shop">${item.shopId?.name || 'N/A'}</span>`
                }
              </td>
              <td><span class="badge badge-category">${item.category || 'N/A'}</span></td>
              <td style="text-align: center; font-weight: 700;">${item.quantity} / ${item.maxStock || '-'}</td>
              <td>
                ${stockStatus.status !== 'unknown' ? `
                  <span class="badge badge-${stockStatus.color}">
                    ${stockStatus.status === 'critical' ? '⚠️ ' : ''}${stockStatus.status.toUpperCase()}
                  </span>
                ` : '<span class="badge" style="background: #f3f4f6; color: #6b7280;">UNKNOWN</span>'}
              </td>
              <td>PKR ${item.productId?.costPrice?.toFixed(2) || 'N/A'}</td>
              <td>PKR ${item.productId?.retailPrice?.toFixed(2) || 'N/A'}</td>
              <td><span class="badge badge-discount">${item.discountPercentage}%</span></td>
              <td class="price">PKR ${salePrice}</td>
              <td>
                <div class="color-indicator">
                  ${item.colorCode ? `<span class="color-box" style="background-color: ${item.colorCode};"></span>` : ''}
                  <span>${item.color || 'N/A'}</span>
                </div>
              </td>
              <td style="font-weight: 600;">${item.shelf || 'N/A'}</td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>
    
    <div class="footer">
      <div class="company-name">AlWaqas - Inventory Management System</div>
    </div>
  </div>
  
  <button class="print-button no-print" onclick="window.print()">🖨️ PRINT / SAVE AS PDF</button>
</body>
</html>
    `;
  };

  const activeFilterCount = Object.values(filters).filter(v => v !== '').length + (search ? 1 : 0);

  const summaryCards = [
    {
      title: 'Total Quantity',
      value: totals.totalQuantity,
      icon: <Package className="w-5 h-5" />,
      color: 'bg-blue-500',
      bgColor: 'bg-blue-50',
      textColor: 'text-blue-600',
    },
    {
      title: 'Total Cost',
      value: `PKR ${totals.totalCostPrice.toLocaleString()}`,
      icon: <DollarSign className="w-5 h-5" />,
      color: 'bg-green-500',
      bgColor: 'bg-green-50',
      textColor: 'text-green-600',
    },
    {
      title: 'Total Retail',
      value: `PKR ${totals.totalRetailPrice.toLocaleString()}`,
      icon: <TrendingUp className="w-5 h-5" />,
      color: 'bg-purple-500',
      bgColor: 'bg-purple-50',
      textColor: 'text-purple-600',
    },
    {
      title: 'Total Sale',
      value: `PKR ${totals.totalSalePrice.toLocaleString()}`,
      icon: <TrendingDown className="w-5 h-5" />,
      color: 'bg-orange-500',
      bgColor: 'bg-orange-50',
      textColor: 'text-orange-600',
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50 p-4 space-y-6">
      <ToastContainer theme="colored" position="top-right" />

      {/* Header Section */}
      <div className="bg-white rounded-xl shadow p-6">
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search by name, shop, category, color, shelf..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm"
            />
            {search && (
              <button
                onClick={() => {
                  setSearch('');
                  setPage(1);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowFilterModal(true)}
              className="relative flex items-center px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 focus:ring-2 focus:ring-gray-500 text-sm"
            >
              <Filter className="w-4 h-4 mr-2" />
              Filters
              {activeFilterCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-indigo-600 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </button>
            <button
              onClick={exportToPDF}
              disabled={isExporting || products.length === 0}
              className="flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 focus:ring-2 focus:ring-green-500 text-sm disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              {isExporting ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  Exporting...
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 mr-2" />
                  Export PDF
                </>
              )}
            </button>
            <button
              onClick={() => router.push('/products/add')}
              className="flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 text-sm"
            >
              <PlusCircle className="w-4 h-4 mr-2" />
              Add Product
            </button>
          </div>
        </div>
        
        {/* Active Filters Display */}
        {activeFilterCount > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {search && (
              <span className="inline-flex items-center px-3 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs">
                <strong className="mr-1">Search:</strong> {search}
                <button onClick={() => setSearch('')} className="ml-2 hover:text-indigo-900">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {filters.shopId && (
              <span className="inline-flex items-center px-3 py-1 bg-pink-100 text-pink-700 rounded-full text-xs">
                <Building2 className="w-3 h-3 mr-1" />
                <strong className="mr-1">Shop:</strong> {shops.find(s => s._id === filters.shopId)?.name || 'Unknown'}
                <button onClick={() => setFilters(prev => ({ ...prev, shopId: '' }))} className="ml-2 hover:text-pink-900">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {Object.entries(filters).map(([key, value]) => 
              value !== '' && key !== 'shopId' && (
                <span key={key} className="inline-flex items-center px-3 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs">
                  <strong className="mr-1 capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}:</strong>
                  {value}
                  <button
                    onClick={() => setFilters(prev => ({ ...prev, [key]: '' }))}
                    className="ml-2 hover:text-indigo-900"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )
            )}
            <button
              onClick={clearFilters}
              className="inline-flex items-center px-3 py-1 bg-red-100 text-red-700 rounded-full text-xs hover:bg-red-200"
            >
              Clear All
            </button>
          </div>
        )}
      </div>

      {/* Summary Cards */}
      {products.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {summaryCards.map((card, index) => (
            <div key={index} className={`${card.bgColor} rounded-lg p-4 shadow hover:shadow-md transition-shadow`}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-gray-500 uppercase">{card.title}</p>
                  <p className={`text-lg font-semibold ${card.textColor}`}>
                    {typeof card.value === 'number' ? card.value.toLocaleString() : card.value}
                  </p>
                </div>
                <div className={`p-2 rounded-lg ${card.color} text-white`}>{card.icon}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Main Content */}
      <div className="bg-white rounded-xl shadow overflow-hidden">
        <div className="bg-indigo-600 p-4 text-white">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-3">
              <Archive className="w-6 h-6" />
              <div>
                <h2 className="text-lg font-semibold">Product Inventory</h2>
                <p className="text-xs text-indigo-100">
                  {applyClientFilters(allProducts).length} items found
                </p>
              </div>
            </div>
            <button
              onClick={fetchAllProducts}
              disabled={isLoading}
              className="flex items-center space-x-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg disabled:opacity-50 text-sm transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Desktop Table View */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                {[
                  { label: '#', icon: <Hash className="w-3 h-3" /> },
                  { label: 'Product', icon: <Package className="w-3 h-3" /> },
                  { label: 'Shop', icon: <Building2 className="w-3 h-3" /> },
                  { label: 'Stock', icon: <TrendingUp className="w-3 h-3" /> },
                  { label: 'Cost', icon: <DollarSign className="w-3 h-3" /> },
                  { label: 'Retail', icon: <DollarSign className="w-3 h-3" /> },
                  { label: 'Discount', icon: <TrendingDown className="w-3 h-3" /> },
                  { label: 'Sale', icon: <DollarSign className="w-3 h-3" /> },
                  { label: 'Color', icon: <Palette className="w-3 h-3" /> },
                  { label: 'Category', icon: <Filter className="w-3 h-3" /> },
                  { label: 'Details', icon: <Eye className="w-3 h-3" /> },
                  { label: 'Actions', icon: <Edit className="w-3 h-3" /> },
                ].map((header, index) => (
                  <th key={index} className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">
                    <div className="flex items-center space-x-1">
                      {header.icon}
                      <span>{header.label}</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {isLoading ? (
                <tr>
                  <td colSpan="12" className="p-8 text-center">
                    <div className="flex flex-col items-center space-y-2">
                      <div className="animate-spin h-6 w-6 border-2 border-indigo-500 border-t-transparent rounded-full"></div>
                      <span className="text-sm text-gray-600">Loading...</span>
                    </div>
                  </td>
                </tr>
              ) : products.length > 0 ? (
                products.map((item, index) => {
                  const stockStatus = getStockStatus(item.quantity, item.maxStock);
                  return (
                    <tr key={item._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {(page - 1) * limit + index + 1}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center space-x-2">
                          <Package className="w-4 h-4 text-indigo-500" />
                          <div>
                            <p className="text-sm font-medium text-gray-900">
                              {item.productId?.name || 'N/A'}
                            </p>
                            <p className="text-xs text-gray-500">{item.barcode || 'No barcode'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {item.isSuperadminItem ? (
                          <div className="flex items-center space-x-1">
                            <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded-full text-xs font-medium">
                              🌐 GLOBAL
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center space-x-1">
                            <Building2 className="w-3 h-3 text-pink-600" />
                            <span className="text-sm text-gray-900">{item.shopId?.name || 'N/A'}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center space-x-2">
                          <span className="text-sm font-medium text-gray-900">{item.quantity}</span>
                          {stockStatus.status !== 'unknown' && (
                            <span
                              className={`px-2 py-1 rounded-full text-xs ${
                                stockStatus.color === 'red'
                                  ? 'bg-red-100 text-red-600'
                                  : stockStatus.color === 'yellow'
                                  ? 'bg-yellow-100 text-yellow-600'
                                  : 'bg-green-100 text-green-600'
                              }`}
                            >
                              {stockStatus.status === 'critical' && (
                                <AlertTriangle className="w-3 h-3 inline mr-1" />
                              )}
                              {stockStatus.status}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500">Max: {item.maxStock || 'N/A'}</p>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        PKR {item.productId?.costPrice?.toFixed(2) || 'N/A'}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        PKR {item.productId?.retailPrice?.toFixed(2) || 'N/A'}
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-1 bg-orange-100 text-orange-600 rounded-full text-xs">
                          {item.discountPercentage}%
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-green-600">
                        PKR{' '}
                        {item.productId?.retailPrice
                          ? calculateSalePrice(item.productId.retailPrice, item.discountPercentage)
                          : 'N/A'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center space-x-2">
                          {item.colorCode && (
                            <div
                              className="w-4 h-4 rounded-full border border-gray-200"
                              style={{ backgroundColor: item.colorCode }}
                            />
                          )}
                          <span className="text-sm text-gray-900">{item.color || 'N/A'}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-1 bg-blue-100 text-blue-600 rounded-full text-xs">
                          {item.category || 'N/A'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">Shelf: {item.shelf || 'N/A'}</td>
                      <td className="px-4 py-3">
                        <div className="flex space-x-2">
                          <button
                            onClick={() => router.push(`/products/${item._id}`)}
                            className="p-2 bg-indigo-100 text-indigo-600 rounded-lg hover:bg-indigo-200 transition-colors"
                            title="Edit"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              setSelectedItemId(item._id);
                              fetchItemLogs(item._id);
                            }}
                            className="p-2 bg-green-100 text-green-600 rounded-lg hover:bg-green-200 transition-colors"
                            title="View Logs"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(item._id)}
                            className="p-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="12" className="p-8 text-center">
                    <div className="flex flex-col items-center space-y-2">
                      <Package className="w-8 h-8 text-gray-400" />
                      <p className="text-sm text-gray-600">No products found</p>
                      {activeFilterCount > 0 && (
                        <button
                          onClick={clearFilters}
                          className="text-xs text-indigo-600 hover:text-indigo-700 underline"
                        >
                          Clear filters to see all products
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile/Tablet Card View */}
        <div className="lg:hidden p-4 space-y-4">
          {isLoading ? (
            <div className="flex flex-col items-center space-y-2 py-8">
              <div className="animate-spin h-6 w-6 border-2 border-indigo-500 border-t-transparent rounded-full"></div>
              <span className="text-sm text-gray-600">Loading...</span>
            </div>
          ) : products.length > 0 ? (
            products.map((item, index) => {
              const stockStatus = getStockStatus(item.quantity, item.maxStock);
              return (
                <div
                  key={item._id}
                  className="bg-white rounded-lg shadow p-4 space-y-3 border border-gray-100"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex items-center space-x-2">
                      <Package className="w-4 h-4 text-indigo-500" />
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {item.productId?.name || 'N/A'}
                        </p>
                        <p className="text-xs text-gray-500">#{(page - 1) * limit + index + 1}</p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end space-y-1">
                      {stockStatus.status !== 'unknown' && (
                        <span
                          className={`px-2 py-1 rounded-full text-xs ${
                            stockStatus.color === 'red'
                              ? 'bg-red-100 text-red-600'
                              : stockStatus.color === 'yellow'
                              ? 'bg-yellow-100 text-yellow-600'
                              : 'bg-green-100 text-green-600'
                          }`}
                        >
                          {stockStatus.status === 'critical' && (
                            <AlertTriangle className="w-3 h-3 inline mr-1" />
                          )}
                          {stockStatus.status}
                        </span>
                      )}
                      {item.isSuperadminItem ? (
                        <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded-full text-xs font-medium">
                          🌐 GLOBAL
                        </span>
                      ) : (
                        <div className="flex items-center space-x-1 text-xs text-gray-600">
                          <Building2 className="w-3 h-3 text-pink-600" />
                          <span>{item.shopId?.name || 'N/A'}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <p className="text-gray-600">
                        <span className="font-medium">Stock:</span> {item.quantity} /{' '}
                        {item.maxStock || 'N/A'}
                      </p>
                      <p className="text-gray-600">
                        <span className="font-medium">Cost:</span> PKR{' '}
                        {item.productId?.costPrice?.toFixed(2) || 'N/A'}
                      </p>
                      <p className="text-gray-600">
                        <span className="font-medium">Retail:</span> PKR{' '}
                        {item.productId?.retailPrice?.toFixed(2) || 'N/A'}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-600">
                        <span className="font-medium">Sale:</span> PKR{' '}
                        {item.productId?.retailPrice
                          ? calculateSalePrice(item.productId.retailPrice, item.discountPercentage)
                          : 'N/A'}
                      </p>
                      <p className="text-gray-600">
                        <span className="font-medium">Discount:</span>{' '}
                        <span className="px-1 bg-orange-100 text-orange-600 rounded text-xs">
                          {item.discountPercentage}%
                        </span>
                      </p>
                      <p className="text-gray-600">
                        <span className="font-medium">Category:</span>{' '}
                        <span className="px-1 bg-blue-100 text-blue-600 rounded text-xs">
                          {item.category || 'N/A'}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center space-x-2">
                      <span className="text-gray-600">Color:</span>
                      {item.colorCode && (
                        <div
                          className="w-4 h-4 rounded-full border border-gray-200"
                          style={{ backgroundColor: item.colorCode }}
                        />
                      )}
                      <span className="text-gray-900">{item.color || 'N/A'}</span>
                    </div>
                    <p className="text-gray-600">
                      <span className="font-medium">Shelf:</span> {item.shelf || 'N/A'}
                    </p>
                  </div>
                  <div className="flex justify-end space-x-2 pt-2 border-t border-gray-100">
                    <button
                      onClick={() => router.push(`/products/${item._id}`)}
                      className="p-2 bg-indigo-100 text-indigo-600 rounded-lg hover:bg-indigo-200 text-xs"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        setSelectedItemId(item._id);
                        fetchItemLogs(item._id);
                      }}
                      className="p-2 bg-green-100 text-green-600 rounded-lg hover:bg-green-200 text-xs"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(item._id)}
                      className="p-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 text-xs"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="p-6 text-center text-gray-500">
              <Package className="w-8 h-8 mx-auto text-gray-400 mb-2" />
              <p className="text-sm">No products found</p>
              {activeFilterCount > 0 && (
                <button
                  onClick={clearFilters}
                  className="mt-2 text-xs text-indigo-600 hover:text-indigo-700 underline"
                >
                  Clear filters to see all products
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Filter Modal */}
      {showFilterModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-6 max-w-2xl w-full max-h-[85vh] overflow-y-auto shadow-2xl">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-gray-800 flex items-center">
                <Filter className="w-5 h-5 mr-2 text-indigo-600" />
                Advanced Filters
              </h2>
              <button
                onClick={() => setShowFilterModal(false)}
                className="text-gray-500 hover:text-gray-700 p-2 rounded-full hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Shop Filter - NEW */}
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center">
                  <Building2 className="w-4 h-4 mr-1 text-pink-600" />
                  Shop
                </label>
                <select
                  value={filters.shopId}
                  onChange={(e) => setFilters(prev => ({ ...prev, shopId: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                >
                  <option value="">All Shops</option>
                  {shops.map((shop) => (
                    <option key={shop._id} value={shop._id}>
                      {shop.name} {shop.location && `- ${shop.location}`}
                    </option>
                  ))}
                </select>
              </div>

              {/* Category Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Category</label>
                <select
                  value={filters.category}
                  onChange={(e) => setFilters(prev => ({ ...prev, category: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                >
                  <option value="">All Categories</option>
                  <option value="gallon">Gallon</option>
                  <option value="quarter">Quarter</option>
                  <option value="drums">Drums</option>
                  <option value="liters">Liters</option>
                  <option value="Kg">Kg</option>
                  <option value="packet">Packet</option>
                  <option value="piece">Piece</option>
                  <option value="bag">Bag</option>
                  <option value="bottles">Bottles</option>
                  <option value="cans">Cans</option>
                </select>
              </div>

              {/* Stock Status Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Stock Status</label>
                <select
                  value={filters.stockStatus}
                  onChange={(e) => setFilters(prev => ({ ...prev, stockStatus: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                >
                  <option value="">All Status</option>
                  <option value="critical">Critical (≤20%)</option>
                  <option value="low">Low (≤50%)</option>
                  <option value="good">Good (&gt;50%)</option>
                </select>
              </div>

              {/* Quantity Range */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Min Quantity</label>
                <input
                  type="number"
                  min="0"
                  value={filters.minQuantity}
                  onChange={(e) => setFilters(prev => ({ ...prev, minQuantity: e.target.value }))}
                  placeholder="e.g., 10"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Max Quantity</label>
                <input
                  type="number"
                  min="0"
                  value={filters.maxQuantity}
                  onChange={(e) => setFilters(prev => ({ ...prev, maxQuantity: e.target.value }))}
                  placeholder="e.g., 100"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>

              {/* Color Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Color</label>
                <input
                  type="text"
                  value={filters.color}
                  onChange={(e) => setFilters(prev => ({ ...prev, color: e.target.value }))}
                  placeholder="e.g., Red, Blue"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>

              {/* Shelf Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Shelf</label>
                <input
                  type="text"
                  value={filters.shelf}
                  onChange={(e) => setFilters(prev => ({ ...prev, shelf: e.target.value }))}
                  placeholder="e.g., A1, B2"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>

              {/* Discount Range */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Min Discount %</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={filters.minDiscount}
                  onChange={(e) => setFilters(prev => ({ ...prev, minDiscount: e.target.value }))}
                  placeholder="e.g., 0"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Max Discount %</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={filters.maxDiscount}
                  onChange={(e) => setFilters(prev => ({ ...prev, maxDiscount: e.target.value }))}
                  placeholder="e.g., 50"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3 mt-6">
              <button
                onClick={clearFilters}
                className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 font-medium"
              >
                Clear All
              </button>
              <button
                onClick={applyFilters}
                className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Audit Logs Modal - keeping it the same */}
      {showLogsModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-4 max-w-md w-full max-h-[70vh] overflow-y-auto shadow-xl">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-sm font-semibold text-gray-800 flex items-center space-x-1">
                <FileText className="w-4 h-4 text-indigo-600" />
                <span>Audit Logs</span>
              </h2>
              <button
                onClick={closeModal}
                className="text-gray-500 hover:text-gray-700 p-1 rounded-full hover:bg-gray-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {selectedItemLogs.length === 0 ? (
              <p className="text-gray-500 text-center py-3 text-sm">No audit logs found</p>
            ) : (
              <div className="space-y-2">
                {selectedItemLogs.map((log) => (
                  <div
                    key={log._id}
                    className="p-2 bg-indigo-50 rounded border border-indigo-100 text-xs"
                  >
                    <div className="flex items-center space-x-2 mb-1">
                      {log.action === 'CREATE' && <PlusCircle className="w-3 h-3 text-green-500" />}
                      {log.action === 'UPDATE' && <Edit className="w-3 h-3 text-indigo-500" />}
                      {log.action === 'DELETE' && <Trash2 className="w-3 h-3 text-red-500" />}
                      <div>
                        <p>
                          <span className="font-medium">Action:</span> {log.action}
                        </p>
                        <p>
                          <span className="font-medium">User:</span> {log.userId?.username || 'Unknown'}
                        </p>
                        <p>
                          <span className="font-medium">Time:</span>{' '}
                          {new Date(log.createdAt).toLocaleString('en-US', {
                            timeZone: 'Asia/Karachi',
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                        </p>
                      </div>
                    </div>
                    {log.changes && (
                      <div className="mt-1">
                        <p className="font-medium">Changes:</p>
                        <div className="bg-white p-1 rounded border border-gray-100">
                          {log.action === 'CREATE' ? (
                            <ul className="space-y-1">
                              {Object.entries(log.changes.newData || {}).map(([key, value]) => (
                                <li key={key} className="flex justify-between">
                                  <span className="font-medium capitalize">{key}:</span>
                                  <span>{JSON.stringify(value) || 'N/A'}</span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <ul className="space-y-1">
                              {Object.entries(log.changes).map(([key, change]) => (
                                <li key={key} className="flex justify-between">
                                  <span className="font-medium capitalize">{key}:</span>
                                  <span>
                                    {JSON.stringify(change.old) || 'N/A'} →{' '}
                                    {JSON.stringify(change.new) || 'N/A'}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div className="mt-3 flex justify-end">
              <button
                onClick={closeModal}
                className="px-3 py-1 bg-indigo-600 text-white rounded hover:bg-indigo-700 text-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}




      {products.length > 0 && totalPages > 1 && (
        <div className="flex flex-col sm:flex-row justify-between items-center bg-white rounded-lg shadow p-4 text-sm">
          <div className="text-gray-600 mb-2 sm:mb-0">
            Showing {(page - 1) * limit + 1} to {Math.min(page * limit, applyClientFilters(allProducts).length)} of {applyClientFilters(allProducts).length} items
          </div>
          <div className="flex space-x-1">
            <button
              onClick={() => handlePageChange(page - 1)}
              disabled={page === 1}
              className="px-3 py-1 bg-indigo-600 text-white rounded hover:bg-indigo-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-xs transition-colors"
            >
              Previous
            </button>
            {[...Array(Math.min(totalPages, 5))].map((_, i) => {
              let pageNum;
              if (totalPages <= 5) {
                pageNum = i + 1;
              } else if (page <= 3) {
                pageNum = i + 1;
              } else if (page >= totalPages - 2) {
                pageNum = totalPages - 4 + i;
              } else {
                pageNum = page - 2 + i;
              }
              return (
                <button
                  key={i}
                  onClick={() => handlePageChange(pageNum)}
                  className={`px-3 py-1 rounded text-xs transition-colors ${
                    page === pageNum 
                      ? 'bg-indigo-600 text-white font-medium' 
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}
            <button
              onClick={() => handlePageChange(page + 1)}
              disabled={page === totalPages}
              className="px-3 py-1 bg-indigo-600 text-white rounded hover:bg-indigo-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-xs transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}