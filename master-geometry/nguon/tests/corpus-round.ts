// Bộ đề khối tròn xoay: thiết diện không qua trục của hình nón, hình trụ; hai điểm trên hai đáy; khối sinh bởi hình phẳng quay
// quanh một trục; mặt phẳng cắt mặt cầu. Cách ghi như trong corpus.ts, đáp số tính tay.

import type { CorpusItem } from './corpus';

const { sqrt, atan, PI } = Math;
const D = (rad: number) => (rad * 180) / PI;

export const ROUND: CorpusItem[] = [
    { id: 'R01', text: 'Cắt hình nón (N) bởi mặt phẳng đi qua đỉnh và tạo với mặt phẳng chứa đáy một góc bằng 60°, ta được thiết diện là tam giác đều cạnh 4a. Diện tích xung quanh của (N) bằng', want: [4 * sqrt(7) * PI] },
    { id: 'R02', text: 'Cho hình nón có chiều cao bằng 2√5. Một mặt phẳng đi qua đỉnh hình nón và cắt hình nón theo một thiết diện là tam giác đều có diện tích bằng 9√3. Thể tích của khối nón được giới hạn bởi hình nón đã cho bằng', want: [32 * sqrt(5) * PI / 3] },
    { id: 'R03', text: 'Cho hình trụ có chiều cao bằng 5√3. Cắt hình trụ đã cho bởi mặt phẳng song song với trục và cách trục một khoảng bằng 1, thiết diện thu được có diện tích bằng 30. Diện tích xung quanh của hình trụ đã cho bằng', want: [20 * sqrt(3) * PI] },
    { id: 'R04', text: 'Cắt hình trụ (T) bởi một mặt phẳng song song với trục và cách trục một khoảng bằng 2a, ta được thiết diện là một hình vuông có diện tích bằng 16a². Diện tích xung quanh của (T) bằng', want: [16 * sqrt(2) * PI] },
    { id: 'R05', text: 'Cho hình nón đỉnh S có bán kính đáy bằng 3, chiều cao bằng 4. Gọi A và B là hai điểm thuộc đường tròn đáy sao cho AB = 2√5. Tính khoảng cách từ tâm của đáy đến mặt phẳng (SAB).', want: [4 * sqrt(5) / 5] },
    { id: 'R06', text: 'Cho hình nón có bán kính đáy bằng 3 và chiều cao bằng 4. Tính góc ở đỉnh của hình nón.', want: [D(2 * atan(3 / 4))] },
    { id: 'R07', text: 'Cho hình nón đỉnh S, đáy là đường tròn (O;5). Một mặt phẳng đi qua đỉnh của hình nón cắt đường tròn đáy tại hai điểm A và B sao cho SA = AB = 8. Tính khoảng cách từ O đến (SAB).', want: [3 * sqrt(13) / 4] },
    { id: 'R08', text: 'Cho hình nón có chiều cao bằng 3a. Biết rằng khi cắt hình nón đã cho bởi một mặt phẳng đi qua đỉnh hình nón và cách tâm của đáy hình nón một khoảng bằng a, thiết diện thu được là một tam giác vuông cân. Thể tích của khối nón được giới hạn bởi hình nón đã cho bằng', want: [45 * PI / 4] },
    { id: 'R09', text: 'Cho hình nón tròn xoay có đường cao h = 20cm, bán kính đáy r = 25cm. Một thiết diện đi qua đỉnh của hình nón có khoảng cách từ tâm của đáy đến mặt phẳng chứa thiết diện là 12cm. Tính diện tích của thiết diện đó.', want: [500] },
    { id: 'R10', text: 'Cắt hình nón đỉnh S bởi mặt phẳng đi qua trục ta được một tam giác vuông cân có cạnh huyền bằng a√2. Gọi BC là dây cung của đường tròn đáy hình nón sao cho mặt phẳng (SBC) tạo với mặt phẳng đáy một góc 60°. Tính diện tích của tam giác SBC.', want: [sqrt(2) / 3] },
    { id: 'R11', text: 'Cho hình nón đỉnh S, đường cao SO, A và B là hai điểm thuộc đường tròn đáy sao cho khoảng cách từ O đến (SAB) bằng a√3/3 và góc SAO = 30°, góc SAB = 60°. Tính độ dài đường sinh của hình nón.', want: [sqrt(2)] },
    { id: 'R12', text: 'Cho hình trụ có bán kính đáy r = 5a và khoảng cách giữa hai đáy bằng 7a. Cắt khối trụ bởi một mặt phẳng song song với trục và cách trục 3a. Tính diện tích của thiết diện được tạo nên.', want: [56] },
    { id: 'R13', text: 'Cho hình trụ có chiều cao bằng 8a. Biết hai điểm A, C lần lượt nằm trên hai đáy thỏa AC = 10a, khoảng cách giữa AC và trục của hình trụ bằng 4a. Thể tích của khối trụ đã cho là', want: [200 * PI] },
    { id: 'R14', text: "Cho hình trụ có hai đáy là hai hình tròn (O) và (O'), bán kính đáy bằng a và chiều cao bằng a√3. Hai điểm A, B lần lượt nằm trên hai đường tròn đáy sao cho góc giữa AB và trục của hình trụ bằng 30°. Tính khoảng cách giữa AB và trục của hình trụ.", want: [sqrt(3) / 2] },
    { id: 'R15', text: "Cho hình trụ có O, O' là tâm hai đáy. Xét hình chữ nhật ABCD có A, B cùng thuộc (O) và C, D cùng thuộc (O') sao cho AB = a√3, BC = 2a đồng thời (ABCD) tạo với mặt phẳng đáy hình trụ góc 60°. Thể tích khối trụ bằng", want: [PI * sqrt(3)] },
    { id: 'R16', text: 'Cho hình nón đỉnh S có chiều cao SO = a√3, thiết diện qua trục là tam giác SAB đều. Tính diện tích thiết diện qua trục và diện tích toàn phần.', want: [sqrt(3), 3 * PI] },
    { id: 'R17', text: 'Cho hình trụ có thiết diện qua trục là hình vuông ABCD cạnh 4a. Tính thể tích khối trụ.', want: [16 * PI] },
    { id: 'R18', text: 'Cho hình nón đỉnh S có bán kính đáy bằng a√2, góc ở đỉnh bằng 60°. Diện tích xung quanh của hình nón bằng', want: [4 * PI] },
    { id: 'R19', text: 'Cho hình nón có bán kính đáy bằng 5 và góc ở đỉnh bằng 60°. Tính diện tích xung quanh và độ dài đường sinh.', want: [50 * PI, 10] },
    { id: 'R20', text: 'Cho mặt cầu (S) tâm I bán kính 5. Tính thể tích khối cầu.', want: [500 * PI / 3] },
    { id: 'R21', text: 'Cho hình nón đỉnh S có đáy là hình tròn tâm I, đường sinh SM = 5, SI = 3. Tính thể tích.', want: [16 * PI] },
    { id: 'R22', text: "Cho hình trụ có trục OO', bán kính đáy 2a. Mặt phẳng (P) song song với trục OO' và cắt hai đáy theo hai dây cung, thiết diện là hình chữ nhật có diện tích 12a², khoảng cách từ O đến (P) bằng a. Tính chiều cao của hình trụ.", want: [2 * sqrt(3)] },
    { id: 'R23', text: 'Trong không gian, cho tam giác ABC vuông tại A, AB = a và AC = a√3. Tính độ dài đường sinh l của hình nón, nhận được khi quay tam giác ABC xung quanh trục AB.', want: [2] },
    { id: 'R24', text: 'Trong không gian, cho hình chữ nhật ABCD có AB = 1 và AD = 2. Gọi M, N lần lượt là trung điểm của AD và BC. Quay hình chữ nhật đó xung quanh trục MN, ta được một hình trụ. Tính diện tích toàn phần của hình trụ đó.', want: [4 * PI] },
    { id: 'R25', text: 'Trong không gian cho tam giác OIM vuông tại I, góc IOM = 45° và cạnh IM = a. Khi quay tam giác OIM quanh cạnh góc vuông OI thì đường gấp khúc OMI tạo thành một hình nón tròn xoay. Tính diện tích xung quanh và thể tích khối nón đó.', want: [sqrt(2) * PI, PI / 3] },
    { id: 'R26', text: 'Cho tam giác đều ABC cạnh a, đường cao AH. Quay tam giác ABC quanh đường cao AH ta được một hình nón. Tính diện tích xung quanh của hình nón.', want: [PI / 2] },
    { id: 'R27', text: 'Cho hình chữ nhật ABCD có AB = 3, BC = 4. Quay hình chữ nhật ABCD quanh cạnh AB ta được khối trụ. Tính thể tích khối trụ.', want: [48 * PI] },
    { id: 'R28', text: 'Cho mặt cầu (S) tâm O, bán kính R = 5. Mặt phẳng (P) cách tâm O một khoảng bằng 3 và cắt mặt cầu (S) theo một đường tròn có bán kính bằng bao nhiêu?', want: [4] },
    { id: 'R29', text: 'Mặt phẳng (P) cắt mặt cầu (S) theo giao tuyến là đường tròn có bán kính r = 3, khoảng cách từ tâm của mặt cầu đến (P) bằng 4. Tính thể tích khối cầu.', want: [500 * PI / 3] },
    { id: 'R30', text: 'Cho mặt cầu tâm O bán kính 10. Mặt phẳng (P) cắt mặt cầu theo đường tròn có chu vi bằng 12π. Tính khoảng cách từ O đến (P).', want: [8] },
    { id: 'R31', text: 'Cho mặt cầu S(O; 5). Mặt phẳng (α) cắt mặt cầu theo đường tròn (C) có diện tích 9π. Tính khoảng cách từ tâm O đến mặt phẳng (α).', want: [4] },
    { id: 'R32', text: 'Cho hình nón đỉnh S có chiều cao bằng a và bán kính đáy bằng 2a. Mặt phẳng (P) đi qua S cắt đường tròn đáy tại A và B sao cho AB = 2a√3. Tính khoảng cách từ tâm của đường tròn đáy đến (P).', want: [sqrt(2) / 2] },
    { id: 'R33', text: 'Cho hình nón đỉnh S có bán kính đáy bằng 2a√3 và chiều cao bằng 2a. Mặt phẳng qua đỉnh S cắt hình nón theo thiết diện là tam giác vuông. Tính khoảng cách từ O đến mặt phẳng thiết diện.', want: [sqrt(2)] },
    { id: 'R34', text: 'Một hình trụ có bán kính đáy r = 5cm và có khoảng cách giữa hai đáy bằng 7cm. a) Tính diện tích xung quanh của hình trụ và thể tích của khối trụ. b) Cắt khối trụ bởi một mặt phẳng song song với trục và cách trục 3cm. Hãy tính diện tích của thiết diện được tạo nên.', want: [70 * PI, 175 * PI, 56] },
    { id: 'R35', text: 'Cho hình trụ có bán kính đáy bằng 4, chiều cao bằng 6. Cắt hình trụ bởi mặt phẳng song song với trục, thiết diện là hình chữ nhật ABCD có chu vi bằng 20. Tính diện tích thiết diện.', want: [24] },
    { id: 'R36', text: "Cho hình trụ có hai đáy là hai hình tròn (O;R) và (O';R), chiều cao bằng bán kính đáy. Trên đường tròn đáy tâm O lấy điểm A, trên đường tròn đáy tâm O' lấy điểm B sao cho AB = 2a. Biết R = a. Tính thể tích khối tứ diện OO'AB.", want: [sqrt(3) / 12] },
    { id: 'R37', text: 'Cho hình trụ có bán kính đáy bằng a. Một hình vuông ABCD có hai cạnh AB và CD lần lượt là hai dây cung của hai đường tròn đáy, BC không phải là đường sinh. Biết chiều cao hình trụ bằng a. Tính diện tích hình vuông ABCD.', want: [5 / 2] },
    { id: 'R38', text: 'Cho hình nón (N) có bán kính đáy r = 3 và đường sinh l = 5. Mặt phẳng (P) qua đỉnh của (N) và cách tâm đáy một khoảng bằng 2. Tính diện tích thiết diện của (N) cắt bởi (P).', want: [(8 * sqrt(11)) / 3] },
    { id: 'R39', text: 'Cho mặt cầu (S) có tâm I và bán kính R = 13. Mặt phẳng (P) cắt (S) theo giao tuyến là đường tròn có bán kính r = 5. Tính khoảng cách từ I đến (P).', want: [12] },
    { id: 'R40', text: 'Một mặt cầu có bán kính bằng 10. Một mặt phẳng cách tâm mặt cầu 6 cắt mặt cầu theo một đường tròn. Tính bán kính đường tròn đó và diện tích hình tròn đó.', want: [8, 64 * PI] },
    { id: 'R41', text: 'Quay tam giác ABC vuông tại A có AB = 6, AC = 8 quanh cạnh AC ta được hình nón. Tính thể tích khối nón và diện tích toàn phần của hình nón.', want: [96 * PI, 96 * PI] },
    { id: 'R42', text: 'Cho hình vuông ABCD cạnh a. Quay hình vuông quanh cạnh AD ta được hình trụ. Tính diện tích xung quanh.', want: [2 * PI] },
    { id: 'R43', text: 'Cho hình nón có thiết diện qua trục là tam giác đều cạnh 2a. Tính diện tích xung quanh, thể tích và góc ở đỉnh.', want: [2 * PI, (sqrt(3) * PI) / 3, 60] }
];
