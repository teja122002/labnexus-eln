const { verifyToken } = require('../config/auth');
const User = require('../models/User');

const protect = async (req, res, next) => {
    let token;
    
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    }
    
    if (!token) {
        return res.status(401).json({ message: 'Not authorized, no token' });
    }
    
    const decoded = verifyToken(token);
    if (!decoded) {
        return res.status(401).json({ message: 'Not authorized, token failed' });
    }
    
    const user = await User.findById(decoded.id);
    if (!user) {
        return res.status(401).json({ message: 'User not found' });
    }
    
    req.user = user;
    req.userId = decoded.id;
    next();
};

module.exports = { protect };