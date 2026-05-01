import { NavLink } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { isAdminOrManager, isAdmin } from '../../utils/permissions';
import { 
  LayoutDashboard, 
  Package, 
  ClipboardList, 
  Building2, 
  Users, 
  BarChart3 
} from 'lucide-react';

const Sidebar = () => {
  const { user } = useAuthStore();

  const navigation = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Inventory', href: '/items', icon: Package },
    { name: 'Requests', href: '/requests', icon: ClipboardList },
  ];

  if (isAdminOrManager(user)) {
    navigation.push({ name: 'Departments', href: '/departments', icon: Building2 });
    navigation.push({ name: 'Reports', href: '/reports', icon: BarChart3 });
  }

  if (isAdmin(user)) {
    navigation.push({ name: 'Users', href: '/users', icon: Users });
  }

  return (
    <div className="flex flex-col w-64 bg-white border-r border-gray-200 h-full">
      <div className="flex items-center h-16 px-6 border-b border-gray-200">
        <span className="text-xl font-bold text-indigo-600">SmartInventory</span>
      </div>
      <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
        {navigation.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.name}
              to={item.href}
              className={({ isActive }) =>
                `flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900'
                }`
              }
            >
              <Icon className="w-5 h-5 mr-3 flex-shrink-0" />
              {item.name}
            </NavLink>
          );
        })}
      </nav>
      <div className="p-4 border-t border-gray-200">
        <div className="flex items-center">
          <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold">
            {user?.fullName.charAt(0)}
          </div>
          <div className="ml-3">
            <p className="text-sm font-medium text-gray-700">{user?.fullName}</p>
            <p className="text-xs text-gray-500 capitalize">{user?.roleName.replace('_', ' ')}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
