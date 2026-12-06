import { useEffect, useRef } from 'react';
import { ArrowUp, LoaderCircle } from 'lucide-react';
import './officeAiComposer.css';

type Props = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  placeholder: string;
  sendLabel: string;
  ariaLabel: string;
  ariaDescribedBy?: string;
  inputClassName?: string;
  buttonClassName?: string;
  hint?: string;
  maxLength?: number;
  disabled?: boolean;
  busy?: boolean;
  sendDisabled?: boolean;
};

/**
 * Shared GenOffice-style composer adapted for COCCE Office.
 * Enter sends, Shift+Enter inserts a newline; the caller owns authorization,
 * context selection, provider calls, and the review/apply workflow.
 */
export default function OfficeAiComposer({
  id,
  value,
  onChange,
  onSend,
  placeholder,
  sendLabel,
  ariaLabel,
  ariaDescribedBy,
  inputClassName = '',
  buttonClassName = '',
  hint = 'Enter to send · Shift+Enter for a new line',
  maxLength,
  disabled = false,
  busy = false,
  sendDisabled = false,
}: Props) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const canSend = value.trim().length > 0 && !busy && !disabled && !sendDisabled;

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    if (!value) {
      input.style.height = '';
      return;
    }
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, 168)}px`;
  }, [value]);

  return <div className="office-ai-composer">
    <textarea
      ref={inputRef}
      id={id}
      className={`office-ai-composer-input ${inputClassName}`.trim()}
      value={value}
      rows={1}
      maxLength={maxLength}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault();
          if (canSend) onSend();
        }
      }}
    />
    <div className="office-ai-composer-footer">
      <span className="office-ai-composer-hint">{hint}</span>
      <button
        type="button"
        className={buttonClassName || 'office-ai-composer-send'}
        aria-label={sendLabel}
        title={sendLabel}
        disabled={!canSend}
        onClick={onSend}
      >
        {busy ? <LoaderCircle className="office-ai-composer-spinner" size={16} /> : <ArrowUp size={17} />}
        <span>{sendLabel}</span>
      </button>
    </div>
  </div>;
}
