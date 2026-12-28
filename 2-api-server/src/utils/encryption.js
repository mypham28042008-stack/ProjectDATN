const crypto = require('crypto');
require('dotenv').config();

// LẤY KHÓA TỪ BIẾN MÔI TRƯỜNG (Không lưu file vật lý)
// Hàm replace để chuyển chuỗi \n thành ký tự xuống dòng thật
const publicKey = (process.env.RSA_PUBLIC_KEY || '').replace(/\\n/g, '\n');
const privateKey = (process.env.RSA_PRIVATE_KEY || '').replace(/\\n/g, '\n');

if (!publicKey || !privateKey) {
    console.error("❌ LỖI BẢO MẬT: Chưa cấu hình RSA_PUBLIC_KEY và RSA_PRIVATE_KEY trong file .env!");
}

// Hàm mã hóa (AES-256-GCM + RSA-OAEP)
const encrypt = (text) => {
    if (!text) return null;

    // 1. Sinh Data Key (AES) và IV
    const dataKey = crypto.randomBytes(32);
    const iv = crypto.randomBytes(12);

    // 2. Mã hóa dữ liệu bằng AES-256-GCM
    const cipher = crypto.createCipheriv('aes-256-gcm', dataKey, iv);
    let ciphertext = cipher.update(text, 'utf8', 'hex');
    ciphertext += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');

    // 3. Mã hóa Data Key bằng RSA Public Key
    const encryptedDataKey = crypto.publicEncrypt(
        { key: publicKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING },
        dataKey
    ).toString('base64');

    // 4. Tạo Blind Index (Hash SHA-256 để tìm kiếm)
    const blindIndex = crypto.createHash('sha256').update(text).digest('hex');

    return {
        ciphertext: `${ciphertext}:${authTag}`, // Gộp authTag vào ciphertext
        encryptedDataKey,
        iv: iv.toString('hex'),
        blindIndex
    };
};

// Hàm giải mã (Dành cho Admin Dashboard xem IP)
const decrypt = (ciphertextWithTag, encryptedDataKeyBase64, ivHex) => {
    if (!ciphertextWithTag || !encryptedDataKeyBase64 || !ivHex) return null;

    try {
        const [ciphertext, authTagHex] = ciphertextWithTag.split(':');
        
        // 1. Giải mã Data Key bằng RSA Private Key
        const dataKey = crypto.privateDecrypt(
            { key: privateKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING },
            Buffer.from(encryptedDataKeyBase64, 'base64')
        );

        // 2. Giải mã dữ liệu bằng AES-256-GCM
        const decipher = crypto.createDecipheriv('aes-256-gcm', dataKey, Buffer.from(ivHex, 'hex'));
        decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
        
        let decrypted = decipher.update(ciphertext, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        
        return decrypted;
    } catch (err) {
        console.error("Lỗi giải mã:", err.message);
        return "LỖI_GIẢI_MÃ";
    }
};

module.exports = { encrypt, decrypt };