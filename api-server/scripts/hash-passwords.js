const db = require('../src/database/db'); // Sửa lại đường dẫn nếu cần
const bcrypt = require('bcryptjs');

const hashAllPasswords = async () => {
    try {
        const res = await db.query('SELECT id, password_hash FROM users');
        for (const user of res.rows) {
            // Chỉ băm những pass chưa băm
            if (!user.password_hash.startsWith('$2')) {
                const salt = await bcrypt.genSalt(10);
                const hashed = await bcrypt.hash(user.password_hash, salt);
                await db.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hashed, user.id]);
                console.log(`Đã băm mật khẩu cho user ID: ${user.id}`);
            }
        }
        console.log('Hoàn tất!');
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

hashAllPasswords();