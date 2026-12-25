import { expect, it } from 'vitest';
import { isAdminPassword } from '../src/admin';

it('refuses wrong passwords', async () => {
  for (const wrong of ['', 'admin', '1234']) expect(await isAdminPassword(wrong)).toBe(false);
});
