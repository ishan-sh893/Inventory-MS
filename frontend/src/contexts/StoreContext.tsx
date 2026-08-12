import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useAuth } from './AuthContext';

export interface Store {
  _id: string;
  name: string;
  address?: string;
  city?: string;
  country?: string;
  phone?: string;
  email?: string;
  currency: string;
  status: string;
}

interface StoreContextType {
  activeStore: Store | null;
  setActiveStore: (store: Store) => void;
  availableStores: Store[];
  setAvailableStores: (stores: Store[]) => void;
  isLoading: boolean;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

import axiosInstance from '../services/axios';

export const StoreProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const [activeStore, setActiveStoreState] = useState<Store | null>(null);
  const [availableStores, setAvailableStores] = useState<Store[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // When user logs in or changes, reset or fetch stores
  useEffect(() => {
    if (!user) {
      setActiveStoreState(null);
      setAvailableStores([]);
      setIsLoading(false);
      return;
    }

    const fetchStores = async () => {
      setIsLoading(true);
      try {
        const response = await axiosInstance.get('/stores');
        
        if (response.data) {
          const stores = response.data;
          setAvailableStores(stores);
          
          // Auto-select store logic
          const savedStoreId = localStorage.getItem('activeStoreId');
          if (savedStoreId) {
            const store = stores.find((s: Store) => s._id === savedStoreId);
            if (store) {
              setActiveStoreState(store);
              return;
            }
          }
          
          if (stores.length > 0) {
            setActiveStoreState(stores[0]);
            localStorage.setItem('activeStoreId', stores[0]._id);
          }
        }
      } catch (error) {
        console.error('Failed to fetch stores:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStores();
  }, [user]);

  const setActiveStore = (store: Store) => {
    setActiveStoreState(store);
    localStorage.setItem('activeStoreId', store._id);
  };

  return (
    <StoreContext.Provider
      value={{
        activeStore,
        setActiveStore,
        availableStores,
        setAvailableStores,
        isLoading
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (context === undefined) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
};
