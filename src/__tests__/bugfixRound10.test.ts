import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAllVaultStorage } from '../db/storage';
import { useVaultStore } from '../store/useVaultStore';
import { GIST_FILENAME, GistSyncError, pushEncryptedVault } from '../sync/gistSync';

const PASS = 'Round10#2026';

/** In-memory Gist; server updated_at is always "now". */
function installFakeGist() {
  let content = '';
  const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const serverNow = new Date(Date.now() + 5_000).toISOString();
    if (method === 'GET' && url.includes('/gists?')) {
      return new Response(
        JSON.stringify(content ? [{ id: 'g1', files: { [GIST_FILENAME]: { content } } }] : []),
        { status: 200 },
      );
    }
    if (method === 'POST' || method === 'PATCH') {
      const body = JSON.parse(String(init?.body)) as { files: Record<string, { content: string }> };
      content = body.files[GIST_FILENAME].content;
      return new Response(JSON.stringify({ id: 'g1', updated_at: serverNow }), { status: 200 });
    }
    if (method === 'GET' && url.includes('/gists/g1')) {
      return new Response(
        JSON.stringify({ id: 'g1', updated_at: serverNow, files: { [GIST_FILENAME]: { content } } }),
        { status: 200 },
      );
    }
    return new Response('Not found', { status: 404 });
  }) as unknown as typeof fetch;
  vi.stubGlobal('fetch', fetcher);
}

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
}

describe('Round 10 fixes', () => {
  beforeEach(async () => {
    installFakeGist();
    await resetToDemo();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('a plain push from a device that never synced does not overwrite an existing cloud vault', async () => {
    // Another device created the cloud copy earlier.
    const base = { provider: 'github' as const, token: 'ghp_test', gistId: '' };
    const other = { ...useVaultStore.getState().getVaultSnapshot(), updatedAt: Date.now() - 60_000 };
    await pushEncryptedVault(base, other, PASS);

    // This (fresh) device: no sync baseline, local data stamped "now".
    const local = { ...useVaultStore.getState().getVaultSnapshot(), updatedAt: Date.now() };
    await expect(pushEncryptedVault({ ...base, gistId: 'g1' }, local, PASS)).rejects.toSatisfy(
      (err: unknown) => err instanceof GistSyncError && err.code === 'CONFLICT',
    );
    // Force push is still possible when the user chooses it.
    await expect(
      pushEncryptedVault({ ...base, gistId: 'g1' }, local, PASS, { force: true }),
    ).resolves.toBeTruthy();
  });

  it('removing a billed app from a bank card only unlinks the card, and undo puts it back', () => {
    const state = useVaultStore.getState();
    const billed = state.bindings.find((b) => b.subscription?.paymentCardId)!;
    const cardId = billed.subscription!.paymentCardId!;

    state.unlinkPaymentCard(billed.id);
    let after = useVaultStore.getState().bindings.find((b) => b.id === billed.id);
    expect(after).toBeTruthy(); // the app still exists on its owner card
    expect(after!.subscription?.paymentCardId).toBeUndefined();
    expect(useVaultStore.getState().undoStack[0]?.kind).toBe('payment');

    expect(useVaultStore.getState().undoLastDelete()).toBe(true);
    after = useVaultStore.getState().bindings.find((b) => b.id === billed.id);
    expect(after!.subscription?.paymentCardId).toBe(cardId);
  });

  it('undo of an unlink does not overwrite a card chosen in the meantime', () => {
    const state = useVaultStore.getState();
    const billed = state.bindings.find((b) => b.subscription?.paymentCardId)!;
    const other = state.identities.find(
      (c) => c.type === 'bank' && c.id !== billed.subscription!.paymentCardId,
    );
    state.unlinkPaymentCard(billed.id);
    if (other) {
      const sub = useVaultStore.getState().bindings.find((b) => b.id === billed.id)!.subscription!;
      useVaultStore.getState().updateBinding(billed.id, { subscription: { ...sub, paymentCardId: other.id } });
      expect(useVaultStore.getState().undoLastDelete()).toBe(false);
      expect(
        useVaultStore.getState().bindings.find((b) => b.id === billed.id)!.subscription?.paymentCardId,
      ).toBe(other.id);
    }
  });
});
