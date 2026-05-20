const { Role, ROLES } = require('../models/Role');
const User = require('../models/User');

const getAllUsers = async (req, res) => {
    try {
        const users = await Role.getAllUsersWithRoles();
        res.json(users);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

const updateUserRole = async (req, res) => {
    try {
        const { userId, role } = req.body;
        
        if (!Object.values(ROLES).includes(role)) {
            return res.status(400).json({ message: 'Invalid role' });
        }
        
        await Role.assignRole(userId, role, req.userId);
        
        res.json({ message: 'Role updated successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

const getAuditLogs = async (req, res) => {
    try {
        const logs = await Role.getAuditLogs(100);
        res.json(logs);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

const grantExperimentAccess = async (req, res) => {
    try {
        const { experimentId, userId, accessLevel } = req.body;
        
        await Role.grantExperimentAccess(experimentId, userId, accessLevel, req.userId);
        res.json({ message: 'Access granted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

const revokeExperimentAccess = async (req, res) => {
    try {
        const { experimentId, userId } = req.body;
        
        await Role.revokeExperimentAccess(experimentId, userId, req.userId);
        res.json({ message: 'Access revoked successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

const createUser = async (req, res) => {
    try {
        const { name, email, password, role, department, institution } = req.body;
        
        if (!name || !email || !password) {
            return res.status(400).json({ message: 'Name, email and password required' });
        }
        
        const existingUser = await User.findByEmail(email);
        if (existingUser) {
            return res.status(400).json({ message: 'User already exists' });
        }
        
        const user = await User.create({ name, email, password, department, institution });
        await Role.assignRole(user.id, role || ROLES.MEMBER, req.userId);
        
        res.status(201).json({ message: 'User created successfully', user });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

const deleteUser = async (req, res) => {
    try {
        const { userId } = req.params;
        
        if (userId == req.userId) {
            return res.status(400).json({ message: 'Cannot delete your own account' });
        }
        
        await dbHelpers.run('DELETE FROM users WHERE id = ?', [userId]);
        res.json({ message: 'User deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    getAllUsers,
    updateUserRole,
    getAuditLogs,
    grantExperimentAccess,
    revokeExperimentAccess,
    createUser,
    deleteUser
};