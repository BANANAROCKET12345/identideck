import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WalletDeck } from '../components/WalletDeck';
import { useVaultStore } from '../store/useVaultStore';

const noop = () => undefined;

describe('WalletDeck empty <-> populated transitions (Rules of Hooks)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('transitions demo -> empty -> first card -> empty without hook errors', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    act(() => {
      useVaultStore.getState().resetDemoData();
    });

    const { queryByTestId } = render(
      <WalletDeck
        onAddIdentity={noop}
        onEditIdentity={noop}
        onOpenQuickPick={noop}
        onEditBinding={noop}
        onOpenMigration={noop}
      />,
    );

    expect(queryByTestId('wallet-3d-stack')).toBeTruthy();

    // Clear all data (5 -> 0) -> must render EmptyWallet with zero hook errors
    act(() => {
      useVaultStore.getState().clearDemoData();
    });
    expect(queryByTestId('wallet-3d-stack')).toBeNull();

    // Add first card (0 -> 1) -> must render WalletDeck again with zero hook errors
    act(() => {
      useVaultStore.getState().addIdentity({
        type: 'email',
        label: 'First Card',
        identifier: 'first@example.com',
        provider: 'gmail',
        cardTheme: 'titanium',
      });
    });
    expect(queryByTestId('wallet-3d-stack')).toBeTruthy();

    // Delete back to empty (1 -> 0) using deleteIdentity (clearDemoData protects real user cards)
    act(() => {
      const onlyId = useVaultStore.getState().identities[0]?.id;
      if (onlyId) useVaultStore.getState().deleteIdentity(onlyId);
    });
    expect(queryByTestId('wallet-3d-stack')).toBeNull();

    const hookErrors = errorSpy.mock.calls.filter((args) =>
      String(args[0] ?? '').toLowerCase().includes('hook'),
    );
    expect(hookErrors).toHaveLength(0);
  });
});
