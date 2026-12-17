const express = require('express');
const router = express.Router();
const auth = require('../middlewares/auth.middleware');
const ctrl = require('../controllers/analytics.controller');

router.use(auth);
router.get('/summary', ctrl.getSummary);
router.get('/map', ctrl.getSpendingMap);

module.exports = router;