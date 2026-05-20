const User = require('../models/User');
const { generateToken } = require('../config/auth');
const { Role, ROLES } = require('../models/Role');

const register = async (req, res) => {
    console.log('📝 Register request received:', req.body.email);
    
    try {
        const { name, email, password, institution, department } = req.body;
        
        if (!name || !email || !password) {
            return res.status(400).json({ message: 'Name, email and password are required' });
        }
        
        if (password.length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters' });
        }
        
        const existingUser = await User.findByEmail(email);
        if (existingUser) {
            return res.status(400).json({ message: 'User already exists' });
        }

        const user = await User.create({ name, email, password, institution, department });
        await Role.assignRole(user.id, ROLES.MEMBER, user.id);
        const token = generateToken(user.id);
        
        console.log('✅ User registered:', email);
        
        res.status(201).json({
            success: true,
            message: 'User registered successfully',
            token,
            user: { id: user.id, name: user.name, email: user.email, role: ROLES.MEMBER }
        });
    } catch (error) {
        console.error('❌ Registration error:', error);
        res.status(500).json({ message: 'Server error: ' + error.message });
    }
};

const login = async (req, res) => {
    console.log('🔐 Login request received:', req.body.email);
    
    try {
        const { email, password } = req.body;
        
        if (!email || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }
        
        const user = await User.findByEmail(email);
        if (!user) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        const isValidPassword = await User.comparePassword(password, user.password_hash);
        if (!isValidPassword) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        await User.updateLastLogin(user.id);
        const userRole = await Role.getUserRole(user.id);
        const token = generateToken(user.id);
        
        console.log('✅ User logged in:', email);
        
        res.json({
            success: true,
            message: 'Login successful',
            token,
            user: { id: user.id, name: user.name, email: user.email, role: userRole }
        });
    } catch (error) {
        console.error('❌ Login error:', error);
        res.status(500).json({ message: 'Server error: ' + error.message });
    }
};

const getMe = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        const userRole = await Role.getUserRole(req.user.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.json({ ...user, role: userRole });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = { register, login, getMe };