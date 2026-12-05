import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDemoVault, DEMO_IDENTITY_IDS, hasUserItems, isPristineDemo } from '../data/demoSeed';
import { clearAllVaultStorage, loadPrePullSnapshot, savePrePullSnapshot, saveVaultToStorage } from '../db/storage';
import { useVaultStore } from '../store/useVaultStore';
import { GIST_FILENAME, GistSyncError, pushEncryptedVault } from '../sync/gistSync';
import { sanitizeVaultData, type VaultData } from '../types/vault';
import { getRenewalsWithin } from '../utils/renewal';

const PASS = 'Round7#2026';
const { primaryGmail, maybankCard, gxbankCard } = DEMO_IDENTITY_IDS;
const flush = () => new Promise((r) => setTimeout(r, 30));

async function freshStore() {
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
}

async function rehydrate() {
  await flush();
  useVaultStore.setState({ hydrated: false, identities: [], bindings: [] });
  await useVaultStore.getState().hydrate();
}

const chatgpt = () => useVaultStore.getState().bindings.find((b) => b.id === 'demo-bind-chatgpt')!;

describe('demo data never overwrites the user’s own changes', () => {
  beforeEach(freshStore);

  it('an edited demo survives a reload (was reset to the demo before)', async () => {
    await useVaultStore.getState().hydrate();
    useVaultStore.getState().updateBinding('demo-bind-chatgpt', {
      subscription: { ...chatgpt().subscription!, currency: 'USD', price: 20 },
    });
    await rehydrate();
    expect(chatgpt().subscription).toMatchObject({ currency: 'USD', price: 20 });
  });

  it('an untouched old demo still upgrades, keeping a restore point', async () => {
    const legacy = createDemoVault();
    legacy.bindings = legacy.bindings.map((b) =>
      b.id === 'demo-bind-chatgpt' ? { ...b, subscription: { ...b.subscription!, currency: 'USD' } } : b,
    );
    expect(isPristineDemo(legacy)).toBe(true);
    await saveVaultToStorage(legacy);
    await useVaultStore.getState().hydrate();
    expect(chatgpt().subscription?.currency).toBe('MYR');
    expect((await loadPrePullSnapshot())?.bindings.find((b) => b.id === 'demo-bind-chatgpt')?.subscription?.currency).toBe('USD');
  });

  it('"clear demo" removes only demo items: the user’s own card and app stay', async () => {
    await useVaultStore.getState().hydrate();
    const store = useVaultStore.getState();
    const mine = store.addIdentity({ type: 'email', label: 'Mine', identifier: 'me@example.com', provider: 'gmail', cardTheme: 'navy' });
    store.addBinding({
      identityId: mine.id,
      serviceId: 'netflix',
      serviceName: 'Netflix',
      authMethod: 'direct',
      subscription: { isPaid: true, price: 54.9, currency: 'MYR', cycle: 'monthly', renewalDay: 3, paymentCardId: maybankCard },
    });
    expect(hasUserItems(useVaultStore.getState().getVaultSnapshot())).toBe(true);

    useVaultStore.getState().clearDemoData();
    const after = useVaultStore.getState();
    expect(after.identities.map((c) => c.id)).toEqual([mine.id]);
    expect(after.bindings).toHaveLength(1);
    // Its billing card was a demo card that is gone now: the link is dropped, the app is kept.
    expect(after.bindings[0].subscription).not.toHaveProperty('paymentCardId');
    expect(after.isDemoData).toBe(false);
  });
});

describe('links stay consistent', () => {
  beforeEach(async () => {
    await freshStore();
    await useVaultStore.getState().hydrate();
  });

  it('a bank card switched to email stops billing; an email switched to bank stops being an OAuth provider', () => {
    const billedByMaybank = () => useVaultStore.getState().bindings.filter((b) => b.subscription?.paymentCardId === maybankCard);
    expect(billedByMaybank().length).toBeGreaterThan(0);
    useVaultStore.getState().updateIdentity(maybankCard, { type: 'email' });
    expect(billedByMaybank()).toHaveLength(0);

    const oauthByGmail = () => useVaultStore.getState().bindings.filter((b) => b.oauthProviderId === primaryGmail);
    expect(oauthByGmail().length).toBeGreaterThan(0);
    useVaultStore.getState().updateIdentity(primaryGmail, { type: 'bank' });
    expect(oauthByGmail()).toHaveLength(0);
  });

  it('a label-only edit leaves links alone', () => {
    const before = useVaultStore.getState().bindings;
    useVaultStore.getState().updateIdentity(maybankCard, { label: 'Renamed' });
    expect(useVaultStore.getState().bindings).toBe(before);
  });

  it('undo does not overwrite a card the user picked after deleting', () => {
    useVaultStore.getState().deleteIdentity(maybankCard);
    expect(chatgpt().subscription?.paymentCardId).toBeUndefined();
    useVaultStore.getState().updateBinding('demo-bind-chatgpt', {
      subscription: { ...chatgpt().subscription!, paymentCardId: gxbankCard },
    });
    expect(useVaultStore.getState().undoLastDelete()).toBe(true);
    expect(chatgpt().subscription?.paymentCardId).toBe(gxbankCard);
    // Apps the user didn't touch get their billing card back.
    expect(useVaultStore.getState().bindings.find((b) => b.id === 'demo-bind-claude')?.subscription?.paymentCardId).toBe(maybankCard);
  });
});

describe('sanitizer is robust to junk', () => {
  it('skips malformed entries instead of crashing, and ignores prototype keys as themes', () => {
    const demo = createDemoVault();
    const dirty = {
      ...demo,
      identities: [null, 42, { ...demo.identities[0], cardTheme: 'toString' }, ...demo.identities.slice(1)],
    } as unknown as VaultData;
    const clean = sanitizeVaultData(dirty);
    expect(clean.identities).toHaveLength(demo.identities.length);
    expect(clean.identities[0].cardTheme).toBe('titanium');
    expect(sanitizeVaultData({ ...demo, bindings: {} } as unknown as VaultData).bindings).toEqual([]);
  });
});

describe('pull safety', () => {
  beforeEach(async () => {
    await freshStore();
    await useVaultStore.getState().hydrate();
    useVaultStore.setState({ isDemoData: false });
    useVaultStore.getState().updateSyncConfig({ provider: 'github', token: 'ghp_test', gistId: 'g1' });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('a failed pull keeps the previous restore point', async () => {
    const good = { ...useVaultStore.getState().getVaultSnapshot(), updatedAt: 111 };
    await savePrePullSnapshot(good);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 500 })));
    await expect(useVaultStore.getState().pullSync(PASS)).rejects.toBeTruthy();
    expect((await loadPrePullSnapshot())?.updatedAt).toBe(111);
  });

  it('an edit made while the pull is in flight is not overwritten', async () => {
    let content = '';
    let armed = false;
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const serverNow = new Date(Date.now() + 5_000).toISOString();
      if (method === 'GET' && url.includes('/gists?')) {
        return new Response(JSON.stringify(content ? [{ id: 'g1', files: { [GIST_FILENAME]: { content } } }] : []), { status: 200 });
      }
      if (method === 'POST' || method === 'PATCH') {
        content = (JSON.parse(String(init?.body)) as { files: Record<string, { content: string }> }).files[GIST_FILENAME].content;
        return new Response(JSON.stringify({ id: 'g1', updated_at: serverNow }), { status: 200 });
      }
      if (armed) {
        // The user edits something during the network round-trip.
        useVaultStore.getState().updateIdentity(maybankCard, { label: 'Edited mid-pull' });
      }
      return new Response(JSON.stringify({ id: 'g1', updated_at: serverNow, files: { [GIST_FILENAME]: { content } } }), { status: 200 });
    }) as unknown as typeof fetch;
    vi.stubGlobal('fetch', fetcher);
    useVaultStore.getState().updateSyncConfig({ gistId: '' });
    const state = useVaultStore.getState();
    await pushEncryptedVault(state.syncConfig, { ...state.getVaultSnapshot(), updatedAt: Date.now() + 60_000 }, PASS);
    useVaultStore.getState().updateSyncConfig({ gistId: 'g1' });
    armed = true;

    const err = await useVaultStore.getState().pullSync(PASS).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(GistSyncError);
    expect((err as GistSyncError).code).toBe('LOCAL_CHANGED');
    expect(useVaultStore.getState().identities.find((c) => c.id === maybankCard)?.label).toBe('Edited mid-pull');
  });
});

describe('30-day window counts every charge', () => {
  it('a monthly plan on day 1 charges twice between Feb 1 and Mar 3', () => {
    const items = getRenewalsWithin(
      [{ id: 'x', identityId: 'i', serviceId: 'x', serviceName: 'X', authMethod: 'direct', createdAt: 0, subscription: { isPaid: true, price: 10, cycle: 'monthly', renewalDay: 1 } }],
      [],
      30,
      new Date(2027, 1, 1),
    );
    expect(items.map((i) => i.countdown.daysUntil)).toEqual([0, 28]);
  });
});
