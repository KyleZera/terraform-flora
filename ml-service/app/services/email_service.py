import html
import logging
import smtplib
from datetime import datetime
from typing import Any, Dict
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
            <div class="feature-item">🔬 <strong>Chẩn Đoán Bệnh Lá Lúa AI:</strong> Tải ảnh lá lúa để phân tích tự động bằng YOLOv11n + OpenCV CLAHE.</div>
            <div class="feature-item">💬 <strong>Cố Vấn AI Nông Nghiệp:</strong> Tra cứu phác đồ điều trị 4 đúng, kỹ thuật bón phân & tưới tiêu với Cố vấn AI.</div>
            <div class="feature-item">🧪 <strong>Thư Viện BVTV:</strong> Tra cứu 9 lớp bệnh lá lúa chuẩn hóa và danh mục hoạt chất an toàn.</div>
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



def send_order_confirmation_email(order: Dict[str, Any]) -> bool:
    """
    Gửi email xác nhận đơn hàng (HTML) duy nhất cho khách hàng đặt đơn qua Gmail SMTP.
    Không gửi bản sao cho Admin.
    """
    recipient_email = str(order.get("user_email") or "").strip().lower()
    if not recipient_email or "@" not in recipient_email:
        log.info("⏭️ [Email Service] Bỏ qua gửi mail đơn hàng: không có email khách hàng.")
        return False

    dummy_domains = ("@flora.vn", "@example.com", "@test.com", "@agritech.vn", "@demo.com")
    if any(recipient_email.endswith(d) for d in dummy_domains):
        log.info(f"⏭️ [Email Service] (Demo domain) Bỏ qua SMTP đơn hàng cho email test: {recipient_email}")
        return True

    order_code = html.escape(str(order.get("order_code") or ""))
    customer_name = html.escape(str(order.get("customer_name") or "Quý khách"))
    customer_phone = html.escape(str(order.get("customer_phone") or ""))
    shipping_address = html.escape(str(order.get("shipping_address") or ""))
    note = html.escape(str(order.get("note") or ""))
    payment_method = html.escape(str(order.get("payment_method") or "COD"))
    subtotal = int(order.get("subtotal") or 0)
    shipping_fee = int(order.get("shipping_fee") or 0)
    total_amount = int(order.get("total_amount") or 0)
    items = order.get("items") or []

    rows_html = []
    for idx, it in enumerate(items, 1):
        it_name = html.escape(str(it.get("name") or "Sản phẩm"))
        it_qty = int(it.get("quantity") or 1)
        it_price = int(it.get("price") or 0)
        it_total = int(it.get("line_total") or (it_price * it_qty))
        rows_html.append(
            f"<tr>"
            f"<td style='padding:8px;border-bottom:1px solid #e2e8f0;'>{idx}</td>"
            f"<td style='padding:8px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#0f172a;'>{it_name}</td>"
            f"<td style='padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;'>{it_qty}</td>"
            f"<td style='padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;color:#047857;'>{it_total:,}đ</td>"
            f"</tr>"
        )
    items_table_rows = "".join(rows_html)
    ship_str = "Miễn phí" if shipping_fee == 0 else f"{shipping_fee:,}đ"
    note_row = f"<div><strong>Ghi chú:</strong> {note}</div>" if note else ""

    subject = f"📦 [AgriTech] Xác nhận đơn hàng {order_code} thành công"
    html_content = f"""
    <!DOCTYPE html>
    <html lang="vi">
    <head><meta charset="UTF-8" /></head>
    <body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f1f5f9;margin:0;padding:24px;color:#0f172a;">
      <div style="max-width:620px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
        <div style="background:linear-gradient(135deg,#0b2519 0%,#15803d 100%);padding:24px;color:#ffffff;">
          <div style="font-size:12px;font-weight:800;letter-spacing:0.8px;color:#86efac;">AGRITECH OS — CỬA HÀNG VẬT TƯ NÔNG NGHIỆP</div>
          <h1 style="margin:6px 0 4px;font-size:22px;">Đặt hàng thành công!</h1>
          <div style="font-size:13px;color:#dcfce7;">Mã đơn hàng: <strong>{order_code}</strong> • Trạng thái: <strong>Chờ xác nhận</strong></div>
        </div>
        <div style="padding:24px;font-size:14px;line-height:1.6;">
          <p style="margin-top:0;">Xin chào <strong>{customer_name}</strong>,</p>
          <p>Cảm ơn bạn đã đặt mua vật tư nông nghiệp chuẩn Cục BVTV tại <strong>AgriTech</strong>. Đơn hàng của bạn đã được tiếp nhận với thông tin sau:</p>

          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px;margin:14px 0;font-size:13px;">
            <div><strong>Người nhận:</strong> {customer_name} — {customer_phone}</div>
            <div><strong>Địa chỉ giao hàng:</strong> {shipping_address}</div>
            <div><strong>Phương thức thanh toán:</strong> {payment_method} (Thanh toán khi nhận hàng)</div>
            {note_row}
          </div>

          <table style="width:100%;border-collapse:collapse;font-size:13px;margin:16px 0;">
            <thead>
              <tr style="background:#f1f5f9;color:#475569;">
                <th style="padding:8px;text-align:left;">#</th>
                <th style="padding:8px;text-align:left;">Sản phẩm</th>
                <th style="padding:8px;text-align:center;">SL</th>
                <th style="padding:8px;text-align:right;">Thành tiền</th>
              </tr>
            </thead>
            <tbody>
              {items_table_rows}
            </tbody>
          </table>

          <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;padding:14px;font-size:13.5px;">
            <div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>Tạm tính:</span> <strong>{subtotal:,}đ</strong></div>
            <div style="display:flex;justify-content:space-between;margin-bottom:6px;"><span>Phí vận chuyển:</span> <strong>{ship_str}</strong></div>
            <div style="display:flex;justify-content:space-between;font-size:16px;color:#047857;border-top:1px solid #a7f3d0;padding-top:8px;">
              <strong>Tổng thanh toán:</strong> <strong>{total_amount:,}đ</strong>
            </div>
          </div>

          <p style="font-size:12.5px;color:#64748b;margin-top:18px;">
            Bạn có thể theo dõi trạng thái đơn hàng hoặc in hóa đơn tại mục <strong>Cổng Người dùng → Đơn hàng vật tư gần đây</strong> trên hệ thống AgriTech.
          </p>
        </div>
        <div style="background:#f8fafc;padding:14px;text-align:center;font-size:12px;color:#64748b;border-top:1px solid #e2e8f0;">
          © {datetime.now().year} AgriTech — TLA Group. Email tự động, vui lòng không trả lời trực tiếp.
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
            msg.attach(MIMEText(html_content, "html", "utf-8"))

            if SMTP_PORT == 465:
                with smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, timeout=10.0) as server:
                    server.login(SMTP_USER, SMTP_PASSWORD)
                    server.sendmail(SMTP_FROM_EMAIL, [recipient_email], msg.as_string())
            else:
                with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=10.0) as server:
                    server.starttls()
                    server.login(SMTP_USER, SMTP_PASSWORD)
                    server.sendmail(SMTP_FROM_EMAIL, [recipient_email], msg.as_string())

            log.info(f"📧 [Email Service] Đã gửi email xác nhận đơn {order_code} tới {recipient_email}")
            return True
        except Exception as e:
            log.warning(f"⚠️ [Email Service] Lỗi gửi email đơn {order_code} tới {recipient_email}: {e}")
            return False

    log.info(f"📧 [Email Service] (Dev Mode) Giả lập gửi mail đơn {order_code} tới {recipient_email}")
    return True
