const db = require('../database/db');
const axios = require('axios');
const { decrypt } = require('../utils/encryption');

const ML_API_KEY = process.env.ML_API_KEY || 'key_ml_service_bimat_2026';

const getTimeCondition = (range, startDate, endDate) => {
    switch (range) {
        case 'today': return "timestamp >= CURRENT_DATE AND timestamp < CURRENT_DATE + INTERVAL '1 day'";
        case 'week': return "timestamp >= date_trunc('week', CURRENT_DATE)";
        case 'month': return "timestamp >= date_trunc('month', CURRENT_DATE)";
        case 'quarter': return "timestamp >= date_trunc('quarter', CURRENT_DATE)";
        case 'year': return "timestamp >= date_trunc('year', CURRENT_DATE)";
        case 'custom':
            if (startDate && endDate) return `timestamp >= '${startDate} 00:00:00' AND timestamp <= '${endDate} 23:59:59'`;
            return "timestamp >= CURRENT_DATE";
        default: return "timestamp >= CURRENT_DATE";
    }
};

const getCountryCondition = (country) => {
    if (country && country !== 'all') return `AND country = '${country}'`;
    return '';
};

const getDisplayName = (original) => {
    const map = {
        'Column_0': 'Giờ đăng nhập (Hour of Day)',
        'Column_1': 'Ngày trong tuần (Day of Week)',
        'Column_2': 'Cuối tuần (Is Weekend)',
        'Column_3': 'Tần suất đăng nhập (Login Frequency)',
        'Column_4': 'Hệ điều hành (OS)',
        'Column_5': 'Loại thiết bị (Device Type)',
        'Column_6': 'Trình duyệt (Browser)',
        'Column_7': 'IP / User-Agent Hash',
        'Column_8': 'Dấu hiệu Bot (Is Bot)',
        'Column_9': 'Độ dài User-Agent',
        'Column_10': 'Quốc gia / ASN',
        'Column_11': 'Thay đổi quốc gia (Country Changed)',
        'Column_12': 'Số lần đăng nhập sai (Failed Attempts)',
        'Column_13': 'Là Datacenter (Is Datacenter)',
        'Column_14': 'Thời gian từ lần đăng nhập trước',
        'Column_15': 'Tần suất đăng nhập 24h',
        'Column_16': 'Giờ bất thường (Unusual Hour)',
        'Column_17': 'Thiết bị mới (New Device)',
        'Column_18': 'Thời lượng phiên trung bình',
        'Column_19': 'Điểm rủi ro lịch sử (Risk History)',
    };
    return map[original] || original;
};

// 1. Stats
const getStats = async (req, res) => {
    try {
        const { range = 'today', startDate, endDate, country = 'all' } = req.query;
        const timeCondition = getTimeCondition(range, startDate, endDate);
        const countryCondition = getCountryCondition(country);

        const totalQuery = await db.query(`SELECT COUNT(*) FROM login_history WHERE ${timeCondition} ${countryCondition}`);
        const total = parseInt(totalQuery.rows[0].count);

        const allowQuery = await db.query(`SELECT COUNT(*) FROM login_history WHERE decision = 'ALLOW' AND ${timeCondition} ${countryCondition}`);
        const allow = parseInt(allowQuery.rows[0].count);

        const otpQuery = await db.query(`SELECT COUNT(*) FROM login_history WHERE decision = 'REQUIRE_OTP' AND ${timeCondition} ${countryCondition}`);
        const otp = parseInt(otpQuery.rows[0].count);

        const blockQuery = await db.query(`SELECT COUNT(*) FROM login_history WHERE decision = 'BLOCK' AND ${timeCondition} ${countryCondition}`);
        const blocked = parseInt(blockQuery.rows[0].count);

        const failedQuery = await db.query(`SELECT COUNT(*) FROM login_history WHERE decision = 'FAILED' AND ${timeCondition} ${countryCondition}`);
        const failed = parseInt(failedQuery.rows[0].count);

        res.json({ total, allow, otp, blocked, failed, threatRate: total > 0 ? (((otp + blocked) / total) * 100).toFixed(1) : 0 });
    } catch (error) {
        console.error('Lỗi lấy stats:', error);
        res.status(500).json({ message: 'Đã xảy ra lỗi, vui lòng thử lại sau.' });
    }
};

// 2. Chart Data
const getChartData = async (req, res) => {
    try {
        const { range = 'today', startDate, endDate, country = 'all' } = req.query;
        const timeCondition = getTimeCondition(range, startDate, endDate);
        const countryCondition = getCountryCondition(country);

        const allowCount = await db.query(`SELECT COUNT(*) FROM login_history WHERE decision = 'ALLOW' AND ${timeCondition} ${countryCondition}`);
        const otpCount = await db.query(`SELECT COUNT(*) FROM login_history WHERE decision = 'REQUIRE_OTP' AND ${timeCondition} ${countryCondition}`);
        const blockCount = await db.query(`SELECT COUNT(*) FROM login_history WHERE decision = 'BLOCK' AND ${timeCondition} ${countryCondition}`);
        
        let countryQuery = "";
        if (country === 'all') {
            countryQuery = `
                SELECT country, 
                    COUNT(CASE WHEN decision = 'ALLOW' THEN 1 END) as allow_count,
                    COUNT(CASE WHEN decision = 'BLOCK' THEN 1 END) as block_count
                FROM login_history 
                WHERE country IS NOT NULL AND country != 'Unknown' AND ${timeCondition}
                GROUP BY country ORDER BY allow_count DESC LIMIT 5
            `;
        } else {
            countryQuery = `
                SELECT country, 
                    COUNT(CASE WHEN decision = 'ALLOW' THEN 1 END) as allow_count,
                    COUNT(CASE WHEN decision = 'BLOCK' THEN 1 END) as block_count
                FROM login_history 
                WHERE country = '${country}' AND ${timeCondition}
                GROUP BY country
            `;
        }

        const countryResult = await db.query(countryQuery);

        res.json({
            doughnut: {
                labels: ['Cho qua (Allow)', 'Yêu cầu OTP', 'Chặn (Block)'],
                data: [parseInt(allowCount.rows[0].count), parseInt(otpCount.rows[0].count), parseInt(blockCount.rows[0].count)]
            },
            countries: {
                labels: countryResult.rows.map(r => r.country),
                allow: countryResult.rows.map(r => parseInt(r.allow_count)),
                block: countryResult.rows.map(r => parseInt(r.block_count))
            }
        });
    } catch (error) {
        console.error('Lỗi lấy chart:', error);
        res.status(500).json({ message: 'Đã xảy ra lỗi, vui lòng thử lại sau.' });
    }
};

// 3. Time Series
const getTimeSeries = async (req, res) => {
    try {
        const { range = 'today', startDate, endDate, country = 'all' } = req.query;
        const countryCondition = getCountryCondition(country);
        let groupBy = "";
        let timeCondition = getTimeCondition(range, startDate, endDate);

        if (range === 'today') groupBy = "to_char(timestamp + INTERVAL '7 hours', 'HH24:00')";
        else if (range === 'week' || range === 'month') groupBy = "to_char(timestamp + INTERVAL '7 hours', 'DD/MM')";
        else if (range === 'quarter') { groupBy = "CONCAT('Quý ', EXTRACT(QUARTER FROM timestamp))"; timeCondition = "timestamp >= date_trunc('year', CURRENT_DATE)"; }
        else if (range === 'year') groupBy = "CONCAT('Tháng ', EXTRACT(MONTH FROM timestamp))";
        else if (range === 'custom' && startDate && endDate) {
            const diffDays = (new Date(endDate).getTime() - new Date(startDate).getTime()) / (1000 * 3600 * 24);
            groupBy = diffDays > 60 
                ? "CONCAT('Tháng ', EXTRACT(MONTH FROM timestamp), '/', EXTRACT(YEAR FROM timestamp))" 
                : "to_char(timestamp + INTERVAL '7 hours', 'DD/MM')";
        }

        const query = `
            SELECT ${groupBy} as label,
                COUNT(*) as total_count,
                COUNT(CASE WHEN decision = 'ALLOW' THEN 1 END) as allow_count,
                COUNT(CASE WHEN decision = 'REQUIRE_OTP' THEN 1 END) as otp_count,
                COUNT(CASE WHEN decision = 'BLOCK' THEN 1 END) as block_count
            FROM login_history
            WHERE ${timeCondition} ${countryCondition}
            GROUP BY ${groupBy}
            ORDER BY label ASC
        `;
        
        const result = await db.query(query);
        
        res.json({
            labels: result.rows.map(r => r.label),
            total: result.rows.map(r => parseInt(r.total_count)),
            allow: result.rows.map(r => parseInt(r.allow_count)),
            otp: result.rows.map(r => parseInt(r.otp_count)),
            block: result.rows.map(r => parseInt(r.block_count))
        });
    } catch (error) {
        console.error('Lỗi lấy timeseries:', error);
        res.status(500).json({ message: 'Đã xảy ra lỗi, vui lòng thử lại sau.' });
    }
};

// 4. Countries
const getCountries = async (req, res) => {
    try {
        const result = await db.query(`SELECT DISTINCT country FROM login_history WHERE country IS NOT NULL AND country != 'Unknown' ORDER BY country ASC`);
        res.json(result.rows.map(r => r.country));
    } catch (error) {
        res.json(['VN', 'US']);
    }
};

// 5. Block IP
const blockIP = async (req, res) => {
    try {
        const { ip } = req.body;
        if (!ip) return res.status(400).json({ message: 'Thiếu IP' });
        
        await db.query(`
            INSERT INTO failed_attempts (type, identifier, count, block_level, blocked_until)
            VALUES ('IP', $1, 999, 99, NULL)
            ON CONFLICT (type, identifier) 
            DO UPDATE SET block_level = 99, blocked_until = NULL
        `, [ip]);

        res.json({ success: true, message: `Đã chặn IP ${ip} vĩnh viễn.` });
    } catch (error) {
        console.error('Lỗi blockIP:', error);
        res.status(500).json({ message: 'Đã xảy ra lỗi, vui lòng thử lại sau.' });
    }
};

// 6. Get Blocked IPs
const getBlockedIPs = async (req, res) => {
    try {
        const result = await db.query(`
            SELECT identifier as ip, block_level, blocked_until 
            FROM failed_attempts 
            WHERE type = 'IP' AND (block_level >= 1 OR blocked_until > NOW())
        `);
        res.json(result.rows);
    } catch (error) {
        console.error('Lỗi getBlockedIPs:', error);
        res.status(500).json({ message: 'Đã xảy ra lỗi, vui lòng thử lại sau.' });
    }
};

// 7. Unblock IP
const unblockIP = async (req, res) => {
    try {
        const { ip } = req.body;
        if (!ip) return res.status(400).json({ message: 'Thiếu IP' });

        await db.query(`
            DELETE FROM failed_attempts 
            WHERE type = 'IP' AND identifier = $1
        `, [ip]);

        res.json({ success: true, message: `Đã bỏ chặn IP ${ip}.` });
    } catch (error) {
        console.error('Lỗi unblockIP:', error);
        res.status(500).json({ message: 'Đã xảy ra lỗi, vui lòng thử lại sau.' });
    }
};

// 8. Data Stats
const getDataStats = async (req, res) => {
    try {
        const totalQuery = await db.query('SELECT COUNT(*) FROM login_history');
        const total = parseInt(totalQuery.rows[0].count);

        const allowQuery = await db.query("SELECT COUNT(*) FROM login_history WHERE decision = 'ALLOW'");
        const allow = parseInt(allowQuery.rows[0].count);

        const failedQuery = await db.query("SELECT COUNT(*) FROM login_history WHERE decision = 'FAILED'");
        const failed = parseInt(failedQuery.rows[0].count);

        const blockQuery = await db.query("SELECT COUNT(*) FROM login_history WHERE decision = 'BLOCK'");
        const block = parseInt(blockQuery.rows[0].count);

        const otpQuery = await db.query("SELECT COUNT(*) FROM login_history WHERE decision = 'REQUIRE_OTP'");
        const otp = parseInt(otpQuery.rows[0].count);

        const hourQuery = await db.query(`
            SELECT EXTRACT(HOUR FROM timestamp + INTERVAL '7 hours') as hour, COUNT(*) as count
            FROM login_history
            GROUP BY EXTRACT(HOUR FROM timestamp + INTERVAL '7 hours')
            ORDER BY hour ASC
        `);
        const hourlyData = Array.from({ length: 24 }, (_, i) => {
            const found = hourQuery.rows.find(r => parseInt(r.hour) === i);
            return found ? parseInt(found.count) : 0;
        });

        let features = [];
        try {
            const mlRes = await axios.get('http://localhost:8000/feature-importances', {
                headers: { 'x-api-key': ML_API_KEY },
                timeout: 10000
            });
            features = mlRes.data.features.map((f) => ({
                original: f.original,
                display: getDisplayName(f.original),
                importance: f.importance
            }));
        } catch (mlError) {
            console.error('Lỗi lấy feature importances:', mlError.message);
            features = [];
        }

        res.json({
            total,
            labels: { allow, failed, block, otp },
            hourlyData,
            features
        });
    } catch (error) {
        console.error('Lỗi lấy data stats:', error);
        res.status(500).json({ message: 'Đã xảy ra lỗi, vui lòng thử lại sau.' });
    }
};

// 9. Recent Events (Vá lỗi XSS: Làm sạch IP trước khi trả về)
const getRecentEvents = async (req, res) => {
    try {
        const result = await db.query(`
            SELECT username, ip_ciphertext, ip_encrypted_data_key, ip_iv, country, risk_score, decision, timestamp
            FROM login_history
            ORDER BY timestamp DESC
            LIMIT 50
        `);
        
        const events = result.rows.map(row => {
            let decryptedIp = decrypt(row.ip_ciphertext, row.ip_encrypted_data_key, row.ip_iv) || 'Ẩn danh';
            // Làm sạch dữ liệu để chống XSS
            decryptedIp = decryptedIp.replace(/</g, '&lt;').replace(/>/g, '&gt;');
            
            return {
                username: row.username.replace(/</g, '&lt;').replace(/>/g, '&gt;'),
                ip: decryptedIp,
                country: row.country ? row.country.replace(/</g, '&lt;').replace(/>/g, '&gt;') : 'Unknown',
                risk_score: row.risk_score,
                decision: row.decision,
                timestamp: row.timestamp
            };
        });
        
        res.json(events);
    } catch (error) {
        console.error('Lỗi lấy recent events:', error);
        res.status(500).json({ message: 'Đã xảy ra lỗi, vui lòng thử lại sau.' });
    }
};

// 10. Lấy thống kê Dataset
const getDatasetStats = async (req, res) => {
    try {
        const mlRes = await axios.get('http://localhost:8000/dataset-stats', {
            headers: { 'x-api-key': ML_API_KEY },
            timeout: 10000
        });
        res.json(mlRes.data);
    } catch (error) {
        console.error('Lỗi lấy dataset stats:', error.message);
        res.status(500).json({ message: 'Đã xảy ra lỗi, vui lòng thử lại sau.' });
    }
};

// 11. Lấy histogram Dataset
const getDatasetHistogram = async (req, res) => {
    try {
        const mlRes = await axios.get('http://localhost:8000/dataset-histogram', {
            headers: { 'x-api-key': ML_API_KEY },
            timeout: 10000
        });
        res.json(mlRes.data);
    } catch (error) {
        console.error('Lỗi lấy dataset histogram:', error.message);
        res.status(500).json({ message: 'Đã xảy ra lỗi, vui lòng thử lại sau.' });
    }
};

// 12. Lấy 10 dòng mẫu Dataset
const getDatasetSample = async (req, res) => {
    try {
        const mlRes = await axios.get('http://localhost:8000/dataset-sample', {
            headers: { 'x-api-key': ML_API_KEY },
            timeout: 10000
        });
        res.json(mlRes.data);
    } catch (error) {
        console.error('Lỗi lấy dataset sample:', error.message);
        res.status(500).json({ message: 'Đã xảy ra lỗi, vui lòng thử lại sau.' });
    }
};

// 13. Lấy lịch sử huấn luyện
const getTrainingHistory = async (req, res) => {
    try {
        const result = await db.query('SELECT * FROM training_history ORDER BY created_at DESC LIMIT 10');
        res.json(result.rows);
    } catch (error) {
        console.error('Lỗi lấy lịch sử huấn luyện:', error);
        res.status(500).json({ message: 'Đã xảy ra lỗi, vui lòng thử lại sau.' });
    }
};

// 14. Lưu kết quả huấn luyện
const saveTrainingResult = async (req, res) => {
    const { model_name, dataset_name, num_samples, precision_score, recall_score, f1_score, accuracy, train_time_seconds } = req.body;
    try {
        await db.query(
            `INSERT INTO training_history 
            (model_name, dataset_name, num_samples, precision_score, recall_score, f1_score, accuracy, train_time_seconds) 
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [model_name, dataset_name, num_samples, precision_score, recall_score, f1_score, accuracy, train_time_seconds]
        );
        res.json({ success: true, message: 'Đã lưu kết quả huấn luyện!' });
    } catch (error) {
        console.error('Lỗi lưu kết quả huấn luyện:', error);
        res.status(500).json({ message: 'Đã xảy ra lỗi, vui lòng thử lại sau.' });
    }
};

module.exports = { 
    getStats, getChartData, getTimeSeries, getCountries, 
    blockIP, getBlockedIPs, unblockIP, getDataStats, getRecentEvents,
    getDatasetStats, getDatasetHistogram, getDatasetSample,
    getTrainingHistory, saveTrainingResult
};