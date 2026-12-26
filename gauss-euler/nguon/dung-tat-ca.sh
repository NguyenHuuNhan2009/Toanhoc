#!/bin/bash
# Dựng lại mọi thứ từ nguồn: prompt → âm thanh → 6 lớp toán → bản dựng thô (có tiếng).
# Cần: python3 + numpy, node + playwright (Chromium), ffmpeg. Chạy: bash dung-tat-ca.sh   (khoảng 10–15 phút trên CPU)
set -e
cd "$(dirname "$0")"
mkdir -p tam ../am-thanh ../lop-toan ../prompt

echo "· prompt";    python3 prompts.py

echo "· âm thanh";  python3 am-thanh.py tam
for n in nhac-nen hieu-ung am-thanh-tron; do
  ffmpeg -v error -y -i tam/$n.wav -c:a aac -b:a 192k -movflags +faststart ../am-thanh/$n.m4a
done

echo "· lớp toán (6 lớp chạy song song)"
for P in P1 P2 P3 P4 P5 P6; do
  F=$(python3 -c "import json;print(json.load(open('timeline.json'))['lop_toan_mo_ta']['$P']['tep'])")
  node render.js plate $P ../lop-toan/$F &
done
wait

echo "· bản dựng thô (4 đoạn chạy song song)"
N=$(python3 -c "import json;t=json.load(open('timeline.json'));print(round(t['thoi_luong']*t['fps']))")
B=(0 $((N/4)) $((N/2)) $((3*N/4)) $N)
: > tam/list-g.txt
for i in 1 2 3 4; do
  node render.js guide tam/g$i.mp4 ${B[i-1]} ${B[i]} &
  echo "file 'g$i.mp4'" >> tam/list-g.txt
done
wait
ffmpeg -v error -y -f concat -safe 0 -i tam/list-g.txt -c copy tam/ban-dung-hinh.mp4
ffmpeg -v error -y -i tam/ban-dung-hinh.mp4 -i ../am-thanh/am-thanh-tron.m4a -map 0:v -map 1:a -c copy -shortest \
  -movflags +faststart ../ban-dung-tho.mp4
echo "XONG"
