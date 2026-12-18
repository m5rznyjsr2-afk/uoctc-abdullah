import { describe, expect, it } from 'vitest';
import {
  emailAddress,
  phoneLink,
  registration,
  storeText,
  telegramHref,
  vatNumber,
  whatsappHref,
} from '../../../app/components/uoctc/storeContacts';

/**
 * The footer's contact and legal details come from the store's own data (`useStore()`), as
 * the store settings API sends them: the live store's are `+966…` numbers, its commercial
 * register arrives as a number; the review store has a toll-free number, a bare Telegram
 * username and no WhatsApp, commercial register or VAT number.
 */

describe('storeText', () => {
  it('reads strings trimmed and numbers written out; nothing else', () => {
    expect(storeText('  7041858379 ')).toBe('7041858379');
    expect(storeText(7041858379)).toBe('7041858379');
    expect(storeText(310468354200003)).toBe('310468354200003');
    expect(storeText(null)).toBe('');
    expect(storeText(undefined)).toBe('');
    expect(storeText(Number.NaN)).toBe('');
    expect(storeText({ number: '1' })).toBe('');
  });
});

describe('emailAddress', () => {
  it('keeps an address and drops anything that is not one', () => {
    expect(emailAddress('uoctc@hotmail.com')).toBe('uoctc@hotmail.com');
    expect(emailAddress(' support@salla.dev ')).toBe('support@salla.dev');
    expect(emailAddress('')).toBe('');
    expect(emailAddress(undefined)).toBe('');
    expect(emailAddress('not an address')).toBe('');
    expect(emailAddress('a b@example.com')).toBe('');
  });
});

describe('phoneLink', () => {
  const live = { text: '+966 53 940 2027', href: 'tel:+966539402027' };

  it('writes a Saudi mobile number +966 5X XXX XXXX from each of its usual forms', () => {
    expect(phoneLink('+966539402027')).toEqual(live);
    expect(phoneLink('966539402027')).toEqual(live);
    expect(phoneLink('0539402027')).toEqual(live);
    expect(phoneLink(' +966 53 940 2027 ')).toEqual(live);
    expect(phoneLink('053-940-2027')).toEqual(live);
    expect(phoneLink('٠٥٣٩٤٠٢٠٢٧')).toEqual(live);
    expect(phoneLink(966539402027)).toEqual(live);
  });

  it('shows any other number as given and calls its digits', () => {
    expect(phoneLink('8001111210')).toEqual({ text: '8001111210', href: 'tel:8001111210' });
    expect(phoneLink('011 000 0000')).toEqual({ text: '011 000 0000', href: 'tel:0110000000' });
    expect(phoneLink('+1 (555) 010-0000')).toEqual({
      text: '+1 (555) 010-0000',
      href: 'tel:+15550100000',
    });
    // Not a mobile: a Saudi landline in international form, and a mobile with a digit too many.
    expect(phoneLink('+966110000000')).toEqual({ text: '+966110000000', href: 'tel:+966110000000' });
    expect(phoneLink('05394020271')).toEqual({ text: '05394020271', href: 'tel:05394020271' });
  });

  it('is null without a number', () => {
    expect(phoneLink('')).toBeNull();
    expect(phoneLink(undefined)).toBeNull();
    expect(phoneLink(null)).toBeNull();
    expect(phoneLink('—')).toBeNull();
  });
});

describe('whatsappHref', () => {
  it('opens wa.me on the international digits of a number', () => {
    expect(whatsappHref('+966539402027')).toBe('https://wa.me/966539402027');
    expect(whatsappHref('966539402027')).toBe('https://wa.me/966539402027');
    expect(whatsappHref('0539402027')).toBe('https://wa.me/966539402027');
    expect(whatsappHref('+966 53 940 2027')).toBe('https://wa.me/966539402027');
    expect(whatsappHref('+44 7911 123456')).toBe('https://wa.me/447911123456');
  });

  it('keeps a web address and refuses any other kind of link', () => {
    expect(whatsappHref('https://wa.me/966539402027')).toBe('https://wa.me/966539402027');
    expect(whatsappHref('http://wa.me/966539402027')).toBe('http://wa.me/966539402027');
    expect(whatsappHref('javascript:alert(1)')).toBe('');
    expect(whatsappHref('whatsapp://send?phone=966539402027')).toBe('');
    expect(whatsappHref('data:text/html,hi')).toBe('');
    expect(whatsappHref('wa.me/966539402027')).toBe('');
  });

  it('is empty without a value', () => {
    expect(whatsappHref(undefined)).toBe('');
    expect(whatsappHref('')).toBe('');
    expect(whatsappHref(' + ')).toBe('');
  });
});

describe('telegramHref', () => {
  it('opens t.me on a username, with or without its @', () => {
    expect(telegramHref('SallaDev')).toBe('https://t.me/SallaDev');
    expect(telegramHref('@acme_store')).toBe('https://t.me/acme_store');
  });

  it('keeps an https address and refuses any other kind of link', () => {
    expect(telegramHref('https://t.me/SallaDev')).toBe('https://t.me/SallaDev');
    expect(telegramHref('http://t.me/SallaDev')).toBe('');
    expect(telegramHref('javascript:alert(1)')).toBe('');
    expect(telegramHref('tg://resolve?domain=SallaDev')).toBe('');
    expect(telegramHref('t.me/SallaDev')).toBe('');
  });

  it('is empty for nothing, or for what no username can be', () => {
    expect(telegramHref(undefined)).toBe('');
    expect(telegramHref('')).toBe('');
    expect(telegramHref('@')).toBe('');
    expect(telegramHref('1abc')).toBe('');
    expect(telegramHref('two words')).toBe('');
  });
});

describe('registration and vatNumber', () => {
  it('read the live store: its commercial register as the API sends it (a number), and its VAT', () => {
    const settings = {
      commercial_number: 7041858379,
      freelance_number: null,
      tax: { number: '310468354200003', taxable_prices_enabled: true },
    };
    expect(registration(settings)).toEqual({ kind: 'cr', number: '7041858379' });
    expect(vatNumber(settings)).toBe('310468354200003');
  });

  it('read the freelance document when there is no commercial register', () => {
    expect(registration({ commercial_number: null, freelance_number: 'FL-123456' })).toEqual({
      kind: 'freelance',
      number: 'FL-123456',
    });
    expect(registration({ commercial_number: '  ', freelance_number: 987654 })).toEqual({
      kind: 'freelance',
      number: '987654',
    });
  });

  it('read nothing for the review store, or for a store without settings', () => {
    const settings = {
      commercial_number: null,
      freelance_number: null,
      tax: { number: null, certificate: null, taxable_prices_enabled: false },
    };
    expect(registration(settings)).toBeNull();
    expect(vatNumber(settings)).toBe('');
    expect(registration(undefined)).toBeNull();
    expect(vatNumber(undefined)).toBe('');
    expect(vatNumber({ tax: null })).toBe('');
  });
});
