// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import OfficeAiPdfPanel from './OfficeAiPdfPanel';

afterEach(cleanup);

describe('OfficeAiPdfPanel', () => {
  it('requires an explicit PDF text selection before enabling the composer', () => {
    render(<OfficeAiPdfPanel workspaceId="*" fileId="pdf-1" fileName="contract.pdf" page={2} selectedText="" />);
    expect(screen.getByText('contract.pdf')).toBeTruthy();
    expect(screen.getByText('Select a passage in the document to give COCCE AI context for your question.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Send question' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows the selected passage and page context', () => {
    render(<OfficeAiPdfPanel workspaceId="*" fileId="pdf-1" fileName="contract.pdf" page={3} selectedText="Payment is due within thirty days." />);
    expect(screen.getByText('SELECTED PDF TEXT · PAGE 3')).toBeTruthy();
    expect(screen.getByText('Payment is due within thirty days.')).toBeTruthy();
  });
});
