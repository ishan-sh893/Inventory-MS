import React, { useState, useEffect, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './dialog';
import { Button } from './button';
import { Input } from './input';
import { Search, AlertCircle, ShoppingCart, Plus, Minus, X, Check } from 'lucide-react';
import { getProducts, getProductsByCategory, getCategories } from '../../lib/api';
import { formatCurrency } from '../../utils/formatCurrency';
import { toast } from 'sonner';

export interface SelectedProduct {
  product: any;
  quantity: number;
}

interface ProductSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (selectedProducts: SelectedProduct[]) => void;
  context?: 'sales' | 'purchase' | 'orders';
}

export function ProductSelectionModal({ isOpen, onClose, onConfirm, context = 'orders' }: ProductSelectionModalProps) {
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  
  // Filters and Pagination
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('__all__');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 12;

  // Selected Products state
  // Using a Record for easy lookup by product ID
  const [selectedMap, setSelectedMap] = useState<Record<string, SelectedProduct>>({});

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setSelectedCategory('__all__');
      setPage(1);
      setSelectedMap({});
      fetchCategories();
    }
  }, [isOpen]);

  // Fetch products when filters/page change
  useEffect(() => {
    if (isOpen) {
      fetchProducts();
    }
  }, [isOpen, search, selectedCategory, page]);

  const fetchCategories = async () => {
    setCategoriesLoading(true);
    try {
      const res = await getCategories(1, 100);
      const list = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      const filtered = list.filter((c: any) => c?.name && !/^demo/i.test(c.name));
      setCategories(filtered);
    } catch (err) {
      console.error('Failed to load categories', err);
    } finally {
      setCategoriesLoading(false);
    }
  };

  const fetchProducts = async () => {
    setLoading(true);
    try {
      let res;
      if (selectedCategory === '__all__') {
        res = await getProducts(page, limit, search);
      } else {
        res = await getProductsByCategory(selectedCategory, page, limit, search);
      }
      
      const list = res?.data ?? (Array.isArray(res) ? res : []);
      setProducts(Array.isArray(list) ? list : []);
      setTotal(Number(res?.totalRecords || res?.total || list.length || 0));
    } catch (err) {
      console.error('Failed to load products', err);
      toast.error('Failed to load products');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleProduct = (product: any) => {
    const pid = String(product._id || product.id);
    
    // Validate stock for sales/orders
    if ((context === 'sales' || context === 'orders') && (product.stockQuantity === undefined || product.stockQuantity <= 0)) {
      toast.error('Product is out of stock!');
      return;
    }

    setSelectedMap(prev => {
      const newMap = { ...prev };
      if (newMap[pid]) {
        delete newMap[pid];
      } else {
        newMap[pid] = { product, quantity: 1 };
      }
      return newMap;
    });
  };

  const handleUpdateQuantity = (product: any, delta: number) => {
    const pid = String(product._id || product.id);
    setSelectedMap(prev => {
      if (!prev[pid]) return prev;
      
      const currentQty = prev[pid].quantity;
      const newQty = currentQty + delta;
      
      if (newQty < 1) {
        const newMap = { ...prev };
        delete newMap[pid];
        return newMap;
      }
      
      // Stock validation
      if ((context === 'sales' || context === 'orders') && newQty > product.stockQuantity) {
        toast.error(`Only ${product.stockQuantity} units available in stock.`);
        return prev;
      }
      
      return {
        ...prev,
        [pid]: { ...prev[pid], quantity: newQty }
      };
    });
  };

  const handleSetExactQuantity = (product: any, qtyStr: string) => {
    const pid = String(product._id || product.id);
    const qty = parseInt(qtyStr, 10);
    
    if (isNaN(qty) || qty < 1) return;
    
    // Stock validation
    if ((context === 'sales' || context === 'orders') && qty > product.stockQuantity) {
      toast.error(`Only ${product.stockQuantity} units available in stock.`);
      return;
    }

    setSelectedMap(prev => {
      if (!prev[pid]) return prev;
      return {
        ...prev,
        [pid]: { ...prev[pid], quantity: qty }
      };
    });
  };

  const handleConfirm = () => {
    const selectedList = Object.values(selectedMap);
    if (selectedList.length === 0) {
      toast.error('Please select at least one product.');
      return;
    }
    onConfirm(selectedList);
    onClose();
  };

  const selectedCount = Object.keys(selectedMap).length;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent aria-describedby={undefined} className="sm:max-w-5xl max-h-[95vh] flex flex-col p-0 overflow-hidden" style={{ maxWidth: '1000px' }}>
        <DialogHeader className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
          <div className="flex justify-between items-center">
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-amber-500" />
              Select Products
              {selectedCount > 0 && (
                <span className="bg-amber-500 text-white text-xs font-bold px-2 py-0.5 rounded-full ml-2">
                  {selectedCount} selected
                </span>
              )}
            </DialogTitle>
          </div>
        </DialogHeader>

        <div className="flex flex-col md:flex-row flex-1 overflow-hidden h-[600px]">
          {/* Main Content Area (Products List) */}
          <div className="flex-1 flex flex-col min-w-0 border-r border-slate-200 dark:border-slate-800">
            {/* Filters */}
            <div className="p-4 space-y-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  placeholder="Search products by name, ID, or description..."
                  className="pl-9 bg-slate-50 dark:bg-slate-900"
                />
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
                <button
                  type="button"
                  onClick={() => { setSelectedCategory('__all__'); setPage(1); }}
                  className={`px-3 py-1.5 rounded-lg text-sm whitespace-nowrap transition-colors ${
                    selectedCategory === '__all__' 
                      ? 'bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 font-medium' 
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  All Categories
                </button>
                {categories.map((cat: any) => {
                  const cid = String(cat._id || cat.id);
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => { setSelectedCategory(cid); setPage(1); }}
                      className={`px-3 py-1.5 rounded-lg text-sm whitespace-nowrap transition-colors ${
                        selectedCategory === cid 
                          ? 'bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 font-medium' 
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Product Grid */}
            <div className="flex-1 overflow-y-auto p-4 bg-slate-50 dark:bg-slate-900/20">
              {loading ? (
                <div className="flex items-center justify-center h-full">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500"></div>
                </div>
              ) : products.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-400">
                  <AlertCircle className="w-12 h-12 mb-3 opacity-20" />
                  <p>No products found matching your criteria.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {products.map((product) => {
                    const pid = String(product._id || product.id);
                    const isSelected = !!selectedMap[pid];
                    const isOutOfStock = (context === 'sales' || context === 'orders') && (!product.stockQuantity || product.stockQuantity <= 0);

                    return (
                      <div 
                        key={pid}
                        className={`relative p-3 rounded-xl border transition-all ${
                          isSelected 
                            ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-500/10 shadow-sm' 
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 hover:border-amber-300'
                        } ${isOutOfStock ? 'opacity-60 grayscale' : 'cursor-pointer'}`}
                        onClick={() => !isOutOfStock && handleToggleProduct(product)}
                      >
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="font-semibold text-sm line-clamp-1 flex-1 pr-6" title={product.name}>
                            {product.name}
                          </h4>
                          <div className={`w-5 h-5 rounded border flex items-center justify-center absolute top-3 right-3 ${
                            isSelected ? 'bg-amber-500 border-amber-500 text-white' : 'border-slate-300 dark:border-slate-600'
                          }`}>
                            {isSelected && <Check className="w-3.5 h-3.5" />}
                          </div>
                        </div>

                        <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1 mt-3">
                          <div className="flex justify-between">
                            <span>Price:</span>
                            <span className="font-medium text-slate-900 dark:text-slate-100">
                              {formatCurrency(context === 'purchase' ? (product.costPrice || product.price) : product.price)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>Stock:</span>
                            <span className={`font-medium ${
                              isOutOfStock ? 'text-red-500' : 'text-emerald-600 dark:text-emerald-400'
                            }`}>
                              {product.stockQuantity || 0} units
                            </span>
                          </div>
                          {product.sku && (
                            <div className="flex justify-between">
                              <span>SKU:</span>
                              <span className="font-mono">{product.sku}</span>
                            </div>
                          )}
                        </div>

                        {/* Quantity Controls (shown only if selected) */}
                        {isSelected && (
                          <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700/50 flex items-center justify-between" onClick={e => e.stopPropagation()}>
                            <span className="text-xs font-medium">Qty:</span>
                            <div className="flex items-center gap-1">
                              <button 
                                onClick={() => handleUpdateQuantity(product, -1)}
                                className="w-6 h-6 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <input 
                                type="number" 
                                min="1"
                                value={selectedMap[pid].quantity}
                                onChange={(e) => handleSetExactQuantity(product, e.target.value)}
                                className="w-12 h-6 text-center text-sm font-medium bg-transparent border-none outline-none focus:ring-0 p-0"
                              />
                              <button 
                                onClick={() => handleUpdateQuantity(product, 1)}
                                className="w-6 h-6 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Pagination Controls */}
            <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex items-center justify-between text-sm">
              <div className="text-slate-500">
                Showing {products.length} of {total}
              </div>
              <div className="flex items-center gap-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  Prev
                </Button>
                <span className="px-2 font-medium">Page {page} of {totalPages}</span>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                >
                  Next
                </Button>
              </div>
            </div>
          </div>

          {/* Sidebar Area (Selected Summary) */}
          <div className="w-full md:w-[320px] lg:w-[380px] flex flex-col bg-slate-50 dark:bg-slate-900/50">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-semibold flex items-center justify-between">
              Selected Summary
              <span className="text-xs bg-slate-200 dark:bg-slate-800 px-2 py-1 rounded-full text-slate-600 dark:text-slate-300">
                {selectedCount} items
              </span>
            </div>
            
            <div className="flex-1 overflow-y-auto p-2">
              {selectedCount === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 p-6 text-center">
                  <ShoppingCart className="w-10 h-10 mb-3 opacity-20" />
                  <p className="text-sm">No products selected yet. Click on products to add them to your list.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {Object.values(selectedMap).map(({ product, quantity }) => {
                    const pid = String(product._id || product.id);
                    const price = context === 'purchase' ? (product.costPrice || product.price) : product.price;
                    
                    return (
                      <div key={pid} className="bg-white dark:bg-slate-950 p-3 rounded-lg border border-slate-200 dark:border-slate-800 shadow-sm relative pr-8">
                        <button 
                          onClick={() => handleToggleProduct(product)}
                          className="absolute right-2 top-2 p-1 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-md transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                        
                        <div className="font-medium text-sm line-clamp-1 mb-1 pr-4">{product.name}</div>
                        <div className="flex items-center justify-between text-xs mt-2">
                          <span className="text-slate-500">{quantity} × {formatCurrency(price)}</span>
                          <span className="font-bold text-slate-900 dark:text-slate-100">{formatCurrency(quantity * price)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-4">
              <div className="flex justify-between items-center text-sm">
                <span className="text-slate-500">Total Items:</span>
                <span className="font-medium">{Object.values(selectedMap).reduce((sum, item) => sum + item.quantity, 0)}</span>
              </div>
              <div className="flex justify-between items-center text-base">
                <span className="font-medium">Total Amount:</span>
                <span className="font-bold text-amber-600 dark:text-amber-500">
                  {formatCurrency(
                    Object.values(selectedMap).reduce((sum, { product, quantity }) => {
                      const p = context === 'purchase' ? (product.costPrice || product.price) : product.price;
                      return sum + (p * quantity);
                    }, 0)
                  )}
                </span>
              </div>
              
              <div className="flex gap-2 pt-2">
                <Button variant="outline" className="flex-1" onClick={onClose}>
                  Cancel
                </Button>
                <Button className="flex-1 bg-amber-500 hover:bg-amber-600 text-white border-0" onClick={handleConfirm}>
                  Confirm ({selectedCount})
                </Button>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
