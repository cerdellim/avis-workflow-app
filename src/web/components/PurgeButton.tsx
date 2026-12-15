import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, errorMessage } from '../api';
import { dangerButton } from './Field';

export function PurgeButton({
  label = 'Elimina dal database',
  confirm,
  path,
  keys,
  onDone,
}: {
  label?: string;
  confirm: string;
  path: string;
  keys: readonly (readonly string[])[];
  onDone?: () => void;
}) {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        className={`${dangerButton} self-start`}
        disabled={pending}
        onClick={() => {
          if (!window.confirm(confirm)) {
            return;
          }
          setPending(true);
          setError(null);
          void api(path, { method: 'DELETE' })
            .then(async () => {
              await Promise.all(
                keys.map((key) => queryClient.invalidateQueries({ queryKey: [...key] })),
              );
              onDone?.();
            })
            .catch((reason: unknown) => {
              setError(errorMessage(reason));
            })
            .finally(() => {
              setPending(false);
            });
        }}
      >
        {label}
      </button>
      {error ? <p className="text-sm text-red-900">{error}</p> : null}
    </div>
  );
}
