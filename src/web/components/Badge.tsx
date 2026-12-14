import type { ReactNode } from 'react';
import type { GroupStatus, UserStatus } from '../../shared/account';
import type {
  ChecklistItemResult,
  ChecklistOutcome,
  ChecklistRunStatus,
  ChecklistTemplateStatus,
} from '../../shared/checklists';
import type { TaskPriority, TaskStatus } from '../../shared/tasks';
import {
  CHECKLIST_OUTCOME_LABEL,
  CHECKLIST_RESULT_LABEL,
  CHECKLIST_RUN_LABEL,
  CHECKLIST_STATUS_LABEL,
  GROUP_STATUS_LABEL,
  TASK_PRIORITY_LABEL,
  TASK_STATUS_LABEL,
  USER_STATUS_LABEL,
} from '../labels';

const TONE = {
  info: 'border-sky-800 bg-sky-50 text-sky-950',
  progress: 'border-brand bg-blue-50 text-brand-strong',
  success: 'border-green-800 bg-green-50 text-green-950',
  warning: 'border-amber-700 bg-amber-50 text-amber-950',
  danger: 'border-red-800 bg-red-50 text-red-950',
  neutral: 'border-line bg-canvas text-muted',
} as const;

type Tone = keyof typeof TONE;

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${TONE[tone]}`}
    >
      {children}
    </span>
  );
}

export function BadgeRow({ children }: { children: ReactNode }) {
  return <span className="flex flex-wrap items-center gap-1.5">{children}</span>;
}

const TASK_STATUS_TONE: Record<TaskStatus, Tone> = {
  todo: 'info',
  in_progress: 'warning',
  completed: 'success',
  cancelled: 'neutral',
};

const PRIORITY_TONE: Record<TaskPriority, Tone> = {
  low: 'neutral',
  normal: 'neutral',
  high: 'warning',
  urgent: 'danger',
};

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return <Badge tone={TASK_STATUS_TONE[status]}>{TASK_STATUS_LABEL[status]}</Badge>;
}

export function TaskPriorityBadge({ priority }: { priority: TaskPriority }) {
  if (priority === 'normal') {
    return null;
  }
  return <Badge tone={PRIORITY_TONE[priority]}>{TASK_PRIORITY_LABEL[priority]}</Badge>;
}

export function TaskBadges({
  status,
  priority,
  dueAt,
}: {
  status: TaskStatus;
  priority: TaskPriority;
  dueAt: string | null;
}) {
  const due = dueAt === null ? Number.NaN : Date.parse(dueAt);
  const overdue =
    (status === 'todo' || status === 'in_progress') && Number.isFinite(due) && due < Date.now();
  return (
    <BadgeRow>
      <TaskStatusBadge status={status} />
      {overdue ? <Badge tone="danger">Scaduta</Badge> : null}
      <TaskPriorityBadge priority={priority} />
    </BadgeRow>
  );
}

export function ChecklistTemplateBadge({ status }: { status: ChecklistTemplateStatus }) {
  return (
    <Badge tone={status === 'active' ? 'success' : 'neutral'}>
      {CHECKLIST_STATUS_LABEL[status]}
    </Badge>
  );
}

export function ChecklistRunBadge({ status }: { status: ChecklistRunStatus }) {
  const tone =
    status === 'in_progress' ? 'warning' : status === 'completed' ? 'success' : 'neutral';
  return <Badge tone={tone}>{CHECKLIST_RUN_LABEL[status]}</Badge>;
}

export function ChecklistOutcomeBadge({ outcome }: { outcome: ChecklistOutcome }) {
  return (
    <Badge tone={outcome === 'compliant' ? 'success' : 'danger'}>
      {CHECKLIST_OUTCOME_LABEL[outcome]}
    </Badge>
  );
}

const RESULT_TONE: Record<ChecklistItemResult, Tone> = {
  pending: 'info',
  compliant: 'success',
  non_compliant: 'danger',
  not_applicable: 'neutral',
};

export function ChecklistResultBadge({ result }: { result: ChecklistItemResult }) {
  return <Badge tone={RESULT_TONE[result]}>{CHECKLIST_RESULT_LABEL[result]}</Badge>;
}

export function resultBorder(result: ChecklistItemResult): string {
  if (result === 'compliant') {
    return 'border-green-800';
  }
  if (result === 'non_compliant') {
    return 'border-red-800';
  }
  return 'border-line';
}

export function UserStatusBadge({ status }: { status: UserStatus }) {
  const tone = status === 'active' ? 'success' : status === 'invited' ? 'info' : 'neutral';
  return <Badge tone={tone}>{USER_STATUS_LABEL[status]}</Badge>;
}

export function GroupStatusBadge({ status }: { status: GroupStatus }) {
  return (
    <Badge tone={status === 'active' ? 'success' : 'neutral'}>{GROUP_STATUS_LABEL[status]}</Badge>
  );
}
