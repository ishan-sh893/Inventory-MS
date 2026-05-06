import { getProducts } from '../lib/api';
import { usePaginatedData } from './usePaginatedData';

export function useProducts() {
    return usePaginatedData<any>(getProducts);
}
