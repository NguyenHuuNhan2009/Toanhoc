// Sinh tự động bởi kichban.py — đừng sửa tay.
window.TL = {
 "scenes": [
  {
   "id": "dl",
   "kicker": "BƯỚC 1",
   "title": "Đường sinh và điểm B",
   "t0": 0.0,
   "t1": 12.881,
   "n0": 1.5,
   "n1": 12.631,
   "cues": {
    "s": 1.5,
    "l": 2.856,
    "b": 6.713,
    "c": 10.806
   }
  },
  {
   "id": "trai",
   "kicker": "BƯỚC 2",
   "title": "Trải phẳng mặt nón",
   "t0": 12.881,
   "t1": 31.737,
   "n0": 13.031,
   "n1": 31.487,
   "cues": {
    "cut": 13.031,
    "quat": 16.919,
    "asc": 24.056,
    "thang": 27.912
   }
  },
  {
   "id": "an",
   "kicker": "BƯỚC 3",
   "title": "Đặt ẩn γ",
   "t0": 31.737,
   "t1": 45.987,
   "n0": 31.887,
   "n1": 45.737,
   "cues": {
    "g": 31.887,
    "walk": 35.243,
    "climb": 40.099
   }
  },
  {
   "id": "ham",
   "kicker": "BƯỚC 4",
   "title": "Hàm thời gian",
   "t0": 45.987,
   "t1": 59.531,
   "n0": 46.137,
   "n1": 59.281,
   "cues": {
    "T": 46.137,
    "Tf": 48.743,
    "ends": 54.1,
    "dip": 57.706
   }
  },
  {
   "id": "dh",
   "kicker": "BƯỚC 5",
   "title": "Đạo hàm tìm đáy",
   "t0": 59.531,
   "t1": 74.419,
   "n0": 59.681,
   "n1": 74.169,
   "cues": {
    "d": 59.681,
    "eq": 61.537,
    "nghiem": 65.144,
    "bbt": 69.531
   }
  },
  {
   "id": "kq",
   "kicker": "KẾT QUẢ",
   "title": "Đường nhanh nhất",
   "t0": 74.419,
   "t1": 85.432,
   "n0": 74.569,
   "n1": 84.682,
   "cues": {
    "walk": 74.569,
    "climb": 78.175,
    "T": 81.282,
    "B": 83.857
   }
  },
  {
   "id": "casio",
   "kicker": "KIỂM TRA",
   "title": "Bấm Casio",
   "t0": 85.432,
   "t1": 97.507,
   "n0": 85.582,
   "n1": 97.257,
   "cues": {
    "rad": 85.582,
    "tbl": 88.688,
    "rng": 90.795,
    "min": 93.901
   }
  },
  {
   "id": "bay",
   "kicker": "CẢNH GIÁC",
   "title": "Đừng mắc bẫy",
   "t0": 97.507,
   "t1": 107.613,
   "n0": 97.657,
   "n1": 107.363,
   "cues": {
    "b0": 97.657,
    "b1": 98.982,
    "b2": 101.87,
    "b3": 104.476
   }
  },
  {
   "id": "snell",
   "kicker": "BẤT NGỜ",
   "title": "Góc rẽ của tia sáng",
   "t0": 107.613,
   "t1": 118.401,
   "n0": 107.763,
   "n1": 117.851,
   "cues": {
    "wow": 107.763,
    "cos": 108.544,
    "anh": 112.888,
    "moi": 114.963
   }
  },
  {
   "id": "web",
   "kicker": "GIỚI THIỆU WEB",
   "title": "Mô phỏng 3D tương tác",
   "t0": 118.401,
   "t1": 134.207,
   "n0": 118.551,
   "n1": 133.907,
   "cues": {
    "mo": 118.551,
    "keo": 121.951,
    "trai": 124.557,
    "dua": 127.164,
    "buoc": 130.301
   }
  }
 ],
 "lines": [
  [
   1.5,
   2.856,
   "Bước 1: tính đường sinh."
  ],
  [
   2.856,
   6.713,
   "l = √(40² + 30²) = 50 m."
  ],
  [
   6.713,
   10.806,
   "SB = 25 = l/2 → B là trung điểm SC,"
  ],
  [
   10.806,
   12.631,
   "với C là điểm đối diện A."
  ],
  [
   13.031,
   16.419,
   "Bước 2: cắt dọc đường sinh SA, trải phẳng mặt núi."
  ],
  [
   16.919,
   24.056,
   "Hình quạt bán kính 50, góc ở tâm (30/50)·360° = 216°."
  ],
  [
   24.056,
   27.912,
   "C nằm chính giữa → ∠ASC = 108°."
  ],
  [
   27.912,
   31.487,
   "Đường leo ngắn nhất trên sườn núi = đoạn thẳng trên hình quạt."
  ],
  [
   31.887,
   35.243,
   "Bước 3: gọi γ = ∠MSB trên hình quạt."
  ],
  [
   35.243,
   40.099,
   "Đi bộ: cung AM = 50(3π/5 − γ)."
  ],
  [
   40.099,
   45.737,
   "Leo: MB = 25√(5 − 4cos γ) (định lí côsin)."
  ],
  [
   46.137,
   48.743,
   "Bước 4: thời gian = quãng đường : vận tốc."
  ],
  [
   48.743,
   54.1,
   "T(γ) = 6π − 10γ + (25/2)·√(5 − 4cos γ)."
  ],
  [
   54.1,
   57.706,
   "Hai đầu mút là hai cách quen thuộc: đều hơn 31 giây."
  ],
  [
   57.706,
   59.281,
   "Ở giữa có một chỗ trũng!"
  ],
  [
   59.681,
   61.537,
   "Bước 5: cho T′(γ) = 0."
  ],
  [
   61.537,
   65.144,
   "Bình phương hai vế → phương trình bậc hai theo cos γ."
  ],
  [
   65.144,
   69.531,
   "cos γ = (8 ± 3√21)/25."
  ],
  [
   69.531,
   74.169,
   "BBT: γ ≈ 0,52 là đáy, nghiệm còn lại là đỉnh."
  ],
  [
   74.569,
   78.175,
   "Đi bộ 68,5 m → 13,7 giây."
  ],
  [
   78.175,
   81.282,
   "Leo 30,8 m → 15,4 giây."
  ],
  [
   81.282,
   83.857,
   "Tổng: T ≈ 29,1 giây."
  ],
  [
   83.857,
   84.682,
   "Đáp án B!"
  ],
  [
   85.582,
   88.688,
   "Casio: nhớ chuyển sang Radian!"
  ],
  [
   88.688,
   90.795,
   "MENU 8 (Bảng), nhập hàm T theo x."
  ],
  [
   90.795,
   93.901,
   "Bắt đầu 0, kết thúc 1,8, bước 0,1."
  ],
  [
   93.901,
   97.257,
   "Nhỏ nhất tại x = 0,5: ≈ 29,1."
  ],
  [
   97.657,
   98.982,
   "Cảnh giác 3 cái bẫy."
  ],
  [
   98.982,
   101.87,
   "24,6: đi thẳng xuyên núi — phải đào hầm!"
  ],
  [
   101.87,
   104.476,
   "30,6: quên đổi góc khi trải phẳng."
  ],
  [
   104.476,
   107.363,
   "31,2: chọn nhầm nghiệm — rơi vào đỉnh."
  ],
  [
   107.763,
   108.544,
   "Điều bất ngờ:"
  ],
  [
   108.544,
   112.888,
   "tại điểm rẽ, cos β = v₂ : v₁ = 2/5,"
  ],
  [
   112.888,
   114.963,
   "y hệt định luật khúc xạ ánh sáng!"
  ],
  [
   114.963,
   117.851,
   "Núi to hay nhỏ, B ở đâu: góc rẽ vẫn vậy."
  ],
  [
   118.551,
   121.951,
   "Muốn tự thử? Mở trang mô phỏng 3D trên điện thoại."
  ],
  [
   121.951,
   124.557,
   "Kéo điểm rẽ M: thời gian chạy theo từng chút."
  ],
  [
   124.557,
   127.164,
   "Bấm “Trải phẳng”: núi mở ra thành hình quạt."
  ],
  [
   127.164,
   130.301,
   "Bấm “Đua 3 shipper”: xem ai về trước."
  ],
  [
   130.301,
   133.907,
   "Có cả lời giải từng bước, Casio và các bẫy hay gặp."
  ],
  [
   134.707,
   137.032,
   "Quét mã QR: mở ngay trang này."
  ],
  [
   137.032,
   138.932,
   "Bạn chọn đúng chưa? Bình luận nhé!"
  ]
 ],
 "outro": {
  "t0": 134.207,
  "t1": 141.9333,
  "n0": 134.707,
  "n1": 138.932,
  "cues": {
   "qr": 134.707,
   "cmt": 137.032
  }
 },
 "end": 141.9333
};
