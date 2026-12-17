import { describe, expect, it, jest } from '@jest/globals';

jest.mock('expo-router', () => ({ router: {}, usePathname: () => '/' }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k }) }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
import { parentPath } from './HeaderBack';

describe('parentPath', () => {
  it('remonte vers la mission depuis un sous-écran', () => {
    expect(parentPath('/mission/abc/report')).toBe('/mission/abc');
    expect(parentPath('/mission/abc/chat')).toBe('/mission/abc');
  });
  it('revient à l’accueil sinon', () => {
    expect(parentPath('/mission/abc')).toBe('/');
    expect(parentPath('/report/xyz')).toBe('/');
    expect(parentPath('/request/new')).toBe('/');
  });
});
