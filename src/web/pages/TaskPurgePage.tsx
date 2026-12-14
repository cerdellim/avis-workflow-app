import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import type { TaskList } from '../../shared/tasks';
import { api, errorMessage } from '../api';
import { TaskBadges } from '../components/Badge';
import { Banner, dangerButton, secondaryButton } from '../components/Field';
import { formatRome } from '../time';

export function TaskPurgePage() {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const tasks = useQuery({
    queryKey: ['tasks', 'purge', search, page],
    queryFn: () => {
      const params = new URLSearchParams({
        sort: 'createdAt',
        direction: 'desc',
        page: String(page),
        pageSize: '20',
      });
      if (search.length > 0) {
        params.set('q', search);
      }
      return api<TaskList>(`/api/tasks?${params.toString()}`);
    },
  });

  return (
    <section className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link
          to="/amministrazione/impostazioni"
          className="min-h-11 text-sm font-medium text-brand-strong"
        >
          Torna alle impostazioni
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Pulizia attività</h1>
        <p className="text-sm text-muted">
          L'eliminazione toglie l'attività dal database, con le esecuzioni di checklist e le
          notifiche collegate. Nel registro resta la voce di pulizia.
        </p>
      </div>
      <form
        className="flex flex-col gap-3 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setSearch(draft.trim());
        }}
      >
        <label className="flex flex-1 flex-col gap-1 text-sm font-medium">
          Cerca
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            className="min-h-11 rounded-lg border border-line bg-white px-3"
          />
        </label>
        <button type="submit" className={`${secondaryButton} sm:self-end`}>
          Cerca
        </button>
      </form>
      <Banner message={error} />
      {tasks.isPending ? <p className="text-muted">Caricamento delle attività…</p> : null}
      {tasks.isError ? <Banner message={errorMessage(tasks.error)} /> : null}
      {tasks.data && tasks.data.items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-surface p-4 text-muted">
          Nessuna attività corrisponde alla ricerca.
        </p>
      ) : null}
      <ul className="flex flex-col gap-3">
        {tasks.data?.items.map((task) => (
          <li
            key={task.id}
            className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4"
          >
            <div className="flex flex-col gap-2">
              <p className="font-medium">{task.title}</p>
              <TaskBadges status={task.status} priority={task.priority} dueAt={task.dueAt} />
              <p className="text-sm text-muted">
                {task.groupName}
                {task.dueAt ? ` · ${formatRome(task.dueAt)}` : ''}
              </p>
            </div>
            <button
              type="button"
              className={`${dangerButton} self-start`}
              disabled={pendingId === task.id}
              onClick={() => {
                if (
                  !window.confirm(
                    `Eliminare definitivamente «${task.title}» dal database? L'attività, le esecuzioni di checklist collegate e le notifiche spariscono.`,
                  )
                ) {
                  return;
                }
                setPendingId(task.id);
                setError(null);
                void api(`/api/tasks/${task.id}`, { method: 'DELETE' })
                  .then(async () => {
                    await queryClient.invalidateQueries({ queryKey: ['tasks'] });
                    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
                    await queryClient.invalidateQueries({ queryKey: ['checklist-runs'] });
                    await queryClient.invalidateQueries({ queryKey: ['notifications'] });
                  })
                  .catch((reason: unknown) => {
                    setError(errorMessage(reason));
                  })
                  .finally(() => {
                    setPendingId(null);
                  });
              }}
            >
              Elimina dal database
            </button>
          </li>
        ))}
      </ul>
      {tasks.data && tasks.data.total > tasks.data.pageSize ? (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            className={secondaryButton}
            disabled={page <= 1}
            onClick={() => setPage((current) => current - 1)}
          >
            Precedente
          </button>
          <p className="text-sm text-muted">
            Pagina {tasks.data.page} di {Math.ceil(tasks.data.total / tasks.data.pageSize)}
          </p>
          <button
            type="button"
            className={secondaryButton}
            disabled={page * tasks.data.pageSize >= tasks.data.total}
            onClick={() => setPage((current) => current + 1)}
          >
            Successiva
          </button>
        </div>
      ) : null}
    </section>
  );
}
