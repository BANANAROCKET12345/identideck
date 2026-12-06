import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SplitFlapValue } from '../components/MicroMechanical';

// The visible flap digits are aria-hidden spans; read them without the sr-only copy.
const flapText = (root: HTMLElement) =>
  [...root.querySelectorAll('[data-testid="split-flap-value"] > [aria-hidden="true"]')]
    .map((el) => el.textContent)
    .join('');

describe('SplitFlapValue memory (card total flips over when switching cards)', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('flips from the previous value of the same key after a re-mount, then settles', () => {
    vi.useFakeTimers();
    const first = render(<SplitFlapValue text="189.80" memoryKey="test-total" />);
    first.unmount();

    const { container, getByText } = render(<SplitFlapValue text="27.80" memoryKey="test-total" />);
    // Screen readers get the new value straight away.
    expect(getByText('27.80', { selector: '.sr-only' })).toBeTruthy();
    // While flipping, the old digits (1, 9) are still on the flaps.
    expect(flapText(container)).toMatch(/9/);

    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(flapText(container)).not.toMatch(/9/);
  });

  it('does not flip on a first mount or without a key', () => {
    const { container } = render(<SplitFlapValue text="27.80" memoryKey="never-seen" />);
    expect(flapText(container)).not.toMatch(/9|1/);
    cleanup();
    render(<SplitFlapValue text="189.80" />);
    const { container: c2 } = render(<SplitFlapValue text="27.80" />);
    expect(flapText(c2)).not.toMatch(/9|1/);
  });
});
