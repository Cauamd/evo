import { describe, expect, it } from 'vitest';
import { isUuid } from '../ids';

describe('isUuid', () => {
  it('aceita uuid e recusa o resto', () => {
    expect(isUuid('00000000-0000-0000-0000-000000000000')).toBe(true);
    expect(isUuid('3F2504E0-4F89-41D3-9A0C-0305E82C3301')).toBe(true);
    expect(isUuid('abc')).toBe(false);
    expect(isUuid('')).toBe(false);
    expect(isUuid(null)).toBe(false);
    expect(isUuid('00000000-0000-0000-0000-00000000000g')).toBe(false);
  });
});
