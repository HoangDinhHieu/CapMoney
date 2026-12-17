const express = require('express');
const router = express.Router();
const auth = require('../middlewares/auth.middleware');
const ctrl = require('../controllers/budget.controller');

router.use(auth);
router.get('/', ctrl.getBudgets);
router.post('/', ctrl.createBudget);
router.delete('/:id', ctrl.deleteBudget);

module.exports = router;