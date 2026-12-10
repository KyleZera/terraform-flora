# ==============================================================================
# AgriTech OS — Backend FastAPI + YOLOv11n Inference Container
# Chuẩn Production: Python 3.12-slim, PyTorch CPU wheel, non-root user, HEALTHCHECK
# ==============================================================================
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    YOLO_CONFIG_DIR=/tmp/ultralytics

WORKDIR /app

# Thư viện hệ thống tối thiểu cho OpenCV headless & healthcheck
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# Layer Cache: cài PyTorch bản CPU gọn nhẹ trước, sau đó cài requirements.txt
COPY ml-service/requirements.txt ./requirements.txt
RUN pip install --upgrade pip \
    && pip install --index-url https://download.pytorch.org/whl/cpu torch torchvision \
    && pip install -r requirements.txt

# Copy mã nguồn Backend & cơ sở tri thức bệnh lúa / chatbot
COPY ml-service/ ./
COPY chatbot/ ./chatbot/

# Tạo user non-root (CIS Docker Benchmark) & cấp quyền ghi thư mục ứng dụng/tmp
RUN useradd --create-home --shell /bin/bash appuser \
    && mkdir -p /app/weights /tmp/ultralytics \
    && chown -R appuser:appuser /app /tmp/ultralytics

USER appuser

EXPOSE 8000

HEALTHCHECK --interval=25s --timeout=12s --start-period=30s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=10)" || exit 1

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
