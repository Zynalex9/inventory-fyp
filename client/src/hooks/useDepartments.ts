import { useQuery } from '@tanstack/react-query';
import { departmentsApi } from '../api/departments.api';

export const useDepartments = () => {
  return useQuery({
    queryKey: ['departments'],
    queryFn: () => departmentsApi.getAll().then(r => r.data.data),
  });
};

export const useDepartmentCategories = (deptId: string) => {
  return useQuery({
    queryKey: ['departments', deptId, 'categories'],
    queryFn: () => departmentsApi.getCategories(deptId).then(r => r.data.data),
    enabled: !!deptId,
  });
};
