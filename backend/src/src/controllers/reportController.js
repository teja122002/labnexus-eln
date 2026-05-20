const Experiment = require('../models/Experiment');
const { dbHelpers } = require('../config/database');
const { Role } = require('../models/Role');

const getDashboardStats = async (req, res) => {
    try {
        const stats = await Experiment.getStats(req.user.id);
        const monthlyActivity = await Experiment.getMonthlyActivity(req.user.id);
        
        res.json({ stats, monthlyActivity: monthlyActivity || [] });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

const getExperimentAnalytics = async (req, res) => {
    try {
        const experiments = await Experiment.findAllByUser(req.user.id);
        
        const totalMaterials = experiments.reduce((sum, exp) => {
            return sum + (exp.materials ? exp.materials.length : 0);
        }, 0);
        
        const avgObservationsLength = experiments.length > 0 
            ? Math.round(experiments.reduce((sum, exp) => sum + (exp.observations?.length || 0), 0) / experiments.length)
            : 0;
        
        res.json({
            totalExperiments: experiments.length,
            totalMaterials,
            avgObservationsLength,
            completionRate: experiments.length > 0 
                ? Math.round((experiments.filter(e => e.status === 'completed').length / experiments.length) * 100)
                : 0,
            statusDistribution: {
                draft: experiments.filter(e => e.status === 'draft').length,
                inProgress: experiments.filter(e => e.status === 'in_progress').length,
                completed: experiments.filter(e => e.status === 'completed').length,
                archived: experiments.filter(e => e.status === 'archived').length
            }
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = { getDashboardStats, getExperimentAnalytics };