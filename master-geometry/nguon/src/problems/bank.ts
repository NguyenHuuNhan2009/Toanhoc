// Ngân hàng bài hình học không gian mức Vận dụng (VD) và Vận dụng cao (VDC), theo các mô hình hay gặp trong đề thi THPT.
// Mỗi bài: đề bài, giả thiết, câu hỏi (= phép đo có lời giải từng bước do lõi tính), và "mấu chốt" (ý chính của lời giải).
// Đáp số của mọi câu được kiểm thử trong tests/bank.test.ts so với giá trị tính tay.

import type { GeoDoc } from '../geometry-core/types';
import { BASE } from '../solids/bases';
import { Kit } from './kit';

export type Level = 'VD' | 'VDC';
export type Topic = 'volume' | 'distance' | 'angle' | 'sphere' | 'section';

export const TOPICS: { key: Topic; label: string }[] = [
    { key: 'distance', label: 'Khoảng cách' },
    { key: 'angle', label: 'Góc' },
    { key: 'volume', label: 'Thể tích' },
    { key: 'sphere', label: 'Mặt cầu' },
    { key: 'section', label: 'Thiết diện & tỉ số' }
];

export interface BankItem {
    id: string;
    title: string;
    level: Level;
    topics: Topic[];
    /** đề bài (chữ thường, ký hiệu Unicode) */
    statement: string;
    /** ý chính của lời giải ($…$ là LaTeX) */
    hint: string;
    build: (k: Kit) => void;
    /** góc nhìn đẹp cho hình xem trước */
    yaw?: number;
    pitch?: number;
}

const r2 = Math.SQRT2,
    r3 = Math.sqrt(3),
    r6 = Math.sqrt(6);

export const BANK: BankItem[] = [
    {
        id: 'mat-ben-vuong-day',
        title: 'Chóp có mặt bên đều vuông góc với đáy',
        level: 'VD',
        topics: ['volume', 'distance', 'angle'],
        statement:
            'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, tam giác SAB đều và nằm trong mặt phẳng vuông góc với đáy. Tính thể tích khối chóp S.ABCD, khoảng cách từ A đến mặt phẳng (SCD) và góc giữa hai mặt phẳng (SCD), (ABCD).',
        hint: 'Gọi $H$ là trung điểm $AB$: $(SAB) \\perp (ABCD)$ theo giao tuyến $AB$ và $SH \\perp AB$ nên $SH \\perp (ABCD)$, $SH = \\frac{a\\sqrt3}{2}$. Vì $AB \\parallel (SCD)$ nên $d(A,(SCD)) = d(H,(SCD))$: kẻ $HK \\perp CD$ ($K$ là trung điểm $CD$), $HI \\perp SK$ thì $HI = \\frac{SH\\cdot HK}{\\sqrt{SH^2+HK^2}}$. Góc giữa $(SCD)$ và đáy là $\\widehat{SKH}$.',
        build: (k) => {
            k.template('pyramid', { base: BASE.SQUARE, a: 1, foot: 2, h: r3 / 2 });
            k.given('Tam giác SAB đều cạnh a, (SAB) ⊥ (ABCD)');
            k.given('H là trung điểm AB ⇒ SH ⊥ (ABCD), SH = a√3/2', true);
            k.ask('volume', [k.solid!], 'Thể tích khối chóp S.ABCD');
            k.ask('distance', [k.P('A'), k.plane('SCD')], 'Khoảng cách từ A đến (SCD)');
            k.ask('angle', [k.plane('SCD'), k.plane('base')], 'Góc giữa (SCD) và (ABCD)');
        }
    },
    {
        id: 'cau-mat-ben-deu',
        title: 'Mặt cầu ngoại tiếp chóp có mặt bên vuông góc đáy',
        level: 'VDC',
        topics: ['sphere', 'angle'],
        statement:
            'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, tam giác SAB đều và nằm trong mặt phẳng vuông góc với đáy. Tính bán kính mặt cầu ngoại tiếp hình chóp S.ABCD và góc giữa đường thẳng SC với mặt phẳng (ABCD).',
        hint: 'Tâm $I$ nằm trên trục của đáy (đường qua tâm $O$ của hình vuông, vuông góc đáy) và trên trục của tam giác $SAB$ (đường qua trọng tâm $G$ của $SAB$, vuông góc $(SAB)$). Công thức nhanh cho hai mặt vuông góc có giao tuyến $AB$: $R^2 = R_1^2 + R_2^2 - \\frac{AB^2}{4} = \\frac{a^2}{2} + \\frac{a^2}{3} - \\frac{a^2}{4} = \\frac{7a^2}{12}$.',
        build: (k) => {
            k.template('pyramid', { base: BASE.SQUARE, a: 1, foot: 2, h: r3 / 2 });
            k.given('Tam giác SAB đều cạnh a, (SAB) ⊥ (ABCD)');
            k.given('H là trung điểm AB ⇒ SH ⊥ (ABCD)', true);
            k.ask('radius', [k.solid!], 'Bán kính mặt cầu ngoại tiếp hình chóp', { which: 'circum' });
            k.ask('angle', [k.line('SC'), k.plane('base')], 'Góc giữa SC và (ABCD)');
        }
    },
    {
        id: 'goc-canh-ben-day',
        title: 'Cho góc giữa cạnh bên và đáy',
        level: 'VD',
        topics: ['volume', 'distance'],
        statement:
            'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA vuông góc với đáy, góc giữa SC và mặt phẳng (ABCD) bằng 60°. Tính thể tích khối chóp, khoảng cách từ B đến (SCD) và khoảng cách giữa hai đường thẳng BD, SC.',
        hint: 'Hình chiếu của $SC$ lên đáy là $AC$ nên $\\widehat{SCA} = 60^\\circ$, $SA = AC\\tan60^\\circ = a\\sqrt6$. $AB \\parallel (SCD)$ nên $d(B,(SCD)) = d(A,(SCD)) = \\frac{SA\\cdot AD}{SD}$. Với $BD$ và $SC$: $BD \\perp (SAC)$; gọi $O = AC \\cap BD$, kẻ $OK \\perp SC$ thì $OK$ là đoạn vuông góc chung, $OK = OC\\sin\\widehat{SCA}$.',
        build: (k) => {
            k.template('pyramid', { base: BASE.SQUARE, a: 1, foot: 1, h: r6 });
            k.given('SA ⊥ (ABCD), góc giữa SC và (ABCD) bằng 60°');
            k.given('AC = a√2 ⇒ SA = AC·tan 60° = a√6', true);
            k.ask('volume', [k.solid!], 'Thể tích khối chóp S.ABCD');
            k.ask('distance', [k.P('B'), k.plane('SCD')], 'Khoảng cách từ B đến (SCD)');
            k.ask('distance', [k.line('BD'), k.line('SC')], 'Khoảng cách giữa BD và SC');
        }
    },
    {
        id: 'goc-hai-mat-ben',
        title: 'Góc giữa hai mặt bên, hai đường chéo nhau',
        level: 'VDC',
        topics: ['angle', 'distance'],
        statement:
            'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA vuông góc với đáy và SA = a. Tính góc giữa hai mặt phẳng (SBC) và (SCD), khoảng cách và góc giữa hai đường thẳng SB, AC.',
        hint: 'Kẻ $BK \\perp SC$; do đối xứng qua $(SAC)$ nên $DK \\perp SC$, góc giữa hai mặt phẳng là góc giữa $BK$ và $DK$. $BK = DK = \\frac{SB\\cdot BC}{SC} = \\frac{a\\sqrt6}{3}$, $BD = a\\sqrt2$ ⇒ $\\cos\\widehat{BKD} = -\\frac12$, $\\widehat{BKD} = 120^\\circ$ nên góc cần tìm là $60^\\circ$. Với $SB, AC$: dựng hình bình hành $ACBE$ thì $AC \\parallel (SBE)$, $d(SB,AC) = d(A,(SBE))$.',
        build: (k) => {
            k.template('pyramid', { base: BASE.SQUARE, a: 1, foot: 1, h: 1 });
            k.given('SA ⊥ (ABCD), SA = a');
            k.ask('angle', [k.plane('SBC'), k.plane('SCD')], 'Góc giữa (SBC) và (SCD)');
            k.ask('distance', [k.line('SB'), k.line('AC')], 'Khoảng cách giữa SB và AC');
            k.ask('angle', [k.line('SB'), k.line('AC')], 'Góc giữa SB và AC');
        }
    },
    {
        id: 'tu-dien-vuong',
        title: 'Tứ diện vuông: khoảng cách từ đỉnh góc vuông',
        level: 'VD',
        topics: ['distance', 'volume', 'angle'],
        statement:
            'Cho tứ diện OABC có OA, OB, OC đôi một vuông góc, OA = a, OB = 2a, OC = 3a. Tính khoảng cách từ O đến mặt phẳng (ABC), thể tích khối tứ diện và góc giữa hai mặt phẳng (ABC), (OAB).',
        hint: 'Với tứ diện vuông tại $O$: $\\frac{1}{d^2} = \\frac{1}{OA^2} + \\frac{1}{OB^2} + \\frac{1}{OC^2} = 1 + \\frac14 + \\frac19 = \\frac{49}{36}$ ⇒ $d = \\frac{6a}{7}$. Thể tích $V = \\frac16 OA\\cdot OB\\cdot OC$. Góc giữa $(ABC)$ và $(OAB)$: $\\cos\\varphi = \\frac{S_{OAB}}{S_{ABC}}$ (diện tích hình chiếu).',
        build: (k) => {
            k.template('tetra-trirect', { a: 1, b: 2, c: 3, lbl: 0 });
            k.given('OA, OB, OC đôi một vuông góc; OA = a, OB = 2a, OC = 3a');
            k.ask('distance', [k.P('O'), k.plane('ABC')], 'Khoảng cách từ O đến (ABC)');
            k.ask('volume', [k.solid!], 'Thể tích khối tứ diện OABC');
            k.ask('angle', [k.plane('ABC'), k.plane('OAB')], 'Góc giữa (ABC) và (OAB)');
        },
        yaw: -30
    },
    {
        id: 'lang-tru-dung-goc-mat',
        title: 'Lăng trụ đứng biết góc giữa hai mặt phẳng',
        level: 'VD',
        topics: ['volume', 'distance', 'angle'],
        statement:
            "Cho lăng trụ đứng ABC.A'B'C' có đáy là tam giác đều cạnh a, góc giữa mặt phẳng (A'BC) và mặt đáy (ABC) bằng 60°. Tính thể tích khối lăng trụ và khoảng cách từ A đến mặt phẳng (A'BC).",
        hint: "Gọi $M$ là trung điểm $BC$: $BC \\perp AM$, $BC \\perp AA'$ ⇒ $BC \\perp A'M$, góc giữa hai mặt phẳng là $\\widehat{A'MA} = 60^\\circ$. $AA' = AM\\tan60^\\circ = \\frac{3a}{2}$. Kẻ $AH \\perp A'M$ thì $AH \\perp (A'BC)$, $AH = AM\\sin60^\\circ = \\frac{3a}{4}$.",
        build: (k) => {
            k.template('prism', { base: BASE.TRI_EQUI, a: 1, lat: 0, h: 1.5 });
            k.given("Góc giữa (A'BC) và (ABC) bằng 60°");
            k.given("M là trung điểm BC ⇒ góc A'MA = 60°, AA' = AM·tan 60° = 3a/2", true);
            k.ask('volume', [k.solid!], "Thể tích khối lăng trụ ABC.A'B'C'");
            k.ask('distance', [k.P('A'), k.plane("A'BC")], "Khoảng cách từ A đến (A'BC)");
            k.ask('angle', [k.plane("A'BC"), k.plane('base')], "Góc giữa (A'BC) và (ABC)");
        }
    },
    {
        id: 'lang-tru-xien-nguoc',
        title: 'Lăng trụ xiên: biết khoảng cách, tìm thể tích',
        level: 'VDC',
        topics: ['volume', 'distance', 'angle'],
        statement:
            "Cho lăng trụ ABC.A'B'C' có đáy là tam giác đều cạnh a, hình chiếu vuông góc của A' lên mặt phẳng (ABC) trùng với trọng tâm G của tam giác ABC. Biết khoảng cách giữa hai đường thẳng AA' và BC bằng a√3/4. Tính thể tích khối lăng trụ.",
        hint: "Gọi $M$ là trung điểm $BC$: $BC \\perp AM$, $BC \\perp A'G$ ⇒ $BC \\perp (AA'M)$. Kẻ $MH \\perp AA'$ thì $MH$ là đoạn vuông góc chung, $MH = \\frac{a\\sqrt3}{4}$. Trong tam giác $AMH$: $\\sin\\widehat{A'AM} = \\frac{MH}{AM} = \\frac12$ ⇒ $\\widehat{A'AG} = 30^\\circ$, $A'G = AG\\tan30^\\circ = \\frac{a}{3}$, $V = S_{ABC}\\cdot A'G = \\frac{a^3\\sqrt3}{12}$.",
        build: (k) => {
            k.template('prism', { base: BASE.TRI_EQUI, a: 1, lat: 2, h: 1 / 3 });
            k.given("A' chiếu vuông góc xuống trọng tâm G của tam giác ABC");
            k.given("d(AA', BC) = a√3/4");
            k.given("Góc giữa AA' và (ABC) bằng 30° ⇒ A'G = AG·tan 30° = a/3", true);
            k.ask('volume', [k.solid!], "Thể tích khối lăng trụ ABC.A'B'C'");
            k.ask('distance', [k.line("AA'"), k.line('BC')], "Kiểm tra: khoảng cách giữa AA' và BC");
            k.ask('angle', [k.line("AA'"), k.plane('base')], "Góc giữa AA' và (ABC)");
        }
    },
    {
        id: 'lang-tru-xien-trung-diem',
        title: 'Lăng trụ xiên chiếu xuống trung điểm cạnh',
        level: 'VD',
        topics: ['volume', 'distance'],
        statement:
            "Cho lăng trụ ABC.A'B'C' có đáy là tam giác đều cạnh a, hình chiếu vuông góc của A' lên (ABC) là trung điểm H của BC, góc giữa AA' và mặt phẳng (ABC) bằng 45°. Tính thể tích khối lăng trụ và khoảng cách giữa hai đường thẳng AA', BC.",
        hint: "Góc giữa $AA'$ và đáy là $\\widehat{A'AH} = 45^\\circ$ nên $A'H = AH = \\frac{a\\sqrt3}{2}$. $BC \\perp (AA'H)$; kẻ $HK \\perp AA'$ thì $HK$ là đoạn vuông góc chung, $HK = AH\\sin45^\\circ = \\frac{a\\sqrt6}{4}$.",
        build: (k) => {
            k.template('prism', { base: BASE.TRI_EQUI, a: 1, lat: 3, h: r3 / 2 });
            k.given("A' chiếu vuông góc xuống trung điểm H của BC; góc giữa AA' và (ABC) bằng 45°");
            k.given("A'H = AH·tan 45° = a√3/2", true);
            k.ask('volume', [k.solid!], "Thể tích khối lăng trụ ABC.A'B'C'");
            k.ask('distance', [k.line("AA'"), k.line('BC')], "Khoảng cách giữa AA' và BC");
            k.ask('angle', [k.line("AA'"), k.plane('base')], "Kiểm tra: góc giữa AA' và (ABC)");
        }
    },
    {
        id: 'lap-phuong-goc-khoang-cach',
        title: 'Hình lập phương: góc và khoảng cách',
        level: 'VD',
        topics: ['angle', 'distance'],
        statement:
            "Cho hình lập phương ABCD.A'B'C'D' cạnh a. Tính góc giữa A'C và mặt phẳng (ABCD), khoảng cách giữa hai đường thẳng BD và CD', góc giữa hai mặt phẳng (A'BD) và (ABCD).",
        hint: "Hình chiếu của $A'C$ lên đáy là $AC$: $\\tan\\varphi = \\frac{AA'}{AC} = \\frac{1}{\\sqrt2}$. $BD \\parallel B'D'$ nên $BD \\parallel (CB'D')$, $d(BD, CD') = d(B,(CB'D'))$; mà $A'C \\perp (CB'D')$ nên khoảng cách bằng $\\frac{a\\sqrt3}{3}$. Góc giữa $(A'BD)$ và đáy là $\\widehat{A'OA}$ với $O$ là tâm đáy: $\\tan = \\sqrt2$.",
        build: (k) => {
            k.template('cube', { a: 1 });
            k.ask('angle', [k.line("A'C"), k.plane('base')], "Góc giữa A'C và (ABCD)");
            k.ask('distance', [k.line('BD'), k.line("CD'")], "Khoảng cách giữa BD và CD'");
            k.ask('angle', [k.plane("A'BD"), k.plane('base')], "Góc giữa (A'BD) và (ABCD)");
        }
    },
    {
        id: 'lap-phuong-luc-giac',
        title: 'Thiết diện lục giác đều của hình lập phương',
        level: 'VDC',
        topics: ['section', 'distance'],
        statement:
            "Cho hình lập phương ABCD.A'B'C'D' cạnh a. Gọi M, N, P lần lượt là trung điểm của AB, BC, CC'. Xác định thiết diện của hình lập phương cắt bởi mặt phẳng (MNP), tính diện tích thiết diện và khoảng cách từ D đến (MNP).",
        hint: "$MN \\parallel AC$; kéo dài $MN$ cắt $DA, DC$ rồi nối với $P$ để tìm giao điểm trên các cạnh còn lại. Mặt phẳng $(MNP)$ đi qua trung điểm của 6 cạnh $AB, BC, CC', C'D', D'A', A'A$ nên thiết diện là lục giác đều cạnh $\\frac{a\\sqrt2}{2}$, diện tích $6\\cdot\\frac{\\sqrt3}{4}\\left(\\frac{a\\sqrt2}{2}\\right)^2 = \\frac{3\\sqrt3a^2}{4}$. Mặt phẳng này vuông góc với đường chéo $BD'$ và đi qua tâm hình lập phương.",
        build: (k) => {
            k.template('cube', { a: 1 });
            k.midpoint('M', 'AB');
            k.midpoint('N', 'BC');
            k.midpoint('P', "CC'");
            const pl = k.plane('MNP');
            const sec = k.section(pl);
            k.ask('area', [sec], 'Diện tích thiết diện của hình lập phương cắt bởi (MNP)');
            k.ask('distance', [k.P('D'), pl], 'Khoảng cách từ D đến (MNP)');
        },
        yaw: -50
    },
    {
        id: 'ti-so-the-tich',
        title: 'Tỉ số thể tích: mặt phẳng qua AM song song BD',
        level: 'VDC',
        topics: ['section', 'volume'],
        statement:
            "Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA vuông góc với đáy và SA = a. Gọi M là trung điểm SC. Mặt phẳng (P) chứa AM và song song với BD cắt SB, SD lần lượt tại B', D'. Tính thể tích khối chóp S.AB'MD', thể tích khối chóp S.ABCD và diện tích tứ giác AB'MD'.",
        hint: "Gọi $O = AC \\cap BD$, $G = AM \\cap SO$: $G$ là trọng tâm tam giác $SAC$ nên $\\frac{SG}{SO} = \\frac23$. Đường qua $G$ song song $BD$ cắt $SB, SD$ tại $B', D'$ ⇒ $\\frac{SB'}{SB} = \\frac{SD'}{SD} = \\frac23$. $\\frac{V_{S.AB'M}}{V_{S.ABC}} = \\frac23\\cdot\\frac12 = \\frac13$, tương tự cho nửa còn lại ⇒ $\\frac{V_{S.AB'MD'}}{V_{S.ABCD}} = \\frac13$. $BD \\perp (SAC)$ nên $B'D' \\perp AM$: $S = \\frac12 AM\\cdot B'D'$.",
        build: (k) => {
            k.template('pyramid', { base: BASE.SQUARE, a: 1, foot: 1, h: 1 });
            k.given('SA ⊥ (ABCD), SA = a; M là trung điểm SC; (P) ⊃ AM, (P) ∥ BD');
            k.midpoint('M', 'SC');
            const bd = k.line('BD', { dashed: true });
            k.intersect('O', k.line('AC', { dashed: true }), bd);
            k.intersect('G', k.line('AM'), k.line('SO', { dashed: true }));
            const d = k.parallel('G', bd);
            k.intersect("B'", d, k.line('SB'));
            k.intersect("D'", d, k.line('SD'));
            k.line("B'D'");
            k.line("AB'");
            k.line("MB'");
            k.line("AD'");
            k.line("MD'");
            const v = k.hull("S.AB'MD'");
            k.ask('volume', [v], "Thể tích khối chóp S.AB'MD'");
            k.ask('volume', [k.solid!], 'Thể tích khối chóp S.ABCD');
            k.ask('area', [k.section(k.plane("AMB'"))], "Diện tích tứ giác AB'MD'");
        }
    },
    {
        id: 'cau-tam-giac-vuong',
        title: 'Mặt cầu ngoại tiếp: hai góc vuông cùng nhìn SC',
        level: 'VD',
        topics: ['sphere', 'distance', 'volume'],
        statement:
            'Cho hình chóp S.ABC có SA vuông góc với (ABC), tam giác ABC vuông tại B, AB = a, BC = a√3, SA = 2a. Tính bán kính mặt cầu ngoại tiếp hình chóp, khoảng cách từ A đến (SBC) và thể tích khối chóp.',
        hint: '$BC \\perp AB$, $BC \\perp SA$ ⇒ $BC \\perp SB$: hai điểm $A, B$ cùng nhìn $SC$ dưới góc vuông nên tâm mặt cầu là trung điểm $SC$, $R = \\frac{SC}{2} = \\frac{\\sqrt{SA^2+AB^2+BC^2}}{2} = a\\sqrt2$. Kẻ $AK \\perp SB$ thì $AK \\perp (SBC)$, $AK = \\frac{SA\\cdot AB}{SB}$.',
        build: (k) => {
            k.template('pyramid', { base: BASE.TRI_RIGHT_B, a: 1, b: r3, foot: 1, h: 2 });
            k.given('SA ⊥ (ABC), SA = 2a; tam giác ABC vuông tại B, AB = a, BC = a√3');
            k.ask('radius', [k.solid!], 'Bán kính mặt cầu ngoại tiếp hình chóp S.ABC', { which: 'circum' });
            k.ask('distance', [k.P('A'), k.plane('SBC')], 'Khoảng cách từ A đến (SBC)');
            k.ask('volume', [k.solid!], 'Thể tích khối chóp S.ABC');
        }
    },
    {
        id: 'canh-ben-bang-nhau',
        title: 'Chóp có các cạnh bên bằng nhau',
        level: 'VD',
        topics: ['volume', 'angle', 'distance'],
        statement:
            'Cho hình chóp S.ABC có đáy là tam giác vuông tại B, AB = a, BC = a√3 và SA = SB = SC = 2a. Tính thể tích khối chóp, góc giữa SA và mặt phẳng (ABC), khoảng cách từ B đến mặt phẳng (SAC).',
        hint: 'Các cạnh bên bằng nhau ⇒ chân đường cao $O$ là tâm đường tròn ngoại tiếp đáy, với tam giác vuông tại $B$ thì $O$ là trung điểm cạnh huyền $AC$. $AC = 2a$, $SO = \\sqrt{SA^2 - OA^2} = a\\sqrt3$. $(SAC) \\perp (ABC)$ nên $d(B,(SAC))$ bằng đường cao $BH$ của tam giác $ABC$: $BH = \\frac{AB\\cdot BC}{AC}$.',
        build: (k) => {
            k.template('pyramid', { base: BASE.TRI_RIGHT_B, a: 1, b: r3, foot: 0, tc: 1, h: r3 });
            k.given('Tam giác ABC vuông tại B, AB = a, BC = a√3; SA = SB = SC = 2a');
            k.given('Chân đường cao O là trung điểm AC, SO = √(SA² − OA²) = a√3', true);
            k.ask('volume', [k.solid!], 'Thể tích khối chóp S.ABC');
            k.ask('angle', [k.line('SA'), k.plane('base')], 'Góc giữa SA và (ABC)');
            k.ask('distance', [k.P('B'), k.plane('SAC')], 'Khoảng cách từ B đến (SAC)');
        }
    },
    {
        id: 'tu-dien-deu',
        title: 'Tứ diện đều: đoạn vuông góc chung và mặt cầu',
        level: 'VD',
        topics: ['distance', 'angle', 'volume', 'sphere'],
        statement:
            'Cho tứ diện đều ABCD cạnh a. Tính khoảng cách và góc giữa hai đường thẳng AB, CD; thể tích khối tứ diện và bán kính mặt cầu ngoại tiếp.',
        hint: 'Gọi $M, N$ là trung điểm $AB, CD$: hai tam giác $ACD$, $BCD$ đều nên $AN = BN$, tam giác $ABN$ cân ⇒ $MN \\perp AB$; tương tự $MN \\perp CD$. $MN = \\sqrt{AN^2 - AM^2} = \\frac{a\\sqrt2}{2}$. $CD \\perp (ABN)$ nên $AB \\perp CD$. $V = \\frac{a^3\\sqrt2}{12}$, $R = \\frac{a\\sqrt6}{4}$.',
        build: (k) => {
            k.template('tetra-regular', { a: 1 });
            k.ask('distance', [k.line('AB'), k.line('CD')], 'Khoảng cách giữa AB và CD');
            k.ask('angle', [k.line('AB'), k.line('CD')], 'Góc giữa AB và CD');
            k.ask('volume', [k.solid!], 'Thể tích khối tứ diện ABCD');
            k.ask('radius', [k.solid!], 'Bán kính mặt cầu ngoại tiếp tứ diện', { which: 'circum' });
        }
    },
    {
        id: 'chop-tu-giac-deu',
        title: 'Chóp tứ giác đều biết góc cạnh bên',
        level: 'VD',
        topics: ['volume', 'distance', 'sphere'],
        statement:
            'Cho hình chóp tứ giác đều S.ABCD có cạnh đáy bằng a, cạnh bên tạo với mặt đáy góc 60°. Gọi O là tâm của đáy. Tính thể tích khối chóp, khoảng cách từ O đến (SCD) và bán kính mặt cầu ngoại tiếp hình chóp.',
        hint: '$SO \\perp (ABCD)$, góc giữa cạnh bên và đáy là $\\widehat{SAO} = 60^\\circ$ ⇒ $SO = OA\\tan60^\\circ = \\frac{a\\sqrt6}{2}$. Kẻ $OK \\perp CD$, $OI \\perp SK$: $OI = \\frac{SO\\cdot OK}{\\sqrt{SO^2+OK^2}}$. Mặt cầu ngoại tiếp chóp đều: $R = \\frac{SA^2}{2SO}$.',
        build: (k) => {
            k.template('pyramid', { base: BASE.SQUARE, a: 1, foot: 0, h: r6 / 2 });
            k.given('S.ABCD là hình chóp tứ giác đều, cạnh đáy a, cạnh bên tạo với đáy góc 60°');
            k.given('SO = OA·tan 60° = a√6/2', true);
            k.ask('volume', [k.solid!], 'Thể tích khối chóp S.ABCD');
            k.ask('distance', [k.P('O'), k.plane('SCD')], 'Khoảng cách từ O đến (SCD)');
            k.ask('radius', [k.solid!], 'Bán kính mặt cầu ngoại tiếp hình chóp', { which: 'circum' });
        }
    },
    {
        id: 'day-hinh-thang-vuong',
        title: 'Đáy hình thang vuông: đổi điểm tính khoảng cách',
        level: 'VDC',
        topics: ['angle', 'distance', 'volume'],
        statement:
            'Cho hình chóp S.ABCD có đáy là hình thang vuông tại A và D, AB = 2a, AD = DC = a, SA vuông góc với đáy và SA = a. Tính góc giữa hai mặt phẳng (SBC) và (ABCD), khoảng cách từ A và từ D đến mặt phẳng (SBC), thể tích khối chóp.',
        hint: '$AC = a\\sqrt2$, $BC = a\\sqrt2$, $AB = 2a$ ⇒ $AC \\perp BC$, nên $BC \\perp (SAC)$ và góc giữa $(SBC)$ với đáy là $\\widehat{SCA}$. Kẻ $AK \\perp SC$ thì $d(A,(SBC)) = AK$. Đường $AD$ cắt $BC$ tại $E$ với $ED = \\frac12 EA$ ⇒ $d(D,(SBC)) = \\frac12 d(A,(SBC))$.',
        build: (k) => {
            k.template('pyramid', { base: BASE.TRAP_RIGHT, a: 2, b: 1, bh: 1, foot: 1, h: 1 });
            k.given('Đáy là hình thang vuông tại A và D, AB = 2a, AD = DC = a; SA ⊥ (ABCD), SA = a');
            k.ask('angle', [k.plane('SBC'), k.plane('base')], 'Góc giữa (SBC) và (ABCD)');
            k.ask('distance', [k.P('A'), k.plane('SBC')], 'Khoảng cách từ A đến (SBC)');
            k.ask('distance', [k.P('D'), k.plane('SBC')], 'Khoảng cách từ D đến (SBC)');
            k.ask('volume', [k.solid!], 'Thể tích khối chóp S.ABCD');
        },
        yaw: -25
    },
    {
        id: 'lang-tru-deu-hai-duong-cheo',
        title: 'Lăng trụ đều: góc và khoảng cách hai đường chéo mặt bên',
        level: 'VDC',
        topics: ['angle', 'distance', 'sphere'],
        statement:
            "Cho lăng trụ tam giác đều ABC.A'B'C' có AB = a, AA' = a√2. Tính góc và khoảng cách giữa hai đường thẳng AB' và BC'; bán kính mặt cầu ngoại tiếp lăng trụ.",
        hint: "Đặt $\\vec{AB'} = \\vec{AB} + \\vec{AA'}$, $\\vec{BC'} = \\vec{BC} + \\vec{BB'}$: $\\vec{AB'}\\cdot\\vec{BC'} = \\vec{AB}\\cdot\\vec{BC} + AA'^2 = -\\frac{a^2}{2} + 2a^2 = \\frac{3a^2}{2}$, $AB' = BC' = a\\sqrt3$ ⇒ $\\cos\\varphi = \\frac12$. Khoảng cách: dựng hình bình hành hoặc dùng tọa độ, $d = \\frac{|[\\vec u,\\vec v]\\cdot\\vec{AB}|}{|[\\vec u,\\vec v]|}$. Mặt cầu: $R^2 = r_{đáy}^2 + \\left(\\frac{AA'}{2}\\right)^2$.",
        build: (k) => {
            k.template('prism', { base: BASE.TRI_EQUI, a: 1, lat: 0, h: r2 });
            k.given("ABC.A'B'C' là lăng trụ tam giác đều, AB = a, AA' = a√2");
            k.ask('angle', [k.line("AB'"), k.line("BC'")], "Góc giữa AB' và BC'");
            k.ask('distance', [k.line("AB'"), k.line("BC'")], "Khoảng cách giữa AB' và BC'");
            k.ask('radius', [k.solid!], 'Bán kính mặt cầu ngoại tiếp lăng trụ', { which: 'circum' });
        }
    }
];

/** dựng tài liệu hình học của một bài, kèm thông tin bài tập (đáp số ẩn ở chế độ Thử sức) */
export function buildBankDoc(item: BankItem, practice = true): GeoDoc {
    const k = new Kit(item.title, item.statement);
    item.build(k);
    const doc = k.done();
    doc.exercise = { id: item.id, level: item.level, topics: item.topics, hint: item.hint, questions: [...k.measures], hidden: practice ? [...k.measures] : [], solved: [], tries: {} };
    return doc;
}

export const bankById = (id: string) => BANK.find((b) => b.id === id);
