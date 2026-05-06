import { getOrders } from '../lib/api';
import { usePaginatedData } from './usePaginatedData';

export function useOrders() {
    return usePaginatedData<any>(getOrders);
}
