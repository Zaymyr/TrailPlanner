import { describe, expect, it } from 'vitest';

import { fr } from '../locales/fr';
import {
  buildRacebookRequestMailto,
  buildRacebookRequestMessage,
  canRequestRacebook,
  getOrganizerContactEmail,
  getOrganizerContactPage,
} from './racebookRequest';

const NOW = new Date(2026, 11, 28, 10);

describe('getOrganizerContactEmail', () => {
  it('reads the contact address of the event', () => {
    expect(getOrganizerContactEmail({ contactEmail: ' contact@trail.fr ' })).toBe('contact@trail.fr');
    expect(getOrganizerContactEmail({ organizerContact: { email: 'club@trail.fr' } })).toBe('club@trail.fr');
  });

  it('ignores registration addresses and unusable values', () => {
    expect(getOrganizerContactEmail({ registrationEmail: 'billetterie@trail.fr' })).toBeNull();
    expect(getOrganizerContactEmail({ contactEmail: 'a@trail.fr?bcc=b@trail.fr' })).toBeNull();
    expect(getOrganizerContactEmail({ contactEmail: 'a@trail.fr, b@trail.fr' })).toBeNull();
    expect(getOrganizerContactEmail(null)).toBeNull();
  });
});

describe('getOrganizerContactPage', () => {
  it('prefers the contact page, then the race site', () => {
    const website = { name: 'Trail', website_url: 'https://trail.fr' };
    expect(getOrganizerContactPage({ ...website, organizer_details: { organizerContact: { contactPage: 'https://trail.fr/contact' } } })).toBe('https://trail.fr/contact');
    expect(getOrganizerContactPage(website)).toBe('https://trail.fr');
    expect(getOrganizerContactPage({ name: 'Trail', website_url: 'javascript:alert(1)' })).toBeNull();
  });
});

describe('canRequestRacebook', () => {
  const race = (race_date: string | null, livret = false) => ({ race_date, livret });
  const hasLivret = (item: { livret: boolean }) => item.livret;

  it('is offered while a race is to come without any Livret', () => {
    expect(canRequestRacebook([race('2027-05-01'), race('2027-05-02')], null, hasLivret, NOW)).toBe(true);
    expect(canRequestRacebook([race('2026-12-28')], null, hasLivret, NOW)).toBe(true);
    expect(canRequestRacebook([race(null)], '2027-05-01', hasLivret, NOW)).toBe(true);
  });

  it('is not offered once one upcoming format has its Livret, or when the race is over', () => {
    expect(canRequestRacebook([race('2027-05-01'), race('2027-05-01', true)], null, hasLivret, NOW)).toBe(false);
    expect(canRequestRacebook([race('2026-12-20')], null, hasLivret, NOW)).toBe(false);
  });

  it('ignores the Livret of a finished edition', () => {
    expect(canRequestRacebook([race('2026-12-20', true), race('2027-12-19')], null, hasLivret, NOW)).toBe(true);
  });
});

describe('racebook request mail', () => {
  const message = buildRacebookRequestMessage(
    { name: "Trail d'Été & $& Cie", slug: 'trail-ete' },
    { subject: fr.catalog.racebookRequestMailSubject, body: fr.catalog.racebookRequestMailBody },
  );

  it('fills in the race name and the short link, alone on its line', () => {
    expect(message.subject).toContain("Trail d'Été & $& Cie");
    // Mail apps turn a bare URL into a link: nothing may touch it.
    expect(message.body.split('\n')).toContain('https://pace-yourself.com/livret/trail-ete');
    expect(`${message.subject}${message.body}`).not.toMatch(/\{\w+\}/);
  });

  it('round-trips through the mailto link, with or without an address', () => {
    const link = buildRacebookRequestMailto('contact@trail.fr', message);
    expect(link.startsWith('mailto:contact@trail.fr?subject=')).toBe(true);
    const params = new Map(link.split('?')[1].split('&').map((pair) => pair.split('=') as [string, string]));
    expect(decodeURIComponent(params.get('subject') ?? '')).toBe(message.subject);
    expect(decodeURIComponent(params.get('body') ?? '').replace(/\r\n/g, '\n')).toBe(message.body);
    expect(buildRacebookRequestMailto(null, message).startsWith('mailto:?subject=')).toBe(true);
  });
});
