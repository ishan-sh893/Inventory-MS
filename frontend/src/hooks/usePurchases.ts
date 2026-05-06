import { getPurchases } from '../lib/api';
import { usePaginatedData } from './usePaginatedData';

export function usePurchases() {
    return usePaginatedData<any>(getPurchases);
}
