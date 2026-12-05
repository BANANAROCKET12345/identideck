import { describe, expect, it } from 'vitest';
import { parsePastedServices } from '../utils/pasteImport';

const byId = (text: string) =>
  Object.fromEntries(parsePastedServices(text).items.map((i) => [i.service.id, i]));

describe('parsePastedServices — paste to recognize', () => {
  it('finds services with prices, currencies and renewal days on separate lines', () => {
    const r = byId(`Netflix RM54.90 每月3号
Spotify Premium USD 11.99 renews on the 21st
ChatGPT Plus $20/mo day 8
B站大会员 ¥25 15日`);
    expect(r.netflix).toMatchObject({ price: 54.9, currency: 'MYR', cycle: 'monthly', renewalDay: 3 });
    expect(r.spotify).toMatchObject({ price: 11.99, currency: 'USD', renewalDay: 21 });
    expect(r.openai).toMatchObject({ price: 20, currency: 'USD', cycle: 'monthly', renewalDay: 8 });
    expect(r.bilibili).toMatchObject({ price: 25, currency: 'CNY', renewalDay: 15 });
  });

  it('splits several services on one line and keeps each price with its own app', () => {
    const r = byId('Netflix RM 54.90, Spotify S$9.98, YouTube Music RM16.90');
    expect(r.netflix).toMatchObject({ price: 54.9, currency: 'MYR' });
    expect(r.spotify).toMatchObject({ price: 9.98, currency: 'SGD' });
    // Longest match wins: YouTube Music, not YouTube
    expect(r['youtube-music']).toMatchObject({ price: 16.9, currency: 'MYR' });
    expect(r.youtube).toBeUndefined();
  });

  it('reads yearly plans with a date as renewal month + day', () => {
    const r = byId('iCloud+ 每年 RM 39.90 2026-03-15');
    expect(r['apple-icloud']).toMatchObject({ cycle: 'yearly', price: 39.9, renewalMonth: 3, renewalDay: 15 });
  });

  it('accepts a bare list of apps without prices', () => {
    const { items } = parsePastedServices('notion\ngithub\nshopee');
    expect(items.map((i) => i.service.id).sort()).toEqual(['github', 'notion', 'shopee-my'].sort());
    expect(items.every((i) => i.price === undefined)).toBe(true);
  });

  it('turns unknown domains into custom apps, and reports lines it could not read', () => {
    const { items, unmatched } = parsePastedServices('linear.app USD 8\ngrocery run 23.50\n');
    const custom = items.find((i) => i.service.domain === 'linear.app');
    expect(custom).toMatchObject({ price: 8, currency: 'USD' });
    expect(unmatched).toEqual(['grocery run 23.50']);
  });

  it('does not match generic words or numbers that look like domains', () => {
    const { items } = parsePastedServices('my bank card payment 54.90\nFORM 12 submitted');
    expect(items).toEqual([]);
  });

  it('ignores impossible days and months', () => {
    const r = byId('Netflix RM54.90 day 45');
    expect(r.netflix.renewalDay).toBeUndefined();
  });
});
