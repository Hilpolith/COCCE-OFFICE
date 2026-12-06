// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import OfficeAiComposer from './OfficeAiComposer';

afterEach(cleanup);

function Harness({ busy = false, onSend = () => undefined }: { busy?: boolean; onSend?: () => void }) {
  const [value, setValue] = useState('');
  return <OfficeAiComposer value={value} onChange={setValue} onSend={onSend} busy={busy}
    placeholder="Ask COCCE AI" sendLabel="Send message" ariaLabel="AI message" />;
}

describe('OfficeAiComposer', () => {
  it('sends on Enter and keeps Shift+Enter available for a newline', () => {
    const onSend = vi.fn();
    render(<Harness onSend={onSend} />);
    const input = screen.getByRole('textbox', { name: 'AI message' });
    fireEvent.change(input, { target: { value: 'Summarize this section' } });
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
    expect(onSend).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it('keeps the send action disabled while empty or busy', () => {
    const { rerender } = render(<Harness />);
    expect((screen.getByRole('button', { name: 'Send message' }) as HTMLButtonElement).disabled).toBe(true);
    rerender(<Harness busy />);
    expect((screen.getByRole('button', { name: 'Send message' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
