// Đề mẫu cho trợ lý nhập đề và ô nhập ở trang đầu (tách riêng để trang đầu không phải tải bộ đọc đề).

export const EXAMPLES: [string, string][] = [
    ['Góc cho trước', 'Cho hình chóp S.ABC có đáy ABC là tam giác vuông cân tại B, AC = 2a. Cạnh bên SA vuông góc với đáy, góc giữa hai mặt phẳng (SBC) và (ABC) bằng 60°. Tính thể tích khối chóp S.ABC.'],
    ['Mặt bên vuông góc đáy', 'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, tam giác SAB đều và nằm trong mặt phẳng vuông góc với đáy. Tính thể tích khối chóp S.ABCD và khoảng cách từ A đến mặt phẳng (SCD).'],
    ['Lăng trụ xiên', "Cho lăng trụ ABC.A'B'C' có đáy là tam giác đều cạnh a, hình chiếu của A' lên (ABC) là trung điểm của BC, cạnh bên tạo với đáy một góc 60°. Tính thể tích khối lăng trụ."],
    ['Đường thẳng chéo nhau', "Cho hình lập phương ABCD.A'B'C'D' cạnh a. Gọi M là trung điểm của BB'. Tính khoảng cách giữa hai đường thẳng AC' và BD, góc giữa D'M và mặt phẳng (ABCD)."],
    ['Góc nhị diện', 'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA ⊥ (ABCD) và SA = a. Tính số đo của góc nhị diện [B, SC, D].'],
    ['Trắc nghiệm đúng sai', 'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA vuông góc với đáy và SA = a√2. Các mệnh đề sau đúng hay sai?\na) BC ⊥ (SAB).\nb) Góc giữa SC và (ABCD) bằng 60°.\nc) Khoảng cách từ A đến (SBD) bằng a√10/5.\nd) Thể tích khối chóp S.ABCD bằng a³√2/3.'],
    ['Mặt cầu ngoại tiếp', 'Cho hình chóp S.ABCD có đáy là hình chữ nhật với AB = 3a, BC = 4a, SA = 12a và SA vuông góc với đáy. Tính bán kính R của mặt cầu ngoại tiếp hình chóp S.ABCD.'],
    ['Tỉ số thể tích', 'Cho hình chóp S.ABC, gọi M là trung điểm của SA, N thuộc cạnh SB sao cho SN = 2NB. Tính tỉ số thể tích của khối chóp S.MNC và khối chóp S.ABC.'],
    ['Hình chóp cụt', "Cho hình chóp cụt đều ABCD.A'B'C'D' có cạnh đáy lớn bằng 4, cạnh đáy nhỏ bằng 2 và chiều cao bằng 3. Tính thể tích khối chóp cụt và độ dài cạnh bên AA'."],
    ['Khối nón', 'Cho hình nón có diện tích xung quanh bằng 3πa² và bán kính đáy bằng a. Tính độ dài đường sinh và thể tích khối nón.'],
    ['Tọa độ Oxyz', 'Trong không gian Oxyz cho A(1;0;0), B(0;2;0), C(0;0;3), D(1;2;3). Tính khoảng cách từ D đến mặt phẳng (ABC) và viết phương trình mặt phẳng (ABC).']
];

/** các đề mẫu đặt ngay dưới ô nhập ở trang đầu */
export const QUICK_EXAMPLES = ['Mặt bên vuông góc đáy', 'Lăng trụ xiên', 'Khối nón', 'Tọa độ Oxyz'].map((t) => EXAMPLES.find(([tag]) => tag === t)!);
