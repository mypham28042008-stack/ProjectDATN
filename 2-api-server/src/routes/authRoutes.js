const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { verifyTenant } = require('../middlewares/tenantMiddleware');

// Áp dụng verifyTenant cho tất cả các route bên dưới
router.use(verifyTenant);

router.post('/login', authController.login);
router.post('/register', authController.register);
router.post('/verify-otp', authController.verifyOTP);
router.post('/logout', authController.logout); // <-- Route Đăng xuất

module.exports = router;