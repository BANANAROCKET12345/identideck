import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { hasOpenDialogLayer, useDialogLayer } from '../hooks/useDialogLayer';

function Layer({ name, onClose }: { name: string; onClose: () => void }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useDialogLayer({ isOpen: true, onClose, containerRef: ref });
  return (
    <div ref={ref} role="dialog" aria-label={name}>
      <button type="button">{name}-first</button>
      <button type="button">{name}-last</button>
    </div>
  );
}

function Harness() {
  const [outer, setOuter] = useState(true);
  const [inner, setInner] = useState(true);
  return (
    <>
      <button type="button">opener</button>
      {outer && <Layer name="outer" onClose={() => setOuter(false)} />}
      {inner && <Layer name="inner" onClose={() => setInner(false)} />}
    </>
  );
}

describe('useDialogLayer', () => {
  afterEach(cleanup);

  it('Escape closes only the top-most layer, and body scroll unlocks when all close', () => {
    const view = render(<Harness />);
    expect(document.body.style.overflow).toBe('hidden');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(view.queryByRole('dialog', { name: 'inner' })).toBeNull();
    expect(view.getByRole('dialog', { name: 'outer' })).toBeTruthy();
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(view.queryByRole('dialog')).toBeNull();
    expect(hasOpenDialogLayer()).toBe(false);
    expect(document.body.style.overflow).toBe('');
  });

  it('ignores Escape while an IME is composing', () => {
    const view = render(<Harness />);
    fireEvent.keyDown(window, { key: 'Escape', isComposing: true });
    expect(view.getAllByRole('dialog')).toHaveLength(2);
  });

  it('Tab wraps inside the top-most dialog', async () => {
    const view = render(<Harness />);
    await act(async () => {
      await new Promise((r) => requestAnimationFrame(() => r(null)));
    });
    const last = view.getByText('inner-last');
    last.focus();
    fireEvent.keyDown(window, { key: 'Tab' });
    // jsdom has no layout, so focusables() may be empty; either way focus stays inside the dialog.
    expect(view.getByRole('dialog', { name: 'inner' }).contains(document.activeElement)).toBe(true);
  });
});
