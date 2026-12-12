import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const styles = readFileSync('src/editor-ribbon.css', 'utf8');
const sheets = readFileSync('src/SheetsWorkspace.tsx', 'utf8');
const slides = readFileSync('src/SlidesWorkspace.tsx', 'utf8');

describe('GenOffice-aligned Sheets and Slides command ribbons', () => {
  it('keeps the editor toolbar in a full-width row above the editor and AI rail', () => {
    expect(styles).toContain('.office-workbench-layout.has-toolbar > .office-workbench-toolbar');
    expect(styles).toContain('grid-column: 1 / -1 !important');
    expect(styles).toContain('grid-row: 1 !important');
    expect(styles).toContain('.office-workbench-layout.has-toolbar > .office-workbench-editor');
    expect(styles).toContain('.office-workbench-layout.has-toolbar > .office-workbench-rail');
  });

  it('keeps Sheets tabs and command groups horizontal and shows the active ribbon only', () => {
    expect(sheets).toContain('data-active-ribbon={sheetRibbonTab}');
    expect(styles).toContain('.sheet-command-ribbon[data-active-ribbon="Home"]');
    expect(styles).toContain('.sheet-command-ribbon[data-active-ribbon="Insert"]');
    expect(styles).toContain('.sheet-command-ribbon[data-active-ribbon="Formulas"]');
    expect(styles).toContain('flex-direction: row !important');
    expect(styles).toContain('.sheet-ribbon-tabs button');
  });

  it('keeps Slides ribbon tabs horizontal above title and action controls at every breakpoint', () => {
    expect(slides).toContain('data-active-ribbon={slidesRibbonTab}');
    expect(styles).toContain('.slides-ribbon-tabs');
    expect(styles).toContain('.slides-deck-name');
    expect(styles).toContain('.slides-toolbar-actions');
    expect(styles).toContain('@media (max-width: 900px)');
    expect(styles).toContain('@media (max-width: 560px)');
  });
});
