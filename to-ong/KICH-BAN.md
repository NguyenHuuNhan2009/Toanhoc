# Vì sao tổ ong là hình lục giác? — kịch bản & phân cảnh

Video dọc 9:16 (1080×1920, 30 khung/giây, ~47,6 giây), hoạt hình 2.5D vẽ bằng mã (bộ dựng kutzergast, bản dọc trong `nguon/`).

- `to-ong.mp4`: **bản có giọng đọc**. Giọng nữ "Ngọc Linh" tạo bằng máy (VieNeu-TTS, mã nguồn mở), nhịp khoảng 5 âm tiết/giây, xem `giong/README.md`.
- `to-ong-nhap.mp4`: bản nháp hình cũ (~52 giây, chỉ có nhạc và hiệu ứng), giữ lại để so.
- Muốn giọng tự nhiên hơn: đọc lại bằng Vbee theo mục "Ghép giọng Vbee" bên dưới.

## Hiệu ứng (bản 2, học theo video mẫu)

- **Máy quay sống:** rung tay nhẹ suốt phim; mỗi lần đổi cảnh máy quất ngang/dọc hoặc vặn xoay, có làm nhoè chuyển động; giật mạnh lúc "bùm" và lúc đóng dấu lục giác. Cảnh đầu máy bám theo ong bay vào và nghiêng theo cú lượn; cảnh sáp máy bám theo vảy sáp rơi; cảnh cuối máy sà theo giọt mật rồi lia lên trời hoàng hôn.
- **Nhân vật diễn:** chú ong có lông mày, nhiều kiểu miệng (cười, há chữ O, mếu, nhai), mắt cười híp, tay chỉ, tay reo. Ong ló vào góc khung để phản ứng: sửng sốt khi thấy 9% bỏ phí, reo mừng khi lục giác thắng, nghĩ ngợi rồi gật gù ở đoạn chứng minh.
- **Nhãn có khung hiện theo đường dẫn:** chấm sáng ở vật → đường mảnh vẽ dần → khung bật ra ("TƯỜNG SÁP", "RẤT NHIỀU MẬT", "MỘT CHÚT SÁP", "KHE HỞ", "HỞ 36°", "TƯỜNG CHUNG", "CẠNH CONG").
- **Nét phát sáng (neon):** vòng đo góc, thanh tường, tường chung; đoạn chứng minh dựng lại hết thành lưới neon trên nền sao, có xung sáng chạy dọc cạnh và vòng sóng toả ra quanh "1999".
- **Hạt và chi tiết nhỏ:** bụi phấn bung khi ong đáp, giọt mật có vệt đuôi, mật nhỏ giọt từ gờ sáp, sóng xung kích, mảnh vỡ văng, sao lấp lánh, mặt mật gợn sóng, tóe mật khi giọt rơi vào ô.

## Lời dẫn

Bản cho Vbee (chữ số đã viết thành chữ) ở `loi-dan-tts.txt`; mốc dự kiến ở `moc-thoi-gian.txt`; phụ đề ở `to-ong.srt`.
Muốn sửa câu chữ thì sửa bảng `LOI` trong `nguon/kichban.cjs` rồi chạy `node kichban.cjs`. Mốc cảnh, mốc chữ và hiệu ứng tự tính lại theo lời.

## Phân cảnh

| Mốc | Cảnh | Lời | Hình |
|---|---|---|---|
| 0:00 | Tổ ong | Một con ong đáp xuống tổ. Ô nào cũng đúng sáu cạnh. Vì sao? | Tổ ong 3D nhìn chéo, nắng xiên, bụi phấn hoa. Chú ong ôm giọt mật bay vào, đáp lên miệng ô (dấu chạm có tiếng "bốp"). Sáu cạnh của ô sáng lần lượt, đánh số 1→6. Ong ngẩng lên, hiện dấu "?". Tựa đề "Vì sao tổ ong là hình lục giác?" |
| 0:04,5 | Sáp | Tường tổ làm bằng sáp, mà sáp rất đắt: ong phải ăn rất nhiều mật mới tiết ra được một chút. | Máy quay lao vào gờ tường, cận cảnh ong. Vệt sáng quét dọc gờ sáp. Thẻ "SÁP RẤT ĐẮT". Dòng giọt mật bay vào miệng ong, bụng sáng dần. Một vảy sáp nhỏ xíu rơi ra từ bụng (thẻ "một chút sáp"). |
| 0:10,3 | Bài toán | Bài toán của ong: chứa nhiều mật nhất, tốn ít tường nhất. | Nhìn từ trên xuống. Một ô méo diện tích 1 cm² đầy mật. Thẻ "CHỨA NHIỀU MẬT NHẤT", rồi "TỐN ÍT TƯỜNG NHẤT" kèm số đo tường chạy theo hình. |
| 0:13,8 | Ô tròn | Thử ô tròn: tường ngắn, nhưng xếp cạnh nhau thì hở khe. | Ô méo tròn dần, tường còn 3,54 cm (thẻ "Ô TRÒN: TƯỜNG NGẮN NHẤT"). 18 ô tròn khác rơi xuống xếp quanh. |
| 0:16,5 | Bỏ phí | Gần một phần mười bị bỏ phí! | Cú "bùm", hình rung. Các khe giữa ô tròn đỏ rực. Chữ lớn "≈ 9% diện tích bị bỏ phí". |
| 0:19,3 | Ghép góc | Muốn kín khít, các góc phải ghép đủ 360 độ. Đa giác đều chỉ có ba hình làm được: tam giác, hình vuông, lục giác. | Ba ngũ giác ghép quanh một điểm, vòng đo góc dừng ở 324°, hở 36° (đỏ), ngũ giác nứt rồi rơi. Dàn đa giác 3→8 cạnh: ngũ, thất, bát giác bị gạch. Ba hàng: 6 tam giác, 4 hình vuông, 3 lục giác quanh một đỉnh ("6 × 60°", "4 × 90°", "3 × 120°" = 360°), rồi trải thành cả mặt lát. |
| 0:27,0 | So tường | Cùng diện tích 1 cm²: tam giác cần 4,56 cm tường, hình vuông cần 4, | Ba ô cùng 1 cm² mật. Tường từng ô bóc ra, duỗi thẳng thành thanh đo: 4,56 cm, 4 cm. |
| 0:33,3 | Lục giác | lục giác chỉ 3,72! | Thanh lục giác ngắn nhất, sáng vàng. Đóng dấu "LỤC GIÁC · ít tường nhất". Phần tường thừa của tam giác và hình vuông tô đỏ. "−7% so với hình vuông · −18% so với tam giác". |
| 0:35,4 | Dùng chung | Mỗi bức tường lại dùng chung cho hai ô. | Tổ lục giác mọc ra từng vòng. Phần còn lại tối đi, một bức tường sáng lên, mũi tên chỉ sang hai ô hai bên. Thẻ "1 BỨC TƯỜNG = 2 Ô". |
| 0:38,1 | Chứng minh | Mãi tới năm 1999, toán học mới chứng minh được: không cách chia nào, kể cả hình cong, tốn ít tường hơn. | Lưới tổ ong neon trên nền sao, xung sáng chạy dọc cạnh, vòng sóng toả ra. "1999", "Thomas Hales chứng minh", "Giả thuyết tổ ong". Cạnh lưới uốn thành hình chữ S (các ô vẫn bằng diện tích), tường mỗi ô tăng lên 4,5 cm, rồi thẳng lại về 3,72. |
| 0:45,8 | Trở về | Còn loài ong đã làm vậy từ hàng triệu năm nay. | Máy quay nghiêng từ nhìn thẳng xuống về lại góc chéo của cảnh đầu. Ong thả giọt mật (đạo cụ từ cảnh mở đầu) vào ô, mật tóe, gợn sóng, ô sáng đầy mật. Ong cười híp mắt rồi nháy mắt. Máy lia lên trời hoàng hôn: mặt trời, đồi hoa, chim, đàn ong bay về tổ. "Lục giác: ít tường, nhiều mật". Tên tác giả. |

## Số liệu & nguồn

Tính cho ô có diện tích 1 cm² (đã tính lại bằng máy):

- Tam giác đều: cạnh √(4/√3) ≈ 1,5197 cm, chu vi **≈ 4,56 cm**.
- Hình vuông: cạnh 1 cm, chu vi **4 cm**.
- Lục giác đều: cạnh √(2/(3√3)) ≈ 0,6204 cm, chu vi **≈ 3,72 cm**. Ít hơn hình vuông 6,9% (**≈ 7%**), ít hơn tam giác 18,4% (**≈ 18%**).
- Hình tròn: bán kính 1/√π, chu vi 2√π **≈ 3,54 cm**. Xếp kín nhất thì phủ π/(2√3) ≈ 90,7% mặt phẳng, phần hở **≈ 9,3%** ("gần một phần mười").
- Chỉ tam giác (60°), hình vuông (90°) và lục giác (120°) là đa giác đều ghép kín quanh một điểm; ngũ giác 3 × 108° = 324°, hở 36°.
- Định lý tổ ong: Thomas C. Hales, *The Honeycomb Conjecture*, công bố trên arXiv năm 1999 (math/9906042), in trong *Discrete & Computational Geometry* 25 (2001). Mọi cách chia mặt phẳng thành các miền bằng diện tích, kể cả cạnh cong, đều có tổng chu vi không nhỏ hơn lưới lục giác đều.
- Đoạn cạnh chữ S: lấy độ lệch 0,16 × độ dài cạnh, một chu kỳ sin, nên tường mỗi ô ≈ 4,5 cm, con số này tính ngay trong mã.

**Chưa đối chiếu nguồn trong lần làm này** (kiến thức phổ biến, lời dẫn cố ý không nêu con số):

- Ong thợ tiết sáp thành vảy nhỏ từ tuyến dưới bụng, và phải ăn nhiều mật mới tiết ra được sáp. Con số hay được nhắc là vài ký mật cho mỗi ký sáp, nhưng chưa kiểm.
- "Hàng triệu năm": hoá thạch ong mật có tuổi hàng chục triệu năm.

## Âm thanh

- Nhạc nền và hiệu ứng (bốp, vù, bùm, nứt, ngân) đều **tổng hợp bằng mã** trong `nguon/mix.cjs`, không dùng bản thu nào nên không vướng bản quyền. Mốc hiệu ứng nằm trong `nguon/production.json` do `kichban.cjs` sinh ra.
- Giọng đọc: VieNeu-TTS v3 Turbo, giọng có sẵn "Ngọc Linh" (Apache-2.0). Mỗi câu tạo nhiều bản, PhoWhisper nghe lại để chọn bản đọc đúng chữ nhất, tăng tốc 1,1 lần, ghép theo khoảng nghỉ của bảng `LOI`. Mốc từng câu ở `giong/moc.json`, khớp hình bằng `node kichban.cjs --moc ../giong/moc.json`.

## Ghép giọng Vbee (khi đã có file giọng)

```bash
cd to-ong/nguon
npm ci --ignore-scripts                    # lần đầu
node voice.cjs ~/Downloads/giong-vbee.mp3  # chuẩn hoá → voice.wav
node kichban.cjs --giong voice.wav         # đo 16 chỗ ngắt câu của giọng thật → khớp lại mốc cảnh, chữ, hiệu ứng
node mix.cjs                               # giọng + nhạc + hiệu ứng → production.wav
node render.cjs proof custom --audio production.wav --name kiem-tra   # xem nhanh 540×960
node render.cjs render custom --name to-ong --replace                  # bản cuối 1080×1920
```

Nếu `kichban.cjs --giong` báo thiếu chỗ ngắt, hãy để Vbee ngắt rõ giữa các câu (mỗi câu một đoạn) rồi xuất lại.
