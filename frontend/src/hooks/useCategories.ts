import { getCategories } from '../lib/api';
import { usePaginatedData } from './usePaginatedData';

export function useCategories() {
  return usePaginatedData<any>(getCategories);
}
