const nodemailer = require('nodemailer');

let cachedTransporter = null;
let cachedMode = 'console';

const getTransporter = async () => {
  if (cachedTransporter) return { transporter: cachedTransporter, mode: cachedMode };

  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, USE_ETHEREAL_FALLBACK } = process.env;

  if (SMTP_HOST && SMTP_USER && SMTP_PASS && !String(SMTP_PASS).includes('YOUR_16_CHAR')) {
    cachedTransporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: parseInt(SMTP_PORT || '587', 10),
      secure: String(SMTP_SECURE).toLowerCase() === 'true',
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
    cachedMode = 'smtp';
    return { transporter: cachedTransporter, mode: cachedMode };
  }

  if (String(USE_ETHEREAL_FALLBACK || 'true').toLowerCase() === 'true') {
    try {
      const account = await nodemailer.createTestAccount();
      cachedTransporter = nodemailer.createTransport({
        host: account.smtp.host,
        port: account.smtp.port,
        secure: account.smtp.secure,
        auth: { user: account.user, pass: account.pass },
      });
      cachedMode = 'ethereal';
      console.log(`Ethereal test email account ready: ${account.user}`);
      return { transporter: cachedTransporter, mode: cachedMode };
    } catch (err) {
      console.warn('Ethereal unavailable, falling back to console OTP:', err.message);
    }
  }

  cachedMode = 'console';
  return { transporter: null, mode: cachedMode };
};

const sendOtpEmail = async ({ to, username, otpCode, ttlMinutes }) => {
  const from = process.env.SMTP_FROM || 'Adaptive Auth <no-reply@adaptive-auth.local>';
  const subject = `Ma xac thuc OTP: ${otpCode}`;
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="margin:0 0 12px;color:#0f172a;">Xac thuc dang nhap</h2>
      <p style="color:#475569;line-height:1.6;">Xin chao <strong>${username}</strong>, he thong phat hien ngu canh dang nhap can xac minh bo sung.</p>
      <div style="margin:20px 0;padding:16px;background:#f1f5f9;border-radius:10px;text-align:center;font-size:28px;font-weight:700;letter-spacing:6px;color:#0f172a;">
        ${otpCode}
      </div>
      <p style="color:#64748b;font-size:13px;">Ma co hieu luc trong ${ttlMinutes} phut va chi dung mot lan. Neu khong phai ban, hay doi mat khau ngay.</p>
    </div>
  `;

  if (!to) {
    console.log(`[OTP][CONSOLE] user=${username} otp=${otpCode}`);
    return { delivered: true, channel: 'console', previewUrl: null };
  }

  try {
    const { transporter, mode } = await getTransporter();
    if (!transporter) {
      console.log(`[OTP][CONSOLE] user=${username} to=${to} otp=${otpCode}`);
      return { delivered: true, channel: 'console', previewUrl: null };
    }

    const info = await transporter.sendMail({
      from,
      to,
      subject,
      text: `Ma OTP cua ban (${username}) la: ${otpCode}. Co hieu luc trong ${ttlMinutes} phut.`,
      html,
    });

    const previewUrl = mode === 'ethereal' ? nodemailer.getTestMessageUrl(info) : null;
    if (previewUrl) {
      console.log(`[OTP][ETHEREAL] user=${username} preview=${previewUrl}`);
    } else {
      console.log(`[OTP][SMTP] user=${username} to=${to} messageId=${info.messageId}`);
    }

    return { delivered: true, channel: mode, previewUrl };
  } catch (err) {
    console.error('Failed to send OTP email:', err.message);
    return { delivered: false, channel: 'error', previewUrl: null };
  }
};

module.exports = { sendOtpEmail };
