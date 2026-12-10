# Studio OS — worker média (Blender headless bpy 5.3.1 + FFmpeg + Pillow).
FROM python:3.13-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg fonts-dejavu-core \
      libxrender1 libxi6 libxkbcommon0 libsm6 libxxf86vm1 libxfixes3 libx11-6 libgl1 libegl1 libgomp1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY studio_worker ./studio_worker

ENV PYTHONUNBUFFERED=1 \
    BLENDER_PYTHON=python \
    STUDIO_IDLE_EXIT=600

CMD ["python", "-m", "studio_worker.main"]
