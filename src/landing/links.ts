import { contact } from '../config/contact';

export type LinkId = 'email' | 'whatsapp' | 'github' | 'instagram';
export interface SocialLink { id: LinkId; label: string; detail: string; href: string }

/** Only details that are filled in and usable become buttons. */
export function socialLinks(c: typeof contact = contact): SocialLink[] {
  const links: SocialLink[] = [];
  const email = c.email.trim();
  const phone = c.whatsapp.replace(/\D/g, '');
  const github = c.github.trim().replace(/^@/, '');
  const instagram = c.instagram.trim().replace(/^@/, '');
  if (/^\S+@\S+\.\S+$/.test(email)) links.push({ id: 'email', label: 'Email Me', detail: email, href: `mailto:${email}` });
  if (phone.length >= 8) links.push({ id: 'whatsapp', label: 'WhatsApp Me', detail: `+${phone}`, href: `https://wa.me/${phone}` });
  if (github) links.push({ id: 'github', label: 'GitHub', detail: github, href: `https://github.com/${encodeURIComponent(github)}` });
  if (instagram) links.push({ id: 'instagram', label: 'Follow on Instagram', detail: `@${instagram}`, href: `https://instagram.com/${encodeURIComponent(instagram)}` });
  return links;
}
