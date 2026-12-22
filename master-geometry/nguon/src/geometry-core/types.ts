// Mô hình dữ liệu của Geometry Engine.
// Mỗi đối tượng: ID, tên, loại, định nghĩa (phép dựng tham chiếu đối tượng cha), kiểu trình bày,
// trạng thái hiển thị. Dữ liệu hình học (tọa độ…) được TÍNH từ định nghĩa theo đồ thị phụ thuộc,
// không lưu vị trí pixel.

import type { V3 } from './vec3';

export type Id = string;
export type AxisKey = 'x' | 'y' | 'z';
export type PlaneKey = 'xy' | 'yz' | 'xz';
/** số hoặc biểu thức theo tham số, ví dụ "2*t" */
export type NumExpr = number | string;

export type Kind =
    | 'param'
    | 'point'
    | 'segment'
    | 'line'
    | 'ray'
    | 'vector'
    | 'plane'
    | 'polygon'
    | 'circle'
    | 'sphere'
    | 'solid'
    | 'curve'
    | 'section'
    | 'locus'
    | 'measure'
    | 'note';

export const LINE_KINDS: Kind[] = ['segment', 'line', 'ray'];

// ---------------------------------------------------------------- định nghĩa (phép dựng)

export type Def =
    // tham số (thanh trượt)
    | { type: 'param'; value: number; min: number; max: number; step: number }
    // ---- điểm
    | { type: 'free'; p: V3 }
    | { type: 'coords'; x: NumExpr; y: NumExpr; z: NumExpr }
    | { type: 'vertex'; of: Id; index: number }
    | { type: 'midpoint'; a: Id; b: Id }
    | { type: 'ratio'; a: Id; b: Id; k: NumExpr }
    | { type: 'centroid'; pts: Id[] }
    | { type: 'triCenter'; which: 'circum' | 'in' | 'ortho'; a: Id; b: Id; c: Id }
    | { type: 'onPath'; path: Id; t: number; expr?: string }
    | { type: 'onSurface'; surf: Id; u: number; v: number }
    | { type: 'project'; p: Id; target: Id }
    | { type: 'reflect'; p: Id; across: Id }
    | { type: 'intersect'; a: Id; b: Id; which?: number }
    | { type: 'intersect3'; a: Id; b: Id; c: Id }
    | { type: 'translate'; p: Id; vec?: Id; axis?: AxisKey | V3; dist?: NumExpr }
    | { type: 'rotate'; p: Id; axis: AxisKey | Id; angle: NumExpr }
    | { type: 'centerOf'; obj: Id }
    // ---- đường (đoạn / đường thẳng / tia — phân biệt bằng kind)
    | { type: 'through'; a: Id; b: Id }
    | { type: 'parallel'; p: Id; ref: Id | AxisKey }
    | { type: 'perpendicular'; p: Id; ref: Id }
    | { type: 'commonPerp'; a: Id; b: Id }
    | { type: 'planeInter'; a: Id; b: Id }
    | { type: 'lineCoords'; p: [NumExpr, NumExpr, NumExpr]; d: [NumExpr, NumExpr, NumExpr] }
    | { type: 'triLine'; which: 'median' | 'altitude' | 'bisector'; a: Id; b: Id; c: Id }
    | { type: 'projectLine'; line: Id; plane: Id }
    // ---- vectơ
    | { type: 'vec2'; a: Id; b: Id }
    | { type: 'vecCoords'; v: [NumExpr, NumExpr, NumExpr]; at?: Id }
    | { type: 'vecOp'; op: 'add' | 'sub' | 'cross' | 'scale'; u: Id; v?: Id; k?: NumExpr; at?: Id }
    // ---- mặt phẳng
    | { type: 'plane3'; a: Id; b: Id; c: Id }
    | { type: 'planeLinePoint'; line: Id; p: Id }
    | { type: 'plane2Lines'; a: Id; b: Id }
    | { type: 'planeParallel'; p: Id; ref: Id | PlaneKey }
    | { type: 'planePerpLine'; p: Id; line: Id | AxisKey }
    | { type: 'planePerpPlane'; line: Id; plane: Id }
    | { type: 'bisectorPlane'; a: Id; b: Id }
    | { type: 'dihedralBisector'; a: Id; b: Id; which: 0 | 1 }
    | { type: 'planeEq'; a: NumExpr; b: NumExpr; c: NumExpr; d: NumExpr }
    | { type: 'axisPlane'; axis: AxisKey; k: NumExpr }
    // ---- đa giác
    | { type: 'polygon'; pts: Id[] }
    | { type: 'shape2d'; shape: Shape2DKey; plane: PlaneKey; k: NumExpr; params: Record<string, number>; origin: [number, number]; labels: string[] }
    // ---- đường tròn
    | { type: 'circle3'; a: Id; b: Id; c: Id }
    | { type: 'circleCNR'; center: Id; normal: Id | AxisKey; r: NumExpr }
    | { type: 'triCircle'; which: 'circum' | 'in'; a: Id; b: Id; c: Id }
    | { type: 'spherePlane'; sphere: Id; plane: Id }
    // ---- mặt cầu
    | { type: 'sphereCR'; center: Id; r: NumExpr }
    | { type: 'sphereCP'; center: Id; p: Id }
    | { type: 'circumsphere'; pts: Id[] }
    | { type: 'insphere'; solid: Id }
    // ---- khối
    | { type: 'template'; key: string; params: Record<string, number>; labels: string[]; /** tên chân đường cao, tâm đáy, tên khối nếu khác mặc định */ names?: Record<string, string> }
    | { type: 'polyhedron'; vertices: Id[]; faces: number[][]; bases?: number[]; meta?: SolidMeta; from?: string }
    | { type: 'hull'; pts: Id[] }
    | { type: 'extrude'; base: Id; dir: AxisKey | V3 | Id; length: NumExpr; sign: 1 | -1; vertexIds: Id[] }
    | { type: 'pyramidOn'; base: Id; apex: Id }
    | { type: 'revolve'; profile: Id; axis: AxisKey | Id; angle: NumExpr }
    | { type: 'clip'; solid: Id; plane: Id; side: 1 | -1 }
    | { type: 'compose'; parts: Id[] }
    // ---- đường cong tham số
    | { type: 'curveParam'; x: string; y: string; z: string; t0: number; t1: number; varName: string }
    // ---- thiết diện
    | { type: 'section'; solid: Id; plane: Id }
    // ---- quỹ tích
    | { type: 'locusTrace'; point: Id; driver: Id; samples: number }
    | { type: 'locusCond'; cond: LocusCond }
    // ---- phép đo
    | { type: 'measure'; what: MeasureKind; refs: Id[]; opts?: Record<string, unknown> }
    // ---- ghi chú
    | { type: 'note'; text: string; anchor?: Id };

export type DefType = Def['type'];

export type Shape2DKey = 'triangle' | 'rightTriangle' | 'equilateral' | 'square' | 'rectangle' | 'regular' | 'circle';

export type MeasureKind = 'distance' | 'angle' | 'angle3' | 'dihedral' | 'length' | 'area' | 'volume' | 'surface' | 'radius' | 'ratio' | 'equation';

export type LocusCond =
    | { kind: 'fixedDistance'; a: Id; r: NumExpr; inPlane?: Id }
    | { kind: 'equidistantPoints'; a: Id; b: Id; inPlane?: Id }
    | { kind: 'equidistantPlanes'; a: Id; b: Id }
    | { kind: 'distanceToLine'; line: Id; r: NumExpr }
    | { kind: 'sumDistances'; a: Id; b: Id; s: NumExpr; inPlane?: Id }
    | { kind: 'diffDistances'; a: Id; b: Id; s: NumExpr; inPlane?: Id }
    | { kind: 'ratioDistances'; a: Id; b: Id; k: NumExpr }
    | { kind: 'rightAngle'; a: Id; b: Id; inPlane?: Id };

// ---------------------------------------------------------------- kiểu trình bày

export interface Style {
    color?: string;
    opacity?: number;
    width?: number;
    dashed?: boolean;
    size?: number;
    label?: boolean;
    /** thể hiện mặt (đa giác/khối) */
    fill?: boolean;
    trace?: boolean;
    /** độ khai triển 0..1 (khối đa diện) */
    unfold?: number;
    /** độ tách rời các phần (khối ghép / khối bị cắt) */
    explode?: number;
}

export interface GeoObject {
    id: Id;
    name: string;
    kind: Kind;
    def: Def;
    style: Style;
    visible: boolean;
    /** đối tượng phụ (chân đường cao của phép đo, điểm của mẫu…) */
    aux?: boolean;
    /** thuộc nhóm (ví dụ đỉnh thuộc khối, đối tượng phụ thuộc phép đo) */
    group?: Id;
    /** mô tả bước dựng do người dùng/trợ lý đặt */
    caption?: string;
    locked?: boolean;
}

// ---------------------------------------------------------------- giá trị tính được

export interface LineVal {
    k: 'line';
    kind: 'segment' | 'line' | 'ray';
    p: V3;
    /** vectơ chỉ phương (với đoạn/tia: B − A) */
    d: V3;
    a?: V3;
    b?: V3;
}

export interface PlaneVal {
    k: 'plane';
    /** pháp tuyến đơn vị */
    n: V3;
    /** n·x = c */
    c: number;
    /** điểm gốc hiển thị */
    o: V3;
    e1: V3;
    e2: V3;
    /** các điểm định nghĩa (để chọn vùng hiển thị) */
    pts?: V3[];
}

/** Cấu trúc của khối (để chọn công thức thể tích phù hợp) */
export type SolidMeta =
    | { kind: 'pyramid'; apex: number; base: number[] }
    | { kind: 'prism'; bottom: number[]; top: number[]; right: boolean }
    | { kind: 'frustum'; bottom: number[]; top: number[] }
    | { kind: 'tetra' }
    | { kind: 'box'; a: number; b: number; c: number }
    | { kind: 'truncPrism'; bottom: number[]; top: number[] }
    | { kind: 'poly' };

export interface PolyhedronData {
    pts: V3[];
    faces: number[][];
    /** chỉ số mặt đáy (để tính diện tích xung quanh) */
    bases?: number[];
    meta?: SolidMeta;
}

export interface RoundData {
    shape: 'cylinder' | 'cone' | 'frustum' | 'sphere' | 'hemisphere' | 'tube';
    /** tâm đáy dưới (cầu: tâm) */
    c: V3;
    /** trục đơn vị */
    axis: V3;
    h: number;
    r0: number;
    /** bán kính đáy trên (nón: 0; trụ: = r0; trụ rỗng: bán kính trong) */
    r1: number;
}

export interface RevolveData {
    profile: V3[];
    closed: boolean;
    axisP: V3;
    axisD: V3;
    angle: number;
    /** thể tích/diện tích theo Pappus khi hợp lệ */
    volume?: number;
    lateral?: number;
    note: string;
}

export type LocusShape =
    | { type: 'polyline'; pts: V3[]; closed?: boolean }
    | { type: 'plane'; plane: PlaneVal }
    | { type: 'planes'; planes: PlaneVal[] }
    | { type: 'sphere'; c: V3; r: number }
    | { type: 'circle'; c: V3; n: V3; r: number }
    | { type: 'line'; p: V3; d: V3 }
    | { type: 'cylinder'; p: V3; d: V3; r: number }
    | { type: 'ellipse'; c: V3; u: V3; v: V3; a: number; b: number }
    | { type: 'hyperbola'; c: V3; u: V3; v: V3; a: number; b: number }
    | { type: 'spheroid'; c: V3; axis: V3; a: number; b: number }
    | { type: 'hyperboloid'; c: V3; axis: V3; a: number; b: number }
    | { type: 'empty' };

export interface SectionVal {
    k: 'section';
    pts: V3[];
    status: 'ok' | 'empty' | 'vertex' | 'edge' | 'face';
    message: string;
    /** các cạnh của khối bị cắt (chỉ số đỉnh) ứng với từng giao điểm */
    edges?: ([number, number] | number)[];
    /** đường cong (thiết diện khối tròn xoay) */
    curve?: { kind: 'circle' | 'ellipse' | 'rect' | 'triangle' | 'sampled'; exact: boolean; name: string; area: number };
}

export type Computed =
    | { k: 'param'; value: number }
    | { k: 'point'; p: V3 }
    | LineVal
    | { k: 'vector'; from: V3; v: V3 }
    | PlaneVal
    | { k: 'polygon'; pts: V3[]; n: V3; planar: boolean }
    | { k: 'circle'; c: V3; n: V3; r: number }
    | { k: 'sphere'; c: V3; r: number }
    | { k: 'solid'; poly?: PolyhedronData; round?: RoundData; revolve?: RevolveData; parts?: PolyhedronData[]; convex?: boolean; note?: string; vpts?: V3[]; overlap?: number }
    | { k: 'curve'; pts: V3[] }
    | SectionVal
    | { k: 'locus'; shape: LocusShape; name: string; equation: string; theorem: string; sampled: boolean }
    | { k: 'measure'; result: import('../measurements/measure').MeasureResult }
    | { k: 'note'; text: string; at?: V3 }
    | { k: 'undef'; reason: string };

export type ComputedMap = Record<Id, Computed>;

// ---------------------------------------------------------------- giả thiết (dữ kiện) có thể kiểm tra

export type FactRel =
    | { rel: 'equalLen'; segs: [string, string][] }
    | { rel: 'len'; seg: [string, string]; value: number }
    | { rel: 'perp'; a: [string, string]; b: [string, string] }
    | { rel: 'perpLinePlane'; line: [string, string]; plane: [string, string, string] }
    | { rel: 'parallel'; a: [string, string]; b: [string, string] }
    | { rel: 'parallelLinePlane'; line: [string, string]; plane: [string, string, string] }
    | { rel: 'parallelPlanes'; a: [string, string, string]; b: [string, string, string] }
    | { rel: 'perpPlanes'; a: [string, string, string]; b: [string, string, string] }
    | { rel: 'coplanar'; pts: string[] }
    | { rel: 'angle'; pts: [string, string, string]; deg: number }
    | { rel: 'midpoint'; m: string; a: string; b: string }
    /** |a| = k·|b| */
    | { rel: 'ratio'; a: [string, string]; b: [string, string]; k: number }
    /** điểm p trùng với điểm dựng phụ q */
    | { rel: 'samePoint'; p: string; q: Id }
    /** kết quả của một phép đo bằng giá trị nêu trong đề */
    /** tol: giá trị đã làm tròn, sai lệch không quá nửa đơn vị của chữ số cuối */
    | { rel: 'value'; id: Id; value: number; tol?: number }
    /** hai phép đo có cùng kết quả */
    | { rel: 'sameValue'; a: Id; b: Id }
    | { rel: 'all' | 'any'; of: FactRel[] }
    | { rel: 'info' };

export interface Fact {
    /** mô tả (LaTeX nội tuyến cho phép trong $…$) */
    text: string;
    check?: FactRel;
    source: 'template' | 'problem' | 'user';
    /** đối tượng sinh ra dữ kiện (xoá đối tượng thì xoá dữ kiện) */
    of?: Id;
    /** không phải giả thiết: điều cần chứng minh, hoặc mệnh đề cần xét đúng sai */
    goal?: 'proof' | 'claim';
}

export interface DocSettings {
    tolerance: number;
    /** ký hiệu đơn vị độ dài (ví dụ "a") — kết quả hiển thị theo a, a², a³ */
    unitSymbol: string;
    /** gốc tọa độ hiển thị (điểm), null = O(0;0;0) */
    origin: Id | null;
    /** chế độ: theo dữ kiện (bảo toàn ràng buộc) hoặc tự do */
    mode: 'constraint' | 'free';
    decimals: number;
    angleUnit: 'deg' | 'rad';
}

export interface ExerciseInfo {
    /** mã bài trong ngân hàng */
    id: string;
    level: 'VD' | 'VDC';
    topics: string[];
    /** ý chính của lời giải ($…$ là LaTeX) */
    hint: string;
    /** các câu hỏi của bài (phép đo), theo thứ tự */
    questions: Id[];
    /** phép đo đang ẩn đáp số (chế độ Thử sức) */
    hidden: Id[];
    /** phép đo đã trả lời đúng */
    solved: Id[];
    /** số lần thử của từng phép đo */
    tries: Record<Id, number>;
    /** đã mở mấu chốt */
    hintOpen?: boolean;
}

export interface GeoDoc {
    version: 1;
    name: string;
    objects: Record<Id, GeoObject>;
    /** thứ tự tạo (= thứ tự bước dựng) */
    order: Id[];
    nextId: number;
    facts: Fact[];
    settings: DocSettings;
    /** đề bài gốc (nếu dựng từ trợ lý nhập đề) */
    problem?: string;
    /** bài tập từ ngân hàng VD–VDC (mức độ, mấu chốt, đáp số đang ẩn ở chế độ Thử sức) */
    exercise?: ExerciseInfo;
    camera?: { pos: V3; target: V3; ortho: boolean; zoom: number };
}

export const DEFAULT_SETTINGS: DocSettings = {
    tolerance: 1e-9,
    unitSymbol: '',
    origin: null,
    mode: 'constraint',
    decimals: 3,
    angleUnit: 'deg'
};

export function emptyDoc(name = 'Dự án mới'): GeoDoc {
    return { version: 1, name, objects: {}, order: [], nextId: 1, facts: [], settings: { ...DEFAULT_SETTINGS } };
}
