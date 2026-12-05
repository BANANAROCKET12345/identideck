import { describe, expect, it } from 'vitest';
import { formatExpiryInput } from '../utils/cardInput';

describe('card expiry on a numeric keypad', () => {
  it('inserts the slash after the month and keeps only four digits', () => {
    expect(formatExpiryInput('1')).toBe('1');
    expect(formatExpiryInput('12')).toBe('12');
    expect(formatExpiryInput('122')).toBe('12/2');
    expect(formatExpiryInput('1227')).toBe('12/27');
    expect(formatExpiryInput('12/279')).toBe('12/27');
  });

  it('backspace past the slash is not undone, and a typed slash pads the month', () => {
    expect(formatExpiryInput('12/')).toBe('12');
    expect(formatExpiryInput('3/27')).toBe('03/27');
    expect(formatExpiryInput('ab')).toBe('');
  });
});
