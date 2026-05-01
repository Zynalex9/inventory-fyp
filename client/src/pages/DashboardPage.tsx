import { useQuery } from '@tanstack/react-query';
import { Package, AlertTriangle, ClipboardList, Activity } from 'lucide-react';
import { Link } from 'react-router-dom';
import StatCard from '../components/shared/StatCard';
import { itemsApi } from '../api/items.api';
import { requestsApi } from '../api/requests.api';
import { formatDateTime, capitalize } from '../utils/formatters';

const DashboardPage = () => {
  const { data: lowStock = [], isLoading: lowLoading } = useQuery({
    queryKey: ['items', 'low-stock'],
    queryFn: () => itemsApi.getLowStock().then(r => r.data.data),
  });

  const { data: allItems } = useQuery({
    queryKey: ['items', {}],
    queryFn: () => itemsApi.getAll().then(r => r.data.data),
  });

  const { data: pendingRequests = [] } = useQuery({
    queryKey: ['requests', 'pending'],
    queryFn: () => requestsApi.getAll({ status: 'pending' }).then(r => r.data.data),
  });


  // @ts-ignore — PaginatedResponse
  const totalItems = allItems?.total ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500 mt-0.5">CS Department Inventory Overview</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Items"
          value={totalItems}
          icon={Package}
          iconColor="text-indigo-600"
          iconBg="bg-indigo-50"
        />
        <StatCard
          label="Low Stock Alerts"
          value={lowStock.length}
          icon={AlertTriangle}
          iconColor="text-amber-600"
          iconBg="bg-amber-50"
          description="Items below minimum quantity"
        />
        <StatCard
          label="Pending Requests"
          value={pendingRequests.length}
          icon={ClipboardList}
          iconColor="text-blue-600"
          iconBg="bg-blue-50"
          description="Awaiting review"
        />
        <StatCard
          label="Active Items"
          value={totalItems}
          icon={Activity}
          iconColor="text-green-600"
          iconBg="bg-green-50"
        />
      </div>

      {/* Low Stock Table */}
      {lowStock.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <h2 className="text-sm font-semibold text-gray-900">Low Stock Items</h2>
            </div>
            <Link to="/items?lowStockOnly=true" className="text-xs text-indigo-600 hover:underline">
              View all
            </Link>
          </div>
          {lowLoading ? (
            <div className="p-6 text-center text-sm text-gray-400">Loading...</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Item</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Category</th>
                  <th className="text-right px-5 py-3 text-xs font-medium text-gray-500">Qty</th>
                  <th className="text-right px-5 py-3 text-xs font-medium text-gray-500">Min</th>
                </tr>
              </thead>
              <tbody>
                {lowStock.slice(0, 6).map((item) => (
                  <tr key={item.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-3">
                      <Link to={`/items/${item.id}`} className="font-medium text-gray-800 hover:text-indigo-600">
                        {item.name}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-gray-500">{capitalize(item.categoryId)}</td>
                    <td className="px-5 py-3 text-right">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-50 text-red-700">
                        {item.quantity}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right text-gray-500">{item.minQuantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Pending Requests */}
      {pendingRequests.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-blue-500" />
              <h2 className="text-sm font-semibold text-gray-900">Pending Requests</h2>
            </div>
            <Link to="/requests" className="text-xs text-indigo-600 hover:underline">View all</Link>
          </div>
          <div className="divide-y divide-gray-50">
            {pendingRequests.slice(0, 5).map((req) => (
              <div key={req.id} className="px-5 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors">
                <div>
                  <p className="text-sm font-medium text-gray-800">{capitalize(req.requestType)} Request</p>
                  <p className="text-xs text-gray-400 mt-0.5">Qty: {req.requestedQuantity} · {formatDateTime(req.createdAt)}</p>
                </div>
                <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 capitalize">
                  {req.priority}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardPage;
