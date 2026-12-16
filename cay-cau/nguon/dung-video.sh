#!/usr/bin/env bash
# Dựng video Câu 6 · Bắc cầu qua sông (9:16, 1080×1920, 30 khung/giây, ≈ 3 phút 10 giây, KHÔNG giọng đọc)
# + nhạc nền và hiệu ứng tách riêng + ảnh bìa. Chạy trong cay-cau/nguon:
#   npm install          # three, mathjax, katex, phông chữ (một lần); Playwright + Chromium cài sẵn trên máy
#   node chup-web.js     # chụp trang mô phỏng thật cho đoạn giới thiệu web (khi trang đổi thì chụp lại)
#   bash dung-video.sh   # không có GPU (SwiftShader): ≈ 1–2 giờ với 4 tiến trình; J=2 bash dung-video.sh để chạy 2 tiến trình
# Ra: ../cay-cau-video.mp4, ../am-thanh/nhac-nen.m4a, ../am-thanh/hieu-ung.m4a, ../cay-cau-poster.jpg
set -euo pipefail
cd "$(dirname "$0")"
J=${J:-4}
node render.js info events-video.json
read -r FR DUR < <(node -e "const j=require('./events-video.json');console.log(j.INFO.frames,(j.INFO.frames/30).toFixed(4))")
# chia khung thành J đoạn có tổng "độ nặng" bằng nhau
B=($(node -e "
const j=require('./events-video.json'), w=j.INFO.wt, n=j.INFO.frames, J=$J;
const fw=f=>w[Math.min(w.length-1,Math.floor(f/30))], tot=[...Array(n).keys()].reduce((s,f)=>s+fw(f),0);
const b=[0]; let acc=0; for(let f=0;f<n;f++){acc+=fw(f); if(b.length<J&&acc>=tot*b.length/J) b.push(f+1);} b.push(n); console.log(b.join(' '));"))
echo "khung: $FR · thời lượng: $DUR s · chia đoạn: ${B[*]}"
for i in $(seq 1 "$J"); do node render.js chunk "p$i.mp4" "${B[i-1]}" "${B[i]}" 30 > "p$i.log" 2>&1 & done
wait
python3 sfx.py events-video.json "$DUR" mix.wav nhac.wav hieuung.wav
: > list.txt; for i in $(seq 1 "$J"); do echo "file 'p$i.mp4'" >> list.txt; done
ffmpeg -y -v error -f concat -safe 0 -i list.txt -c copy main.mp4
# CRF 23: vẫn rõ mặt nước, lá cây, rau; tệp nhẹ để đăng web
ffmpeg -y -v error -i main.mp4 -i mix.wav -map 0:v -map 1:a -c:v libx264 -preset slow -crf 23 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -movflags +faststart -t "$DUR" ../cay-cau-video.mp4
mkdir -p ../am-thanh
ffmpeg -y -v error -i nhac.wav -c:a aac -b:a 160k ../am-thanh/nhac-nen.m4a
ffmpeg -y -v error -i hieuung.wav -c:a aac -b:a 160k ../am-thanh/hieu-ung.m4a
# ảnh bìa: flycam sát mặt sông + "Con sông này chính là ĐỒ THỊ HÀM BẬC BA!"
ffmpeg -y -v error -ss 2.0 -i main.mp4 -frames:v 1 -vf scale=720:1280:flags=lanczos -q:v 3 ../cay-cau-poster.jpg
ls -la ../cay-cau-video.mp4 ../am-thanh/*.m4a ../cay-cau-poster.jpg
