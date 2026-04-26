export type RoleName = 'super_admin' | 'admin' | 'manager' | 'staff_readwrite' | 'staff_readonly';
export type PermissionType = 'read' | 'write' | 'manage';
export type ItemCondition = 'new' | 'good' | 'fair' | 'poor' | 'damaged' | 'disposed';
export type TransactionType = 'add' | 'remove' | 'transfer' | 'adjust' | 'dispose';
export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'fulfilled';
export type RequestType = 'reorder' | 'transfer' | 'dispose';
export type RequestPriority = 'low' | 'normal' | 'high' | 'urgent';

export interface User {
  id: string;
  username: string;
  email: string;
  fullName: string;
  roleId: string;
  roleName: RoleName;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  description: string | null;
  headUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  departmentId: string;
  departmentName: string;
  name: string;
  description: string | null;
  createdAt: string;
}

export interface Location {
  id: string;
  buildingId: string;
  buildingName: string;
  roomNumber: string;
  roomName: string | null;
  floor: number | null;
}

export interface Item {
  id: string;
  name: string;
  description: string | null;
  itemCode: string | null;
  categoryId: string;
  categoryName: string;
  departmentId: string;
  departmentName: string;
  locationId: string | null;
  locationLabel: string | null;  // "Building - Room" concatenated
  quantity: number;
  minQuantity: number;
  unit: string;
  condition: ItemCondition;
  purchaseDate: string | null;
  purchasePrice: number | null;
  supplierName: string | null;
  warrantyExpiresAt: string | null;
  notes: string | null;
  imageUrl: string | null;
  isConsumable: boolean;
  isLowStock: boolean;  // computed: quantity <= minQuantity
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ItemTransaction {
  id: string;
  itemId: string;
  itemName: string;
  transactionType: TransactionType;
  quantityChange: number;
  quantityBefore: number;
  quantityAfter: number;
  performedBy: string | null;
  performedByName: string | null;
  reason: string | null;
  createdAt: string;
}

export interface ItemRequest {
  id: string;
  itemId: string;
  itemName: string;
  requestType: RequestType;
  requestedQuantity: number;
  fromDepartmentId: string | null;
  toDepartmentId: string | null;
  status: RequestStatus;
  priority: RequestPriority;
  notes: string | null;
  requestedBy: string | null;
  requestedByName: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNotes: string | null;
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  relatedItemId: string | null;
  relatedRequestId: string | null;
  createdAt: string;
}

export interface AiSuggestion {
  id: string;
  itemId: string;
  itemName: string;
  suggestionType: string;
  suggestedQuantity: number | null;
  reasoning: string;
  isActioned: boolean;
  createdAt: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: ValidationError[];
}

export interface ValidationError {
  field: string;
  message: string;
}