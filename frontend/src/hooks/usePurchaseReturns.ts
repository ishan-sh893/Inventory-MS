import { getPurchaseReturns } from '../lib/api';
import { usePaginatedData } from './usePaginatedData';

export function usePurchaseReturns() {
  return usePaginatedData<any>(getPurchaseReturns);
}
