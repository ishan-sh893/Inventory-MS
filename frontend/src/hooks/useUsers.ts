import { getUsers } from '../lib/api';
import { usePaginatedData } from './usePaginatedData';

export function useUsers() {
  return usePaginatedData<any>(getUsers);
}
