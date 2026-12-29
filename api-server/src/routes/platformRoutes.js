const express = require('express');
const router = express.Router();
const platformController = require('../controllers/platformController');
const { verifyToken, requirePlatformAdmin } = require('../middlewares/authMiddleware');
const { adminLimiter } = require('../middlewares/rateLimitMiddleware');

router.use(verifyToken);
router.use(requirePlatformAdmin);

router.get('/tenants', platformController.listTenants);
router.post('/tenants', adminLimiter, platformController.createTenant);
router.patch('/tenants/:id/status', adminLimiter, platformController.toggleTenantStatus);
router.post('/tenants/:id/rotate-key', adminLimiter, platformController.rotateApiKey);

module.exports = router;
