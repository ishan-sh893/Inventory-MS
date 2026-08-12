import { useState, useCallback, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';

export function usePaginatedData<T>(fetcher: (page: number, limit: number, search: string) => Promise<any>) {
    const [data, setData] = useState<T[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [limit, setLimitState] = useState(() => {
        const saved = localStorage.getItem('app_pagination_limit');
        return saved ? parseInt(saved, 10) : 10;
    });
    const setLimit = (newLimit: number) => {
        setLimitState(newLimit);
        localStorage.setItem('app_pagination_limit', newLimit.toString());
    };
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const { token, authVersion } = useAuth();

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        setData([]);
        try {
            const res = await fetcher(page, limit, search);
            setData(res.data || res);
            setTotal(res.totalRecords ?? res.total ?? res.length ?? 0);
        } catch (err: any) {
            setError(err.message || 'Failed to fetch data');
        } finally {
            setLoading(false);
        }
    }, [fetcher, page, limit, search, token, authVersion]);

    useEffect(() => {
        const timeout = setTimeout(() => {
            loadData();
        }, 300); // 300ms debounce on search
        return () => clearTimeout(timeout);
    }, [loadData]);

    // Helpers for optimistic updates
    const prependItem = (item: T) => setData(prev => [item, ...prev]);
    const updateItemById = (id: string, updater: Partial<T> | ((old: T) => T)) => {
        setData(prev => prev.map((it: any) => {
            if (!it) return it;
            const key = it._id || it.id;
            if (String(key) === String(id)) {
                if (typeof updater === 'function') return (updater as (old: T) => T)(it);
                return { ...it, ...(updater as Partial<T>) };
            }
            return it;
        }));
    };
    const removeItemById = (id: string) => {
        let removed: T | null = null;
        setData(prev => {
            const next = prev.filter((it: any) => {
                const key = it._id || it.id;
                if (String(key) === String(id)) {
                    removed = it;
                    return false;
                }
                return true;
            });
            return next;
        });
        return removed;
    };

    return { 
        data, total, page, setPage, limit, setLimit, search, setSearch, 
        loading, error, refetch: loadData, setData, prependItem, updateItemById, removeItemById
    };
}
