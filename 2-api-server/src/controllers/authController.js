const db = require('../database/db');
const axios = require('axios');
const bcrypt = require('bcryptjs');
const geoip = require('geoip-lite');
const crypto = require('crypto');
const { broadcast } = require('../websocket');
const { encrypt, decrypt } = require('../utils/encryption');
const jwt = require('jsonwebtoken');
const JWT_SECRET = 'capyvocab_super_secret_key_2026'; 

// 1. LUẬT CỨNG: CẤU HÌNH RATE LIMIT
const MAX_ATTEMPTS_USER = 5;
const MAX_ATTEMPTS_IP = 20;

const checkRateLimit = async (type, identifier) => {
    try {
        const result = await db.query(
            'SELECT count, first_attempt, blocked_until, block_level FROM failed_attempts WHERE type = $1 AND identifier = $2',
            [type, identifier]
        );
        if (result.rows.length === 0) return { blocked: false };
        
        const record = result.rows[0];
        const now = new Date();

        if (record.block_level >= 99) return { blocked: true, remaining: 'vĩnh viễn' };

        if (record.blocked_until && new Date(record.blocked_until) > now) {
            const remaining = Math.ceil((new Date(record.blocked_until) - now) / 1000 / 60);
            return { blocked: true, remaining };
        }

        if (record.blocked_until && new Date(record.blocked_until) <= now) {
            await db.query('DELETE FROM failed_attempts WHERE type = $1 AND identifier = $2', [type, identifier]);
            return { blocked: false };
        }

        return { blocked: false };
    } catch (error) {
        console.error('Lỗi checkRateLimit:', error);
        return { blocked: false };
    }
};

const recordFailedAttempt = async (type, identifier, maxAttempts) => {
    try {
        const now = new Date();
        const result = await db.query(
            'SELECT count, first_attempt, block_level FROM failed_attempts WHERE type = $1 AND identifier = $2',
            [type, identifier]
        );

        if (result.rows.length === 0) {
            await db.query(
                'INSERT INTO failed_attempts (type, identifier, count, first_attempt, block_level) VALUES ($1, $2, 1, $3, 0)',
                [type, identifier, now]
            );
        } else {
            const record = result.rows[0];
            let newCount = record.count + 1;
            let newBlockLevel = record.block_level;
            let blockUntil = null;

            if (newCount % maxAttempts === 0) {
                newBlockLevel = record.block_level + 1;
                let blockMinutes = 0;
                if (newBlockLevel === 1) blockMinutes = 5;
                else if (newBlockLevel === 2) blockMinutes = 15;
                else if (newBlockLevel === 3) blockMinutes = 30;
                else blockMinutes = 60 * 24;
                blockUntil = new Date(now.getTime() + blockMinutes * 60 * 1000);
            }

            await db.query(
                'UPDATE failed_attempts SET count = $1, block_level = $2, blocked_until = $3 WHERE type = $4 AND identifier = $5',
                [newCount, newBlockLevel, blockUntil, type, identifier]
            );
        }
    } catch (error) {
        console.error('Lỗi recordFailedAttempt:', error);
    }
};

// 2. HÀM HỖ TRỢ
const lookupIP = (ip) => {
    if (ip.startsWith('127.') || ip.startsWith('172.16.') || ip.startsWith('192.168.') || ip === '::1' || ip === 'localhost') {
        return { country: 'VN', asn: 0 };
    }
    const geo = geoip.lookup(ip);
    if (geo) return { country: geo.country || 'Unknown', asn: 0 };
    return { country: 'Unknown', asn: 0 };
};

const checkConcurrentSessions = async (username, currentIp, currentUserAgent, tenant_id) => {
    try {
        const result = await db.query(
            `SELECT ip_ciphertext, ip_encrypted_data_key, ip_iv, user_agent, timestamp 
             FROM login_history 
             WHERE username = $1 AND tenant_id = $2 AND decision = 'ALLOW' 
             ORDER BY timestamp DESC LIMIT 20`,
            [username, tenant_id]
        );

        const now = new Date().getTime();
        const fiveMinutesAgo = now - (5 * 60 * 1000);

        for (const row of result.rows) {
            const recordTime = new Date(row.timestamp).getTime();
            if (recordTime > fiveMinutesAgo) {
                const pastIp = decrypt(row.ip_ciphertext, row.ip_encrypted_data_key, row.ip_iv);
                const pastUa = row.user_agent;
                if ((pastIp && pastIp !== currentIp) || (pastUa && pastUa !== currentUserAgent)) {
                    return { suspicious: true };
                }
            }
        }
        return { suspicious: false };
    } catch (error) {
        console.error('Lỗi kiểm tra phiên đồng thời:', error);
        return { suspicious: false };
    }
};

// 3. LUỒNG XỬ LÝ ĐĂNG NHẬP CHÍNH
const login = async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ message: 'Thiếu thông tin' });

    let clientIp = req.ip || req.connection.remoteAddress || '127.0.0.1';
    if (clientIp.startsWith('::ffff:')) clientIp = clientIp.replace('::ffff:', '');

    const clientUa = req.headers['user-agent'] || 'Unknown';
    const currentTimestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const tenant_id = req.tenant_id;

    try {
        const ipCheck = await checkRateLimit('IP', clientIp);
        if (ipCheck.blocked) {
            return res.status(429).json({ success: false, message: `Vui lòng thử lại sau ${ipCheck.remaining} phút.` });
        }

        const result = await db.query('SELECT * FROM users WHERE username = $1 AND tenant_id = $2', [username, tenant_id]);
        const user = result.rows[0];

        let isMatch = false;
        if (user && user.password_hash.startsWith('$2')) {
            isMatch = await bcrypt.compare(password, user.password_hash);
        }

        if (!user || !isMatch) {
            await recordFailedAttempt('IP', clientIp, MAX_ATTEMPTS_IP);
            await recordFailedAttempt('USERNAME', username, MAX_ATTEMPTS_USER);
            
            const ipInfo = lookupIP(clientIp);
            const encryptedIp = encrypt(clientIp);
            await db.query(
                'INSERT INTO login_history (username, ip_ciphertext, ip_encrypted_data_key, ip_iv, ip_blind_index, country, risk_score, decision, tenant_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
                [username, encryptedIp.ciphertext, encryptedIp.encryptedDataKey, encryptedIp.iv, encryptedIp.blindIndex, ipInfo.country, 0, 'FAILED', tenant_id]
            );
            return res.status(401).json({ message: 'Sai tài khoản hoặc mật khẩu' });
        }

        const concurrentCheck = await checkConcurrentSessions(username, clientIp, clientUa, tenant_id);
        if (concurrentCheck.suspicious) {
            const ipInfo = lookupIP(clientIp);
            const encryptedIp = encrypt(clientIp);
            await db.query(
                'INSERT INTO login_history (user_id, username, ip_ciphertext, ip_encrypted_data_key, ip_iv, ip_blind_index, country, risk_score, decision, tenant_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)',
                [user.id, username, encryptedIp.ciphertext, encryptedIp.encryptedDataKey, encryptedIp.iv, encryptedIp.blindIndex, ipInfo.country, 100, 'BLOCK', tenant_id]
            );
            broadcast({ type: 'login_event', data: { username, ip: clientIp, country: ipInfo.country, risk_score: 100, decision: 'BLOCK', timestamp: new Date().toISOString() } });
            return res.status(403).json({ success: false, message: 'Cảnh báo: Tài khoản đang đăng nhập từ thiết bị khác!', risk_info: { risk_score: 100, decision: 'BLOCK' } });
        }

        const historyQuery = await db.query(
            `SELECT ip_ciphertext, ip_encrypted_data_key, ip_iv, country, user_agent, timestamp 
             FROM login_history WHERE username = $1 AND tenant_id = $2 AND decision = 'ALLOW' ORDER BY timestamp DESC LIMIT 10`,
            [username, tenant_id]
        );
        const decryptedIps = historyQuery.rows.map(r => decrypt(r.ip_ciphertext, r.ip_encrypted_data_key, r.ip_iv)).filter(ip => ip !== null);

        const userHistory = {
            ips: decryptedIps,
            countries: historyQuery.rows.map(r => r.country),
            devices: historyQuery.rows.map(r => r.user_agent),
            last_login: historyQuery.rows.length > 0 ? new Date(historyQuery.rows[0].timestamp).getTime() / 1000 : null
        };

        const ipInfo = lookupIP(clientIp);
        let riskData = { risk_score: 0, decision: "ALLOW" };
        
        try {
            const aiResponse = await axios.post('http://localhost:8000/predict', {
                ip: clientIp,
                user_agent: clientUa,
                timestamp: currentTimestamp,
                asn: ipInfo.asn,
                country: ipInfo.country,
                user_history: userHistory 
            }, { 
                timeout: 3000,
                headers: { 'x-api-key': process.env.ML_API_KEY || 'key_ml_service_bimat_2026' }
            });
            riskData = aiResponse.data;
        } catch (aiError) {
            console.error('⚠️ Lỗi gọi AI Service (Áp dụng chính sách dự phòng):', aiError.message);
            riskData = { risk_score: 50, decision: "REQUIRE_OTP" }; 
        }

        const finalRiskScore = Math.round(riskData.risk_score || 0);
        const finalDecision = riskData.decision || 'ALLOW';

        const encryptedIp = encrypt(clientIp);
        await db.query(
            'INSERT INTO login_history (user_id, username, ip_ciphertext, ip_encrypted_data_key, ip_iv, ip_blind_index, country, user_agent, risk_score, decision, tenant_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)',
            [user.id, username, encryptedIp.ciphertext, encryptedIp.encryptedDataKey, encryptedIp.iv, encryptedIp.blindIndex, ipInfo.country, clientUa, finalRiskScore, finalDecision, tenant_id]
        );
        broadcast({ type: 'login_event', data: { username, ip: clientIp, country: ipInfo.country, risk_score: finalRiskScore, decision: finalDecision, timestamp: new Date().toISOString() } });

        if (finalDecision === 'BLOCK') {
            return res.status(403).json({ success: false, message: 'Hệ thống AI phát hiện rủi ro cao!', risk_info: { risk_score: finalRiskScore, decision: 'BLOCK' } });
        } else if (finalDecision === 'REQUIRE_OTP') {
            const otpCode = crypto.randomInt(100000, 999999).toString();
            const expiresAt = new Date(Date.now() + 5 * 60000);
            await db.query('INSERT INTO otp_tokens (username, otp_code, expires_at) VALUES ($1, $2, $3)', [username, otpCode, expiresAt]);
            console.log(`\n=========================================`);
            console.log(`🔑 MÃ OTP CỦA ${username} (${tenant_id}) LÀ: ${otpCode}`);
            console.log(`=========================================\n`);
            return res.status(200).json({ success: true, require_otp: true, message: 'Yêu cầu xác thực OTP', risk_info: { risk_score: finalRiskScore, decision: 'REQUIRE_OTP' } });
        } else {
            const token = jwt.sign({ id: user.id, username: user.username, role: user.role, tenant_id: tenant_id }, JWT_SECRET, { expiresIn: '1h' });
            return res.json({ 
                success: true, 
                message: 'Đăng nhập thành công!', 
                user: { id: user.id, username: user.username, role: user.role }, 
                token: token, 
                risk_info: { risk_score: finalRiskScore, decision: 'ALLOW' } 
            });
        }

    } catch (error) {
        console.error('Lỗi đăng nhập:', error);
        res.status(500).json({ message: 'Đã xảy ra lỗi, vui lòng thử lại sau.' });
    }
};

// 4. XÁC THỰC OTP
const verifyOTP = async (req, res) => {
    const { username, otp_code } = req.body;
    if (!username || !otp_code) return res.status(400).json({ message: 'Thiếu thông tin' });

    try {
        const result = await db.query('SELECT * FROM otp_tokens WHERE username = $1 ORDER BY created_at DESC LIMIT 1', [username]);
        if (result.rows.length === 0) return res.status(400).json({ message: 'Không tìm thấy OTP' });

        const otpRecord = result.rows[0];
        if (otpRecord.otp_code !== otp_code) return res.status(401).json({ message: 'Mã OTP không chính xác' });
        if (new Date(otpRecord.expires_at) < new Date()) return res.status(401).json({ message: 'Mã OTP đã hết hạn' });

        await db.query('DELETE FROM otp_tokens WHERE id = $1', [otpRecord.id]);
        
        const userRes = await db.query('SELECT id, username, role FROM users WHERE username = $1 AND tenant_id = $2', [username, req.tenant_id]);
        const user = userRes.rows[0];
        
        let clientIp = req.ip || '127.0.0.1';
        if (clientIp.startsWith('::ffff:')) clientIp = clientIp.replace('::ffff:', '');
        const ipInfo = lookupIP(clientIp);
        const encryptedIp = encrypt(clientIp);
        
        await db.query(
            'INSERT INTO login_history (user_id, username, ip_ciphertext, ip_encrypted_data_key, ip_iv, ip_blind_index, country, user_agent, risk_score, decision, tenant_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)',
            [user.id, username, encryptedIp.ciphertext, encryptedIp.encryptedDataKey, encryptedIp.iv, encryptedIp.blindIndex, ipInfo.country, req.headers['user-agent'] || 'Unknown', 0, 'ALLOW', req.tenant_id]
        );
        broadcast({ type: 'login_event', data: { username, ip: clientIp, country: ipInfo.country, risk_score: 0, decision: 'ALLOW', timestamp: new Date().toISOString() } });
        
        const token = jwt.sign({ id: user.id, username: user.username, role: user.role, tenant_id: req.tenant_id }, JWT_SECRET, { expiresIn: '1h' });
        res.json({ 
            success: true, 
            message: 'Xác thực OTP thành công!', 
            user: { id: user.id, username: user.username, role: user.role },
            token: token 
        });
    } catch (error) {
        console.error('Lỗi verify OTP:', error);
        res.status(500).json({ message: 'Đã xảy ra lỗi, vui lòng thử lại sau.' });
    }
};

// 5. ĐĂNG XUẤT
const logout = (req, res) => {
    res.json({ success: true, message: 'Đã đăng xuất' });
};

// 6. ĐĂNG KÝ
const register = async (req, res) => {
    const { username, password, email } = req.body;
    const tenant_id = req.tenant_id;

    if (!username || !password || !email) {
        return res.status(400).json({ message: 'Vui lòng nhập đầy đủ Tên, Mật khẩu và Email' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return res.status(400).json({ message: 'Định dạng Email không hợp lệ' });
    }

    try {
        const checkUser = await db.query('SELECT * FROM users WHERE username = $1 AND tenant_id = $2', [username, tenant_id]);
        if (checkUser.rows.length > 0) {
            return res.status(400).json({ message: 'Tên đăng nhập đã tồn tại trong hệ thống' });
        }

        const encryptedEmail = encrypt(email);
        
        const checkEmail = await db.query('SELECT * FROM users WHERE email_blind_index = $1', [encryptedEmail.blindIndex]);
        if (checkEmail.rows.length > 0) {
            return res.status(400).json({ message: 'Email này đã được sử dụng bởi tài khoản khác' });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);
        
        const newUser = await db.query(
            `INSERT INTO users 
            (username, password_hash, role, tenant_id, email_ciphertext, email_encrypted_data_key, email_iv, email_blind_index) 
            VALUES ($1, $2, 'EMPLOYEE', $3, $4, $5, $6, $7) 
            RETURNING id, username, role`,
            [username, hashedPassword, tenant_id, encryptedEmail.ciphertext, encryptedEmail.encryptedDataKey, encryptedEmail.iv, encryptedEmail.blindIndex]
        );

        res.status(201).json({ success: true, message: 'Đăng ký thành công!', user: newUser.rows[0] });
    } catch (error) {
        console.error('Lỗi đăng ký:', error);
        res.status(500).json({ message: 'Đã xảy ra lỗi, vui lòng thử lại sau.' });
    }
};

module.exports = { login, register, verifyOTP, logout };