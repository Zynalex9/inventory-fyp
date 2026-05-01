import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useState } from 'react';
import { itemsApi } from '../../api/items.api';
import { useDepartments, useDepartmentCategories } from '../../hooks/useDepartments';

const schema = z.object({
  name: z.string().min(2, 'Name required'),
  categoryId: z.string().min(1, 'Select a category'),
  departmentId: z.string().min(1, 'Select a department'),
  quantity: z.number({ error: 'Enter a number' }).min(0),
  minQuantity: z.number({ error: 'Enter a number' }).min(0),
  unit: z.string().min(1, 'Unit required'),
  condition: z.enum(['new', 'good', 'fair', 'poor', 'damaged']),
  description: z.string().optional(),
  itemCode: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface Props { onClose: () => void; }

const AddItemModal = ({ onClose }: Props) => {
  const qc = useQueryClient();
  const [deptId, setDeptId] = useState('');
  const { data: departments = [] } = useDepartments();
  const { data: categories = [] } = useDepartmentCategories(deptId);

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { condition: 'new', quantity: 0, minQuantity: 1, unit: 'pcs' },
  });

  const mutation = useMutation({
    mutationFn: (data: FormValues) => itemsApi.create(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['items'] }); onClose(); },
  });

  const inputCls = 'w-full px-3 py-2 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500';

  return (
    <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl border border-gray-200 shadow-lg w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white">
          <h2 className="text-base font-semibold text-gray-900">Add New Item</h2>
          <button type="button" onClick={onClose} className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-md transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="p-6 space-y-4">
          {mutation.isError && (
            <div className="px-4 py-3 text-sm text-red-700 bg-red-50 border border-red-100 rounded-md">
              Failed to create item. Please check the details and try again.
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Item Name *</label>
            <input {...register('name')} placeholder="e.g. Dell Latitude Laptop" className={inputCls} />
            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Asset Code</label>
            <input {...register('itemCode')} placeholder="e.g. CS-LAP-001 (optional)" className={inputCls} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Department *</label>
              <select
                {...register('departmentId')}
                onChange={(e) => {
                  setDeptId(e.target.value);
                  setValue('departmentId', e.target.value);
                  setValue('categoryId', '');
                }}
                className={inputCls + ' bg-white'}
              >
                <option value="">Select department</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              {errors.departmentId && <p className="mt-1 text-xs text-red-600">{errors.departmentId.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Category *</label>
              <select {...register('categoryId')} disabled={!deptId} className={inputCls + ' bg-white disabled:bg-gray-50 disabled:text-gray-400'}>
                <option value="">Select category</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {errors.categoryId && <p className="mt-1 text-xs text-red-600">{errors.categoryId.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Quantity *</label>
              <input {...register('quantity', { valueAsNumber: true })} type="number" min="0" className={inputCls} />
              {errors.quantity && <p className="mt-1 text-xs text-red-600">{errors.quantity.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Min Qty *</label>
              <input {...register('minQuantity', { valueAsNumber: true })} type="number" min="0" className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Unit *</label>
              <input {...register('unit')} placeholder="pcs" className={inputCls} />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Condition *</label>
            <select {...register('condition')} className={inputCls + ' bg-white'}>
              {['new', 'good', 'fair', 'poor', 'damaged'].map((c) => (
                <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Description</label>
            <textarea {...register('description')} rows={2} placeholder="Optional notes..."
              className={inputCls + ' resize-none'} />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="px-4 py-2 text-sm border border-gray-200 rounded-md text-gray-600 hover:bg-gray-50 transition">
              Cancel
            </button>
            <button type="submit" disabled={mutation.isPending}
              className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition disabled:opacity-60">
              {mutation.isPending ? 'Adding...' : 'Add Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddItemModal;
