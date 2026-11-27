import logging
import smtplib
from datetime import datetime
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
try:
    from app.core.config import (  # pyrefly: ignore[missing-import] # type: ignore
        SMTP_HOST,
        SMTP_PORT,
        SMTP_USER,
        SMTP_PASSWORD,
        SMTP_FROM_EMAIL,
        SMTP_FROM_NAME,
        MASTER_ADMIN_EMAIL,
    )
except ImportError:
    from ..core.config import (  # pyrefly: ignore[missing-import] # type: ignore
        SMTP_HOST,
        SMTP_PORT,
        SMTP_USER,
        SMTP_PASSWORD,
        SMTP_FROM_EMAIL,
        SMTP_FROM_NAME,
        MASTER_ADMIN_EMAIL,
    )

log = logging.getLogger("agritech.email")


def send_registration_welcome_email(recipient_email: str, recipient_name: str) -> bool:
    """
    Gửi email thông báo chào mừng và kích hoạt tài khoản thành công cho người đăng ký.
    CHỈ gửi duy nhất cho người dùng mới, TUYỆT ĐỐI KHÔNG gửi cho tài khoản Admin.
    """
    clean_recipient = recipient_email.strip().lower()

    # 1. TUYỆT ĐỐI KHÔNG GỬI CHO TÀI KHOẢN ADMIN
    if clean_recipient == MASTER_ADMIN_EMAIL:
        log.info(f"⏭️ [Email Service] Bỏ qua gửi email: {recipient_email} là tài khoản Quản trị viên tối cao.")
        return True

    # 2. Bỏ qua các email test / demo / nội bộ để tránh Google Mail gửi thư trả về (Mail Bounce) vào hòm thư Admin
    dummy_domains = ("@flora.vn", "@example.com", "@test.com", "@agritech.vn", "@demo.com")
    if any(clean_recipient.endswith(d) for d in dummy_domains):
        log.info(f"⏭️ [Email Service] (Demo domain) Bỏ qua SMTP cho email test: {recipient_email}")
        return True

    subject = f"🌿 [AgriTech] Chào mừng {recipient_name} gia nhập Nền tảng Nông nghiệp Thông minh"

    html_content = f"""
    <!DOCTYPE html>
    <html lang="vi">
    <head>
      <meta charset="UTF-8">
      <style>
        body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #07110d; color: #ecfdf5; margin: 0; padding: 20px; }}
        .email-container {{ max-width: 600px; margin: 0 auto; background-color: #10231b; border: 1px solid rgba(52, 211, 153, 0.25); border-radius: 16px; overflow: hidden; }}
        .email-header {{ background: linear-gradient(135deg, #0b1f16 0%, #163828 100%); padding: 32px 24px; text-align: center; border-bottom: 1px solid rgba(52, 211, 153, 0.2); }}
        .email-logo {{ font-size: 38px; margin-bottom: 8px; }}
        .email-title {{ color: #1fd675; font-size: 24px; font-weight: 800; margin: 0; letter-spacing: -0.5px; }}
        .email-body {{ padding: 28px 24px; font-size: 15px; line-height: 1.6; color: #d1fae5; }}
        .feature-card {{ background: rgba(255, 255, 255, 0.04); border: 1px solid rgba(52, 211, 153, 0.15); border-radius: 12px; padding: 14px 18px; margin: 16px 0; }}
        .feature-item {{ margin: 8px 0; font-size: 14px; }}
        .cta-button {{ display: inline-block; background-color: #1fd675; color: #07110d; text-decoration: none; font-weight: 700; padding: 12px 28px; border-radius: 999px; margin-top: 20px; text-align: center; }}
        .email-footer {{ background-color: #07110d; padding: 20px; text-align: center; font-size: 12px; color: #6ee7b7; border-top: 1px solid rgba(52, 211, 153, 0.15); }}
      </style>
    </head>
    <body>
      <div class="email-container">
        <div class="email-header">
          <div class="email-logo">🌿</div>
          <h1 class="email-title">AgriTech</h1>
          <p style="color: #a7f3d0; margin-top: 4px; font-size: 13px;">HỆ THỐNG NÔNG NGHIỆP THÔNG MINH</p>
        </div>
        <div class="email-body">
          <p>Kính chào <strong>{recipient_name}</strong>,</p>
          <p>Chúc mừng bạn đã đăng ký tài khoản thành công tại nền tảng <strong>AgriTech</strong> với email <code>{recipient_email}</code>!</p>
          
          <div class="feature-card">
            <div style="font-weight: 700; color: #1fd675; margin-bottom: 8px;">CÁC CÔNG CỤ SẴN SÀNG PHỤC VỤ BẠN:</div>
            <div class="feature-item">🔬 <strong>Chẩn Đoán Bệnh AI:</strong> Chụp ảnh hoặc tải video lá cây để phân tích với YOLOv11 + Vision Transformer (ViT) + OpenCV.</div>
            <div class="feature-item">💬 <strong>Cố Vấn AI Nông Nghiệp:</strong> Tra cứu phác đồ điều trị 4 đúng, kỹ thuật bón phân & tưới tiêu với Gemini AI.</div>
            <div class="feature-item">🧪 <strong>Thư Viện BVTV:</strong> Tra cứu 30 lớp bệnh thực vật chuẩn hóa PlantDoc và danh mục 39 hoạt chất an toàn.</div>
          </div>
          
          <p>Tài khoản của bạn đã được kích hoạt và đồng bộ trên hệ thống quản trị trung tâm.</p>
          
          <div style="text-align: center;">
            <a href="http://localhost:5173" class="cta-button">VÀO HỆ THỐNG AGRI-TECH →</a>
          </div>
        </div>
        <div class="email-footer">
          <p>© {datetime.now().year} AgriTech. Mọi quyền được bảo lưu.</p>
          <p><strong>Bản quyền thuộc về TLA Group</strong></p>
        </div>
      </div>
    </body>
    </html>
    """

    if SMTP_HOST and SMTP_USER and SMTP_PASSWORD:
        try:
            msg = MIMEMultipart("alternative")
            msg["Subject"] = subject
            msg["From"] = f"{SMTP_FROM_NAME} <{SMTP_FROM_EMAIL}>"
            msg["To"] = recipient_email

            part_html = MIMEText(html_content, "html", "utf-8")
            msg.attach(part_html)

            if SMTP_PORT == 465:
                with smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, timeout=10.0) as server:
                    server.login(SMTP_USER, SMTP_PASSWORD)
                    server.sendmail(SMTP_FROM_EMAIL, [recipient_email], msg.as_string())
            else:
                with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=10.0) as server:
                    server.starttls()
                    server.login(SMTP_USER, SMTP_PASSWORD)
                    server.sendmail(SMTP_FROM_EMAIL, [recipient_email], msg.as_string())

            log.info(f"📧 [Email Service] Successfully sent welcome email to {recipient_email}")
            return True
        except Exception as e:
            log.warning(f"⚠️ [Email Service] SMTP error sending to {recipient_email}: {e}")
            return False
    else:
        log.info(f"📧 [Email Service] (Dev/Demo Mode) Welcome notification email queued for {recipient_email} ({recipient_name}): '{subject}'")
        return True

