const { dbHelpers } = require('../config/database');
const bcrypt = require('bcryptjs');
const { Role, ROLES } = require('../models/Role');

async function initializeDatabase() {
    console.log('📊 Initializing database...');
    
    try {
        // Create users table
        await dbHelpers.run(`
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT DEFAULT 'member',
                institution TEXT,
                department TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);
        
        // Create experiments table
        await dbHelpers.run(`
            CREATE TABLE IF NOT EXISTS experiments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                objective TEXT,
                procedure TEXT,
                observations TEXT,
                conclusion TEXT,
                materials TEXT,
                status TEXT DEFAULT 'draft',
                tags TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        `);
        
        // Create RBAC tables
        await Role.createTables();
        
        console.log('✅ Database tables created');
        
        // Create demo users
        const existingAdmin = await dbHelpers.get('SELECT * FROM users WHERE email = ?', ['admin@labnexus.com']);
        
        if (!existingAdmin) {
            console.log('📝 Creating demo users...');
            
            const demoUsers = [
                { name: 'Admin User', email: 'admin@labnexus.com', password: 'admin123', role: ROLES.ADMIN },
                { name: 'Manager User', email: 'manager@labnexus.com', password: 'manager123', role: ROLES.MANAGER },
                { name: 'Lead User', email: 'lead@labnexus.com', password: 'lead123', role: ROLES.LEAD },
                { name: 'Member User', email: 'member@labnexus.com', password: 'member123', role: ROLES.MEMBER }
            ];
            
            for (const demoUser of demoUsers) {
                const password_hash = await bcrypt.hash(demoUser.password, 10);
                const result = await dbHelpers.run(
                    'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
                    [demoUser.name, demoUser.email, password_hash]
                );
                await Role.assignRole(result.lastID, demoUser.role, result.lastID);
            }
            
            // Create sample experiments for demo user
            const user = await dbHelpers.get('SELECT id FROM users WHERE email = ?', ['lead@labnexus.com']);
            
            if (user) {
                const sampleExperiments = [
                    { title: 'CRISPR-Cas9 Knockout Optimization', objective: 'Optimize knockout efficiency in HEK293 cells', status: 'completed' },
                    { title: 'Protein Purification Protocol', objective: 'Develop efficient His-tag purification', status: 'completed' },
                    { title: 'qPCR Validation Study', objective: 'Validate gene expression changes', status: 'in_progress' },
                    { title: 'Western Blot Optimization', objective: 'Optimize antibody concentrations', status: 'draft' }
                ];
                
                for (const exp of sampleExperiments) {
                    await dbHelpers.run(
                        `INSERT INTO experiments (user_id, title, objective, status) VALUES (?, ?, ?, ?)`,
                        [user.id, exp.title, exp.objective, exp.status]
                    );
                }
                console.log('✅ Sample experiments created');
            }
            
            console.log('✅ Demo users created:');
            console.log('   admin@labnexus.com / admin123 (Admin)');
            console.log('   manager@labnexus.com / manager123 (Manager)');
            console.log('   lead@labnexus.com / lead123 (Lead)');
            console.log('   member@labnexus.com / member123 (Member)');
        } else {
            console.log('✅ Database already initialized');
        }
    } catch (error) {
        console.error('❌ Database initialization error:', error);
    }
}

module.exports = { initializeDatabase };