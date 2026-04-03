/// <reference types="vite/client" />
export const API_BASE = import.meta.env.VITE_API_BASE || '/api';

// Utility for making authenticated requests
async function fetchAPI(endpoint: string, options: RequestInit = {}) {
  const token = localStorage.getItem('token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    localStorage.removeItem('token');
    window.location.href = '/';
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || `API Error: ${response.status}`);
  }

  return data;
}

// --- Auth API ---
interface PaginationParams {
  page?: number;
  limit?: number;
  search?: string;
}

const buildQuery = (params: PaginationParams | number = 1, limit = 10, search = '') => {
  if (typeof params === 'object') {
    const { page = 1, limit: l = 10, search: s = '' } = params;
    return `?page=${page}&limit=${l}&search=${encodeURIComponent(s)}`;
  }
  return `?page=${params}&limit=${limit}&search=${encodeURIComponent(search)}`;
};

export const login = (data: any) => fetchAPI('/auth/login', { method: 'POST', body: JSON.stringify(data) });
export const register = (data: any) => fetchAPI('/auth/register', { method: 'POST', body: JSON.stringify(data) });
interface ForgotPasswordResponse {
  message?: string;
  testCode?: string;
}

export const forgotPassword = (data: any): Promise<ForgotPasswordResponse> =>
  fetchAPI('/auth/forgot-password', { method: 'POST', body: JSON.stringify(data) });
export const resetPassword = (data: any) => fetchAPI('/auth/reset-password', { method: 'POST', body: JSON.stringify(data) });

// --- Products API ---
export const getProducts = (page = 1, limit = 10, search = '') => fetchAPI(`/products${buildQuery(page, limit, search)}`);
export const createProduct = (data: any) => fetchAPI('/products', { method: 'POST', body: JSON.stringify(data) });
export const updateProduct = (id: string, data: any) => fetchAPI(`/products/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteProduct = (id: string) => fetchAPI(`/products/${id}`, { method: 'DELETE' });

// --- Categories API ---
export const getCategories = (page = 1, limit = 10, search = '') => fetchAPI(`/categories${buildQuery(page, limit, search)}`);
export const createCategory = (data: any) => fetchAPI('/categories', { method: 'POST', body: JSON.stringify(data) });
export const updateCategory = (id: string, data: any) => fetchAPI(`/categories/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteCategory = (id: string) => fetchAPI(`/categories/${id}`, { method: 'DELETE' });

// --- Orders API ---
export const getOrders = (page = 1, limit = 10, search = '') => fetchAPI(`/orders${buildQuery(page, limit, search)}`);
export const createOrder = (data: any) => fetchAPI('/orders', { method: 'POST', body: JSON.stringify(data) });
export const updateOrderStatus = (id: string, status: string) => fetchAPI(`/orders/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) });
export const updateOrder = (id: string, data: any) => fetchAPI(`/orders/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteOrder = (id: string) => fetchAPI(`/orders/${id}`, { method: 'DELETE' });
export const getOrder = (id: string) => fetchAPI(`/orders/${id}`);

// --- Suppliers API ---
export const getSuppliers = (page = 1, limit = 10, search = '') => fetchAPI(`/suppliers${buildQuery(page, limit, search)}`);
export const createSupplier = (data: any) => fetchAPI('/suppliers', { method: 'POST', body: JSON.stringify(data) });
export const updateSupplier = (id: string, data: any) => fetchAPI(`/suppliers/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteSupplier = (id: string) => fetchAPI(`/suppliers/${id}`, { method: 'DELETE' });

// --- Sales Returns API ---
export const getSaleReturns = (page = 1, limit = 10, search = '') => fetchAPI(`/sales-returns${buildQuery(page, limit, search)}`);
export const createSaleReturn = (data: any) => fetchAPI('/sales-returns', { method: 'POST', body: JSON.stringify(data) });
export const updateSaleReturnStatus = (id: string, status: string) => fetchAPI(`/sales-returns/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
export const deleteSaleReturn = (id: string) => fetchAPI(`/sales-returns/${id}`, { method: 'DELETE' });

// --- Purchase Returns API ---
export const getPurchaseReturns = (page = 1, limit = 10, search = '') => fetchAPI(`/purchase-returns${buildQuery(page, limit, search)}`);
export const createPurchaseReturn = (data: any) => fetchAPI('/purchase-returns', { method: 'POST', body: JSON.stringify(data) });
export const updatePurchaseReturnStatus = (id: string, status: string) => fetchAPI(`/purchase-returns/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
export const deletePurchaseReturn = (id: string) => fetchAPI(`/purchase-returns/${id}`, { method: 'DELETE' });

// --- Users API ---
export const getProfile = () => fetchAPI('/users/profile');
export const getUsers = (page = 1, limit = 10, search = '') => fetchAPI(`/users${buildQuery(page, limit, search)}`);
export const updateUser = (id: string, data: any) => fetchAPI(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteUser = (id: string) => fetchAPI(`/users/${id}`, { method: 'DELETE' });

// --- Purchases API ---
export const getPurchases = (page = 1, limit = 10, search = '') => fetchAPI(`/purchases${buildQuery(page, limit, search)}`);
export const createPurchase = (data: any) => fetchAPI('/purchases', { method: 'POST', body: JSON.stringify(data) });

// --- Sales API ---
export const getSales = (page = 1, limit = 10, search = '') => fetchAPI(`/sales${buildQuery(page, limit, search)}`);
export const createSale = (data: any) => fetchAPI('/sales', { method: 'POST', body: JSON.stringify(data) });

// --- Dashboard API ---
export const getDashboardStats = () => fetchAPI('/dashboard');
