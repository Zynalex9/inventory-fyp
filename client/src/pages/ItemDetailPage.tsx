import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Edit, Trash2, BarChart2 } from 'lucide-react';
import { useItem, useItemTransactions, useDeleteItem } from '../hooks/useItems';
import { useAuthStore } from '../store/authStore';
import { canWrite, isAdmin } from '../utils/permissions';
import { formatDateTime, capitalize } from '../utils/formatters';

const quantityColor = (qty: number, min: number) => {
  if (qty <= min) return 'text-red-700 bg-red-50 border-red-100';
  if (qty <= min * 2) return 'text-amber-700 bg-amber-50 border-amber-100';
  return 'text-green-700 bg-green-50 border-green-100';
};

const ItemDetailPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'details' | 'history'>('details');

  const { data: item, isLoading } = useItem(id!);
  const { data: transactions = [] } = useItemTransactions(id!);
  const deleteMutation = useDeleteItem();

  const handleDelete = async () => {
    if (!item || !confirm(`Delete "${item.name}"? This cannot be undone.`)) return;
    await deleteMutation.mutateAsync(item.id);
    navigate('/items');
  };

  if (isLoading) return <div className="p-8 text-center text-sm text-gray-400">Loading...</div>;

  if (!item) {
    return (
      <div className="p-8 text-center">
        <p className="text-gray-500">Item not found.</p>
        <Link to="/items" className="text-indigo-600 text-sm hover:underline mt-2 block">Back to inventory</Link>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-center justify-between">
        <Link to="/items" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition">
          <ArrowLeft className="w-4 h-4" />Back to Inventory
        </Link>
        <div className="flex items-center gap-2">
          {canWrite(user) && (
            <button className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border border-gray-200 rounded-md text-gray-600 hover:bg-gray-50 transition">
              <Edit className="w-4 h-4" />Edit
            </button>
          )}
          {isAdmin(user) && (
            <button onClick={handleDelete} disabled={deleteMutation.isPending}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border border-red-200 rounded-md text-red-600 hover:bg-red-50 transition">
              <Trash2 className="w-4 h-4" />Delete
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">{item.name}</h1>
            {item.itemCode && <p className="text-sm text-gray-400 mt-0.5">Asset: {item.itemCode}</p>}
          </div>
          <span className={`px-3 py-1 rounded-full text-sm font-medium border ${quantityColor(item.quantity, item.minQuantity)}`}>
            {item.quantity} {item.unit}
          </span>
        </div>
        {item.description && <p className="text-sm text-gray-500 mt-3">{item.description}</p>}
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="flex border-b border-gray-100">
          {(['details', 'history'] as const).map((tab) => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              className={`px-5 py-3 text-sm font-medium transition-colors ${activeTab === tab ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}>
              {tab === 'details' ? 'Details' : 'Transaction History'}
            </button>
          ))}
        </div>

        {activeTab === 'details' && (
          <div className="p-6 grid grid-cols-2 gap-x-8 gap-y-4 text-sm">
            {([
              ['Condition', capitalize(item.condition)],
              ['Min Quantity', `${item.minQuantity} ${item.unit}`],
              ['Category', item.categoryId],
              ['Department', item.departmentId],
              ['Location', item.locationId ?? '—'],
              ['Created', formatDateTime(item.createdAt)],
              ['Updated', formatDateTime(item.updatedAt)],
            ] as [string, string][]).map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs font-medium text-gray-400 uppercase tracking-wide">{label}</dt>
                <dd className="mt-1 text-gray-800">{value}</dd>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'history' && (
          transactions.length === 0
            ? <div className="p-8 text-center text-sm text-gray-400">No transactions yet.</div>
            : <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Type</th>
                    <th className="text-right px-5 py-3 text-xs font-medium text-gray-500">Change</th>
                    <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Reason</th>
                    <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="px-5 py-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${tx.transactionType === 'add' ? 'bg-green-50 text-green-700' : tx.transactionType === 'remove' ? 'bg-red-50 text-red-700' : 'bg-gray-100 text-gray-600'}`}>
                          <BarChart2 className="w-3 h-3" />{capitalize(tx.transactionType)}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right font-medium">
                        {tx.transactionType === 'remove' ? '-' : '+'}{tx.quantityChange}
                      </td>
                      <td className="px-5 py-3 text-gray-500">{tx.reason ?? '—'}</td>
                      <td className="px-5 py-3 text-gray-400">{formatDateTime(tx.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
        )}
      </div>
    </div>
  );
};

export default ItemDetailPage;
