#!/usr/bin/env bash
# Tách clip gốc (clip/video-goc.mp4, 576×1024, 30 khung/giây) thành ảnh 1080×1920 cho đoạn mở đầu của video:
# clip/khung/0000.jpg … (ảnh số i ứng với giây i/30). video.js nạp từng ảnh theo thời điểm đang dựng (window.prepare).
# Thư mục clip/khung/ là tệp sinh ra (≈ 60 MB), không đưa vào kho mã.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p clip/khung
ffmpeg -y -v error -i clip/video-goc.mp4 -vf scale=1080:1920:flags=lanczos -q:v 2 -start_number 0 clip/khung/%04d.jpg
echo "$(ls clip/khung | wc -l) ảnh → clip/khung/"
