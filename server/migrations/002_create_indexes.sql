-- Users
CREATE INDEX idx_users_email ON users(email) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_role_id ON users(role_id);

-- Items
CREATE INDEX idx_items_department_id ON items(department_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_items_category_id ON items(category_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_items_location_id ON items(location_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_items_item_code ON items(item_code) WHERE item_code IS NOT NULL;
CREATE INDEX idx_items_low_stock ON items(department_id) WHERE quantity <= min_quantity AND deleted_at IS NULL;
CREATE INDEX idx_items_name_search ON items USING gin(to_tsvector('english', name || ' ' || COALESCE(description, '')));

-- Transactions
CREATE INDEX idx_transactions_item_id ON item_transactions(item_id);
CREATE INDEX idx_transactions_created_at ON item_transactions(created_at DESC);
CREATE INDEX idx_transactions_performed_by ON item_transactions(performed_by);

-- Requests
CREATE INDEX idx_requests_item_id ON item_requests(item_id);
CREATE INDEX idx_requests_status ON item_requests(status);
CREATE INDEX idx_requests_requested_by ON item_requests(requested_by);

-- Notifications
CREATE INDEX idx_notifications_user_id ON notifications(user_id) WHERE is_read = FALSE;

-- Audit logs
CREATE INDEX idx_audit_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_performed_by ON audit_logs(performed_by);
CREATE INDEX idx_audit_created_at ON audit_logs(created_at DESC);

-- Permissions
CREATE INDEX idx_permissions_user_id ON user_department_permissions(user_id);

-- AI suggestions
CREATE INDEX idx_ai_suggestions_item_id ON ai_suggestions(item_id) WHERE is_actioned = FALSE;
