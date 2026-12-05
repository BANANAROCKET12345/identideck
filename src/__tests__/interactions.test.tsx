import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CommandSearchModal, type CommandAction } from '../components/CommandSearchModal';
import { RowContextMenu } from '../components/wallet/RowContextMenu';
import { SortMenu } from '../components/wallet/SortMenu';
import { SwipeableRow } from '../components/wallet/SwipeableRow';
import {
  getRenewalTone,
  hexLuminance,
  readBindingSortMode,
  sortBindingLinks,
  spendSegmentColor,
  writeBindingSortMode,
} from '../components/wallet/walletUtils';
import { useVaultStore } from '../store/useVaultStore';
import type { AppBinding } from '../types/vault';

afterEach(cleanup);

const mk = (id: string, name: string, sub?: AppBinding['subscription']) => ({
  binding: { id, identityId: 'i', serviceId: id, serviceName: name, authMethod: 'direct', createdAt: 0, subscription: sub } as AppBinding,
});

describe('sortBindingLinks', () => {
  const links = [
    mk('a', 'Zoom', { isPaid: true, price: 10, currency: 'USD', cycle: 'monthly', renewalDay: 20 }),
    mk('b', 'apple', { isPaid: true, price: 120, currency: 'MYR', cycle: 'yearly', renewalDay: 5, renewalMonth: 2 }),
    mk('c', 'Netflix', { isPaid: true, price: 54.9, currency: 'MYR', cycle: 'monthly', renewalDay: 12 }),
    mk('d', 'GitHub'),
  ];
  const ids = (xs: { binding: AppBinding }[]) => xs.map((x) => x.binding.id).join('');
  const now = new Date(2026, 0, 10);

  it('price: monthly equivalent across currencies, free last', () => {
    // USD 10 ≈ MYR 44.5; MYR 54.9; MYR 120/yr = 10/mo; free = 0
    expect(ids(sortBindingLinks(links, 'price', now))).toBe('cabd');
  });
  it('renewal: soonest first, unknown last', () => {
    // c: Jan 12 (2d), a: Jan 20 (10d), b: Feb 5 (26d), d: none
    expect(ids(sortBindingLinks(links, 'renewal', now))).toBe('cabd');
  });
  it('name: case-insensitive A–Z', () => {
    expect(ids(sortBindingLinks(links, 'name', now))).toBe('bdca');
  });
  it('name: sorts by the name the row shows, not the stored one', () => {
    // Stored "OpenAI / ChatGPT" is shown as "ChatGPT / OpenAI": it must sort under C, before Claude.
    const rows = [mk('o', 'OpenAI / ChatGPT'), mk('cl', 'Claude'), mk('g', 'GitHub')];
    const shown = (b: AppBinding) => (b.id === 'o' ? 'ChatGPT / OpenAI' : b.serviceName);
    expect(sortBindingLinks(rows, 'name', now, shown, 'en').map((x) => x.binding.id)).toEqual(['o', 'cl', 'g']);
    // numeric-aware: "App 2" before "App 10"
    const nums = [mk('x', 'App 10'), mk('y', 'App 2')];
    expect(ids(sortBindingLinks(nums, 'name', now))).toBe('yx');
  });
  it('default keeps the original order and does not mutate the input', () => {
    const copy = [...links];
    expect(ids(sortBindingLinks(links, 'default'))).toBe('abcd');
    sortBindingLinks(links, 'name');
    expect(links).toEqual(copy);
  });
  it('remembers the choice and ignores junk values', () => {
    writeBindingSortMode('renewal');
    expect(readBindingSortMode()).toBe('renewal');
    localStorage.setItem('identideck_binding_sort_v1', 'bogus');
    expect(readBindingSortMode()).toBe('default');
  });
});

describe('SortMenu', () => {
  it('opens, shows the current option as checked, and picks a new one', () => {
    const onChange = vi.fn();
    render(<SortMenu value="default" onChange={onChange} />);
    fireEvent.click(screen.getByTestId('sort-menu-trigger'));
    expect(screen.getByTestId('sort-option-default').getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByTestId('sort-option-price'));
    expect(onChange).toHaveBeenCalledWith('price');
  });
});

describe('SwipeableRow', () => {
  const actions = (onEdit = vi.fn(), onDelete = vi.fn()) => [
    { id: 'edit', label: 'Edit', icon: null, tone: 'neutral' as const, onSelect: onEdit },
    { id: 'delete', label: 'Delete', icon: null, tone: 'danger' as const, onSelect: onDelete },
  ];

  it('renders children untouched when disabled (desktop)', () => {
    render(
      <SwipeableRow enabled={false} isOpen={false} onOpenChange={() => {}} actions={actions()} testId="s">
        <button type="button">row</button>
      </SwipeableRow>,
    );
    expect(screen.queryByTestId('s')).toBeNull();
    expect(screen.getByText('row')).toBeTruthy();
  });

  it('when open: a tap on the row closes it instead of activating, and actions run', () => {
    const onRow = vi.fn();
    const onOpenChange = vi.fn();
    const onDelete = vi.fn();
    render(
      <SwipeableRow enabled isOpen onOpenChange={onOpenChange} actions={actions(vi.fn(), onDelete)} testId="s" reduceMotion>
        <button type="button" onClick={onRow}>row</button>
      </SwipeableRow>,
    );
    fireEvent.click(screen.getByText('row'));
    expect(onRow).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);

    const del = screen.getByTestId('s-delete');
    expect(del.tabIndex).toBe(0);
    fireEvent.click(del);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('when open: a tap elsewhere, a scroll or Escape closes it', () => {
    const onOpenChange = vi.fn();
    render(
      <>
        <button type="button">elsewhere</button>
        <SwipeableRow enabled isOpen onOpenChange={onOpenChange} actions={actions()} testId="s" reduceMotion>
          <button type="button">row</button>
        </SwipeableRow>
      </>,
    );
    fireEvent.pointerDown(screen.getByTestId('s-delete'));
    expect(onOpenChange).not.toHaveBeenCalled(); // inside: the action itself handles it
    fireEvent.pointerDown(screen.getByText('elsewhere'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    onOpenChange.mockClear();
    fireEvent.scroll(window);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    onOpenChange.mockClear();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('when closed: actions are not tabbable and the row works normally', () => {
    const onRow = vi.fn();
    render(
      <SwipeableRow enabled isOpen={false} onOpenChange={() => {}} actions={actions()} testId="s" reduceMotion>
        <button type="button" onClick={onRow}>row</button>
      </SwipeableRow>,
    );
    expect(screen.getByTestId('s-edit').tabIndex).toBe(-1);
    fireEvent.click(screen.getByText('row'));
    expect(onRow).toHaveBeenCalledTimes(1);
  });
});

describe('RowContextMenu', () => {
  it('focuses the first item, moves with arrows, selects, and closes on Escape', () => {
    const onClose = vi.fn();
    const onEdit = vi.fn();
    render(
      <RowContextMenu
        x={10}
        y={10}
        title="Netflix"
        onClose={onClose}
        items={[
          { id: 'copy', label: 'Copy', icon: null, onSelect: vi.fn() },
          { id: 'edit', label: 'Edit', icon: null, onSelect: onEdit },
        ]}
      />,
    );
    expect(document.activeElement).toBe(screen.getByTestId('row-menu-copy'));
    fireEvent.keyDown(window, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(screen.getByTestId('row-menu-edit'));
    fireEvent.click(screen.getByTestId('row-menu-edit'));
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalled();

    onClose.mockClear();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on an outside pointer press', () => {
    const onClose = vi.fn();
    render(<RowContextMenu x={0} y={0} onClose={onClose} items={[{ id: 'a', label: 'A', icon: null, onSelect: vi.fn() }]} />);
    fireEvent.pointerDown(document.body);
    expect(onClose).toHaveBeenCalled();
  });
});

describe('Command search actions', () => {
  it('matches commands by keyword in either language and runs them with Enter', async () => {
    useVaultStore.setState({ language: 'zh' });
    const run = vi.fn();
    const onClose = vi.fn();
    const actions: CommandAction[] = [
      { id: 'theme', label: '切换到深色', keywords: 'theme dark 深色 主题', icon: null, run },
      { id: 'backup', label: '备份与加密同步', keywords: 'backup 备份', icon: null, run: vi.fn() },
    ];
    render(
      <CommandSearchModal
        isOpen
        onClose={onClose}
        onSelectBindingWallet={vi.fn()}
        onSelectBindingGraph={vi.fn()}
        onSelectIdentityWallet={vi.fn()}
        onSelectIdentityGraph={vi.fn()}
        onQuickBindService={vi.fn()}
        actions={actions}
      />,
    );
    const input = screen.getByRole('dialog').querySelector('input')!;
    // Empty query: no command group, keeps the default view calm.
    expect(screen.queryByTestId('cmd-actions')).toBeNull();

    await act(async () => {
      fireEvent.change(input, { target: { value: 'dark' } });
    });
    expect(screen.getByTestId('cmd-action-theme')).toBeTruthy();
    expect(screen.queryByTestId('cmd-action-backup')).toBeNull();

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onClose).toHaveBeenCalled();
    expect(run).toHaveBeenCalledTimes(1);
  });
});

describe('colour with meaning', () => {
  it('spend segments keep the brand colour unless it vanishes into the page', () => {
    expect(spendSegmentColor('#D97757', 'dark')).toBe('#D97757');
    expect(spendSegmentColor('#D97757', 'light')).toBe('#D97757');
    expect(spendSegmentColor('#000000', 'dark')).toBe('#A1A1AA'); // black brand on dark page
    expect(spendSegmentColor('#000000', 'light')).toBe('#000000');
    expect(spendSegmentColor('#FFFFFF', 'light')).toBe('#71717A'); // white brand on light page
    expect(spendSegmentColor(undefined, 'light')).toBe('#71717A');
  });
  it('luminance is sane for black, white and junk', () => {
    expect(hexLuminance('#000')).toBe(0);
    expect(hexLuminance('#ffffff')).toBeCloseTo(1);
    expect(hexLuminance('nope')).toBe(0.5);
  });
  it('renewal scale: ≤2 days rose, ≤7 days amber, otherwise quiet grey', () => {
    expect(getRenewalTone('urgent').text).toContain('rose');
    expect(getRenewalTone('soon').text).toContain('amber');
    expect(getRenewalTone('safe').text).toBe('text-fg-3');
  });
});
