const jwt = require('jsonwebtoken');
const JWT_SECRET = 'capyvocab_super_secret_key_2026';

const verifyToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Lấy phần sau chữ "Bearer"

    if (!token) {
        return res.status(401).json({ message: 'Không có token, từ chối truy cập!' });
    }

    jwt.verify(token, JWT_SECRET, (err, decoded) => {
        if (err) {
            return res.status(403).json({ message: 'Token không hợp lệ hoặc đã hết hạn!' });
        }
        req.user = decoded; // Lưu thông tin user vào request
        next();
    });
};

module.exports = { verifyToken };