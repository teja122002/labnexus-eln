const Experiment = require('../models/Experiment');
const { Role } = require('../models/Role');

const createExperiment = async (req, res) => {
    try {
        const { title, objective, procedure, observations, conclusion, materials, status, tags } = req.body;
        
        const experimentId = await Experiment.create({
            userId: req.user.id,
            title,
            objective,
            procedure,
            observations,
            conclusion,
            materials,
            status,
            tags
        });
        
        await Role.logAudit(req.user.id, 'CREATE_EXPERIMENT', 'experiment', experimentId, `Created experiment: ${title}`);
        
        res.status(201).json({ 
            message: 'Experiment created successfully', 
            id: experimentId 
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

const getExperiments = async (req, res) => {
    try {
        const { status } = req.query;
        const experiments = await Experiment.findAllByUser(req.user.id, { status });
        res.json(experiments);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

const getExperiment = async (req, res) => {
    try {
        const experiment = await Experiment.findById(req.params.id, req.user.id);
        if (!experiment) {
            return res.status(404).json({ message: 'Experiment not found' });
        }
        res.json(experiment);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

const updateExperiment = async (req, res) => {
    try {
        const { title, objective, procedure, observations, conclusion, materials, status, tags } = req.body;
        
        const updated = await Experiment.update(req.params.id, req.user.id, {
            title, objective, procedure, observations, conclusion, materials, status, tags
        });
        
        if (!updated) {
            return res.status(404).json({ message: 'Experiment not found' });
        }
        
        await Role.logAudit(req.user.id, 'UPDATE_EXPERIMENT', 'experiment', req.params.id, `Updated experiment: ${title}`);
        
        res.json({ message: 'Experiment updated successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

const deleteExperiment = async (req, res) => {
    try {
        const deleted = await Experiment.delete(req.params.id, req.user.id);
        if (!deleted) {
            return res.status(404).json({ message: 'Experiment not found' });
        }
        
        await Role.logAudit(req.user.id, 'DELETE_EXPERIMENT', 'experiment', req.params.id, `Deleted experiment`);
        
        res.json({ message: 'Experiment deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    createExperiment,
    getExperiments,
    getExperiment,
    updateExperiment,
    deleteExperiment
};