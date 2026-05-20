const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Database setup
const db = new sqlite3.Database('./labnexus.db');

// Create tables with proper column checks
db.serialize(() => {
    // Users table
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT DEFAULT 'member',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    // Add status column if it doesn't exist
    db.run(`ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'active'`, (err) => {
        if (err && !err.message.includes('duplicate column name')) {
            // Column already exists or other error, ignore
        }
    });
    
    // Experiments table
    db.run(`CREATE TABLE IF NOT EXISTS experiments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        objective TEXT,
        procedure TEXT,
        observations TEXT,
        conclusion TEXT,
        status TEXT DEFAULT 'draft',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    console.log('✅ Database tables ready');
});

// Helper functions
function query(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });
}

function get(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) reject(err);
            else resolve(row);
        });
    });
}

function run(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function(err) {
            if (err) reject(err);
            else resolve({ lastID: this.lastID });
        });
    });
}

// Authentication middleware
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
        return res.status(401).json({ message: 'Access denied' });
    }
    
    try {
        const decoded = jwt.verify(token, 'secret123');
        req.userId = decoded.id;
        next();
    } catch (err) {
        return res.status(403).json({ message: 'Invalid token' });
    }
}

// Admin middleware
async function requireAdmin(req, res, next) {
    const user = await get('SELECT role FROM users WHERE id = ?', [req.userId]);
    if (!user || user.role !== 'admin') {
        return res.status(403).json({ message: 'Admin access required' });
    }
    next();
}

// Create demo data
async function initDemoData() {
    const admin = await get('SELECT * FROM users WHERE email = ?', ['admin@labnexus.com']);
    
    if (!admin) {
        console.log('📝 Creating demo users...');
        
        const users = [
            { name: 'Admin User', email: 'admin@labnexus.com', password: 'admin123', role: 'admin' },
            { name: 'Manager User', email: 'manager@labnexus.com', password: 'manager123', role: 'manager' },
            { name: 'Lead User', email: 'lead@labnexus.com', password: 'lead123', role: 'lead' },
            { name: 'Member User', email: 'member@labnexus.com', password: 'member123', role: 'member' }
        ];
        
        for (const user of users) {
            const hash = await bcrypt.hash(user.password, 10);
            await run(
                'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
                [user.name, user.email, hash, user.role]
            );
        }
        
        // Get lead user id
        const lead = await get('SELECT id FROM users WHERE email = ?', ['lead@labnexus.com']);
        
        if (lead) {
            const experiments = [
                { title: 'CRISPR-Cas9 Knockout Optimization', objective: 'Optimize knockout efficiency in HEK293 cells', status: 'completed' },
                { title: 'Protein Purification Protocol', objective: 'Develop efficient His-tag purification protocol', status: 'completed' },
                { title: 'qPCR Validation Study', objective: 'Validate gene expression changes in treated samples', status: 'in_progress' },
                { title: 'Western Blot Optimization', objective: 'Optimize antibody concentrations', status: 'draft' }
            ];
            
            for (const exp of experiments) {
                await run(
                    'INSERT INTO experiments (user_id, title, objective, status) VALUES (?, ?, ?, ?)',
                    [lead.id, exp.title, exp.objective, exp.status]
                );
            }
        }
        
        console.log('✅ Demo users created!');
        console.log('\n🔐 LOGIN CREDENTIALS:');
        console.log('   Admin:   admin@labnexus.com / admin123');
        console.log('   Manager: manager@labnexus.com / manager123');
        console.log('   Lead:    lead@labnexus.com / lead123');
        console.log('   Member:  member@labnexus.com / member123\n');
    } else {
        // Update existing users to have status column (if not exists)
        try {
            await run("UPDATE users SET status = 'active' WHERE status IS NULL");
            console.log('✅ Updated existing users status');
        } catch (err) {
            // Status column might not exist yet
        }
    }
}

// ============ AUTH ROUTES ============

app.post('/api/auth/register', async (req, res) => {
    const { name, email, password } = req.body;
    
    try {
        const existing = await get('SELECT * FROM users WHERE email = ?', [email]);
        if (existing) {
            return res.status(400).json({ message: 'User already exists' });
        }
        
        const hash = await bcrypt.hash(password, 10);
        const result = await run(
            'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
            [name, email, hash]
        );
        
        const token = jwt.sign({ id: result.lastID }, 'secret123');
        const user = await get('SELECT id, name, email, role FROM users WHERE id = ?', [result.lastID]);
        
        res.json({ message: 'User created', token, user });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    
    try {
        const user = await get('SELECT * FROM users WHERE email = ?', [email]);
        if (!user) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }
        
        const valid = await bcrypt.compare(password, user.password_hash);
        if (!valid) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }
        
        const token = jwt.sign({ id: user.id }, 'secret123');
        res.json({
            message: 'Login successful',
            token,
            user: { id: user.id, name: user.name, email: user.email, role: user.role }
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.get('/api/auth/me', authenticateToken, async (req, res) => {
    try {
        const user = await get('SELECT id, name, email, role FROM users WHERE id = ?', [req.userId]);
        res.json(user);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ============ ADMIN ROUTES (Only Admin can access) ============

app.get('/api/admin/users', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const users = await query('SELECT id, name, email, role, created_at as created FROM users ORDER BY id');
        res.json(users);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.post('/api/admin/users', authenticateToken, requireAdmin, async (req, res) => {
    const { name, email, password, role } = req.body;
    
    try {
        const existing = await get('SELECT * FROM users WHERE email = ?', [email]);
        if (existing) {
            return res.status(400).json({ message: 'User already exists' });
        }
        
        const hash = await bcrypt.hash(password, 10);
        const result = await run(
            'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
            [name, email, hash, role || 'member']
        );
        
        const newUser = await get('SELECT id, name, email, role, created_at as created FROM users WHERE id = ?', [result.lastID]);
        res.status(201).json({ message: 'User created', user: newUser });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.put('/api/admin/users/:id', authenticateToken, requireAdmin, async (req, res) => {
    const { name, email, role, password } = req.body;
    const userId = req.params.id;
    
    try {
        let updateQuery = 'UPDATE users SET name = ?, email = ?, role = ?';
        let params = [name, email, role];
        
        if (password && password.length >= 6) {
            const hash = await bcrypt.hash(password, 10);
            updateQuery += ', password_hash = ?';
            params.push(hash);
        }
        
        updateQuery += ' WHERE id = ?';
        params.push(userId);
        
        await run(updateQuery, params);
        res.json({ message: 'User updated successfully' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.delete('/api/admin/users/:id', authenticateToken, requireAdmin, async (req, res) => {
    const userId = req.params.id;
    
    try {
        if (parseInt(userId) === req.userId) {
            return res.status(400).json({ message: 'Cannot delete your own account' });
        }
        
        const adminCount = await get('SELECT COUNT(*) as count FROM users WHERE role = "admin"');
        const userToDelete = await get('SELECT role FROM users WHERE id = ?', [userId]);
        
        if (userToDelete && userToDelete.role === 'admin' && adminCount.count <= 1) {
            return res.status(400).json({ message: 'Cannot delete the last admin user' });
        }
        
        await run('DELETE FROM users WHERE id = ?', [userId]);
        res.json({ message: 'User deleted successfully' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ============ EXPERIMENT ROUTES ============

app.get('/api/experiments', authenticateToken, async (req, res) => {
    try {
        const experiments = await query('SELECT * FROM experiments ORDER BY updated_at DESC');
        res.json(experiments);
    } catch (err) {
        res.json([]);
    }
});

app.get('/api/experiments/:id', authenticateToken, async (req, res) => {
    try {
        const exp = await get('SELECT * FROM experiments WHERE id = ?', [req.params.id]);
        if (!exp) return res.status(404).json({ message: 'Not found' });
        res.json(exp);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.post('/api/experiments', authenticateToken, async (req, res) => {
    const { title, objective, procedure, observations, conclusion, status } = req.body;
    
    try {
        const result = await run(
            `INSERT INTO experiments (user_id, title, objective, procedure, observations, conclusion, status) 
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [req.userId, title || 'Untitled', objective || '', procedure || '', observations || '', conclusion || '', status || 'draft']
        );
        res.status(201).json({ message: 'Created', id: result.lastID });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.put('/api/experiments/:id', authenticateToken, async (req, res) => {
    const { title, objective, procedure, observations, conclusion, status } = req.body;
    
    try {
        await run(
            `UPDATE experiments SET title = ?, objective = ?, procedure = ?, observations = ?, conclusion = ?, status = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [title, objective, procedure, observations, conclusion, status, req.params.id]
        );
        res.json({ message: 'Updated' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.delete('/api/experiments/:id', authenticateToken, async (req, res) => {
    try {
        await run('DELETE FROM experiments WHERE id = ?', [req.params.id]);
        res.json({ message: 'Deleted' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

app.get('/api/reports/dashboard', authenticateToken, async (req, res) => {
    try {
        const total = await get('SELECT COUNT(*) as count FROM experiments');
        const completed = await get("SELECT COUNT(*) as count FROM experiments WHERE status = 'completed'");
        const inProgress = await get("SELECT COUNT(*) as count FROM experiments WHERE status = 'in_progress'");
        const draft = await get("SELECT COUNT(*) as count FROM experiments WHERE status = 'draft'");
        
        res.json({
            stats: {
                total: total?.count || 0,
                completed: completed?.count || 0,
                inProgress: inProgress?.count || 0,
                draft: draft?.count || 0
            }
        });
    } catch (err) {
        res.json({ stats: { total: 0, completed: 0, inProgress: 0, draft: 0 } });
    }
});

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'OK', message: 'Server is running!' });
});

// Start server
async function start() {
    await initDemoData();
    app.listen(PORT, '0.0.0.0', () => {
        console.log(`\n🚀 Server running on http://localhost:${PORT}`);
        console.log(`✅ Ready to accept connections!\n`);
    });
}

start();