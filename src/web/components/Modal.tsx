import { useEffect, useRef, type ReactNode } from 'react';
import { secondaryButton } from './Field';

export function Modal({
  label,
  onClose,
  children,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open) {
      return;
    }
    dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      className="w-[min(40rem,calc(100%-2rem))] max-h-[min(44rem,calc(100dvh-2rem))] overflow-y-auto rounded-2xl border border-line bg-surface p-4 text-ink backdrop:bg-ink/45"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="mb-4 flex justify-end">
        <button type="button" className={secondaryButton} onClick={onClose}>
          Chiudi
        </button>
      </div>
      {children}
    </dialog>
  );
}
