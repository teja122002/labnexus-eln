const { Role, PERMISSIONS, ROLES } = require('../models/Role');

const requirePermission = (permission) => {
    return async (req, res, next) => {
        const hasPermission = await Role.hasPermission(req.userId, permission);
        if (!hasPermission) {
            return res.status(403).json({ message: 'Access denied. Insufficient permissions.' });
        }
        next();
    };
};

const requireExperimentAccess = (accessLevel = 'view') => {
    return async (req, res, next) => {
        const experimentId = req.params.id || req.body.experimentId;
        if (!experimentId) {
            return next();
        }
        
        const canAccess = await Role.canAccessExperiment(req.userId, experimentId, accessLevel);
        if (!canAccess) {
            return res.status(403).json({ message: 'Access denied to this experiment' });
        }
        next();
    };
};

const requireRole = (roles) => {
    return async (req, res, next) => {
        const userRole = await Role.getUserRole(req.userId);
        if (!roles.includes(userRole)) {
            return res.status(403).json({ message: 'Access denied. Insufficient role.' });
        }
        next();
    };
};

module.exports = { requirePermission, requireExperimentAccess, requireRole };