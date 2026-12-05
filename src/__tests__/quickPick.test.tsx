import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { QuickPickModal } from '../components/QuickPickModal';
import { clearAllVaultStorage } from '../db/storage';
import { useVaultStore } from '../store/useVaultStore';

async function resetToDemo() {
  localStorage.clear();
  await clearAllVaultStorage();
  useVaultStore.setState({
    hydrated: false,
    identities: [],
    bindings: [],
    isDemoData: false,
    selectedIdentityId: null,
    undoStack: [],
    language: 'en',
    privacyMode: false,
  });
  await useVaultStore.getState().hydrate();
  useVaultStore.setState({ language: 'en' });
}

function firstEmailIdentityId(): string {
  const id = useVaultStore.getState().identities.find((c) => c.type === 'email')?.id;
  if (!id) throw new Error('demo vault has no email identity');
  return id;
}

describe('QuickPick — batch add with per-app subscription details', () => {
  beforeEach(resetToDemo);
  afterEach(cleanup);

  it('stores a separate price and renewal day for each selected paid app', async () => {
    const identityId = firstEmailIdentityId();
    const beforeIds = new Set(useVaultStore.getState().bindings.map((b) => b.id));

    render(<QuickPickModal isOpen initialIdentityId={identityId} onClose={() => {}} />);

    fireEvent.click(screen.getByTestId('catalog-tile-netflix'));
    fireEvent.click(screen.getByTestId('catalog-tile-spotify'));
    fireEvent.click(screen.getAllByText('Configure Details')[0]);

    fireEvent.click(screen.getByTestId('quick-pick-paid-switch'));
    expect(screen.getByTestId('batch-paid-rows')).toBeTruthy();
    // Shared price input is replaced by per-app rows in batch mode
    expect(screen.queryByLabelText(/^Price/)).toBeNull();

    fireEvent.change(screen.getByLabelText(/Netflix .*Price/i), { target: { value: '54.9' } });
    fireEvent.change(screen.getByLabelText(/Netflix .*Renewal/i), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText(/Spotify .*Price/i), { target: { value: '15.9' } });
    fireEvent.change(screen.getByLabelText(/Spotify .*Renewal/i), { target: { value: '21' } });

    fireEvent.click(screen.getByText('Bind Selected (2)'));

    const added = useVaultStore.getState().bindings.filter((b) => !beforeIds.has(b.id));
    expect(added).toHaveLength(2);
    const byService = Object.fromEntries(added.map((b) => [b.serviceId, b.subscription]));
    expect(byService.netflix).toMatchObject({ isPaid: true, price: 54.9, renewalDay: 3 });
    expect(byService.spotify).toMatchObject({ isPaid: true, price: 15.9, renewalDay: 21 });
  });

  it('remembers the last currency and billing card for the next paid entry', async () => {
    const identityId = firstEmailIdentityId();
    const bankCard = useVaultStore.getState().identities.find((c) => c.type === 'bank');
    if (!bankCard) throw new Error('demo vault has no bank card');

    const first = render(
      <QuickPickModal isOpen initialIdentityId={identityId} initialServiceId="netflix" onClose={() => {}} />,
    );
    fireEvent.click(screen.getByTestId('quick-pick-paid-switch'));
    fireEvent.change(screen.getByLabelText(/Currency/i), { target: { value: 'USD' } });
    fireEvent.click(screen.getByTestId(`billing-card-${bankCard.id}`));
    fireEvent.click(screen.getByText('Bind Selected (1)'));
    first.unmount();

    render(
      <QuickPickModal isOpen initialIdentityId={identityId} initialServiceId="spotify" onClose={() => {}} />,
    );
    fireEvent.click(screen.getByTestId('quick-pick-paid-switch'));
    expect((screen.getByLabelText(/Currency/i) as HTMLSelectElement).value).toBe('USD');
    expect(screen.getByTestId(`billing-card-${bankCard.id}`).className).toContain('ring-1');
  });
});
