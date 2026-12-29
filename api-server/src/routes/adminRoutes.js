const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { verifyTenant } = require('../middlewares/tenantMiddleware');
const { verifyToken, requireTenantAdmin } = require('../middlewares/authMiddleware');
const { adminLimiter } = require('../middlewares/rateLimitMiddleware');

router.use(verifyTenant);
router.use(verifyToken);
router.use(requireTenantAdmin);

router.get('/me', adminController.getMe);
router.get('/stats', adminController.getStats);
router.get('/charts', adminController.getChartData);
router.get('/timeseries', adminController.getTimeSeries);
router.get('/countries', adminController.getCountries);
router.get('/blocked-ips', adminController.getBlockedIPs);
router.get('/data-stats', adminController.getDataStats);
router.get('/recent-events', adminController.getRecentEvents);
router.get('/encryption-samples', adminController.getEncryptionSamples);
router.get('/dataset-stats', adminController.getDatasetStats);
router.get('/dataset-histogram', adminController.getDatasetHistogram);
router.get('/dataset-sample', adminController.getDatasetSample);
router.get('/training-history', adminController.getTrainingHistory);
router.get('/config', adminController.getConfig);
router.get('/users', adminController.listTenantUsers);

router.post('/block-ip', adminLimiter, adminController.blockIP);
router.post('/unblock-ip', adminLimiter, adminController.unblockIP);
router.put('/config', adminLimiter, adminController.updateConfig);
router.patch('/users/:id/role', adminLimiter, adminController.updateTenantUserRole);

module.exports = router;
