import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEMO_IDENTITY_IDS } from '../data/demoSeed';
import { clearAllVaultStorage, loadPrePullSnapshot } from '../db/storage';
import { computeSubscriptionTotals, useVaultStore } from '../store/useVaultStore';
import { GIST_FILENAME, GistSyncError, pushEncryptedVault } from '../sync/gistSync';
import { sanitizeVaultData, type AppBinding, type VaultData } from '../types/vault';
import { describeError } from '../utils/errorMessages';
import { getRenewalCountdown, getSubscriptionCountdown } from '../utils/renewal';

const PASS = 'StoreSync#2026';

/** In-memory Gist that behaves like GitHub: server updated_at is always "now". */
function installFakeGist(opts: { status?: number } = {}) {
  let content = '';
  const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (opts.status) return new Response('{}', { status: opts.status });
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
  return { fetcher };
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
  // Treat demo data as real user data so first-sync rules don't special-case it.
  useVaultStore.setState({ isDemoData: false });
  useVaultStore.getState().updateSyncConfig({ provider: 'github', token: 'ghp_test', gistId: '' });
}

/** Simulates another device writing a newer vault to the same Gist. */
async function pushFromOtherDevice(mutate: (v: VaultData) => VaultData) {
  const state = useVaultStore.getState();
  const remoteVault = mutate({ ...state.getVaultSnapshot(), updatedAt: Date.now() + 60_000 });
  await pushEncryptedVault(state.syncConfig, remoteVault, PASS);
  return remoteVault;
}

describe('Store-level sync (pushSync / pullSync / runTwoWaySync)', () => {
  beforeEach(resetToDemo);
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('push then two-way sync is up to date, and the baseline is stored', async () => {
    installFakeGist();
    const store = useVaultStore.getState();
    const pushed = await store.pushSync(PASS);
    expect(pushed.created).toBe(true);
    const cfg = useVaultStore.getState().syncConfig;
    expect(cfg.gistId).toBe('g1');
    expect(cfg.lastRemoteUpdatedAt).toBe(useVaultStore.getState().updatedAt);

    const res = await useVaultStore.getState().runTwoWaySync(PASS);
    expect(res.action).toBe('up_to_date');
    expect(useVaultStore.getState().syncStatus).toBe('synced');
  });

  it('pulls a remote-only change, clears the undo stack, and the previous vault can be restored', async () => {
    installFakeGist();
    await useVaultStore.getState().pushSync(PASS);
    const localIdsBefore = useVaultStore.getState().identities.map((c) => c.id);

    await pushFromOtherDevice((v) => ({
      ...v,
      identities: v.identities.filter((c) => c.id !== DEMO_IDENTITY_IDS.gxbankCard),
      bindings: v.bindings.filter((b) => b.identityId !== DEMO_IDENTITY_IDS.gxbankCard),
    }));

    const res = await useVaultStore.getState().runTwoWaySync(PASS);
    expect(res.action).toBe('pulled');
    const after = useVaultStore.getState();
    expect(after.identities.some((c) => c.id === DEMO_IDENTITY_IDS.gxbankCard)).toBe(false);
    expect(after.undoStack).toEqual([]);

    expect(await loadPrePullSnapshot()).not.toBeNull();
    expect(await useVaultStore.getState().restorePreviousSnapshot()).toBe(true);
    expect(useVaultStore.getState().identities.map((c) => c.id)).toEqual(localIdsBefore);
  });

  it('a forced pull drops pending undo entries so they cannot resurrect stale data', async () => {
    installFakeGist();
    await useVaultStore.getState().pushSync(PASS);
    const victim = useVaultStore.getState().bindings[0];
    useVaultStore.getState().deleteBinding(victim.id);
    expect(useVaultStore.getState().undoStack).toHaveLength(1);

    await useVaultStore.getState().pullSync(PASS);
    expect(useVaultStore.getState().undoStack).toEqual([]);
    expect(useVaultStore.getState().undoLastDelete()).toBe(false);
  });

  it('reports a conflict when both sides changed, then resolves with use_remote', async () => {
    installFakeGist();
    await useVaultStore.getState().pushSync(PASS);
    await pushFromOtherDevice((v) => ({ ...v, bindings: v.bindings.slice(1) }));
    useVaultStore.getState().deleteBinding(useVaultStore.getState().bindings.at(-1)!.id);

    const conflict = await useVaultStore.getState().runTwoWaySync(PASS);
    expect(conflict.action).toBe('conflict');
    expect(useVaultStore.getState().syncStatus).toBe('conflict');

    const resolved = await useVaultStore.getState().runTwoWaySync(PASS, 'use_remote');
    expect(resolved.action).toBe('pulled');
    expect(useVaultStore.getState().syncStatus).toBe('synced');
  });

  it('auth failures surface as AUTH_FAILED with a localized message', async () => {
    installFakeGist({ status: 401 });
    const err = await useVaultStore.getState().pushSync(PASS).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(GistSyncError);
    expect((err as GistSyncError).code).toBe('AUTH_FAILED');
    expect(useVaultStore.getState().syncStatus).toBe('error');
    expect(describeError(err, 'zh', 'x')).toContain('令牌');
    expect(describeError(err, 'zh', 'x')).toContain('401');
    expect(describeError(new Error('boom'), 'zh', '操作失败')).toBe('操作失败');
  });
});

describe('Undo integrity', () => {
  beforeEach(resetToDemo);

  it('undoing an identity delete restores OAuth links that pointed at it', () => {
    const gmail = DEMO_IDENTITY_IDS.primaryGmail;
    const linked = useVaultStore
      .getState()
      .bindings.filter((b) => b.oauthProviderId === gmail && b.identityId !== gmail)
      .map((b) => b.id);
    // Demo data may have the OAuth links on Gmail's own bindings only; that still
    // exercises the path for any cross-identity link that exists.
    useVaultStore.getState().deleteIdentity(gmail);
    for (const id of linked) {
      expect(useVaultStore.getState().bindings.find((b) => b.id === id)?.oauthProviderId).toBeUndefined();
    }
    expect(useVaultStore.getState().undoLastDelete()).toBe(true);
    for (const id of linked) {
      expect(useVaultStore.getState().bindings.find((b) => b.id === id)?.oauthProviderId).toBe(gmail);
    }
  });

  it('records cleared OAuth links even when the binding belongs to another identity', () => {
    const gmail = DEMO_IDENTITY_IDS.primaryGmail;
    const sim = DEMO_IDENTITY_IDS.malaysiaMaxisSim;
    useVaultStore.getState().addBinding({
      identityId: sim,
      serviceId: 'notion',
      serviceName: 'Notion',
      authMethod: 'google',
      oauthProviderId: gmail,
    } as Parameters<ReturnType<typeof useVaultStore.getState>['addBinding']>[0]);
    const added = useVaultStore.getState().bindings.find(
      (b) => b.identityId === sim && b.serviceId === 'notion',
    ) as AppBinding;
    expect(added.oauthProviderId).toBe(gmail);

    useVaultStore.getState().deleteIdentity(gmail);
    expect(useVaultStore.getState().bindings.find((b) => b.id === added.id)?.oauthProviderId).toBeUndefined();
    useVaultStore.getState().undoLastDelete();
    expect(useVaultStore.getState().bindings.find((b) => b.id === added.id)?.oauthProviderId).toBe(gmail);
  });

  it('will not restore a binding whose identity has since been deleted', () => {
    const sim = DEMO_IDENTITY_IDS.malaysiaMaxisSim;
    const victim = useVaultStore.getState().bindings.find((b) => b.identityId === sim)!;
    useVaultStore.getState().deleteBinding(victim.id);
    useVaultStore.getState().deleteIdentity(sim);
    // Drop the identity's undo entry, leaving only the binding's.
    const identityEntry = useVaultStore.getState().undoStack.find((e) => e.kind === 'identity')!;
    useVaultStore.getState().dismissUndo(identityEntry.id);

    expect(useVaultStore.getState().undoLastDelete()).toBe(false);
    expect(useVaultStore.getState().bindings.some((b) => b.id === victim.id)).toBe(false);
    expect(useVaultStore.getState().bindings.every((b) => b.identityId !== sim)).toBe(true);
  });
});

describe('Billing math & import validation', () => {
  it('rounds the monthly total once, so yearly/12 amounts do not drift', () => {
    const mk = (id: string): AppBinding =>
      ({
        id,
        identityId: 'i1',
        serviceId: id,
        serviceName: id,
        authMethod: 'direct',
        subscription: { isPaid: true, price: 10, currency: 'MYR', cycle: 'yearly' },
        createdAt: 0,
      }) as AppBinding;
    const [t] = computeSubscriptionTotals([mk('a'), mk('b'), mk('c')]);
    expect(t.monthlyTotal).toBe(2.5); // per-step rounding used to give 2.49
    expect(t.yearlyTotal).toBe(30);
  });

  it('yearly plans count down to their month, and are not shown as monthly', () => {
    const now = new Date(2026, 0, 10); // 10 Jan 2026
    const yearly = getSubscriptionCountdown(
      { isPaid: true, cycle: 'yearly', renewalDay: 15, renewalMonth: 3 },
      now,
    );
    expect(yearly?.nextDate.getMonth()).toBe(2);
    expect(yearly?.daysUntil).toBe(64);
    expect(yearly?.renewalMonth).toBe(3);
    // Yearly without a month: unknown date → no fake monthly countdown
    expect(getSubscriptionCountdown({ isPaid: true, cycle: 'yearly', renewalDay: 15 }, now)).toBeNull();
    // Monthly unchanged
    expect(getSubscriptionCountdown({ isPaid: true, cycle: 'monthly', renewalDay: 15 }, now)?.daysUntil).toBe(5);
    // Past this year's date → next year
    expect(getRenewalCountdown(5, now, 1)?.nextDate.getFullYear()).toBe(2027);
  });

  it('import drops unknown currencies, cycles and out-of-range months', () => {
    const clean = sanitizeVaultData({
      version: 1,
      updatedAt: 1,
      isDemoData: false,
      identities: [{ id: 'i1', type: 'email', label: 'x', identifier: 'a@b.c', order: 0, createdAt: 0 }],
      bindings: [
        {
          id: 'b1',
          identityId: 'i1',
          serviceId: 's',
          serviceName: 'S',
          authMethod: 'direct',
          createdAt: 0,
          subscription: { isPaid: true, price: 5, currency: 'XYZ', cycle: 'weekly', renewalMonth: 13 },
        },
      ],
    } as unknown as VaultData);
    const sub = clean.bindings[0].subscription!;
    expect(sub.currency).toBeUndefined();
    expect(sub.cycle).toBeUndefined();
    expect(sub.renewalMonth).toBeUndefined();
    expect(sub.price).toBe(5);
  });
});
