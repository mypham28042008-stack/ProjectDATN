const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { verifyTenant } = require('../middlewares/tenantMiddleware');
const { loginLimiter } = require('../middlewares/rateLimitMiddleware');

router.use(verifyTenant);

router.post('/login', loginLimiter, authController.login);
router.post('/register', loginLimiter, authController.register);
router.post('/verify-otp', loginLimiter, authController.verifyOTP);
router.post('/resend-otp', loginLimiter, authController.resendOTP);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);

module.exports = router;
