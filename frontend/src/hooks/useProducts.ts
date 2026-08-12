import { useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { getProducts } from '../lib/api';
import { usePaginatedData } from './usePaginatedData';

export function useProducts() {
    const location = useLocation();
    const searchParams = new URLSearchParams(location.search);
    const storeId = searchParams.get('storeId') || undefined;
    
    const fetcher = useCallback((page: number, limit: number, search: string) => 
        getProducts(page, limit, search, storeId), [storeId]);

    return usePaginatedData<any>(fetcher);
}
