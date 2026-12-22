// Bộ đề kiểm tra bộ đọc đề: các dạng hay gặp trong đề thi THPT, viết lại bằng lời khác, đáp số tính tay bằng công thức.
// "want": giá trị các phép đo theo đúng thứ tự câu hỏi (góc tính bằng độ; độ dài, diện tích, thể tích với a = 1).

export interface CorpusItem {
    id: string;
    text: string;
    want: number[];
    /** dữ kiện được phép ghi "Minh họa" (đề thật sự không cho) */
    free?: boolean;
    /** số điều "cần chứng minh" phải đọc được; mọi điều đó đúng trên hình */
    proofs?: number;
    /** kết luận của từng mệnh đề đúng/sai, theo thứ tự: Đ đúng, S sai */
    claims?: string;
}

const { sqrt, atan, acos, PI } = Math;
const D = (rad: number) => (rad * 180) / PI;

export const CORPUS: CorpusItem[] = [
    // ------------------------------------------------------------ A. cạnh bên vuông góc với đáy
    { id: 'A01', text: 'Cho hình chóp S.ABC có đáy là tam giác vuông tại B, AB = a, BC = 2a, SA vuông góc với mặt phẳng đáy và SA = a√15. Góc giữa đường thẳng SC và mặt phẳng đáy bằng', want: [60] },
    { id: 'A02', text: 'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a√3, SA = a và SA vuông góc với đáy. Tính khoảng cách từ A đến mặt phẳng (SBC).', want: [sqrt(3) / 2] },
    { id: 'A03', text: 'Cho hình chóp S.ABC có đáy là tam giác vuông cân tại C, BC = a, SA vuông góc với mặt phẳng đáy và SA = a. Khoảng cách từ A đến mặt phẳng (SBC) bằng', want: [sqrt(2) / 2] },
    { id: 'A04', text: 'Cho hình chóp S.ABCD có đáy là hình chữ nhật, AB = a, BC = 2a, SA vuông góc với mặt phẳng đáy và SA = a. Khoảng cách giữa hai đường thẳng AC và SB bằng', want: [2 / 3] },
    { id: 'A05', text: 'Cho hình chóp S.ABCD có đáy ABCD là hình thang vuông tại A và B, AB = BC = a, AD = 2a, SA ⊥ (ABCD) và SA = a√2. Gọi H là hình chiếu vuông góc của A trên SB. Tính góc giữa hai mặt phẳng (SBC) và (ABCD), khoảng cách từ B đến mặt phẳng (SCD) và khoảng cách từ H đến mặt phẳng (SCD).', want: [D(atan(sqrt(2))), 1 / 2, 1 / 3] },
    { id: 'A06', text: 'Cho hình chóp S.ABCD có đáy ABCD là hình thoi cạnh a, góc ABC = 60°, SA ⊥ (ABCD), SA = a√3. Tính thể tích khối chóp S.ABCD và khoảng cách từ A đến (SBC).', want: [1 / 2, sqrt(15) / 5] },
    { id: 'A07', text: 'Cho hình chóp S.ABC có đáy ABC là tam giác vuông cân tại B, AC = 2a. Cạnh bên SA vuông góc với đáy, góc giữa hai mặt phẳng (SBC) và (ABC) bằng 60°. Tính thể tích khối chóp S.ABC.', want: [sqrt(6) / 3] },
    { id: 'A08', text: 'Cho khối chóp S.ABCD có đáy là hình vuông cạnh a, SA vuông góc với đáy và SC tạo với mặt phẳng (SAB) một góc 30°. Tính thể tích V của khối chóp đã cho.', want: [sqrt(2) / 3] },
    { id: 'A09', text: 'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA ⊥ (ABCD), SD tạo với mặt phẳng (SAB) một góc bằng 30 độ. Tính thể tích khối chóp S.ABCD theo a.', want: [sqrt(3) / 3] },
    { id: 'A10', text: 'Cho hình chóp S.ABCD có đáy là hình chữ nhật, AB = a, AD = a√3, SA vuông góc với đáy và mặt phẳng (SBC) tạo với đáy một góc 60°. Tính thể tích V của khối chóp S.ABCD.', want: [1] },
    { id: 'A11', text: 'Cho hình chóp S.ABC có đáy là tam giác đều cạnh a, hai mặt phẳng (SAB) và (SAC) cùng vuông góc với đáy, SB = a√3. Tính thể tích khối chóp S.ABC.', want: [sqrt(6) / 12] },
    { id: 'A12', text: 'Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh a. Các mặt phẳng (SAB), (SAD) cùng vuông góc với mặt phẳng (ABCD), SC = 2a. Tính thể tích khối chóp.', want: [sqrt(2) / 3] },
    { id: 'A13', text: 'Cho hình chóp S.ABC có SA vuông góc với mặt phẳng (ABC), SA = 2a, tam giác ABC vuông tại A có AB = a, góc ABC bằng 60°. Tính khoảng cách giữa hai đường thẳng SB và AC. Tính độ dài SC.', want: [(2 * sqrt(5)) / 5, sqrt(7)] },
    { id: 'A14', text: 'Cho hình chóp S.ABC có SA ⊥ (ABC), tam giác ABC có AB = AC = a, góc BAC = 120°, SA = a/2. Tính số đo góc giữa hai mặt phẳng (SBC) và (ABC).', want: [45] },
    { id: 'A15', text: 'Cho hình chóp S.ABCD có đáy là hình thang vuông tại A và D, AB = 2a, AD = CD = a, SA ⊥ (ABCD), SA = a√2. Tính góc giữa hai mặt phẳng (SBC) và (ABCD).', want: [45] },
    { id: 'A16', text: 'Cho hình chóp S.ABCD có đáy ABCD là hình thang cân, AD // BC, AB = BC = CD = a, AD = 2a, SA vuông góc với đáy và SA = a√3. Tính khoảng cách từ A đến mặt phẳng (SCD) và khoảng cách từ B đến mặt phẳng (SCD).', want: [sqrt(6) / 2, sqrt(6) / 4] },
    { id: 'A17', text: 'Cho hình chóp S.ABCD có đáy là nửa lục giác đều nội tiếp đường tròn đường kính AD = 2a, SA ⊥ (ABCD), SA = a√3. Tính thể tích khối chóp S.ABCD.', want: [3 / 4] },
    { id: 'A18', text: 'Cho hình chóp S.ABCD có đáy ABCD là hình vuông, BD = 2a, SA ⊥ (ABCD), SA = a. Tính thể tích khối chóp S.ABCD.', want: [2 / 3] },
    { id: 'A19', text: 'Cho hình chóp S.ABC có SA = 3a và SA vuông góc với mặt phẳng (ABC). Biết AB = BC = 2a, góc ABC = 120°. Tính khoảng cách từ A đến mặt phẳng (SBC).', want: [3 / 2] },
    { id: 'A20', text: 'Cho hình chóp S.ABC có đáy ABC là tam giác vuông tại B, AC = 2a, góc BAC = 60°, SA vuông góc với đáy, SA = a√3. Tính góc giữa SB và mặt phẳng (ABC). Tính diện tích tam giác SBC.', want: [60, sqrt(3)] },
    { id: 'A21', text: 'Cho hình chóp S.ABC có cạnh bên SA vuông góc với mặt phẳng đáy (ABC). Biết SA = a, tam giác ABC là tam giác vuông cân tại A, AB = 2a. Tính theo a thể tích V của khối chóp S.ABC.', want: [2 / 3] },
    { id: 'A22', text: 'Cho hình chóp $S.ABCD$ có đáy $ABCD$ là hình vuông cạnh $a$, $SA \\perp \\left( ABCD \\right)$, $SA = \\frac{a\\sqrt{6}}{3}$. Tính góc giữa $SC$ và $\\left( ABCD \\right)$.', want: [30] },
    { id: 'A23', text: 'Cho hình chóp $S.ABCD$ có đáy là hình thoi cạnh $2a$, $\\widehat{BAD} = 60^\\circ$, $SA\\bot (ABCD)$, $SA = a\\sqrt 3$. Tính góc giữa hai mặt phẳng $(SBD)$ và $(ABCD)$.', want: [45] },
    { id: 'A24', text: 'Cho hình chóp S.ABCD có đáy là hình bình hành, AB = 2a, AD = a, góc BAD = 60°, SA vuông góc với đáy, SA = a√3. Tính thể tích khối chóp S.ABCD và khoảng cách từ A đến (SBD).', want: [1, sqrt(3) / 2] },
    { id: 'A25', text: 'Cho hình chóp S.ABCD có đáy là hình chữ nhật với AB = a, AC = a√5. Cạnh bên SA = 2a và vuông góc với đáy. Tính góc giữa hai đường thẳng SB và CD.', want: [D(atan(2))] },
    { id: 'A26', text: 'Cho hình chóp S.ABC có đáy ABC là tam giác vuông cân, cạnh huyền BC = a√2, SA ⊥ (ABC), SA = a√2/2. Tính góc giữa mặt phẳng (SBC) và mặt đáy.', want: [45] },

    // ------------------------------------------------------------ B. mặt bên vuông góc với đáy, hình chiếu của đỉnh
    { id: 'B01', text: 'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, mặt bên SAB là tam giác đều và nằm trong mặt phẳng vuông góc với mặt phẳng đáy. Khoảng cách từ A đến mặt phẳng (SBD) bằng', want: [sqrt(21) / 7] },
    { id: 'B02', text: 'Cho hình chóp S.ABC có đáy là tam giác đều cạnh a, mặt bên SAB là tam giác vuông cân tại S và nằm trong mặt phẳng vuông góc với mặt đáy. Tính thể tích khối chóp.', want: [sqrt(3) / 24] },
    { id: 'B03', text: 'Cho hình chóp S.ABCD có đáy là hình chữ nhật, AB = 2a, BC = a. Mặt bên SAB là tam giác cân tại S và nằm trong mặt phẳng vuông góc với đáy, SC = a√6. Tính thể tích khối chóp S.ABCD.', want: [4 / 3] },
    { id: 'B04', text: 'Cho hình chóp S.ABCD có đáy là hình chữ nhật, AB = a, AD = 2a. Tam giác SAD vuông cân tại S và nằm trong mặt phẳng vuông góc với đáy. Tính thể tích khối chóp S.ABCD.', want: [2 / 3] },
    { id: 'B05', text: 'Cho hình chóp S.ABC có đáy là tam giác vuông cân tại A, mặt bên SBC là tam giác đều cạnh a và mặt phẳng (SBC) vuông góc với mặt đáy. Tính theo a khoảng cách giữa hai đường thẳng SA và BC.', want: [sqrt(3) / 4] },
    { id: 'B06', text: 'Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh 2a, tam giác SAB cân tại S, (SAB) ⊥ (ABCD), góc giữa SC và mặt phẳng (ABCD) bằng 45°. Tính thể tích khối chóp S.ABCD.', want: [(4 * sqrt(5)) / 3] },
    { id: 'B07', text: 'Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh 2a, SA = a, SB = a√3 và mặt phẳng (SAB) vuông góc với mặt phẳng đáy. Gọi M, N lần lượt là trung điểm của các cạnh AB, BC. Tính theo a thể tích của khối chóp S.BMDN và cosin của góc giữa hai đường thẳng SM, DN.', want: [sqrt(3) / 3, D(acos(sqrt(5) / 5))] },
    { id: 'B08', text: 'Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh a, SD = 3a/2, hình chiếu vuông góc của S trên mặt phẳng (ABCD) là trung điểm của cạnh AB. Tính theo a thể tích khối chóp S.ABCD và khoảng cách từ A đến mặt phẳng (SBD).', want: [1 / 3, 2 / 3] },
    { id: 'B09', text: 'Cho hình chóp S.ABC có đáy là tam giác đều cạnh a. Hình chiếu vuông góc của S trên mặt phẳng (ABC) là điểm H thuộc cạnh AB sao cho HA = 2HB. Góc giữa đường thẳng SC và mặt phẳng (ABC) bằng 60°. Tính thể tích của khối chóp S.ABC và tính khoảng cách giữa hai đường thẳng SA và BC theo a.', want: [sqrt(7) / 12, sqrt(42) / 8] },
    { id: 'B10', text: 'Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh a, cạnh bên SA = a; hình chiếu vuông góc của đỉnh S trên mặt phẳng (ABCD) là điểm H thuộc đoạn AC, AH = AC/4. Gọi M là hình chiếu của C lên SA. Tính thể tích khối tứ diện SMBC theo a.', want: [sqrt(14) / 48] },
    { id: 'B11', text: 'Cho hình chóp S.ABCD có đáy là hình vuông cạnh 3a. Hình chiếu vuông góc của S trên mặt phẳng đáy là trọng tâm của tam giác ABD, SA = 2a. Tính thể tích khối chóp S.ABCD.', want: [3 * sqrt(2)] },
    { id: 'B12', text: 'Cho hình chóp S.ABCD có đáy ABCD là hình thoi tâm O cạnh a, góc BAD = 60°, SO vuông góc với mặt phẳng (ABCD) và SO = 3a/4. Tính khoảng cách từ O đến mặt phẳng (SBC).', want: [3 / 8] },
    { id: 'B13', text: 'Cho hình chóp S.ABCD có đáy là hình thang vuông tại A và D, AB = AD = 2a, CD = a, góc giữa hai mặt phẳng (SBC) và (ABCD) bằng 60°. Gọi I là trung điểm của cạnh AD. Biết hai mặt phẳng (SBI) và (SCI) cùng vuông góc với mặt phẳng (ABCD). Tính thể tích khối chóp S.ABCD.', want: [(3 * sqrt(15)) / 5] },
    { id: 'B14', text: 'Cho hình chóp S.ABC có đáy là tam giác vuông tại B, BA = 3a, BC = 4a; mặt phẳng (SBC) vuông góc với mặt phẳng (ABC). Biết SB = 2a√3 và góc SBC = 30°. Tính thể tích khối chóp S.ABC và khoảng cách từ điểm B đến mặt phẳng (SAC) theo a.', want: [2 * sqrt(3), (6 * sqrt(7)) / 7] },
    { id: 'B15', text: 'Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh a, SB ⊥ (ABCD), SB = a√2. Tính góc giữa SD và mặt phẳng đáy.', want: [45] },
    { id: 'B16', text: 'Cho hình chóp S.ABC có SH vuông góc với mặt phẳng (ABC), H là trung điểm của BC. Biết tam giác ABC vuông tại A, AB = 3a, AC = 4a, SH = 6a. Tính khoảng cách từ C đến mặt phẳng (SAB).', want: [(12 * sqrt(10)) / 10] },

    // ------------------------------------------------------------ C. chóp đều, cạnh bên bằng nhau, đỉnh bất kỳ
    { id: 'C01', text: 'Cho hình chóp tam giác đều S.ABC có cạnh đáy bằng a và góc giữa cạnh bên và mặt đáy bằng 60°. Tính thể tích khối chóp S.ABC.', want: [sqrt(3) / 12] },
    { id: 'C02', text: 'Cho hình chóp đều S.ABCD có cạnh đáy bằng a, góc giữa mặt bên và mặt đáy bằng 60°. Tính thể tích khối chóp S.ABCD.', want: [sqrt(3) / 6] },
    { id: 'C03', text: 'Tính thể tích khối chóp tứ giác đều có tất cả các cạnh bằng a.', want: [sqrt(2) / 6] },
    { id: 'C04', text: 'Cho hình chóp tứ giác đều S.ABCD có tất cả các cạnh bằng a. Gọi M là trung điểm của SD. Tang của góc giữa đường thẳng BM và mặt phẳng (ABCD) bằng', want: [D(atan(1 / 3))] },
    { id: 'C05', text: 'Cho hình chóp S.ABC có SA = SB = SC = a√3, đáy ABC là tam giác vuông tại A, AB = a, AC = a√2. Tính thể tích khối chóp S.ABC.', want: [sqrt(2) / 4] },
    { id: 'C06', text: 'Cho hình chóp S.ABCD có đáy là hình chữ nhật, AB = 2a, BC = a, các cạnh bên của hình chóp cùng bằng a√2. Tính thể tích khối chóp S.ABCD.', want: [sqrt(3) / 3] },
    { id: 'C07', text: 'Cho hình chóp S.ABC có các cạnh bên SA, SB, SC tạo với đáy các góc bằng nhau và đều bằng 30°. Biết AB = 5, AC = 7, BC = 8. Tính khoảng cách từ A đến mặt phẳng (SBC).', want: [(35 * sqrt(39)) / 52] },
    { id: 'C08', text: 'Cho hình chóp S.ABC có SA = SB = SC = a, góc ASB = 60°, góc BSC = 90°, góc CSA = 120°. Tính thể tích khối chóp S.ABC.', want: [sqrt(2) / 12] },
    { id: 'C09', text: 'Cho hình chóp S.ABC có AB = 5a, BC = 6a, CA = 7a. Các mặt bên (SAB), (SBC), (SCA) cùng tạo với đáy một góc 60°. Tính thể tích khối chóp S.ABC.', want: [8 * sqrt(3)] },
    { id: 'C10', text: 'Cho hình chóp lục giác đều S.ABCDEF có cạnh đáy bằng a, cạnh bên bằng 2a. Tính thể tích khối chóp.', want: [3 / 2] },
    { id: 'C11', text: 'Cho hình chóp tứ giác đều có cạnh đáy bằng a, cạnh bên gấp hai lần cạnh đáy. Tính thể tích V của khối chóp đã cho.', want: [sqrt(14) / 6] },
    { id: 'C12', text: 'Cho hình chóp tứ giác đều S.ABCD có cạnh bên bằng a√5 và chiều cao bằng a√3. Tính thể tích khối chóp S.ABCD.', want: [(4 * sqrt(3)) / 3] },

    // ------------------------------------------------------------ D. tứ diện
    { id: 'D01', text: 'Cho tứ diện OABC có OA, OB, OC đôi một vuông góc với nhau, OA = OB = a và OC = 2a. Gọi M là trung điểm của AB. Khoảng cách giữa hai đường thẳng OM và AC bằng', want: [2 / 3] },
    { id: 'D02', text: 'Cho tứ diện ABCD có các cạnh AB, AC và AD đôi một vuông góc với nhau; AB = 6a, AC = 7a và AD = 4a. Gọi M, N, P tương ứng là trung điểm các cạnh BC, CD, DB. Tính thể tích V của tứ diện AMNP.', want: [7] },
    { id: 'D03', text: 'Cho tứ diện ABCD có cạnh AD vuông góc với mặt phẳng (ABC), AC = AD = 4 cm, AB = 3 cm, BC = 5 cm. Tính khoảng cách từ điểm A tới mặt phẳng (BCD).', want: [(6 * sqrt(34)) / 17] },
    { id: 'D04', text: 'Cho tứ diện ABCD có AB = CD = 5, AC = BD = √34, AD = BC = √41. Tính thể tích khối tứ diện ABCD.', want: [20] },
    { id: 'D05', text: 'Cho tứ diện ABCD có AB vuông góc với mặt phẳng (BCD), tam giác BCD vuông tại C, AB = 5a, BC = 3a và CD = 4a. Tính bán kính R của mặt cầu ngoại tiếp tứ diện ABCD.', want: [(5 * sqrt(2)) / 2] },
    { id: 'D06', text: 'Cho tứ diện đều ABCD có cạnh bằng a. Gọi M là trung điểm của BC. Tính cosin của góc giữa hai đường thẳng AB và DM.', want: [D(acos(sqrt(3) / 6))] },
    { id: 'D07', text: 'Cho tứ diện ABCD có ABC và DBC là hai tam giác đều cạnh a nằm trong hai mặt phẳng vuông góc với nhau. Tính thể tích khối tứ diện ABCD.', want: [1 / 8] },
    { id: 'D08', text: 'Cho tứ diện SABC có SA, SB, SC đôi một vuông góc và SA = SB = SC = a. Tính khoảng cách từ S đến mặt phẳng (ABC).', want: [sqrt(3) / 3] },

    // ------------------------------------------------------------ E. lăng trụ, hình hộp
    { id: 'E01', text: "Cho khối lăng trụ đứng ABC.A'B'C' có đáy là tam giác đều cạnh a và AA' = 3a. Tính thể tích của khối lăng trụ đã cho.", want: [(3 * sqrt(3)) / 4] },
    { id: 'E02', text: "Cho hình lăng trụ tam giác đều ABC.A'B'C' có AB = a, góc giữa hai mặt phẳng (A'BC) và (ABC) bằng 60°. Tính thể tích khối lăng trụ.", want: [(3 * sqrt(3)) / 8] },
    { id: 'E03', text: "Cho lăng trụ đứng ABC.A'B'C' có đáy ABC là tam giác vuông tại B, BA = BC = a, góc giữa đường thẳng A'B và mặt phẳng (ABC) bằng 60°. Tính thể tích khối lăng trụ.", want: [sqrt(3) / 2] },
    { id: 'E04', text: "Cho lăng trụ ABC.A'B'C' có đáy là tam giác đều cạnh a. Hình chiếu vuông góc của A' trên mặt phẳng (ABC) là trung điểm của cạnh AB, góc giữa đường thẳng A'C và mặt đáy bằng 60°. Tính theo a thể tích của khối lăng trụ ABC.A'B'C' và khoảng cách từ điểm B đến mặt phẳng (ACC'A').", want: [(3 * sqrt(3)) / 8, (3 * sqrt(13)) / 13] },
    { id: 'E05', text: "Cho lăng trụ đứng ABC.A'B'C' có đáy ABC là tam giác cân với AB = AC = a, góc BAC = 120°. Mặt phẳng (AB'C') tạo với đáy một góc 60°. Tính thể tích V của khối lăng trụ.", want: [3 / 8] },
    { id: 'E06', text: "Cho lăng trụ ABC.A'B'C' có độ dài cạnh bên bằng 2a, đáy ABC là tam giác vuông tại A, AB = a, AC = a√3 và hình chiếu vuông góc của đỉnh A' trên mặt phẳng (ABC) là trung điểm của cạnh BC. Tính theo a thể tích khối chóp A'.ABC và cosin của góc giữa hai đường thẳng AA', B'C'.", want: [1 / 2, D(acos(1 / 4))] },
    { id: 'E07', text: "Cho hình lăng trụ tam giác ABC.A'B'C' có BB' = a, góc giữa đường thẳng BB' và mặt phẳng (ABC) bằng 60°; tam giác ABC vuông tại C và góc BAC = 60°. Hình chiếu vuông góc của điểm B' lên mặt phẳng (ABC) trùng với trọng tâm của tam giác ABC. Tính thể tích khối tứ diện A'ABC theo a.", want: [9 / 208] },
    { id: 'E08', text: 'Cho lăng trụ ABCD.A1B1C1D1 có đáy ABCD là hình chữ nhật, AB = a, AD = a√3. Hình chiếu vuông góc của điểm A1 trên mặt phẳng (ABCD) trùng với giao điểm của AC và BD. Góc giữa hai mặt phẳng (ADD1A1) và (ABCD) bằng 60°. Tính thể tích khối lăng trụ đã cho và khoảng cách từ điểm B1 đến mặt phẳng (A1BD) theo a.', want: [3 / 2, sqrt(3) / 2] },
    { id: 'E09', text: "Cho khối hộp chữ nhật ABCD.A'B'C'D' có đáy là hình vuông, BD = 2a và góc giữa hai mặt phẳng (A'BD) và (ABCD) bằng 30°. Thể tích của khối hộp chữ nhật đã cho bằng", want: [(2 * sqrt(3)) / 3] },
    { id: 'E10', text: "Tính thể tích V của khối lập phương ABCD.A'B'C'D', biết AC' = a√3.", want: [1] },
    { id: 'E11', text: "Cho hình hộp chữ nhật ABCD.A'B'C'D' có AB = a, AD = 2a, AC' = a√6. Tính thể tích khối hộp.", want: [2] },
    { id: 'E12', text: "Cho hình lăng trụ đứng ABC.A'B'C' có tất cả các cạnh bằng a. Gọi M là trung điểm của CC'. Khoảng cách từ M đến mặt phẳng (A'BC) bằng", want: [sqrt(21) / 14] },
    { id: 'E13', text: "Cho hình hộp đứng ABCD.A'B'C'D' có đáy là hình vuông, tam giác A'AC vuông cân, A'C = a. Tính thể tích của khối tứ diện ABB'C' và khoảng cách từ điểm A đến mặt phẳng (BCD') theo a.", want: [sqrt(2) / 48, sqrt(6) / 6] },
    { id: 'E14', text: "Cho lăng trụ ABC.A'B'C' có đáy là tam giác đều cạnh a, AA' = 2a, cạnh bên hợp với mặt đáy một góc 30°. Tính thể tích khối lăng trụ.", want: [sqrt(3) / 4], free: true },
    { id: 'E15', text: 'Cho lăng trụ đứng tam giác ABC.A1B1C1 có AB = a, AC = 2a, AA1 = 2a√5 và góc BAC = 120°. Gọi M là trung điểm của cạnh CC1. Tính khoảng cách từ điểm A đến mặt phẳng (A1BM).', want: [sqrt(5) / 3] },
    { id: 'E16', text: "Cho lăng trụ đứng ABC.A'B'C' có đáy là tam giác vuông cân tại A, BC = a√2, A'B = 3a. Tính thể tích khối lăng trụ.", want: [sqrt(2)] },
    { id: 'E17', text: "Cho lăng trụ tứ giác đều ABCD.A'B'C'D' có cạnh đáy bằng a, đường chéo AC' tạo với mặt đáy một góc 45°. Tính thể tích khối lăng trụ.", want: [sqrt(2)] },
    { id: 'E18', text: "Cho hình hộp ABCD.A'B'C'D' có đáy ABCD là hình thoi cạnh a, góc BAD = 60°, AA' = a√2, hình chiếu của A' trên mặt đáy trùng với giao điểm O của AC và BD. Tính thể tích khối hộp.", want: [(sqrt(3) / 2) * (sqrt(5) / 2)] },
    { id: 'E19', text: "Cho hình lập phương ABCD.A'B'C'D'. Tính góc giữa hai đường thẳng A'C' và BD, góc giữa A'B và B'C.", want: [90, 60], free: true },

    // ------------------------------------------------------------ F. chiều cao suy từ thể tích, khoảng cách
    { id: 'F01', text: 'Cho khối chóp S.ABCD có đáy là hình vuông cạnh a, SA vuông góc với đáy và khoảng cách từ A đến mặt phẳng (SBC) bằng a√2/2. Tính thể tích V của khối chóp đã cho.', want: [1 / 3] },
    { id: 'F02', text: 'Cho hình chóp S.ABC có đáy là tam giác đều cạnh a, SA vuông góc với đáy, thể tích khối chóp S.ABC bằng a³/4. Tính khoảng cách từ A đến mặt phẳng (SBC).', want: [sqrt(15) / 5] },
    { id: 'F03', text: 'Cho hình chóp tứ giác S.ABCD có đáy là hình vuông cạnh a√2. Tam giác SAD cân tại S và mặt bên (SAD) vuông góc với mặt phẳng đáy. Biết thể tích khối chóp S.ABCD bằng 4a³/3. Tính khoảng cách h từ B đến mặt phẳng (SCD).', want: [4 / 3] },
    { id: 'F04', text: "Cho lăng trụ tam giác đều ABC.A'B'C' có cạnh đáy bằng a, khoảng cách từ A đến mặt phẳng (A'BC) bằng a/2. Tính thể tích khối lăng trụ.", want: [(3 * sqrt(2)) / 16] },
    { id: 'F05', text: 'Cho hình chóp S.ABC có đáy là tam giác vuông tại A, AB = a, AC = 2a, SA ⊥ (ABC). Biết côsin của góc giữa hai mặt phẳng (SBC) và (ABC) bằng 2/3. Tính SA.', want: [1] },

    // ------------------------------------------------------------ G. mặt cầu, nón, trụ
    { id: 'G01', text: 'Cho hình nón có diện tích xung quanh bằng 3πa² và bán kính đáy bằng a. Tính độ dài đường sinh l của hình nón đã cho.', want: [3] },
    { id: 'G02', text: 'Cho khối nón có bán kính đáy r = √3 và chiều cao h = 4. Tính thể tích V của khối nón đã cho.', want: [4 * PI] },
    { id: 'G03', text: 'Cho hình trụ có bán kính đáy r = 7 và độ dài đường sinh l = 3. Diện tích xung quanh của hình trụ đã cho bằng', want: [42 * PI] },
    { id: 'G04', text: 'Cắt một hình trụ bởi một mặt phẳng qua trục của nó, ta được thiết diện là một hình vuông có cạnh bằng 3a. Tính diện tích toàn phần của hình trụ đã cho.', want: [(27 * PI) / 2] },
    { id: 'G05', text: 'Cho hình nón có góc ở đỉnh bằng 60° và bán kính đáy bằng 2. Tính diện tích xung quanh của hình nón.', want: [8 * PI] },
    { id: 'G06', text: 'Tính diện tích của mặt cầu có bán kính R = 2.', want: [16 * PI] },
    { id: 'G07', text: 'Cho hình chóp S.ABCD có đáy là hình chữ nhật với AB = 3a, BC = 4a, SA = 12a và SA vuông góc với đáy. Tính bán kính R của mặt cầu ngoại tiếp hình chóp S.ABCD.', want: [13 / 2] },
    { id: 'G08', text: 'Cho hình chóp tứ giác đều S.ABCD có cạnh đáy bằng 3√2a, cạnh bên bằng 5a. Tính bán kính R của mặt cầu ngoại tiếp hình chóp S.ABCD.', want: [25 / 8] },
    { id: 'G09', text: "Cho hình lập phương ABCD.A'B'C'D' cạnh a. Tính bán kính mặt cầu ngoại tiếp hình lập phương.", want: [sqrt(3) / 2] },
    { id: 'G10', text: "Cho hình hộp chữ nhật ABCD.A'B'C'D' có AB = a, AD = AA' = 2a. Diện tích của mặt cầu ngoại tiếp hình hộp đã cho bằng", want: [9 * PI] },
    { id: 'G11', text: 'Cắt hình nón bởi một mặt phẳng đi qua trục ta được thiết diện là một tam giác vuông cân có cạnh huyền bằng a√2. Tính thể tích khối nón.', want: [(sqrt(2) * PI) / 12] },
    { id: 'G12', text: 'Cho khối trụ có thể tích bằng 27π và chiều cao bằng 3. Tính diện tích xung quanh của hình trụ.', want: [18 * PI] },
    { id: 'G13', text: 'Cho hình chóp S.ABC có đáy là tam giác đều cạnh a, SA ⊥ (ABC), SA = 2a. Tính thể tích khối cầu ngoại tiếp hình chóp S.ABC.', want: [(4 / 3) * PI * (4 / 3) ** 1.5] },

    // ------------------------------------------------------------ H. điểm phụ, góc nhị diện, tỉ số
    { id: 'H01', text: 'Cho hình chóp S.ABC có SA ⊥ (ABC), tam giác ABC vuông tại B, AB = a, BC = a, SA = a√3. Tính số đo góc nhị diện [S, BC, A].', want: [60] },
    { id: 'H02', text: 'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA vuông góc với đáy và SA = a. Tính số đo của góc nhị diện [B, SC, D].', want: [120] },
    { id: 'H03', text: 'Cho hình chóp tứ giác đều S.ABCD có đáy là hình vuông cạnh a. Gọi E là điểm đối xứng của D qua trung điểm của SA, M là trung điểm của AE, N là trung điểm của BC. Tính theo a khoảng cách giữa hai đường thẳng MN và AC.', want: [sqrt(2) / 4], free: true },
    { id: 'H04', text: "Cho hình lập phương ABCD.A'B'C'D' có tâm O. Gọi I là tâm của hình vuông A'B'C'D' và M là điểm thuộc đoạn thẳng OI sao cho MO = 2MI. Tính cosin của góc giữa hai mặt phẳng (MC'D') và (MAB).", want: [D(acos((7 * sqrt(85)) / 85))], free: true },
    { id: 'H05', text: 'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA ⊥ (ABCD), SA = a√2. Gọi B\', D\' lần lượt là hình chiếu của A lên SB, SD. Mặt phẳng (AB\'D\') cắt SC tại C\'. Tính thể tích khối chóp S.AB\'C\'D\'.', want: [sqrt(2) / 9] },
    { id: 'H06', text: 'Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh a, SA = a√3 và vuông góc với đáy. Gọi G là trọng tâm tam giác SCD. Tính khoảng cách từ G đến mặt phẳng (SAB).', want: [2 / 3] },
    { id: 'H07', text: 'Cho hình chóp S.ABC có đáy là tam giác đều cạnh 2a, SA ⊥ (ABC), SA = a√3. Lấy điểm M trên cạnh SC sao cho SM = 2MC. Tính thể tích khối chóp M.ABC và khoảng cách từ M đến mặt phẳng (SAB).', want: [1 / 3, (2 / 3) * sqrt(3)] },
    { id: 'H08', text: 'Cho hình chóp S.ABCD có đáy là hình chữ nhật, AB = a, AD = a√2, SA = a, SA ⊥ (ABCD). Gọi M, N là trung điểm của AD và SC, I là giao điểm của BM và AC. Tính thể tích khối tứ diện ANIB.', want: [sqrt(2) / 36] },
];
