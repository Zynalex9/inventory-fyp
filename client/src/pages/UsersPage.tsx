import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Shield, Trash2 } from 'lucide-react';
import { usersApi } from '../api/users.api';
import { useDepartments } from '../hooks/useDepartments';
import { formatDateTime, capitalize } from '../utils/formatters';
import AddUserModal from '../components/users/AddUserModal';
import type { User } from '@inventory/shared';

const roleColors: Record<string, string> = {
  super_admin: 'bg-purple-50 text-purple-700',
  admin: 'bg-indigo-50 text-indigo-700',
  manager: 'bg-blue-50 text-blue-700',
  staff_readwrite: 'bg-green-50 text-green-700',
  staff_readonly: 'bg-gray-100 text-gray-600',
};

const UsersPage = () => {
  const qc = useQueryClient();
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => usersApi.getAll().then(r => r.data.data),
  });
  const { data: departments = [] } = useDepartments();
  const { data: permissions = [] } = useQuery({
    queryKey: ['users', selectedUser?.id, 'permissions'],
    queryFn: () => usersApi.getPermissions(selectedUser!.id).then(r => r.data.data),
    enabled: !!selectedUser,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => usersApi.remove(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); setSelectedUser(null); },
  });

  const revokeMutation = useMutation({
    mutationFn: ({ userId, deptId }: { userId: string; deptId: string }) =>
      usersApi.revokePermission(userId, deptId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users', selectedUser?.id, 'permissions'] }),
  });

  const grantMutation = useMutation({
    mutationFn: ({ userId, deptId }: { userId: string; deptId: string }) =>
      usersApi.grantPermission(userId, { departmentId: deptId, permissionType: 'read' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users', selectedUser?.id, 'permissions'] }),
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Users</h1>
          <p className="text-sm text-gray-500 mt-0.5">{users.length} accounts</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition">
          <Plus className="w-4 h-4" />Add User
        </button>
      </div>
      {showAddModal && <AddUserModal onClose={() => setShowAddModal(false)} />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Users Table */}
        <div className="lg:col-span-2 bg-white border border-gray-200 rounded-lg overflow-hidden">
          {isLoading ? (
            <div className="p-10 text-center text-sm text-gray-400">Loading...</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">User</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Role</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Status</th>
                  <th className="text-right px-5 py-3 text-xs font-medium text-gray-500">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u: User) => (
                  <tr key={u.id}
                    onClick={() => setSelectedUser(u)}
                    className={`border-b border-gray-50 hover:bg-gray-50 cursor-pointer transition-colors ${selectedUser?.id === u.id ? 'bg-indigo-50/40' : ''}`}>
                    <td className="px-5 py-3">
                      <p className="font-medium text-gray-800">{u.fullName}</p>
                      <p className="text-xs text-gray-400">{u.email}</p>
                    </td>
                    <td className="px-5 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${roleColors[u.roleName] ?? 'bg-gray-100 text-gray-600'}`}>
                        {capitalize(u.roleName)}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${u.isActive ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button onClick={(e) => { e.stopPropagation(); deleteMutation.mutate(u.id); }}
                        className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Permissions Panel */}
        <div className="bg-white border border-gray-200 rounded-lg p-5">
          {!selectedUser ? (
            <div className="text-center text-sm text-gray-400 py-8">
              <Shield className="w-8 h-8 mx-auto mb-2 text-gray-300" />
              Select a user to manage permissions
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <p className="text-sm font-semibold text-gray-800">{selectedUser.fullName}</p>
                <p className="text-xs text-gray-400">{selectedUser.email}</p>
                <p className="text-xs text-gray-400 mt-0.5">Last login: {selectedUser.lastLoginAt ? formatDateTime(selectedUser.lastLoginAt) : 'Never'}</p>
              </div>

              <div className="border-t border-gray-100 pt-4">
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">Department Access</p>
                <div className="space-y-2">
                  {departments.map((dept) => {
                    const perm = permissions.find((p) => p.departmentId === dept.id);
                    return (
                      <div key={dept.id} className="flex items-center justify-between">
                        <p className="text-sm text-gray-700">{dept.name}</p>
                        {perm ? (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-indigo-600 font-medium capitalize">{perm.permissionType}</span>
                            <button onClick={() => revokeMutation.mutate({ userId: selectedUser.id, deptId: dept.id })}
                              className="text-xs text-red-400 hover:text-red-600">Remove</button>
                          </div>
                        ) : (
                          <button onClick={() => grantMutation.mutate({ userId: selectedUser.id, deptId: dept.id })}
                            className="text-xs text-indigo-500 hover:text-indigo-700">Grant</button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default UsersPage;
