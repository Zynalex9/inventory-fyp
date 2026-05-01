import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useItems } from '../hooks/useItems';
import { useDepartments } from '../hooks/useDepartments';
import { useAuthStore } from '../store/authStore';
import { canWrite } from '../utils/permissions';
import SearchBar from '../components/shared/SearchBar';
import Pagination from '../components/shared/Pagination';
import AddItemModal from '../components/items/AddItemModal';
import type { Item } from '@inventory/shared';

const conditions = ['', 'new', 'good', 'fair', 'poor', 'damaged'];

const quantityColor = (qty: number, min: number) => {
  if (qty <= min) return 'text-red-700 bg-red-50';
  if (qty <= min * 2) return 'text-amber-700 bg-amber-50';
  return 'text-green-700 bg-green-50';
};

const ItemsPage = () => {
  const { user } = useAuthStore();
  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [condition, setCondition] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [showAddModal, setShowAddModal] = useState(false);

  const { data, isLoading } = useItems({
    search: search || undefined,
    departmentId: departmentId || undefined,
    condition: condition || undefined,
    lowStockOnly: lowStockOnly || undefined,
    page,
    limit: 15,
  });

  const { data: departments = [] } = useDepartments();

  // @ts-ignore
  const items: Item[] = data?.data ?? [];
  // @ts-ignore
  const total: number = data?.total ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Inventory</h1>
          <p className="text-sm text-gray-500 mt-0.5">{total} items total</p>
        </div>
        {canWrite(user) && (
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition"
          >
            <Plus className="w-4 h-4" />
            Add Item
          </button>
        )}
      </div>
      {showAddModal && <AddItemModal onClose={() => setShowAddModal(false)} />}

      {/* Filter Bar */}
      <div className="bg-white border border-gray-200 rounded-lg p-4 flex flex-wrap gap-3">
        <div className="flex-1 min-w-48">
          <SearchBar value={search} onChange={setSearch} placeholder="Search items..." />
        </div>
        <select
          value={departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
          className="px-3 py-2 text-sm border border-gray-200 rounded-md bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
        <select
          value={condition}
          onChange={(e) => setCondition(e.target.value)}
          className="px-3 py-2 text-sm border border-gray-200 rounded-md bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {conditions.map((c) => (
            <option key={c} value={c}>{c ? c.charAt(0).toUpperCase() + c.slice(1) : 'All Conditions'}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
          <input
            type="checkbox"
            checked={lowStockOnly}
            onChange={(e) => setLowStockOnly(e.target.checked)}
            className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
          />
          Low stock only
        </label>
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-sm text-gray-400">Loading items...</div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-sm text-gray-400">No items found.</div>
        ) : (
          <>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Name</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Category</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Condition</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Location</th>
                  <th className="text-right px-5 py-3 text-xs font-medium text-gray-500">Qty</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-gray-50 hover:bg-gray-50 transition-colors cursor-pointer"
                  >
                    <td className="px-5 py-3">
                      <Link to={`/items/${item.id}`} className="font-medium text-gray-800 hover:text-indigo-600">
                        {item.name}
                      </Link>
                      {item.itemCode && (
                        <p className="text-xs text-gray-400">{item.itemCode}</p>
                      )}
                    </td>
                    <td className="px-5 py-3 text-gray-500">{item.categoryId}</td>
                    <td className="px-5 py-3">
                      <span className="capitalize text-gray-600">{item.condition}</span>
                    </td>
                    <td className="px-5 py-3 text-gray-500">{item.locationId ?? '—'}</td>
                    <td className="px-5 py-3 text-right">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${quantityColor(item.quantity, item.minQuantity)}`}>
                        {item.quantity} {item.unit}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-3 border-t border-gray-100">
              <Pagination page={page} total={total} limit={15} onPageChange={setPage} />
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default ItemsPage;
