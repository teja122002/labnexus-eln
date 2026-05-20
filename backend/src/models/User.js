const { dbHelpers } = require('../config/database');
const bcrypt = require('bcryptjs');

class User {
    static async create(userData) {
        const { name, email, password, institution, department } = userData;
        const password_hash = await bcrypt.hash(password, 10);
        
        const result = await dbHelpers.run(
            `INSERT INTO users (name, email, password_hash, institution, department) 
             VALUES (?, ?, ?, ?, ?)`,
            [name, email, password_hash, institution || null, department || null]
        );
        
        return { id: result.lastID, name, email };
    }

    static async findByEmail(email) {
        return await dbHelpers.get(
            'SELECT * FROM users WHERE email = ?',
            [email]
        );
    }

    static async findById(id) {
        return await dbHelpers.get(
            `SELECT id, name, email, role, institution, department, created_at 
             FROM users WHERE id = ?`,
            [id]
        );
    }

    static async updateLastLogin(id) {
        await dbHelpers.run(
            'UPDATE users SET updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [id]
        );
    }

    static async comparePassword(password, hash) {
        return await bcrypt.compare(password, hash);
    }
    
    static async updateProfile(id, data) {
        const { name, department, institution } = data;
        await dbHelpers.run(
            'UPDATE users SET name = ?, department = ?, institution = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [name, department, institution, id]
        );
        return true;
    }
}

module.exports = User;