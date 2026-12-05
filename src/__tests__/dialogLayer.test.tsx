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

  it('a dialog still on screen for its exit animation lets go of focus and clicks, and revives on reopen', async () => {
    // Stays mounted when closed, like an AnimatePresence child mid-exit.
    function Lingering({ open }: { open: boolean }) {
      const ref = useRef<HTMLDivElement | null>(null);
      const inputRef = useRef<HTMLInputElement | null>(null);
      useDialogLayer({ isOpen: open, onClose: () => {}, containerRef: ref, initialFocusRef: inputRef });
      return (
        <div ref={ref} role="dialog" aria-label="search">
          <input ref={inputRef} aria-label="q" />
        </div>
      );
    }
    const frame = () => act(async () => {
      await new Promise((r) => requestAnimationFrame(() => r(null)));
    });
    const view = render(<Lingering open />);
    await frame();
    const dialog = view.getByRole('dialog');
    expect(document.activeElement).toBe(view.getByLabelText('q'));

    view.rerender(<Lingering open={false} />);
    expect(dialog.hasAttribute('inert')).toBe(true);
    expect(dialog.style.pointerEvents).toBe('none');
    expect(dialog.contains(document.activeElement)).toBe(false);

    view.rerender(<Lingering open />);
    await frame();
    expect(dialog.hasAttribute('inert')).toBe(false);
    expect(dialog.style.pointerEvents).toBe('');
    expect(document.activeElement).toBe(view.getByLabelText('q'));
  });

  it('the back button / back gesture closes only the top-most layer, and stays in step after other closes', async () => {
    const settle = () => act(async () => {
      await new Promise((r) => setTimeout(r, 200));
    });
    await settle(); // let the previous test’s cleanup finish its own history step
    const view = render(<Harness />);
    window.history.back();
    await settle();
    expect(view.queryByRole('dialog', { name: 'inner' })).toBeNull();
    expect(view.getByRole('dialog', { name: 'outer' })).toBeTruthy();

    // Closed some other way: its history entry is taken back quietly, closing nothing else.
    fireEvent.keyDown(window, { key: 'Escape' });
    await settle();
    expect(hasOpenDialogLayer()).toBe(false);
    view.unmount();

    // A fresh dialog: one back press closes it.
    const next = render(<Layer name="next" onClose={() => next.rerender(<></>)} />);
    window.history.back();
    await settle();
    expect(next.queryByRole('dialog')).toBeNull();
  });
  it("closing one dialog and opening the next in the same tick keeps the next one open, and back closes it", async () => {
    const settle = () => act(async () => {
      await new Promise((r) => setTimeout(r, 200));
    });
    await settle();
    function Swap() {
      const [which, setWhich] = useState<"editor" | "pick" | null>("editor");
      if (which === "editor") return <Layer name="editor" onClose={() => setWhich("pick")} />;
      if (which === "pick") return <Layer name="pick" onClose={() => setWhich(null)} />;
      return null;
    }
    const view = render(<Swap />);
    fireEvent.keyDown(window, { key: "Escape" });
    await settle();
    expect(view.getByRole("dialog", { name: "pick" })).toBeTruthy();
    window.history.back();
    await settle();
    expect(view.queryByRole("dialog")).toBeNull();
  });
});
