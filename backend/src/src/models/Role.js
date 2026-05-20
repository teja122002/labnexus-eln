const { dbHelpers } = require('../config/database');

const ROLES = {
    ADMIN: 'admin',
    MANAGER: 'manager',
    LEAD: 'lead',
    MEMBER: 'member'
};

const PERMISSIONS = {
    // User management
    MANAGE_USERS: 'manage_users',
    VIEW_USERS: 'view_users',
    ASSIGN_ROLES: 'assign_roles',
    
    // Experiment permissions
    CREATE_EXPERIMENT: 'create_experiment',
    EDIT_EXPERIMENT: 'edit_experiment',
    DELETE_EXPERIMENT: 'delete_experiment',
    VIEW_ALL_EXPERIMENTS: 'view_all_experiments',
    SHARE_EXPERIMENT: 'share_experiment',
    
    // Team management
    MANAGE_TEAM: 'manage_team',
    VIEW_TEAM: 'view_team',
    
    // Reports
    VIEW_REPORTS: 'view_reports',
    GENERATE_REPORTS: 'generate_reports',
    
    // System
    VIEW_ADMIN_PANEL: 'view_admin_panel',
    MANAGE_SYSTEM: 'manage_system'
};

const ROLE_PERMISSIONS = {
    [ROLES.ADMIN]: Object.values(PERMISSIONS),
    
    [ROLES.MANAGER]: [
        PERMISSIONS.VIEW_USERS,
        PERMISSIONS.CREATE_EXPERIMENT,
        PERMISSIONS.EDIT_EXPERIMENT,
        PERMISSIONS.DELETE_EXPERIMENT,
        PERMISSIONS.VIEW_ALL_EXPERIMENTS,
        PERMISSIONS.SHARE_EXPERIMENT,
        PERMISSIONS.MANAGE_TEAM,
        PERMISSIONS.VIEW_TEAM,
        PERMISSIONS.VIEW_REPORTS,
        PERMISSIONS.GENERATE_REPORTS
    ],
    
    [ROLES.LEAD]: [
        PERMISSIONS.CREATE_EXPERIMENT,
        PERMISSIONS.EDIT_EXPERIMENT,
        PERMISSIONS.VIEW_ALL_EXPERIMENTS,
        PERMISSIONS.SHARE_EXPERIMENT,
        PERMISSIONS.VIEW_TEAM,
        PERMISSIONS.VIEW_REPORTS
    ],
    
    [ROLES.MEMBER]: [
        PERMISSIONS.CREATE_EXPERIMENT,
        PERMISSIONS.EDIT_EXPERIMENT,
        PERMISSIONS.VIEW_REPORTS
    ]
};

class Role {
    static async createTables() {
        await dbHelpers.run(`
            CREATE TABLE IF NOT EXISTS user_roles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                role TEXT NOT NULL,
                assigned_by INTEGER,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                UNIQUE(user_id)
            )
        `);
        
        await dbHelpers.run(`
            CREATE TABLE IF NOT EXISTS experiment_access (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                experiment_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                access_level TEXT NOT NULL,
                granted_by INTEGER,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (experiment_id) REFERENCES experiments(id) ON DELETE CASCADE,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                UNIQUE(experiment_id, user_id)
            )
        `);
        
        await dbHelpers.run(`
            CREATE TABLE IF NOT EXISTS audit_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                action TEXT NOT NULL,
                entity_type TEXT,
                entity_id INTEGER,
                details TEXT,
                ip_address TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);
        
        console.log('✅ RBAC tables created');
    }
    
    static async assignRole(userId, role, assignedBy) {
        await dbHelpers.run(
            `INSERT OR REPLACE INTO user_roles (user_id, role, assigned_by) VALUES (?, ?, ?)`,
            [userId, role, assignedBy]
        );
        
        await this.logAudit(assignedBy, 'ASSIGN_ROLE', 'user', userId, `Assigned role: ${role}`);
    }
    
    static async getUserRole(userId) {
        const result = await dbHelpers.get(
            `SELECT role FROM user_roles WHERE user_id = ?`,
            [userId]
        );
        return result ? result.role : ROLES.MEMBER;
    }
    
    static async getUserPermissions(userId) {
        const role = await this.getUserRole(userId);
        return ROLE_PERMISSIONS[role] || ROLE_PERMISSIONS[ROLES.MEMBER];
    }
    
    static async hasPermission(userId, permission) {
        const permissions = await this.getUserPermissions(userId);
        return permissions.includes(permission);
    }
    
    static async getAllUsersWithRoles() {
        return await dbHelpers.all(`
            SELECT u.id, u.name, u.email, u.institution, u.department,
                   COALESCE(ur.role, 'member') as role,
                   u.created_at
            FROM users u
            LEFT JOIN user_roles ur ON u.id = ur.user_id
            ORDER BY u.created_at DESC
        `);
    }
    
    static async grantExperimentAccess(experimentId, userId, accessLevel, grantedBy) {
        await dbHelpers.run(
            `INSERT OR REPLACE INTO experiment_access (experiment_id, user_id, access_level, granted_by, updated_at)
             VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`,
            [experimentId, userId, accessLevel, grantedBy]
        );
        
        await this.logAudit(grantedBy, 'GRANT_ACCESS', 'experiment', experimentId, 
                           `Granted ${accessLevel} access to user ${userId}`);
    }
    
    static async revokeExperimentAccess(experimentId, userId, revokedBy) {
        await dbHelpers.run(
            `DELETE FROM experiment_access WHERE experiment_id = ? AND user_id = ?`,
            [experimentId, userId]
        );
        
        await this.logAudit(revokedBy, 'REVOKE_ACCESS', 'experiment', experimentId, 
                           `Revoked access from user ${userId}`);
    }
    
    static async getUserExperimentAccess(userId, experimentId) {
        const result = await dbHelpers.get(
            `SELECT access_level FROM experiment_access 
             WHERE experiment_id = ? AND user_id = ?`,
            [experimentId, userId]
        );
        return result ? result.access_level : null;
    }
    
    static async getExperimentsForUser(userId) {
        return await dbHelpers.all(`
            SELECT DISTINCT e.*, 
                   CASE WHEN e.user_id = ? THEN 'owner'
                        ELSE ea.access_level
                   END as access_level
            FROM experiments e
            LEFT JOIN experiment_access ea ON e.id = ea.experiment_id AND ea.user_id = ?
            WHERE e.user_id = ? OR ea.user_id = ?
            ORDER BY e.updated_at DESC
        `, [userId, userId, userId, userId]);
    }
    
    static async logAudit(userId, action, entityType, entityId, details) {
        await dbHelpers.run(
            `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
             VALUES (?, ?, ?, ?, ?)`,
            [userId, action, entityType, entityId, details]
        );
    }
    
    static async getAuditLogs(limit = 100) {
        return await dbHelpers.all(`
            SELECT al.*, u.name as user_name
            FROM audit_logs al
            LEFT JOIN users u ON al.user_id = u.id
            ORDER BY al.created_at DESC
            LIMIT ?
        `, [limit]);
    }
    
    static async canAccessExperiment(userId, experimentId, requiredAccess = 'view') {
        const experiment = await dbHelpers.get(
            `SELECT user_id FROM experiments WHERE id = ?`,
            [experimentId]
        );
        
        if (!experiment) return false;
        
        if (experiment.user_id === userId) return true;
        
        const role = await this.getUserRole(userId);
        if (role === ROLES.ADMIN) return true;
        if (role === ROLES.MANAGER && requiredAccess !== 'delete') return true;
        
        const access = await this.getUserExperimentAccess(userId, experimentId);
        if (!access) return false;
        
        if (requiredAccess === 'view') return true;
        if (requiredAccess === 'edit') return access === 'edit';
        
        return false;
    }
}

module.exports = { Role, ROLES, PERMISSIONS, ROLE_PERMISSIONS };