import type { Context } from 'hono';
import { ApiError } from '../shared/errors';
import { auditStatement } from './audit';
import { changed } from './profiles';
import { requireAdmin, requireUser } from './session';
import type { AppEnv } from './types';

const NOT_FOUND = 'Risorsa non trovata.';
const LAST_ADMIN = "L'associazione deve avere almeno un amministratore.";
const SELF = 'Non puoi eliminare il tuo account.';

type Named = { id: string; title: string };

export async function purgeGroup(c: Context<AppEnv>, groupId: string): Promise<void> {
  const actor = await requireUser(c);
  requireAdmin(actor);
  const row = await c.env.DB.prepare('SELECT id, name FROM groups WHERE id = ?')
    .bind(groupId)
    .first<{ id: string; name: string }>();
  if (!row) {
    throw new ApiError(404, 'not_found', NOT_FOUND);
  }
  const now = Date.now();
  const db = c.env.DB;
  const results = await db.batch([
    db
      .prepare(
        `DELETE FROM notifications
         WHERE resource_type = 'checklist_run'
           AND resource_id IN (SELECT id FROM checklist_runs WHERE group_id = ?)`,
      )
      .bind(row.id),
    db
      .prepare(
        `DELETE FROM notifications
         WHERE resource_type = 'task'
           AND resource_id IN (SELECT id FROM tasks WHERE group_id = ?)`,
      )
      .bind(row.id),
    db.prepare('DELETE FROM checklist_runs WHERE group_id = ?').bind(row.id),
    db
      .prepare(
        `DELETE FROM notifications
         WHERE resource_type = 'checklist_run'
           AND resource_id IN (
             SELECT id FROM checklist_runs
             WHERE template_id IN (SELECT id FROM checklist_templates WHERE group_id = ?)
           )`,
      )
      .bind(row.id),
    db
      .prepare(
        `DELETE FROM checklist_runs
         WHERE template_id IN (SELECT id FROM checklist_templates WHERE group_id = ?)`,
      )
      .bind(row.id),
    db.prepare('DELETE FROM tasks WHERE group_id = ?').bind(row.id),
    db
      .prepare(
        `DELETE FROM task_checklists
         WHERE template_id IN (SELECT id FROM checklist_templates WHERE group_id = ?)`,
      )
      .bind(row.id),
    db.prepare('DELETE FROM checklist_templates WHERE group_id = ?').bind(row.id),
    db.prepare('DELETE FROM recurrence_rules WHERE group_id = ?').bind(row.id),
    db.prepare('DELETE FROM groups WHERE id = ?').bind(row.id),
    audit(db, actor.id, 'group.purged', 'group', row.id, now, { name: row.name }),
  ]);
  if (changed(results[9]) === 0) {
    throw new ApiError(404, 'not_found', NOT_FOUND);
  }
}

export async function purgeUser(c: Context<AppEnv>, userId: string): Promise<void> {
  const actor = await requireUser(c);
  requireAdmin(actor);
  if (actor.id === userId) {
    throw new ApiError(409, 'conflict', SELF);
  }
  const row = await c.env.DB.prepare('SELECT id, full_name, role FROM users WHERE id = ?')
    .bind(userId)
    .first<{ id: string; full_name: string; role: string }>();
  if (!row) {
    throw new ApiError(404, 'not_found', NOT_FOUND);
  }
  if (row.role === 'admin') {
    const others = await c.env.DB.prepare(
      `SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND id != ?`,
    )
      .bind(row.id)
      .first<{ n: number }>();
    if (Number(others?.n ?? 0) === 0) {
      throw new ApiError(409, 'conflict', LAST_ADMIN);
    }
  }
  const now = Date.now();
  const db = c.env.DB;
  const keeper = actor.id;
  const results = await db.batch([
    db.prepare('UPDATE tasks SET created_by = ? WHERE created_by = ?').bind(keeper, row.id),
    db.prepare('UPDATE tasks SET completed_by = ? WHERE completed_by = ?').bind(keeper, row.id),
    db.prepare('UPDATE tasks SET cancelled_by = ? WHERE cancelled_by = ?').bind(keeper, row.id),
    db.prepare('UPDATE tasks SET claimed_by = NULL WHERE claimed_by = ?').bind(row.id),
    db.prepare('UPDATE task_assignees SET assigned_by = NULL WHERE assigned_by = ?').bind(row.id),
    db.prepare('DELETE FROM task_assignees WHERE user_id = ?').bind(row.id),
    db.prepare('DELETE FROM recurrence_assignees WHERE user_id = ?').bind(row.id),
    db
      .prepare('UPDATE recurrence_rules SET created_by = ? WHERE created_by = ?')
      .bind(keeper, row.id),
    db
      .prepare('UPDATE checklist_templates SET created_by = ? WHERE created_by = ?')
      .bind(keeper, row.id),
    db
      .prepare('UPDATE checklist_runs SET started_by = ? WHERE started_by = ?')
      .bind(keeper, row.id),
    db
      .prepare('UPDATE checklist_runs SET completed_by = ? WHERE completed_by = ?')
      .bind(keeper, row.id),
    db.prepare('DELETE FROM users WHERE id = ?').bind(row.id),
    audit(db, actor.id, 'user.purged', 'user', row.id, now, { name: row.full_name }),
  ]);
  if (changed(results[11]) === 0) {
    throw new ApiError(404, 'not_found', NOT_FOUND);
  }
}

export async function purgeTemplate(c: Context<AppEnv>, templateId: string): Promise<void> {
  const actor = await requireUser(c);
  requireAdmin(actor);
  const row = await named(c, 'checklist_templates', templateId);
  const now = Date.now();
  const db = c.env.DB;
  const results = await db.batch([
    db
      .prepare(
        `DELETE FROM notifications
         WHERE resource_type = 'checklist_run'
           AND resource_id IN (SELECT id FROM checklist_runs WHERE template_id = ?)`,
      )
      .bind(row.id),
    db.prepare('DELETE FROM checklist_runs WHERE template_id = ?').bind(row.id),
    db.prepare('DELETE FROM task_checklists WHERE template_id = ?').bind(row.id),
    db.prepare('DELETE FROM checklist_templates WHERE id = ?').bind(row.id),
    audit(db, actor.id, 'checklist_template.purged', 'checklist_template', row.id, now, {
      title: row.title,
    }),
  ]);
  if (changed(results[3]) === 0) {
    throw new ApiError(404, 'not_found', NOT_FOUND);
  }
}

export async function purgeRun(c: Context<AppEnv>, runId: string): Promise<void> {
  const actor = await requireUser(c);
  requireAdmin(actor);
  const row = await c.env.DB.prepare(
    'SELECT id, template_title AS title FROM checklist_runs WHERE id = ?',
  )
    .bind(runId)
    .first<Named>();
  if (!row) {
    throw new ApiError(404, 'not_found', NOT_FOUND);
  }
  const now = Date.now();
  const db = c.env.DB;
  const results = await db.batch([
    db
      .prepare(
        `DELETE FROM notifications WHERE resource_type = 'checklist_run' AND resource_id = ?`,
      )
      .bind(row.id),
    db.prepare('DELETE FROM checklist_runs WHERE id = ?').bind(row.id),
    audit(db, actor.id, 'checklist_run.purged', 'checklist_run', row.id, now, { title: row.title }),
  ]);
  if (changed(results[1]) === 0) {
    throw new ApiError(404, 'not_found', NOT_FOUND);
  }
}

export async function purgeRecurrence(c: Context<AppEnv>, ruleId: string): Promise<void> {
  const actor = await requireUser(c);
  requireAdmin(actor);
  const row = await named(c, 'recurrence_rules', ruleId);
  const now = Date.now();
  const db = c.env.DB;
  const results = await db.batch([
    db
      .prepare(
        `UPDATE tasks
         SET recurrence_rule_id = NULL, occurrence_local_date = NULL, recurrence_detached = 1, updated_at = ?
         WHERE recurrence_rule_id = ?`,
      )
      .bind(now, row.id),
    db.prepare('DELETE FROM recurrence_rules WHERE id = ?').bind(row.id),
    audit(db, actor.id, 'recurrence.purged', 'recurrence_rule', row.id, now, { title: row.title }),
  ]);
  if (changed(results[1]) === 0) {
    throw new ApiError(404, 'not_found', NOT_FOUND);
  }
}

export async function purgeNotification(c: Context<AppEnv>, notificationId: string): Promise<void> {
  const actor = await requireUser(c);
  const row = await c.env.DB.prepare('SELECT id, title, user_id FROM notifications WHERE id = ?')
    .bind(notificationId)
    .first<{ id: string; title: string; user_id: string }>();
  if (!row || (row.user_id !== actor.id && actor.role !== 'admin')) {
    throw new ApiError(404, 'not_found', NOT_FOUND);
  }
  const now = Date.now();
  const db = c.env.DB;
  const results = await db.batch([
    db.prepare('DELETE FROM notifications WHERE id = ?').bind(row.id),
    audit(db, actor.id, 'notification.purged', 'notification', row.id, now, { title: row.title }),
  ]);
  if (changed(results[0]) === 0) {
    throw new ApiError(404, 'not_found', NOT_FOUND);
  }
}

function audit(
  db: D1Database,
  actorId: string,
  action: string,
  entityType: string,
  entityId: string,
  createdAt: number,
  metadata: Record<string, string>,
) {
  return auditStatement(db, { actorId, action, entityType, entityId, metadata, createdAt });
}

async function named(
  c: Context<AppEnv>,
  table: 'checklist_templates' | 'recurrence_rules',
  id: string,
) {
  const row = await c.env.DB.prepare(`SELECT id, title FROM ${table} WHERE id = ?`)
    .bind(id)
    .first<Named>();
  if (!row) {
    throw new ApiError(404, 'not_found', NOT_FOUND);
  }
  return row;
}
