const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/rbacMiddleware');
const { ROLES } = require('../models/Role');
const {
    getAllUsers,
    updateUserRole,
    getAuditLogs,
    grantExperimentAccess,
    revokeExperimentAccess,
    createUser,
    deleteUser
} = require('../controllers/adminController');

router.use(protect);
router.use(requireRole([ROLES.ADMIN, ROLES.MANAGER]));

router.get('/users', getAllUsers);
router.post('/users', requireRole([ROLES.ADMIN]), createUser);
router.put('/users/role', requireRole([ROLES.ADMIN]), updateUserRole);
router.delete('/users/:userId', requireRole([ROLES.ADMIN]), deleteUser);
router.get('/audit-logs', requireRole([ROLES.ADMIN]), getAuditLogs);
router.post('/experiments/access', grantExperimentAccess);
router.delete('/experiments/access', revokeExperimentAccess);

module.exports = router;