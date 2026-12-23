import { expect, it } from 'vitest';
import { socialLinks } from './links';

const blank = { name: 'A', email: '', whatsapp: '', github: '', instagram: '' };

it('hides anything not filled in or unusable', () => {
  expect(socialLinks(blank)).toEqual([]);
  expect(socialLinks({ ...blank, email: 'not an email', whatsapp: '12' })).toEqual([]);
});

it('builds the right address for each network', () => {
  const links = socialLinks({ ...blank, email: 'a@b.co', whatsapp: '+92 300-1234567', github: '@me', instagram: 'harr.y_x11' });
  expect(links.map((l) => l.href)).toEqual([
    'mailto:a@b.co', 'https://wa.me/923001234567', 'https://github.com/me', 'https://instagram.com/harr.y_x11',
  ]);
});
