import { MAX_MESSAGE_LENGTH } from '@app/shared';
import { useState, type FormEvent, type KeyboardEvent } from 'react';

type Props = {
  onSubmit: (text: string) => void;
  /** An answer is being generated: Enter does not send, and the button stops the answer. */
  busy?: boolean;
  onStop?: () => void;
  disabled?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
};

export function ChatInput({
  onSubmit,
  busy,
  onStop,
  disabled,
  placeholder = 'Posez une question sur la météo…',
  autoFocus,
}: Props) {
  const [text, setText] = useState('');

  function submit(e?: FormEvent) {
    e?.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || disabled || busy) return;
    onSubmit(trimmed);
    setText('');
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  }

  const button = 'rounded-xl px-3 py-1.5 text-sm font-medium disabled:opacity-40';

  return (
    <form
      onSubmit={submit}
      className="flex w-full items-end gap-2 rounded-2xl border border-zinc-300 bg-white p-2 shadow-sm dark:border-zinc-700 dark:bg-zinc-900"
    >
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        autoFocus={autoFocus}
        maxLength={MAX_MESSAGE_LENGTH}
        rows={1}
        aria-label="Votre question"
        className="field-sizing-content max-h-40 flex-1 resize-none bg-transparent px-2 py-1.5 outline-none placeholder:text-zinc-400 disabled:cursor-not-allowed"
      />
      {busy ? (
        <button
          type="button"
          onClick={onStop}
          className={`${button} border border-zinc-300 dark:border-zinc-700`}
        >
          Arrêter
        </button>
      ) : (
        <button
          type="submit"
          disabled={disabled || !text.trim()}
          className={`${button} bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900`}
        >
          Envoyer
        </button>
      )}
    </form>
  );
}
