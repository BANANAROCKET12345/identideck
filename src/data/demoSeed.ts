import { VAULT_SCHEMA_VERSION, type VaultData } from '../types/vault';

export const DEMO_IDENTITY_IDS = {
  primaryGmail: 'demo-id-gmail-primary',
  workIcloud: 'demo-id-icloud-apple',
  malaysiaMaxisSim: 'demo-id-sim-maxis',
  maybankCard: 'demo-bank-maybank',
  gxbankCard: 'demo-bank-gxbank',
} as const;

export function createDemoVault(): VaultData {
  const now = Date.now();
  const day = 86_400_000;

  return {
    version: VAULT_SCHEMA_VERSION,
    updatedAt: now,
    isDemoData: true,
    identities: [
      {
        id: DEMO_IDENTITY_IDS.primaryGmail,
        type: 'email',
        label: '主力个人邮箱',
        identifier: 'roy.dev@gmail.com',
        provider: 'gmail',
        cardTheme: 'titanium',
        order: 0,
        createdAt: now - 30 * day,
      },
      {
        id: DEMO_IDENTITY_IDS.workIcloud,
        type: 'email',
        label: 'Apple 生态 & 订阅邮箱',
        identifier: 'roy.studio@icloud.com',
        provider: 'icloud',
        cardTheme: 'navy',
        order: 1,
        createdAt: now - 28 * day,
      },
      {
        id: DEMO_IDENTITY_IDS.malaysiaMaxisSim,
        type: 'phone',
        label: '马来西亚主力号码',
        identifier: '+60 12-345 6789',
        provider: 'maxis',
        cardTheme: 'emerald',
        simCarrier: 'MAXIS 5G',
        simCountryCode: '+60',
        order: 2,
        createdAt: now - 25 * day,
      },
      {
        id: DEMO_IDENTITY_IDS.maybankCard,
        type: 'bank',
        label: 'Maybank MAE Visa',
        identifier: '•••• 4829',
        provider: 'maybank',
        bankId: 'maybank',
        bankName: 'Maybank MAE',
        cardLast4: '4829',
        cardNetwork: 'visa',
        cardKind: 'debit',
        cardExpiry: '09/29',
        cardTheme: 'amber',
        order: 3,
        createdAt: now - 24 * day,
      },
      {
        id: DEMO_IDENTITY_IDS.gxbankCard,
        type: 'bank',
        label: 'GXBank Debit',
        identifier: '•••• 8021',
        provider: 'gxbank',
        bankId: 'gxbank',
        bankName: 'GXBank',
        cardLast4: '8021',
        cardNetwork: 'mastercard',
        cardKind: 'debit',
        cardExpiry: '11/28',
        cardTheme: 'titanium',
        order: 4,
        createdAt: now - 22 * day,
      },
    ],
    bindings: [
      {
        id: 'demo-bind-chatgpt',
        identityId: DEMO_IDENTITY_IDS.primaryGmail,
        serviceId: 'openai',
        serviceName: 'OpenAI / ChatGPT',
        serviceDomain: 'chatgpt.com',
        accountName: 'Roy Personal',
        authMethod: 'google',
        oauthProviderId: DEMO_IDENTITY_IDS.primaryGmail,
        subscription: {
          isPaid: true,
          planName: 'Plus',
          price: 99.9,
          currency: 'MYR',
          cycle: 'monthly',
          renewalDay: 15,
          paymentCardId: DEMO_IDENTITY_IDS.maybankCard,
        },
        note: '主力 AI 对话与编程助手，勿在其它邮箱重复开通',
        createdAt: now - 20 * day,
      },
      {
        id: 'demo-bind-claude',
        identityId: DEMO_IDENTITY_IDS.primaryGmail,
        serviceId: 'claude',
        serviceName: 'Claude',
        serviceDomain: 'claude.ai',
        accountName: 'roy.dev',
        authMethod: 'google',
        oauthProviderId: DEMO_IDENTITY_IDS.primaryGmail,
        subscription: {
          isPaid: true,
          planName: 'Pro',
          price: 89.9,
          currency: 'MYR',
          cycle: 'monthly',
          renewalDay: 8,
          paymentCardId: DEMO_IDENTITY_IDS.maybankCard,
        },
        note: '长文档与架构分析主力号',
        createdAt: now - 18 * day,
      },
      {
        id: 'demo-bind-github',
        identityId: DEMO_IDENTITY_IDS.primaryGmail,
        serviceId: 'github',
        serviceName: 'GitHub',
        serviceDomain: 'github.com',
        accountName: '@roy-dev',
        authMethod: 'direct',
        note: '开源仓库 + IdentiDeck 私有 Gist 同步源',
        createdAt: now - 16 * day,
      },
      {
        id: 'demo-bind-steam',
        identityId: DEMO_IDENTITY_IDS.primaryGmail,
        serviceId: 'steam',
        serviceName: 'Steam',
        serviceDomain: 'store.steampowered.com',
        accountName: 'RoyTouge',
        authMethod: 'direct',
        note: '马来西亚区账号，开启 Steam Guard',
        createdAt: now - 15 * day,
      },
      {
        id: 'demo-bind-spotify',
        identityId: DEMO_IDENTITY_IDS.workIcloud,
        serviceId: 'spotify',
        serviceName: 'Spotify',
        serviceDomain: 'spotify.com',
        accountName: 'Roy Apple ID',
        authMethod: 'apple',
        oauthProviderId: DEMO_IDENTITY_IDS.workIcloud,
        subscription: {
          isPaid: true,
          planName: 'Individual',
          price: 15.9,
          currency: 'MYR',
          cycle: 'monthly',
          renewalDay: 22,
          paymentCardId: DEMO_IDENTITY_IDS.gxbankCard,
        },
        note: 'Apple 登录绑定，车机 CarPlay 常用',
        createdAt: now - 14 * day,
      },
      {
        id: 'demo-bind-icloud-plus',
        identityId: DEMO_IDENTITY_IDS.workIcloud,
        serviceId: 'apple-icloud',
        serviceName: 'Apple iCloud',
        serviceDomain: 'icloud.com',
        accountName: 'iPhone 17 Pro Max',
        authMethod: 'direct',
        subscription: {
          isPaid: true,
          planName: 'iCloud+ 200GB',
          price: 11.9,
          currency: 'MYR',
          cycle: 'monthly',
          renewalDay: 3,
          paymentCardId: DEMO_IDENTITY_IDS.maybankCard,
        },
        note: '相册与设备备份',
        createdAt: now - 12 * day,
      },
      {
        id: 'demo-bind-notion',
        identityId: DEMO_IDENTITY_IDS.workIcloud,
        serviceId: 'notion',
        serviceName: 'Notion',
        serviceDomain: 'notion.so',
        accountName: 'Roy Studio',
        authMethod: 'apple',
        oauthProviderId: DEMO_IDENTITY_IDS.workIcloud,
        note: '使用 Apple ID 快捷登录',
        createdAt: now - 10 * day,
      },
      {
        id: 'demo-bind-tng',
        identityId: DEMO_IDENTITY_IDS.malaysiaMaxisSim,
        serviceId: 'tng-ewallet',
        serviceName: "Touch 'n Go eWallet",
        serviceDomain: 'tngdigital.com.my',
        authMethod: 'phone_otp',
        note: '日常高速 RFID 与 DuitNow QR 扫码',
        createdAt: now - 9 * day,
      },
      {
        id: 'demo-bind-grab',
        identityId: DEMO_IDENTITY_IDS.malaysiaMaxisSim,
        serviceId: 'grab',
        serviceName: 'Grab',
        serviceDomain: 'grab.com',
        authMethod: 'phone_otp',
        subscription: {
          isPaid: true,
          planName: 'GrabUnlimited',
          price: 4.9,
          currency: 'MYR',
          cycle: 'monthly',
          renewalDay: 19,
          paymentCardId: DEMO_IDENTITY_IDS.gxbankCard,
        },
        note: '外卖免运与打车绑定主号',
        createdAt: now - 7 * day,
      },
      {
        id: 'demo-bind-maybank',
        identityId: DEMO_IDENTITY_IDS.malaysiaMaxisSim,
        serviceId: 'maybank-mae',
        serviceName: 'Maybank MAE',
        serviceDomain: 'maybank2u.com.my',
        authMethod: 'phone_otp',
        note: 'Secure2u 手机验证绑定，换号务必优先迁移',
        createdAt: now - 5 * day,
      },
    ],
  };
}

/** Demo cards and bindings all use ids starting with "demo-". */
export function isDemoId(id: string): boolean {
  return id.startsWith('demo-');
}

/** True if the user added any card or app of their own (even on top of the demo). */
export function hasUserItems(vault: Pick<VaultData, 'identities' | 'bindings'>): boolean {
  return vault.identities.some((c) => !isDemoId(c.id)) || vault.bindings.some((b) => !isDemoId(b.id));
}

/** Only demo items, none of them ever edited: safe to replace with a newer demo. */
export function isPristineDemo(vault: Pick<VaultData, 'identities' | 'bindings'>): boolean {
  return (
    !hasUserItems(vault) &&
    vault.identities.every((c) => c.updatedAt === undefined) &&
    vault.bindings.every((b) => b.updatedAt === undefined)
  );
}
