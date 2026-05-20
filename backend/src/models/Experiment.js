const { dbHelpers } = require('../config/database');

class Experiment {
    static async create(expData) {
        const { userId, title, objective, procedure, observations, conclusion, materials, status, tags } = expData;
        
        const materialsJson = JSON.stringify(materials || []);
        const tagsJson = JSON.stringify(tags || []);
        
        const result = await dbHelpers.run(
            `INSERT INTO experiments (user_id, title, objective, procedure, observations, conclusion, materials, status, tags) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [userId, title || 'Untitled', objective || '', procedure || '', observations || '', conclusion || '', materialsJson, status || 'draft', tagsJson]
        );
        
        return result.lastID;
    }

    static async findById(id, userId = null) {
        let sql = 'SELECT * FROM experiments WHERE id = ?';
        const params = [id];
        
        if (userId) {
            sql += ' AND user_id = ?';
            params.push(userId);
        }
        
        const experiment = await dbHelpers.get(sql, params);
        
        if (experiment) {
            if (experiment.materials) {
                try {
                    experiment.materials = JSON.parse(experiment.materials);
                } catch(e) {
                    experiment.materials = [];
                }
            }
            if (experiment.tags) {
                try {
                    experiment.tags = JSON.parse(experiment.tags);
                } catch(e) {
                    experiment.tags = [];
                }
            }
        }
        
        return experiment;
    }

    static async findAllByUser(userId, filters = {}) {
        let sql = 'SELECT * FROM experiments WHERE user_id = ?';
        const params = [userId];
        
        if (filters.status) {
            sql += ' AND status = ?';
            params.push(filters.status);
        }
        
        sql += ' ORDER BY updated_at DESC';
        
        const experiments = await dbHelpers.all(sql, params);
        
        experiments.forEach(exp => {
            if (exp.materials) {
                try {
                    exp.materials = JSON.parse(exp.materials);
                } catch(e) {
                    exp.materials = [];
                }
            }
            if (exp.tags) {
                try {
                    exp.tags = JSON.parse(exp.tags);
                } catch(e) {
                    exp.tags = [];
                }
            }
        });
        
        return experiments;
    }

    static async update(id, userId, expData) {
        const { title, objective, procedure, observations, conclusion, materials, status, tags } = expData;
        
        const materialsJson = JSON.stringify(materials || []);
        const tagsJson = JSON.stringify(tags || []);
        
        const result = await dbHelpers.run(
            `UPDATE experiments 
             SET title = ?, objective = ?, procedure = ?, observations = ?, conclusion = ?, 
                 materials = ?, status = ?, tags = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ? AND user_id = ?`,
            [title, objective, procedure, observations, conclusion, materialsJson, status, tagsJson, id, userId]
        );
        
        return result.changes > 0;
    }

    static async delete(id, userId) {
        const result = await dbHelpers.run(
            'DELETE FROM experiments WHERE id = ? AND user_id = ?',
            [id, userId]
        );
        return result.changes > 0;
    }

    static async getStats(userId) {
        return await dbHelpers.get(
            `SELECT 
                COUNT(*) as total,
                SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
                SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as inProgress,
                SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as draft
             FROM experiments WHERE user_id = ?`,
            [userId]
        );
    }
    
    static async getMonthlyActivity(userId) {
        return await dbHelpers.all(
            `SELECT strftime('%Y-%m', created_at) as month, COUNT(*) as count 
             FROM experiments 
             WHERE user_id = ? 
             GROUP BY strftime('%Y-%m', created_at)
             ORDER BY month DESC LIMIT 6`,
            [userId]
        );
    }
}

module.exports = Experiment;