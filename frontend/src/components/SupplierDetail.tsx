import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getSupplier, getSupplierPurchases, getSupplierReturns } from '../lib/api';
import { ArrowLeft, Truck, Phone, Mail, MapPin, Package, CreditCard, DollarSign, Calendar, Eye } from 'lucide-react';
import { format } from 'date-fns';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';

export function SupplierDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [supplier, setSupplier] = useState<any>(null);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [returns, setReturns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        if (!id) return;
        const [supplierRes, purchasesRes, returnsRes] = await Promise.all([
          getSupplier(id),
          getSupplierPurchases(id, 1, 100),
          getSupplierReturns(id, 1, 100)
        ]);
        setSupplier(supplierRes.data || supplierRes);
        setPurchases(purchasesRes.data || []);
        setReturns(returnsRes.data || []);
      } catch (error) {
        console.error('Failed to fetch supplier details', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-[calc(100vh-4rem)] bg-gray-50/50 dark:bg-gray-900/10">
        <div className="animate-pulse flex flex-col items-center">
          <div className="w-12 h-12 border-4 border-t-[#5A67D8] border-[#5A67D8]/20 rounded-full animate-spin mb-4"></div>
          <p className="text-gray-500 font-medium">Loading supplier details...</p>
        </div>
      </div>
    );
  }

  if (!supplier) {
    return (
      <div className="flex flex-col justify-center items-center h-[calc(100vh-4rem)] bg-gray-50/50 dark:bg-gray-900/10">
        <p className="text-gray-500 mb-4 font-medium">Supplier not found</p>
        <button 
          onClick={() => navigate('/suppliers')}
          className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Suppliers
        </button>
      </div>
    );
  }

  const totalPurchases = purchases.length;
  const totalSpent = purchases.reduce((sum, p) => sum + (p.totalCost || 0), 0);
  // Outstanding = sum of pending purchases (if status field exists)
  const outstanding = purchases.reduce((sum, p) => {
    if (p.status === 'Pending' || p.status === 'pending') return sum + (p.totalCost || 0);
    return sum;
  }, 0);
  const lastPurchaseDate = purchases.length > 0 
    ? format(new Date(purchases[0].purchaseDate || purchases[0].createdAt), 'M/d/yyyy')
    : '—';

  return (
    <div className="space-y-6 px-4 sm:px-6 lg:px-8 py-6 bg-gray-50/50 dark:bg-gray-900/10 min-h-[calc(100vh-4rem)]">
      
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => navigate('/suppliers')}
            className="p-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-gray-600 dark:text-gray-300" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 tracking-tight flex items-center gap-3">
              {supplier.name}
              <span className="px-2.5 py-0.5 rounded text-[12px] font-semibold bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                Active
              </span>
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Supplier Details & History</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Info Card */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-6 flex items-center gap-2">
              <Truck className="w-5 h-5 text-[#5A67D8]" />
              Contact Information
            </h2>
            
            <div className="space-y-5">
              <div>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1 uppercase tracking-wider">Contact Person</p>
                <p className="text-[15px] font-medium text-gray-900 dark:text-gray-100">{supplier.contactPerson || supplier.contactInfo || '—'}</p>
              </div>
              
              <div className="flex items-start gap-3">
                <div className="p-2 bg-gray-50 dark:bg-gray-900 rounded-md">
                  <Phone className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                </div>
                <div>
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-0.5">Phone</p>
                  <p className="text-[14px] text-gray-800 dark:text-gray-200">{supplier.phone || '+977 987-456-1230'}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="p-2 bg-gray-50 dark:bg-gray-900 rounded-md">
                  <Mail className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                </div>
                <div>
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-0.5">Email</p>
                  <p className="text-[14px] text-gray-800 dark:text-gray-200">{supplier.email || '—'}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="p-2 bg-gray-50 dark:bg-gray-900 rounded-md">
                  <MapPin className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                </div>
                <div>
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-0.5">Address</p>
                  <p className="text-[14px] text-gray-800 dark:text-gray-200">{supplier.address || '—'}</p>
                  {supplier.country && <p className="text-[13px] text-gray-500 mt-0.5">{supplier.country}</p>}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Stats & Tables */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Stats Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700">
              <div className="flex items-center gap-2 mb-2 text-gray-500 dark:text-gray-400">
                <Package className="w-4 h-4" />
                <p className="text-xs font-medium tracking-wide">Total Purchases</p>
              </div>
              <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{totalPurchases}</p>
            </div>
            
            <div className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700">
              <div className="flex items-center gap-2 mb-2 text-gray-500 dark:text-gray-400">
                <CreditCard className="w-4 h-4" />
                <p className="text-xs font-medium tracking-wide">Total Spent</p>
              </div>
              <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">Rs. {totalSpent.toLocaleString(undefined, {minimumFractionDigits: 2})}</p>
            </div>
            
            <div className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700">
              <div className="flex items-center gap-2 mb-2 text-gray-500 dark:text-gray-400">
                <DollarSign className="w-4 h-4" />
                <p className="text-xs font-medium tracking-wide">Outstanding</p>
              </div>
              <p className="text-2xl font-bold text-red-600 dark:text-red-400">Rs. {outstanding.toLocaleString(undefined, {minimumFractionDigits: 2})}</p>
            </div>

            <div className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700">
              <div className="flex items-center gap-2 mb-2 text-gray-500 dark:text-gray-400">
                <Calendar className="w-4 h-4" />
                <p className="text-xs font-medium tracking-wide">Last Purchase</p>
              </div>
              <p className="text-lg font-bold text-gray-900 dark:text-gray-100 mt-1.5">{lastPurchaseDate}</p>
            </div>
          </div>

          {/* Tabs for Purchases and Returns */}
          <Tabs defaultValue="purchases" className="w-full">
            <TabsList className="mb-4">
              <TabsTrigger value="purchases">Purchase Records</TabsTrigger>
              <TabsTrigger value="returns">Purchase Returns</TabsTrigger>
            </TabsList>
            
            <TabsContent value="purchases">
              <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">Purchase Records</h3>
                <div className="border border-gray-100 dark:border-gray-700 rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                      <thead className="bg-gray-50 dark:bg-gray-900 text-gray-600 dark:text-gray-400 border-b border-gray-100 dark:border-gray-700">
                        <tr>
                          <th className="px-4 py-3 font-medium">Purchase ID</th>
                          <th className="px-4 py-3 font-medium">Date</th>
                          <th className="px-4 py-3 font-medium">Products</th>
                          <th className="px-4 py-3 font-medium text-right">Quantity</th>
                          <th className="px-4 py-3 font-medium text-right">Total Amount</th>
                          <th className="px-4 py-3 font-medium text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                        {purchases.length > 0 ? (
                          purchases.map((p) => {
                            return (
                              <tr key={p._id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/50 transition-colors">
                                <td className="px-4 py-3 text-[#5A67D8] font-medium">{p.invoiceNo || p._id.substring(0, 8).toUpperCase()}</td>
                                <td className="px-4 py-3 text-gray-900 dark:text-gray-200">
                                  {format(new Date(p.purchaseDate || p.createdAt), 'M/d/yyyy')}
                                </td>
                                <td className="px-4 py-3 text-gray-900 dark:text-gray-200 max-w-[200px] truncate" title={p.product?.name}>
                                  {p.product?.name || 'Unknown'}
                                </td>
                                <td className="px-4 py-3 text-gray-900 dark:text-gray-200 text-right">{p.quantity}</td>
                                <td className="px-4 py-3 font-medium text-right">Rs. {(p.totalCost || 0).toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                                <td className="px-4 py-3 text-center">
                                  <span className={`px-2 py-0.5 rounded text-[11px] font-medium uppercase tracking-wider ${
                                    p.status === 'Pending' ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' :
                                    p.status === 'Cancelled' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' :
                                    'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                                  }`}>
                                    {p.status || 'Completed'}
                                  </span>
                                </td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                              No purchase records found for this supplier.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="returns">
              <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">Purchase Returns</h3>
                <div className="border border-gray-100 dark:border-gray-700 rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                      <thead className="bg-gray-50 dark:bg-gray-900 text-gray-600 dark:text-gray-400 border-b border-gray-100 dark:border-gray-700">
                        <tr>
                          <th className="px-4 py-3 font-medium">Return ID</th>
                          <th className="px-4 py-3 font-medium">Date</th>
                          <th className="px-4 py-3 font-medium">Product</th>
                          <th className="px-4 py-3 font-medium text-right">Quantity</th>
                          <th className="px-4 py-3 font-medium text-center">Reason</th>
                          <th className="px-4 py-3 font-medium text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                        {returns.length > 0 ? (
                          returns.map((r) => (
                            <tr key={r._id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/50 transition-colors">
                              <td className="px-4 py-3 text-[#5A67D8] font-medium">{r._id.substring(0, 8).toUpperCase()}</td>
                              <td className="px-4 py-3 text-gray-900 dark:text-gray-200">
                                {format(new Date(r.returnDate || r.createdAt), 'M/d/yyyy')}
                              </td>
                              <td className="px-4 py-3 text-gray-900 dark:text-gray-200">{r.product?.name || 'Unknown Product'}</td>
                              <td className="px-4 py-3 text-gray-900 dark:text-gray-200 text-right">{r.quantity || r.returnQty}</td>
                              <td className="px-4 py-3 text-center">{r.reason || '—'}</td>
                              <td className="px-4 py-3 text-center">
                                <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                                  r.status === 'Pending' ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' :
                                  r.status === 'Refunded' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' :
                                  'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                                }`}>
                                  {r.status || 'Pending'}
                                </span>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                              No purchase returns found for this supplier.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
          
        </div>
      </div>
    </div>
  );
}

