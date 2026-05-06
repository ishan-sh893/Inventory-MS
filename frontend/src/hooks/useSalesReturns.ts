import { getSaleReturns } from '../lib/api';
import { usePaginatedData } from './usePaginatedData';

export function useSalesReturns() {
  return usePaginatedData<any>(getSaleReturns);
}
