// Nhật ký thao tác quản trị quan trọng (tạo/sửa/xuất bản/xoá đề, xác nhận đáp án, nhập file...).
import type { Db } from '../db/index.ts';
import type { User } from '../../shared/types.ts';
import { newId } from '../lib/util.ts';

export async function audit(
    db: Db,
    actor: User | null,
    action: string,
    target: { type?: string; id?: string } = {},
    details: Record<string, unknown> = {},
    ip?: string
) {
    await db.run(
        'INSERT INTO audit_logs (id, actor_id, actor_name, action, target_type, target_id, details_json, ip, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [newId(), actor?.id ?? null, actor ? `${actor.displayName} (@${actor.username})` : 'hệ thống', action, target.type ?? null, target.id ?? null, JSON.stringify(details), ip ?? null, Date.now()]
    );
}
