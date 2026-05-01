import { useState } from 'react';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { useDepartments } from '../hooks/useDepartments';
import { departmentsApi } from '../api/departments.api';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../store/authStore';
import { isAdmin } from '../utils/permissions';

const DepartmentsPage = () => {
  const { user } = useAuthStore();
  const [expanded, setExpanded] = useState<string | null>(null);
  const { data: departments = [], isLoading } = useDepartments();

  const { data: categories = [] } = useQuery({
    queryKey: ['departments', expanded, 'categories'],
    queryFn: () => departmentsApi.getCategories(expanded!).then(r => r.data.data),
    enabled: !!expanded,
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Departments</h1>
          <p className="text-sm text-gray-500 mt-0.5">{departments.length} departments</p>
        </div>
        {isAdmin(user) && (
          <button className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition">
            <Plus className="w-4 h-4" />Add Department
          </button>
        )}
      </div>

      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        {isLoading ? (
          <div className="p-10 text-center text-sm text-gray-400">Loading...</div>
        ) : departments.length === 0 ? (
          <div className="p-10 text-center text-sm text-gray-400">No departments found.</div>
        ) : (
          <div className="divide-y divide-gray-100">
            {departments.map((dept) => (
              <div key={dept.id}>
                <button
                  onClick={() => setExpanded(expanded === dept.id ? null : dept.id)}
                  className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    {expanded === dept.id
                      ? <ChevronDown className="w-4 h-4 text-gray-400" />
                      : <ChevronRight className="w-4 h-4 text-gray-400" />
                    }
                    <div>
                      <p className="text-sm font-medium text-gray-800">{dept.name}</p>
                      <p className="text-xs text-gray-400 mt-0.5">Code: {dept.code}</p>
                    </div>
                  </div>
                  {dept.description && (
                    <p className="text-xs text-gray-400 max-w-xs truncate">{dept.description}</p>
                  )}
                </button>

                {expanded === dept.id && (
                  <div className="bg-gray-50 border-t border-gray-100 px-8 py-3">
                    <p className="text-xs font-medium text-gray-500 mb-2 uppercase tracking-wide">Categories</p>
                    {categories.length === 0 ? (
                      <p className="text-sm text-gray-400">No categories yet.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {categories.map((cat) => (
                          <span key={cat.id} className="px-2.5 py-1 rounded-full text-xs font-medium bg-white border border-gray-200 text-gray-600">
                            {cat.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default DepartmentsPage;
