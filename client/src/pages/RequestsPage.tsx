import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Check, X } from 'lucide-react';
import { requestsApi } from '../api/requests.api';
import { useAuthStore } from '../store/authStore';
import { isAdminOrManager } from '../utils/permissions';
import { formatDateTime, capitalize } from '../utils/formatters';
import type { ItemRequest } from '@inventory/shared';

const statusColors: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-700',
  approved: 'bg-blue-50 text-blue-700',
  rejected: 'bg-red-50 text-red-700',
  fulfilled: 'bg-green-50 text-green-700',
  cancelled: 'bg-gray-100 text-gray-500',
};

const priorityColors: Record<string, string> = {
  low: 'bg-gray-100 text-gray-600',
  normal: 'bg-blue-50 text-blue-600',
  high: 'bg-amber-50 text-amber-600',
  critical: 'bg-red-50 text-red-700',
};

const RequestsPage = () => {
  const { user } = useAuthStore();
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const isManager = isAdminOrManager(user);

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['requests', statusFilter],
    queryFn: () => requestsApi.getAll(statusFilter ? { status: statusFilter } : {}).then(r => r.data.data),
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, status, reviewNotes }: { id: string; status: 'approved' | 'rejected'; reviewNotes?: string }) =>
      requestsApi.review(id, { status, reviewNotes }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['requests'] }); setReviewId(null); setReviewNote(''); },
  });

  const fulfillMutation = useMutation({
    mutationFn: (id: string) => requestsApi.fulfill(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['requests'] }),
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Requests</h1>
          <p className="text-sm text-gray-500 mt-0.5">Inventory requests and approvals</p>
        </div>
        <button className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition">
          <Plus className="w-4 h-4" />New Request
        </button>
      </div>

      {/* Filter */}
      <div className="flex gap-2">
        {['', 'pending', 'approved', 'fulfilled', 'rejected'].map((s) => (
          <button key={s} onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 text-sm rounded-md transition ${statusFilter === s ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
            {s ? capitalize(s) : 'All'}
          </button>
        ))}
      </div>

      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        {isLoading ? (
          <div className="p-10 text-center text-sm text-gray-400">Loading requests...</div>
        ) : requests.length === 0 ? (
          <div className="p-10 text-center text-sm text-gray-400">No requests found.</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Type</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Item</th>
                <th className="text-right px-5 py-3 text-xs font-medium text-gray-500">Qty</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Priority</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Status</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Date</th>
                {isManager && <th className="text-right px-5 py-3 text-xs font-medium text-gray-500">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {requests.map((req: ItemRequest) => (
                <>
                  <tr key={req.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-3 font-medium text-gray-800">{capitalize(req.requestType)}</td>
                    <td className="px-5 py-3 text-gray-500">{req.itemId}</td>
                    <td className="px-5 py-3 text-right">{req.requestedQuantity}</td>
                    <td className="px-5 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${priorityColors[req.priority ?? 'normal']}`}>
                        {capitalize(req.priority ?? 'normal')}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[req.status]}`}>
                        {capitalize(req.status)}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-gray-400">{formatDateTime(req.createdAt)}</td>
                    {isManager && (
                      <td className="px-5 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {req.status === 'pending' && (
                            <>
                              <button onClick={() => setReviewId(req.id)}
                                className="px-2 py-1 text-xs border border-gray-200 rounded text-gray-600 hover:bg-gray-50">
                                Review
                              </button>
                            </>
                          )}
                          {req.status === 'approved' && (
                            <button onClick={() => fulfillMutation.mutate(req.id)} disabled={fulfillMutation.isPending}
                              className="px-2 py-1 text-xs bg-green-50 border border-green-200 rounded text-green-700 hover:bg-green-100">
                              Fulfill
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                  {reviewId === req.id && (
                    <tr className="bg-gray-50 border-b border-gray-100">
                      <td colSpan={7} className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <input
                            value={reviewNote}
                            onChange={(e) => setReviewNote(e.target.value)}
                            placeholder="Review notes (optional)..."
                            className="flex-1 px-3 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                          <button onClick={() => approveMutation.mutate({ id: req.id, status: 'approved', reviewNotes: reviewNote })}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-sm bg-green-600 text-white rounded-md hover:bg-green-700">
                            <Check className="w-3.5 h-3.5" />Approve
                          </button>
                          <button onClick={() => approveMutation.mutate({ id: req.id, status: 'rejected', reviewNotes: reviewNote })}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-sm bg-red-600 text-white rounded-md hover:bg-red-700">
                            <X className="w-3.5 h-3.5" />Reject
                          </button>
                          <button onClick={() => { setReviewId(null); setReviewNote(''); }}
                            className="px-3 py-1.5 text-sm border border-gray-200 rounded-md text-gray-500 hover:bg-gray-100">
                            Cancel
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default RequestsPage;
