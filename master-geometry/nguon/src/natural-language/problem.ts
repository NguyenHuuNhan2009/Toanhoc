// Kiểu dữ liệu của bộ đọc đề: dữ kiện đã đọc, điểm phụ, câu hỏi, và phương trình cho bộ giải tham số.

import type { AuxNames } from '../solids/templates';

export type FactStatus = 'used' | 'derived' | 'illustrative' | 'unsupported' | 'info';

export interface PFact {
    text: string;
    status: FactStatus;
    note?: string;
    /** giá trị của một tham số khối (suy ra hoặc minh họa): sửa tham số thì dòng này không còn đúng */
    param?: true;
}

export type PRef =
    | { type: 'point'; name: string }
    | { type: 'line'; a: string; b: string }
    | { type: 'plane'; pts: string[] }
    | { type: 'base' }
    | { type: 'solid'; name: string }
    /** mặt phẳng đặt tên trong đề: (P), (α); def: cách xác định, để tính giao điểm khi giải hệ */
    | { type: 'named'; name: string; def?: PPlaneDef };

export type PConstruction =
    | { kind: 'midpoint'; name: string; a: string; b: string }
    | { kind: 'centroid'; name: string; pts: string[] }
    | { kind: 'triCenter'; name: string; which: 'circum' | 'in' | 'ortho'; pts: [string, string, string] }
    | { kind: 'project'; name: string; p: string; target: PRef }
    | { kind: 'intersect'; name: string; l1: [string, string]; l2: [string, string] }
    | { kind: 'linePlane'; name: string; l: [string, string]; plane: PRef }
    /** điểm trên AB: AM = k·AB (k do bộ giải tìm nếu đề cho gián tiếp) */
    | { kind: 'ratio'; name: string; a: string; b: string; k: number; text: string; free?: boolean }
    | { kind: 'reflect'; name: string; p: string; across: PRef }
    /** tâm của đa giác hoặc của khối (trung bình cộng các đỉnh; tứ giác: giao hai đường chéo) */
    | { kind: 'center'; name: string; of: string }
    /** điểm trên đường tròn đáy của khối tròn xoay: quay p quanh trục một góc deg (độ; NaN: bộ giải tìm) */
    | { kind: 'turn'; name: string; p: string; deg: number }
    /** p + vectơ from→to: đỉnh thứ tư của hình bình hành, điểm tương ứng trên đáy kia của hình trụ */
    | { kind: 'shift'; name: string; p: string; from: string; to: string }
    /** mặt phẳng cắt mặt cầu: tâm đường tròn giao tuyến, cách tâm mặt cầu một khoảng d (NaN: bộ giải tìm) */
    | { kind: 'lift'; name: string; p: string; d: number }
    /** một điểm của đường tròn giao tuyến tâm h; mặt cầu tâm o đi qua a */
    | { kind: 'ring'; name: string; o: string; a: string; h: string; plane: string }
    | { kind: 'coords'; name: string; x: number; y: number; z: number };

/** mặt phẳng được đặt tên và cách xác định nó */
export type PPlaneDef =
    | { kind: 'points'; pts: string[] }
    | { kind: 'perpLine'; p: string; line: [string, string] }
    | { kind: 'parallel'; p: string; plane: PRef }
    | { kind: 'lineParallel'; line: [string, string]; par: [string, string] }
    | { kind: 'pointParallel'; p: string; l1: [string, string]; l2: [string, string] }
    | { kind: 'linePerp'; line: [string, string]; plane: PRef };

export type Trig = 'cos' | 'sin' | 'tan' | 'cot';

/** round: số chữ số thập phân mà đề yêu cầu làm tròn */
export type PQuestion = { at?: number; text: string; round?: number } & (
    | { kind: 'distance'; a: PRef; b: PRef }
    | { kind: 'angle'; a: PRef; b: PRef; fn?: Trig }
    | { kind: 'angle3'; pts: [string, string, string]; fn?: Trig }
    | { kind: 'dihedral'; edge: [string, string]; p: string; q: string; fn?: Trig }
    | { kind: 'volume'; of: PRef | null }
    /** tỉ số thể tích hai khối (null: khối chính) */
    | { kind: 'ratio'; a: PRef | null; b: PRef | null }
    | { kind: 'surface'; which?: 'lateral' | 'total' }
    | { kind: 'area'; pts: string[] }
    | { kind: 'length'; a: string; b: string }
    | { kind: 'height' }
    | { kind: 'section'; plane: PRef; what?: 'area' | 'shape' }
    | { kind: 'sphere'; which: 'circum' | 'in'; what: 'radius' | 'area' | 'volume'; of: PRef | null }
    | { kind: 'planeEq'; plane: PRef });

/** một đoạn của đề đã đọc: dữ kiện, điều được hỏi, hay phần chưa hiểu */
export interface PMark {
    at: number;
    end: number;
    kind: 'given' | 'ask' | 'left';
}

export interface ParsedProblem {
    raw: string;
    /** đề đã gỡ LaTeX và viết lại kí hiệu, kèm vị trí các đoạn đã đọc: để tô ngay trên đề */
    read?: { text: string; marks: PMark[] };
    template: string | null;
    params: Record<string, number>;
    /** tham số đọc từ đề, để biết người dùng đã chỉnh những gì */
    solved?: Record<string, number>;
    /** tên các đỉnh theo đề (cùng thứ tự với mẫu) */
    labels?: string[];
    /** tên chân đường cao, tâm đáy, tên khối theo đề */
    names?: AuxNames;
    title: string;
    /** ký hiệu độ dài (a) nếu đề dùng đơn vị chữ */
    unit: string;
    facts: PFact[];
    constructions: PConstruction[];
    questions: PQuestion[];
    planes: { name: string; eq: [number, number, number, number] }[];
    planeDefs: { name: string; def: PPlaneDef; text: string }[];
    warnings: string[];
    /** thiết diện của khối tròn xoay: đa giác cần vẽ (theo tên đỉnh), mặt phẳng cắt mặt cầu theo đường tròn */
    faces?: string[][];
    circles?: string[];
    /** độ chắc chắn nhận dạng khối */
    recognized: boolean;
    /** điều cần chứng minh, mệnh đề cần xét đúng sai: kiểm tra bằng tọa độ trên hình */
    proofs: PProof[];
    /** cùng đề nhưng đổi các giá trị minh họa: đáp số nào đổi theo thì phụ thuộc vào dữ kiện đề chưa cho */
    alt?: Pick<ParsedProblem, 'template' | 'params' | 'labels' | 'names' | 'constructions'>;
}

/** điều cần chứng minh, hoặc mệnh đề cần xét đúng sai */
export interface PProof {
    text: string;
    /** nhãn của mệnh đề (a, b, c, d); không có nhãn thì là điều cần chứng minh */
    label?: string;
    eqs: Eq[];
    /** nhiều cách hiểu ("tam giác SCD vuông", không nói vuông tại đâu): đúng một cách là đủ */
    alts?: Eq[][];
    /** hai đại lượng bằng nhau: "góc giữa SC và đáy là góc SCA" */
    same?: [PQuestion, PQuestion];
    /** mệnh đề nói về cos, sin, tan, cot của góc chứ không phải số đo */
    fn?: Trig;
    /** giá trị nêu ra là số làm tròn: nửa đơn vị của chữ số cuối (góc: độ) */
    tol?: number;
}

// ------------------------------------------------------------------ phương trình cho bộ giải

/** đường thẳng, mặt phẳng hoặc điểm theo tên */
export type Geo = { p: string } | { l: [string, string] } | { pl: string[] };
export const isPt = (g: Geo): g is { p: string } => 'p' in g;
export const isLn = (g: Geo): g is { l: [string, string] } => 'l' in g;
export const isPl = (g: Geo): g is { pl: string[] } => 'pl' in g;

export type Eq =
    | { k: 'len'; s: [string, string]; v: number }
    /** |s| = r·|u| */
    | { k: 'rel'; s: [string, string]; u: [string, string]; r: number }
    /** |s| + |u| = v */
    | { k: 'sum'; s: [string, string]; u: [string, string]; v: number }
    /** góc ABC = deg */
    | { k: 'angle3'; p: [string, string, string]; deg: number }
    /** góc giữa hai đối tượng (0–90°) */
    | { k: 'angle'; a: Geo; b: Geo; deg: number }
    | { k: 'dihedral'; e: [string, string]; p: string; q: string; deg: number }
    | { k: 'perp'; a: Geo; b: Geo }
    | { k: 'par'; a: Geo; b: Geo }
    | { k: 'dist'; a: Geo; b: Geo; v: number }
    | { k: 'vol'; pts: string[] | null; v: number }
    /** V(a) = r·V(b); null: khối chính */
    | { k: 'volRatio'; a: string[] | null; b: string[] | null; r: number }
    | { k: 'area'; pts: string[]; v: number }
    | { k: 'surface'; which: 'lateral' | 'total'; v: number }
    /** điểm đã có tên thỏa thêm một cách xác định khác */
    | { k: 'is'; name: string; c: PConstruction }
    | { k: 'param'; key: string; v: number }
    /** chân đường cao trùng một điểm của đáy: tâm, trung điểm cạnh (i, i+1), đỉnh i */
    | { k: 'foot'; at: 'center' | ['mid', number] | ['vertex', number] }
    /** chiều cao = r·|u| */
    | { k: 'height'; u: [string, string]; r: number }
    /** hướng nghiêng của cạnh bên lăng trụ (độ) */
    | { k: 'azimuth'; deg: number }
    /** bán kính mặt cầu ngoại tiếp */
    | { k: 'circumR'; v: number };
