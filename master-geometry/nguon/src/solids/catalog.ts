// Thư viện hình: mỗi thẻ là một mẫu có tham số (template) với bộ tham số đặt sẵn.
// Thẻ không chứa tọa độ vẽ tay: hình xem trước được dựng từ cùng Geometry Engine.

import { BASE } from './bases';

export type CatalogCategory = 'tetra' | 'pyramid' | 'prism' | 'box' | 'poly' | 'round' | 'coord';

export const CATEGORIES: { key: CatalogCategory | 'all'; label: string }[] = [
    { key: 'all', label: 'Tất cả' },
    { key: 'tetra', label: 'Tứ diện' },
    { key: 'pyramid', label: 'Hình chóp' },
    { key: 'prism', label: 'Lăng trụ' },
    { key: 'box', label: 'Hình hộp' },
    { key: 'poly', label: 'Đa diện đều & ghép' },
    { key: 'round', label: 'Tròn xoay' },
    { key: 'coord', label: 'Tọa độ Oxyz' }
];

export interface CatalogEntry {
    id: string;
    template: string;
    params: Record<string, number>;
    title: string;
    subtitle: string;
    category: CatalogCategory;
    tags: string[];
    /** màu tô của hình xem trước */
    tint?: 'blue' | 'pink' | 'mint' | 'violet' | 'amber' | 'none';
    /** góc nhìn xem trước (độ) */
    yaw?: number;
    pitch?: number;
    /** hiện lưới Oxy trong hình xem trước */
    grid?: boolean;
    axes?: boolean;
    /** ví dụ đề bài (dạng tự nhiên) có thể đưa vào trợ lý nhập đề */
    example?: string;
    /** thứ tự nổi bật trên trang đầu */
    featured?: boolean;
}

export const CATALOG: CatalogEntry[] = [
    // ---------------------------------------------------------------- tứ diện
    {
        id: 'tetra-regular',
        template: 'tetra-regular',
        params: { a: 4 },
        title: 'Tứ diện đều',
        subtitle: '4 đỉnh · 6 cạnh · 4 mặt',
        category: 'tetra',
        tags: ['tứ diện', 'đều', 'abcd'],
        tint: 'none',
        featured: true,
        example: 'Cho tứ diện đều ABCD cạnh a. Tính thể tích khối tứ diện và khoảng cách từ A đến mặt phẳng (BCD).'
    },
    {
        id: 'tetra-trirect',
        template: 'tetra-trirect',
        params: { a: 4, b: 3, c: 4.5, lbl: 0 },
        title: 'Tứ diện vuông',
        subtitle: 'O.ABC · OA, OB, OC đôi một vuông góc',
        category: 'tetra',
        tags: ['tứ diện', 'vuông', 'oabc', 'tam diện vuông'],
        tint: 'mint',
        example: 'Cho tứ diện OABC có OA, OB, OC đôi một vuông góc, OA = a, OB = 2a, OC = 3a. Tính khoảng cách từ O đến mặt phẳng (ABC).'
    },
    {
        id: 'tetra-coords',
        template: 'tetra-coords',
        params: {},
        title: 'Tứ diện bất kỳ',
        subtitle: 'Cho bởi tọa độ 4 đỉnh',
        category: 'tetra',
        tags: ['tứ diện', 'tọa độ', 'bất kỳ'],
        tint: 'violet'
    },
    {
        id: 'tetra-edges',
        template: 'tetra-edges',
        params: {},
        title: 'Tứ diện theo 6 cạnh',
        subtitle: 'Kiểm tra tồn tại (Cayley–Menger)',
        category: 'tetra',
        tags: ['tứ diện', 'sáu cạnh', 'gần đều'],
        tint: 'none'
    },
    // ---------------------------------------------------------------- hình chóp
    {
        id: 'pyr-tri',
        template: 'pyramid',
        params: { base: BASE.TRI_EQUI, a: 4, foot: 0, h: 4.5 },
        title: 'Hình chóp tam giác',
        subtitle: 'S.ABC',
        category: 'pyramid',
        tags: ['hình chóp', 'tam giác', 'đều', 's.abc'],
        tint: 'none',
        featured: true,
        example: 'Cho hình chóp tam giác đều S.ABC có cạnh đáy bằng a, cạnh bên bằng 2a. Tính thể tích khối chóp.'
    },
    {
        id: 'pyr-sq',
        template: 'pyramid',
        params: { base: BASE.SQUARE, a: 4, foot: 0, h: 4.5 },
        title: 'Hình chóp tứ giác',
        subtitle: 'S.ABCD',
        category: 'pyramid',
        tags: ['hình chóp', 'tứ giác', 'đều', 's.abcd', 'vuông'],
        tint: 'blue',
        featured: true,
        example: 'Cho hình chóp tứ giác đều S.ABCD có cạnh đáy bằng a, góc giữa mặt bên và mặt đáy bằng 60°. Tính thể tích khối chóp.'
    },
    {
        id: 'pyr-sa-sq',
        template: 'pyramid',
        params: { base: BASE.SQUARE, a: 4, foot: 1, h: 4.5 },
        title: 'Chóp có SA ⟂ đáy',
        subtitle: 'S.ABCD · đáy hình vuông',
        category: 'pyramid',
        tags: ['hình chóp', 'sa vuông góc', 'vuông'],
        tint: 'none',
        example: 'Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh a, SA vuông góc với mặt phẳng đáy và SA = a√2. Tính góc giữa SC và mặt phẳng (ABCD).'
    },
    {
        id: 'pyr-sa-tri',
        template: 'pyramid',
        params: { base: BASE.TRI_RIGHT_B, a: 3, b: 4, foot: 1, h: 4 },
        title: 'Chóp tam giác, SA ⟂ đáy',
        subtitle: 'S.ABC · vuông tại B',
        category: 'pyramid',
        tags: ['hình chóp', 'sa vuông góc', 'tam giác vuông'],
        tint: 'mint',
        example: 'Cho hình chóp S.ABC có đáy ABC là tam giác vuông tại B, AB = a, BC = a√3, SA vuông góc với đáy, SA = 2a. Tính khoảng cách từ A đến mặt phẳng (SBC).'
    },
    {
        id: 'pyr-rect',
        template: 'pyramid',
        params: { base: BASE.RECT, a: 5, b: 3, foot: 1, h: 4 },
        title: 'Chóp đáy chữ nhật',
        subtitle: 'S.ABCD · SA ⟂ (ABCD)',
        category: 'pyramid',
        tags: ['hình chóp', 'chữ nhật'],
        tint: 'none'
    },
    {
        id: 'pyr-face',
        template: 'pyramid',
        params: { base: BASE.SQUARE, a: 4, foot: 2, h: 3.5 },
        title: 'Chóp có mặt bên ⟂ đáy',
        subtitle: 'S.ABCD · (SAB) ⟂ (ABCD)',
        category: 'pyramid',
        tags: ['hình chóp', 'mặt bên vuông góc', 'trung điểm'],
        tint: 'violet',
        example: 'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, tam giác SAB đều và nằm trong mặt phẳng vuông góc với đáy. Tính thể tích khối chóp.'
    },
    {
        id: 'pyr-rhombus',
        template: 'pyramid',
        params: { base: BASE.RHOMBUS, a: 4, ang: 60, foot: 0, h: 4 },
        title: 'Chóp đáy hình thoi',
        subtitle: 'S.ABCD · SO ⟂ đáy',
        category: 'pyramid',
        tags: ['hình chóp', 'hình thoi'],
        tint: 'none'
    },
    {
        id: 'pyr-hex',
        template: 'pyramid',
        params: { base: BASE.REGULAR, n: 6, a: 2.5, foot: 0, h: 4.5 },
        title: 'Chóp lục giác đều',
        subtitle: 'S.ABCDEF',
        category: 'pyramid',
        tags: ['hình chóp', 'lục giác', 'đa giác đều'],
        tint: 'amber'
    },
    {
        id: 'frustum',
        template: 'frustum',
        params: { base: BASE.SQUARE, a: 4, k: 0.5, h: 3 },
        title: 'Hình chóp cụt',
        subtitle: 'ABCD.A\'B\'C\'D\' · tứ giác đều',
        category: 'pyramid',
        tags: ['chóp cụt', 'cụt'],
        tint: 'none'
    },
    // ---------------------------------------------------------------- lăng trụ
    {
        id: 'prism-tri',
        template: 'prism',
        params: { base: BASE.TRI_EQUI, a: 4, lat: 0, h: 4.5 },
        title: 'Lăng trụ đứng tam giác',
        subtitle: "ABC.A'B'C'",
        category: 'prism',
        tags: ['lăng trụ', 'đứng', 'tam giác'],
        tint: 'none',
        featured: true,
        example: "Cho lăng trụ đứng ABC.A'B'C' có đáy là tam giác đều cạnh a, AA' = 2a. Tính thể tích khối lăng trụ."
    },
    {
        id: 'prism-oblique',
        template: 'prism',
        params: { base: BASE.TRI_EQUI, a: 4, lat: 1, h: 4, tilt: 60, az: 20 },
        title: 'Lăng trụ xiên',
        subtitle: "ABC.A'B'C' · cạnh bên nghiêng 60°",
        category: 'prism',
        tags: ['lăng trụ', 'xiên', 'nghiêng'],
        tint: 'pink',
        grid: true,
        featured: true,
        example: "Cho lăng trụ ABC.A'B'C' có đáy là tam giác đều cạnh a, hình chiếu vuông góc của A' lên (ABC) là trọng tâm của tam giác ABC, AA' = 2a. Tính thể tích khối lăng trụ."
    },
    {
        id: 'prism-quad',
        template: 'prism',
        params: { base: BASE.SQUARE, a: 4, lat: 0, h: 5 },
        title: 'Lăng trụ tứ giác đều',
        subtitle: "ABCD.A'B'C'D'",
        category: 'prism',
        tags: ['lăng trụ', 'tứ giác đều'],
        tint: 'none'
    },
    {
        id: 'prism-centroid',
        template: 'prism',
        params: { base: BASE.TRI_EQUI, a: 4, lat: 2, h: 4 },
        title: "Lăng trụ có A' chiếu xuống tâm",
        subtitle: "ABC.A'B'C' · A'G ⟂ (ABC)",
        category: 'prism',
        tags: ['lăng trụ', 'xiên', 'trọng tâm', 'hình chiếu'],
        tint: 'violet'
    },
    {
        id: 'prism-hex',
        template: 'prism',
        params: { base: BASE.REGULAR, n: 6, a: 2.2, lat: 0, h: 4 },
        title: 'Lăng trụ lục giác đều',
        subtitle: 'Đáy lục giác đều',
        category: 'prism',
        tags: ['lăng trụ', 'lục giác'],
        tint: 'mint'
    },
    {
        id: 'prism-trunc',
        template: 'prism-trunc',
        params: { base: BASE.TRI_EQUI, a: 4, h1: 3, h2: 5, h3: 4 },
        title: 'Lăng trụ cụt',
        subtitle: 'Ba cạnh bên khác nhau',
        category: 'prism',
        tags: ['lăng trụ cụt', 'cụt'],
        tint: 'amber'
    },
    // ---------------------------------------------------------------- hộp
    {
        id: 'cuboid',
        template: 'cuboid',
        params: { a: 5, b: 3, c: 3.5 },
        title: 'Hình hộp chữ nhật',
        subtitle: "ABCD.A'B'C'D'",
        category: 'box',
        tags: ['hình hộp', 'chữ nhật'],
        tint: 'none',
        featured: true,
        example: "Cho hình hộp chữ nhật ABCD.A'B'C'D' có AB = a, AD = 2a, AA' = 3a. Tính độ dài đường chéo AC'."
    },
    {
        id: 'cube',
        template: 'cube',
        params: { a: 4 },
        title: 'Hình lập phương',
        subtitle: "ABCD.A'B'C'D' · 6 mặt vuông",
        category: 'box',
        tags: ['lập phương', 'hình hộp'],
        tint: 'blue',
        featured: true,
        example: "Cho hình lập phương ABCD.A'B'C'D' cạnh a. Tính khoảng cách giữa hai đường thẳng AC' và BD."
    },
    {
        id: 'box-vectors',
        template: 'box-vectors',
        params: {},
        title: 'Hình hộp từ 3 vectơ',
        subtitle: 'AB = u, AD = v, AA\' = w',
        category: 'box',
        tags: ['hình hộp', 'vectơ', 'xiên'],
        tint: 'violet'
    },
    // ---------------------------------------------------------------- đa diện đều & ghép
    {
        id: 'octahedron',
        template: 'octahedron',
        params: { a: 3 },
        title: 'Bát diện đều',
        subtitle: '6 đỉnh · 12 cạnh · 8 mặt',
        category: 'poly',
        tags: ['bát diện', 'đa diện đều', 'platon'],
        tint: 'mint'
    },
    {
        id: 'icosahedron',
        template: 'icosahedron',
        params: { a: 2.4 },
        title: 'Nhị thập diện đều',
        subtitle: '12 đỉnh · 30 cạnh · 20 mặt',
        category: 'poly',
        tags: ['nhị thập diện', 'đa diện đều', 'platon'],
        tint: 'blue'
    },
    {
        id: 'dodecahedron',
        template: 'dodecahedron',
        params: { a: 1.6 },
        title: 'Thập nhị diện đều',
        subtitle: '20 đỉnh · 30 cạnh · 12 mặt',
        category: 'poly',
        tags: ['thập nhị diện', 'đa diện đều', 'platon'],
        tint: 'violet'
    },
    {
        id: 'house',
        template: 'house',
        params: { a: 4, h: 2.5 },
        title: 'Khối ghép',
        subtitle: 'Lập phương + chóp tứ giác đều',
        category: 'poly',
        tags: ['khối ghép', 'ghép', 'lập phương', 'chóp'],
        tint: 'amber'
    },
    // ---------------------------------------------------------------- tròn xoay
    {
        id: 'cylinder',
        template: 'cylinder',
        params: { r: 2, h: 4.5 },
        title: 'Hình trụ',
        subtitle: 'Bán kính r · chiều cao h',
        category: 'round',
        tags: ['trụ', 'tròn xoay'],
        tint: 'blue',
        example: 'Cho hình trụ có bán kính đáy r = 3 và chiều cao h = 5. Tính thể tích khối trụ.'
    },
    {
        id: 'cone',
        template: 'cone',
        params: { r: 2.5, h: 4.5 },
        title: 'Hình nón',
        subtitle: 'Đỉnh S · đáy tâm O',
        category: 'round',
        tags: ['nón', 'tròn xoay'],
        tint: 'pink',
        example: 'Cho hình nón có bán kính đáy r = 3, chiều cao h = 4. Tính thể tích khối nón.'
    },
    {
        id: 'cone-frustum',
        template: 'cone-frustum',
        params: { R: 3, r: 1.6, h: 3.5 },
        title: 'Hình nón cụt',
        subtitle: 'Hai đáy R, r',
        category: 'round',
        tags: ['nón cụt', 'tròn xoay'],
        tint: 'none'
    },
    {
        id: 'sphere',
        template: 'sphere',
        params: { R: 3 },
        title: 'Mặt cầu',
        subtitle: 'Tâm O · bán kính R',
        category: 'round',
        tags: ['cầu', 'mặt cầu'],
        tint: 'blue',
        example: 'Cho mặt cầu bán kính R = 3. Tính diện tích mặt cầu và thể tích khối cầu.'
    },
    {
        id: 'hemisphere',
        template: 'hemisphere',
        params: { R: 3 },
        title: 'Bán cầu',
        subtitle: 'Nửa khối cầu',
        category: 'round',
        tags: ['bán cầu', 'cầu'],
        tint: 'mint'
    },
    {
        id: 'tube',
        template: 'tube',
        params: { R: 3, r: 2, h: 4 },
        title: 'Trụ rỗng',
        subtitle: 'Ống trụ R, r',
        category: 'round',
        tags: ['trụ rỗng', 'ống'],
        tint: 'violet'
    },
    // ---------------------------------------------------------------- tọa độ
    {
        id: 'coord-tetra',
        template: 'tetra-trirect',
        params: { a: 3, b: 4, c: 2.5, lbl: 0 },
        title: 'Tứ diện trên trục tọa độ',
        subtitle: 'A(a;0;0), B(0;b;0), C(0;0;c)',
        category: 'coord',
        tags: ['tọa độ', 'oxyz', 'mặt phẳng đoạn chắn'],
        tint: 'mint',
        axes: true,
        grid: true,
        example: 'Trong không gian Oxyz, cho A(3;0;0), B(0;4;0), C(0;0;2). Viết phương trình mặt phẳng (ABC) và tính khoảng cách từ O đến (ABC).'
    },
    {
        id: 'coord-box',
        template: 'range-box',
        params: { x0: 0, x1: 3, y0: 0, y1: 4, z0: 0, z1: 2 },
        title: 'Miền hộp a ≤ x ≤ b',
        subtitle: '0 ≤ x ≤ 3, 0 ≤ y ≤ 4, 0 ≤ z ≤ 2',
        category: 'coord',
        tags: ['tọa độ', 'oxyz', 'miền', 'bất phương trình'],
        tint: 'blue',
        axes: true,
        grid: true
    },
    {
        id: 'coord-sphere',
        template: 'sphere',
        params: { R: 2.5 },
        title: 'Mặt cầu tâm O',
        subtitle: 'x² + y² + z² = R²',
        category: 'coord',
        tags: ['tọa độ', 'mặt cầu', 'phương trình'],
        tint: 'violet',
        axes: true,
        grid: true
    }
];

export function searchCatalog(q: string, cat: CatalogCategory | 'all'): CatalogEntry[] {
    const norm = (s: string) =>
        s
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd');
    const words = norm(q).split(/\s+/).filter(Boolean);
    return CATALOG.filter((e) => {
        if (cat !== 'all' && e.category !== cat) return false;
        if (!words.length) return true;
        const hay = norm([e.title, e.subtitle, ...e.tags].join(' '));
        return words.every((w) => hay.includes(w));
    });
}
