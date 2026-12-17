const express = require('express');
const router = express.Router();
const auth = require('../middlewares/auth.middleware');
const ctrl = require('../controllers/transaction.controller');

router.use(auth);
router.get('/', ctrl.getTransactions);
router.post('/', ctrl.createTransaction);
router.delete('/:id', ctrl.deleteTransaction);

module.exports = router;