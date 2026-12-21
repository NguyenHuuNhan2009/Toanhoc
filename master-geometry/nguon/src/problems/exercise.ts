// Trạng thái chế độ "Thử sức" của một bài trong ngân hàng (thuần dữ liệu, không phụ thuộc giao diện).

import type { ExerciseInfo, GeoDoc, Id } from '../geometry-core/types';

/** đáp số của phép đo này đang được ẩn (học sinh chưa giải / chưa mở lời giải) */
export function answerHidden(doc: GeoDoc, id: Id): boolean {
    return !!doc.exercise && doc.exercise.hidden.includes(id);
}

export type QuestionState = 'todo' | 'solved' | 'revealed';

export function questionState(ex: ExerciseInfo, id: Id): QuestionState {
    if (ex.solved.includes(id)) return 'solved';
    return ex.hidden.includes(id) ? 'todo' : 'revealed';
}

/** ghi một lần thử; đúng thì mở đáp số và tính là đã giải */
export function recordTry(ex: ExerciseInfo, id: Id, correct: boolean): ExerciseInfo {
    const tries = { ...ex.tries, [id]: (ex.tries[id] ?? 0) + 1 };
    if (!correct) return { ...ex, tries };
    return { ...ex, tries, hidden: ex.hidden.filter((x) => x !== id), solved: ex.solved.includes(id) ? ex.solved : [...ex.solved, id] };
}

/** mở lời giải (không tính là đã giải) */
export function revealQuestion(ex: ExerciseInfo, ids: Id[]): ExerciseInfo {
    return { ...ex, hidden: ex.hidden.filter((x) => !ids.includes(x)) };
}

/** làm lại từ đầu: ẩn hết đáp số, xoá lượt thử */
export function resetExercise(ex: ExerciseInfo): ExerciseInfo {
    return { ...ex, hidden: [...ex.questions], solved: [], tries: {}, hintOpen: false };
}

export function exerciseProgress(ex: ExerciseInfo): { solved: number; revealed: number; total: number } {
    const solved = ex.questions.filter((q) => ex.solved.includes(q)).length;
    const revealed = ex.questions.filter((q) => !ex.solved.includes(q) && !ex.hidden.includes(q)).length;
    return { solved, revealed, total: ex.questions.length };
}
