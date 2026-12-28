const rateLimit = require('express-rate-limit');

// Cấu hình giới hạn chung cho các API Admin
const adminLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // Khung thời gian: 1 phút
    max:10, //Hạ xuống 50 request / IP / 1 phút để dễ test
    message: { 
        message: 'Quá nhiều yêu cầu từ IP của bạn. Vui lòng thử lại sau 1 phút.' 
    },
    standardHeaders: true, 
    legacyHeaders: false,
    // Thêm cấu hình này để sửa lỗi xung đột với trust proxy
    keyGenerator: (req) => {
        return req.ip || req.socket.remoteAddress;
    },
    // Tắt kiểm tra trust proxy để tránh cảnh báo
    validate: { trustProxy: false }
});

// Cấu hình riêng cho API đăng nhập
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, 
    max: 20, 
    message: { 
        message: 'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau 15 phút.' 
    },
    keyGenerator: (req) => {
        return req.ip || req.socket.remoteAddress;
    },
    validate: { trustProxy: false }
});

module.exports = { adminLimiter, loginLimiter };