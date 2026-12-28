const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { verifyTenant } = require('../middlewares/tenantMiddleware');
const { adminLimiter } = require('../middlewares/rateLimitMiddleware');

// 1. Kiểm tra API Key cho tất cả các route
router.use(verifyTenant);

// 2. CÁC API LẤY DỮ LIỆU (Không gắn Rate Limit để tránh lỗi 429 khi F5)
router.get('/stats', adminController.getStats);
router.get('/charts', adminController.getChartData);
router.get('/timeseries', adminController.getTimeSeries);
router.get('/countries', adminController.getCountries);
router.get('/blocked-ips', adminController.getBlockedIPs);
router.get('/data-stats', adminController.getDataStats);
router.get('/recent-events', adminController.getRecentEvents);
router.get('/dataset-stats', adminController.getDatasetStats);
router.get('/dataset-histogram', adminController.getDatasetHistogram);
router.get('/dataset-sample', adminController.getDatasetSample);
router.get('/training-history', adminController.getTrainingHistory);

// 3. CÁC API THAY ĐỔI DỮ LIỆU (Gắn Rate Limit để chống Spam)
router.post('/block-ip', adminLimiter, adminController.blockIP);
router.post('/unblock-ip', adminLimiter, adminController.unblockIP);
router.post('/save-training-result', adminLimiter, adminController.saveTrainingResult);

module.exports = router;