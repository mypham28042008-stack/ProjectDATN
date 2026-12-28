const db = require('../database/db');

const verifyTenant = async (req, res, next) => {
    // 1. Lấy API Key từ header của request (Frontend sẽ gửi lên)
    const apiKey = req.headers['x-api-key'];
    
    if (!apiKey) {
        return res.status(401).json({ message: 'Truy cập bị từ chối. Thiếu API Key.' });
    }

    try {
        // 2. Kiểm tra xem API Key này có tồn tại trong bảng tenants không
        const result = await db.query('SELECT id FROM tenants WHERE api_key = $1', [apiKey]);
        
        if (result.rows.length === 0) {
            return res.status(403).json({ message: 'API Key không hợp lệ.' });
        }

        // 3. Nếu hợp lệ, gắn tenant_id vào request để các hàm sau sử dụng
        req.tenant_id = result.rows[0].id; 
        next(); // Cho phép đi tiếp vào Controller xử lý đăng nhập
    } catch (error) {
        console.error('Lỗi verify tenant:', error);
        res.status(500).json({ message: 'Lỗi server' });
    }
};

module.exports = { verifyTenant };