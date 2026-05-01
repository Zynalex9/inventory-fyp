import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { itemsApi, type ItemFilters } from '../api/items.api';

export const useItems = (filters: ItemFilters = {}) => {
  return useQuery({
    queryKey: ['items', filters],
    queryFn: () => itemsApi.getAll(filters).then(r => r.data.data),
    placeholderData: (prev) => prev,
  });
};

export const useItem = (id: string) => {
  return useQuery({
    queryKey: ['items', id],
    queryFn: () => itemsApi.getById(id).then(r => r.data.data),
    enabled: !!id,
  });
};

export const useItemTransactions = (id: string) => {
  return useQuery({
    queryKey: ['items', id, 'transactions'],
    queryFn: () => itemsApi.getTransactions(id).then(r => r.data.data),
    enabled: !!id,
  });
};

export const useLowStockItems = () => {
  return useQuery({
    queryKey: ['items', 'low-stock'],
    queryFn: () => itemsApi.getLowStock().then(r => r.data.data),
  });
};

export const useDeleteItem = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => itemsApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['items'] }),
  });
};
