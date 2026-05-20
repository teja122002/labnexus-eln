const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { requireExperimentAccess } = require('../middleware/rbacMiddleware');
const {
    createExperiment,
    getExperiments,
    getExperiment,
    updateExperiment,
    deleteExperiment
} = require('../controllers/experimentController');

router.use(protect);

router.route('/')
    .get(getExperiments)
    .post(createExperiment);

router.route('/:id')
    .get(requireExperimentAccess('view'), getExperiment)
    .put(requireExperimentAccess('edit'), updateExperiment)
    .delete(requireExperimentAccess('delete'), deleteExperiment);

module.exports = router;