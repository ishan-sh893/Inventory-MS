import { getSuppliers } from '../lib/api';
import { usePaginatedData } from './usePaginatedData';

export function useSuppliers() {
  return usePaginatedData<any>(getSuppliers);
}
