import { describe, expect, it } from 'vitest';
import { en, zhCN } from '../webview-ui/src/i18n/translations';

describe('i18n translations', () => {
  it('has identical key sets and non-empty strings for en and zh-CN', () => {
    const enKeys = Object.keys(en).sort();
    const zhKeys = Object.keys(zhCN).sort();
    expect(zhKeys).toEqual(enKeys);

    for (const key of enKeys as Array<keyof typeof en>) {
      expect(en[key].trim().length).toBeGreaterThan(0);
      expect(zhCN[key].trim().length).toBeGreaterThan(0);
    }
  });
});
