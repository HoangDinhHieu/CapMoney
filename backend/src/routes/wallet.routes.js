const express = require('express');
const router = express.Router();
const auth = require('../middlewares/auth.middleware');
const ctrl = require('../controllers/wallet.controller');

router.use(auth);
router.get('/wallets', ctrl.getWallets);
router.post('/wallets', ctrl.createWallet);
router.get('/categories', ctrl.getCategories);
router.post('/categories', ctrl.createCategory);

module.exports = router;