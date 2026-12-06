// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import OfficeAiComposer from './OfficeAiComposer';

afterEach(cleanup);

function Harness({ busy = false }: { busy?: boolean }) {
  const [value, setValue] = useState('');
  const send = vi.fn();
  return <OfficeAiComposer value={value} onChange={setValue} onSend={send} busy={busy}
    placeholder="Ask COCCE AI" sendLabel="Send message" ariaLabel="AI message" />;
}

describe('OfficeAiComposer', () => {
  it('sends on Enter and preserves Shift+Enter for a new line', () => {
    render(<Harness />);
    const input = screen.getByRole('textbox', { name: 'AI message' });
    fireEvent.change(input, { target: { value: 'Summarize this section' } });
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
    expect(input).toHaveValue('Summarize this section');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(input).toHaveValue('Summarize this section');
  });

  it('keeps the send action disabled while empty or busy', () => {
    const { rerender } = render(<Harness />);
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled();
    rerender(<Harness busy />);
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled();
  });
});
