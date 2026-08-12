/// <reference types="vite/client" />
export const API_BASE = import.meta.env.VITE_API_BASE || '/api';

import axiosInstance from '../services/axios';

export async function downloadServerInventoryPdf(): Promise<void> {
  const res = await axiosInstance.get('/reports/inventory.pdf', { responseType: 'blob' });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'inventory-report.pdf';
  a.click();
  URL.revokeObjectURL(url);
}

// Utility wrapper around axios instance to keep previous fetchAPI behavior
async function fetchAPI(endpoint: string, options: { method?: string; data?: any } = {}) {
  try {
    const method = (options.method || 'GET').toLowerCase() as any;
    if (options.data) {
      console.log(`[API] ${method.toUpperCase()} ${endpoint} Payload:`, options.data);
    }
    const res = await axiosInstance.request({ url: endpoint, method, data: options.data });
    return res.data;
  } catch (err: any) {
    const data = err?.response?.data;
    let msg = data?.message || err.message || 'API Error';
    if (data?.message === 'Validation failed' && data?.errors?.fieldErrors) {
      const fe = data.errors.fieldErrors as Record<string, string[] | undefined>;
      const parts = Object.entries(fe).flatMap(([k, v]) =>
        Array.isArray(v) ? v.map((x) => `${k}: ${x}`) : [],
      );
      if (parts.length) msg = parts.join('; ');
    }
    throw new Error(msg);
  }
}

// --- Auth API ---
interface PaginationParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  sort?: string;
}

const buildQuery = (params: PaginationParams | number = 1, limit = 10, search = '', status = '', sort = '') => {
  let page = 1;
  let l = limit;
  let s = search || '';
  let st = status || '';
  let so = sort || '';

  if (typeof params === 'object') {
    page = params.page || 1;
    l = params.limit || limit;
    s = params.search || '';
    st = params.status || '';
    so = params.sort || '';
  } else {
    page = params;
  }

  const parts: string[] = [];
  parts.push(`page=${page}`);
  parts.push(`limit=${l}`);
  if (s) parts.push(`search=${encodeURIComponent(s)}`);
  if (st) parts.push(`status=${encodeURIComponent(st)}`);
  if (so) parts.push(`sort=${encodeURIComponent(so)}`);
  return `?${parts.join('&')}`;
};

export const login = (data: any) => fetchAPI('/auth/login', { method: 'POST', data });
export const register = (data: any) => fetchAPI('/auth/register', { method: 'POST', data });

// --- Password Reset API (New) ---
interface ForgotPasswordResponse {
  message?: string;
  success?: boolean;
  // Note: Verification code is NEVER returned
  // It's only sent via email for security
}

interface VerifyCodeResponse {
  message?: string;
  verified?: boolean;
  remainingAttempts?: number;
}

interface ResetPasswordResponse {
  message?: string;
  success?: boolean;
}

export const requestPasswordReset = (data: { email: string }): Promise<ForgotPasswordResponse> =>
  fetchAPI('/auth/request-reset', { method: 'POST', data });

export const verifyResetCode = (data: { email: string; code: string }): Promise<VerifyCodeResponse> =>
  fetchAPI('/auth/verify-code', { method: 'POST', data });

export const resetPasswordWithCode = (data: { email: string; code: string; newPassword: string }): Promise<ResetPasswordResponse> =>
  fetchAPI('/auth/reset-password-with-code', { method: 'POST', data });

// --- Legacy Password Reset API (Backward Compatible) ---
interface LegacyForgotPasswordResponse {
  message?: string;
  testCode?: string;
}

export const forgotPassword = (data: any): Promise<LegacyForgotPasswordResponse> =>
  fetchAPI('/auth/forgot-password', { method: 'POST', data });
export const resetPassword = (data: any) => fetchAPI('/auth/reset-password', { method: 'POST', data });

// --- Products API ---
export const getProducts = (page = 1, limit = 10, search = '', storeId?: string) => {
  let q = buildQuery(page, limit, search);
  if (storeId) q += `&storeId=${storeId}`;
  return fetchAPI(`/products${q}`);
};
// Fetch products filtered by category (server should support `category` query param)
export const getProductsByCategory = (categoryId: string, page = 1, limit = 1000, search = '') => {
  let q = buildQuery(page, limit, search);
  q += `&category=${encodeURIComponent(categoryId)}`;
  return fetchAPI(`/products${q}`);
};
export const getLowStockProducts = (page = 1, limit = 25) => fetchAPI(`/products/low-stock${buildQuery(page, limit)}`);
export const createProduct = (data: any) => fetchAPI('/products', { method: 'POST', data });
export const updateProduct = (id: string, data: any) => fetchAPI(`/products/${id}`, { method: 'PUT', data });
export const deleteProduct = (id: string) => fetchAPI(`/products/${id}`, { method: 'DELETE' });
export const updateProductStock = (id: string, stockQuantity: number) => fetchAPI(`/products/${id}/stock`, { method: 'PATCH', data: { stockQuantity } });

// --- Categories API ---
export const getCategories = (page = 1, limit = 10, search = '') => fetchAPI(`/categories${buildQuery(page, limit, search)}`);
export const createCategory = (data: any) => fetchAPI('/categories', { method: 'POST', data });
export const updateCategory = (id: string, data: any) => fetchAPI(`/categories/${id}`, { method: 'PUT', data });
export const deleteCategory = (id: string) => fetchAPI(`/categories/${id}`, { method: 'DELETE' });

// --- Orders API ---
export const getOrders = (page = 1, limit = 10, search = '', status = '', sort = '') => fetchAPI(`/orders${buildQuery(page, limit, search, status, sort)}`);
export const createOrder = (data: any) => fetchAPI('/orders', { method: 'POST', data });
export const updateOrderStatus = (id: string, status: string) => fetchAPI(`/orders/${id}/status`, { method: 'PUT', data: { status } });
export const updateOrder = (id: string, data: any) => fetchAPI(`/orders/${id}`, { method: 'PUT', data });
export const deleteOrder = (id: string) => fetchAPI(`/orders/${id}`, { method: 'DELETE' });
export const getOrder = (id: string) => fetchAPI(`/orders/${id}`);

// --- Suppliers API ---
export const getSuppliers = (page = 1, limit = 10, search = '') => fetchAPI(`/suppliers${buildQuery(page, limit, search)}`);
export const getSupplier = (id: string) => fetchAPI(`/suppliers/${id}`);
export const getSupplierPurchases = (id: string, page = 1, limit = 10) => fetchAPI(`/purchases?supplier=${id}&page=${page}&limit=${limit}`);
export const getSupplierOrders = (id: string, page = 1, limit = 100) => fetchAPI(`/orders?supplier=${id}&page=${page}&limit=${limit}`);
export const getSupplierReturns = (id: string, page = 1, limit = 100) => fetchAPI(`/purchase-returns?supplier=${id}&page=${page}&limit=${limit}`);
export const createSupplier = (data: any) => fetchAPI('/suppliers', { method: 'POST', data });
export const updateSupplier = (id: string, data: any) => fetchAPI(`/suppliers/${id}`, { method: 'PUT', data });
export const deleteSupplier = (id: string) => fetchAPI(`/suppliers/${id}`, { method: 'DELETE' });


// --- Sales Returns API ---
export const getSaleReturns = (page = 1, limit = 10, search = '') => fetchAPI(`/sales-returns${buildQuery(page, limit, search)}`);
export const createSaleReturn = (data: any) => fetchAPI('/sales-returns', { method: 'POST', data });
export const updateSaleReturnStatus = (id: string, status: string) => fetchAPI(`/sales-returns/${id}/status`, { method: 'PATCH', data: { status } });
export const deleteSaleReturn = (id: string) => fetchAPI(`/sales-returns/${id}`, { method: 'DELETE' });

// --- Purchase Returns API ---
export const getPurchaseReturns = (page = 1, limit = 10, search = '') => fetchAPI(`/purchase-returns${buildQuery(page, limit, search)}`);
export const createPurchaseReturn = (data: any) => fetchAPI('/purchase-returns', { method: 'POST', data });
export const updatePurchaseReturnStatus = (id: string, status: string) => fetchAPI(`/purchase-returns/${id}/status`, { method: 'PATCH', data: { status } });
export const deletePurchaseReturn = (id: string) => fetchAPI(`/purchase-returns/${id}`, { method: 'DELETE' });

// --- Users API ---
export const getProfile = () => fetchAPI('/users/profile');
export const updateProfile = (data: any) => fetchAPI('/users/profile', { method: 'PUT', data });
export const getUsers = (page = 1, limit = 10, search = '') => fetchAPI(`/users${buildQuery(page, limit, search)}`);
export const updateUser = (id: string, data: any) => fetchAPI(`/users/${id}`, { method: 'PUT', data });
export const deleteUser = (id: string) => fetchAPI(`/users/${id}`, { method: 'DELETE' });
export const getStores = () => fetchAPI('/stores');
export const getStoreStats = (storeId: string) => fetchAPI(`/stores/${storeId}/stats`);
export const assignStoreToUser = (storeId: string, userId: string) =>
  fetchAPI(`/stores/${storeId}/assign-staff`, { method: 'POST', data: { userId } });
export const removeStoreFromUser = (storeId: string, userId: string) =>
  fetchAPI(`/stores/${storeId}/remove-staff/${userId}`, { method: 'DELETE' });
export const getStoreStaff = (storeId: string) => fetchAPI(`/stores/${storeId}/staff`);

// --- Purchases API ---
export const getPurchases = (page = 1, limit = 10, search = '') => fetchAPI(`/purchases${buildQuery(page, limit, search)}`);
export const createPurchase = (data: any) => fetchAPI('/purchases', { method: 'POST', data });

// --- Sales API ---
export const getSales = (page = 1, limit = 10, search = '') => fetchAPI(`/sales${buildQuery(page, limit, search)}`);
export const createSale = (data: any) => fetchAPI('/sales', { method: 'POST', data });

// --- Dashboard API ---
export const getDashboardStats = () => fetchAPI('/dashboard');
export const getNotificationSummary = () => fetchAPI('/dashboard/notifications/summary');

// --- Activity logs (admin) ---
export const getActivityLogs = (page = 1, limit = 25, resource?: string) => {
  const base = buildQuery(page, limit);
  const q = resource ? `${base}&resource=${encodeURIComponent(resource)}` : base;
  return fetchAPI(`/activity-logs${q}`);
};

export const getProfitReport = () => fetchAPI('/reports/profit');
export const adjustInventory = (data: { productId: string; quantity: number; reason: string; notes?: string }) => 
  fetchAPI('/inventory/adjust', { method: 'POST', data });


export const getStockLedger = (params: {
  page?: number;
  limit?: number;
  product?: string;
  source?: string;
  warehouse?: string;
  actor?: string;
  dateFrom?: string;
  dateTo?: string;
  direction?: string;
  search?: string;
} = {}) => {
  const { page = 1, limit = 25, product, source, warehouse, actor, dateFrom, dateTo, direction, search } = params;
  let q = buildQuery(page, limit);
  if (product)   q += `&product=${encodeURIComponent(product)}`;
  if (source && source !== '__all') q += `&source=${encodeURIComponent(source)}`;
  if (warehouse) q += `&warehouse=${encodeURIComponent(warehouse)}`;
  if (actor)     q += `&actor=${encodeURIComponent(actor)}`;
  if (dateFrom)  q += `&dateFrom=${encodeURIComponent(dateFrom)}`;
  if (dateTo)    q += `&dateTo=${encodeURIComponent(dateTo)}`;
  if (direction) q += `&direction=${encodeURIComponent(direction)}`;
  if (search)    q += `&search=${encodeURIComponent(search)}`;
  return fetchAPI(`/stock-ledger${q}`);
};

export const getStockLedgerSummary = (params: {
  product?: string;
  source?: string;
  dateFrom?: string;
  dateTo?: string;
} = {}) => {
  const qs = Object.entries(params)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}=${encodeURIComponent(v!)}`)
    .join('&');
  return fetchAPI(`/stock-ledger/summary${qs ? '?' + qs : ''}`);
};

export const downloadStockLedgerCsv = async (params: Record<string, string> = {}) => {
  const qs = Object.entries(params)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  
  const endpoint = `/stock-ledger/export/csv${qs ? '?' + qs : ''}`;
  const res = await axiosInstance.get(endpoint, { responseType: 'blob' });
  
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = `stock-ledger-${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
};

export const getWarehouses = () => fetchAPI('/warehouses');

// --- Batches API ---
export const getProductBatches = (productId: string) => fetchAPI(`/batches/${productId}`);
export const getBatchInventoryReport = () => fetchAPI('/batches/report');

