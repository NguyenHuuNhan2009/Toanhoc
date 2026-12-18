# Giọng đọc tạo bằng máy (VieNeu-TTS)

Giọng trong `../to-ong.mp4` là **Ngọc Linh** (nữ, giọng Bắc, kiểu kể chuyện), một giọng có sẵn của
[VieNeu-TTS v3 Turbo](https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo). Đây là mô hình đọc tiếng Việt mã nguồn mở
(giấy phép Apache-2.0), chạy trên CPU, không cần tài khoản hay mạng ngoài Hugging Face. Không nhân bản giọng của ai:
chỉ dùng giọng có sẵn của mô hình.

- `giong-ngoc-linh.mp3`: giọng đã ghép, đã chuẩn âm lượng, đúng mốc dùng trong video.
- `moc.json`: mốc đầu/cuối của 16 câu trong file giọng (giây).
- `thu-5-giong.mp3`: cùng một câu đọc bằng 5 giọng nữ, theo thứ tự Ngọc Linh, Trúc Ly, Đoan Trang, Thục Đoan (giọng Nam), Quỳnh Anh.

## Làm lại hoặc đổi giọng

```bash
pip install vieneu "tokenizers<0.23" faster-whisper librosa soundfile
python tao.py ../loi-dan-tts.txt "Ngọc Linh" 3      # mỗi câu 3 bản → cau/
HF_HUB_DISABLE_XET=1 python cham.py                 # PhoWhisper nghe lại, chọn bản đọc đúng chữ nhất
python ghep.py 1.1 "[0.3,0.55,0.2,1,0.4,0.25,0.55,0.3,0.4,0.2,0.15,1,0.45,0.2,0.6,0]"   # tăng tốc 1,1 lần, ghép → giong.wav, moc.json
cd ../nguon
cp ../giong/giong.wav . && node voice.cjs giong.wav  # chuẩn âm lượng → voice.wav (xoá voice.wav cũ trước)
node kichban.cjs --moc ../giong/moc.json            # khớp mốc cảnh, chữ, hiệu ứng theo giọng
node mix.cjs                                        # giọng + nhạc + hiệu ứng → production.wav
node render.cjs render custom --audio production.wav --name to-ong --replace
```

Máy đọc còn vài chỗ chưa chuẩn (máy nghe lại vẫn bắt được vài từ sai dấu như "hở khe", "Đa giác").
Muốn giọng tự nhiên hơn thì dùng Vbee theo hướng dẫn trong `../KICH-BAN.md`.
