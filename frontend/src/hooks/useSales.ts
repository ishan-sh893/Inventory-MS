import { getSales } from '../lib/api';
import { usePaginatedData } from './usePaginatedData';

export function useSales() {
    return usePaginatedData<any>(getSales);
}
