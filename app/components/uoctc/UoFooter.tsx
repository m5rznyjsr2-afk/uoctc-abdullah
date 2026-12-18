import { HookSlot } from '@salla.sa/twilight-theme-engine/hooks';
import { useStore } from '@salla.sa/twilight-theme-engine/hooks/useStore';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import imgLogoFooter from '../../assets/uoctc/logo-footer.webp';
import { fill, useUoLocale, type UoLocale } from './i18n';
import { useLearningUrl } from './siteLinks';
import {
  emailAddress,
  phoneLink,
  registration,
  telegramHref,
  vatNumber,
  whatsappHref,
} from './storeContacts';
import {
  savedText,
  settingImage,
  settingRows,
  settingText,
  settingUrl,
  useThemeValues,
} from './themeSettings';
import { UoLink } from './UoLink';

/** A related body in the footer: its logo, its name, and the page its card opens ('' for none). */
export interface RelatedLink {
  logo: string;
  name: string;
  href: string;
}

/**
 * The «روابط ذات صلة» column, from the merchant's `footer_related_links` setting. The address is
 * a text in each language, so the Arabic and English pages can open a body's page in the
 * visitor's language; anything but a web address leaves that card without a link. Rows without
 * both a logo and a name are left out.
 */
export function relatedLinks(value: unknown, locale: UoLocale): RelatedLink[] {
  return settingRows(value).flatMap((fields) => {
    const logo = settingImage(fields.logo);
    const name = settingText(fields.name, locale);
    return logo && name ? [{ logo, name, href: settingUrl(fields.link, locale) }] : [];
  });
}

/**
 * Site footer from the prototype: logo, related bodies, contact, legal line, payment methods.
 * The related bodies come from a theme setting; while it is empty the column is not shown.
 * The e-mail, phone, WhatsApp, Telegram, commercial register (or freelance document) and VAT
 * number are the store's own, from its settings in Salla: each one shows only when the store
 * has it. The address and the learning platform are theme settings that keep the theme's
 * text and address while a store has never saved them, and hide once saved empty.
 */
export function UoFooter() {
  const { t } = useTranslation();
  const locale = useUoLocale();
  const english = locale === 'en';
  const values = useThemeValues();
  const related = relatedLinks(values.footer_related_links, locale);
  const learnUrl = useLearningUrl();
  const { contacts, settings } = useStore();
  const email = emailAddress(contacts?.email);
  const phone = phoneLink(contacts?.mobile) ?? phoneLink(contacts?.phone);
  const whatsapp = whatsappHref(contacts?.whatsapp);
  const telegram = telegramHref(contacts?.telegram);
  const address = savedText(
    values.footer_address,
    locale,
    t('uoctc.footer.address', 'الرياض، حي الشهداء، طريق الإمام عبدالله بن سعود')
  );
  const registered = registration(settings);
  const vat = vatNumber(settings);
  // The e-mail and phone are written left to right; they line up with the page's start side.
  const contactAlign = english ? 'left' : 'right';
  return (
    <div className="uo">
      <footer className="footer store-footer">
        <HookSlot name="footer:start" />
        <div className="wrap">
          <div
            className={`footgrid footer-aligned footer-independent${related.length ? '' : ' footer-no-related'}`}
          >
            <div className="footer-brand">
              <UoLink to="/" aria-label={t('uoctc.footer.home', 'الرئيسية')}>
                <img
                  alt={t('uoctc.brand.logo', 'شعار مركز اتحاد الكفاءات للتدريب')}
                  src={imgLogoFooter}
                  width={675}
                  height={675}
                  loading="lazy"
                />
              </UoLink>
            </div>
            {related.length ? (
              <div>
                <h3 className="foot-label footer-align-heading">
                  {t('uoctc.footer.related', 'روابط ذات صلة')}
                </h3>
                <div className="footer-logo-row">
                  {related.map((r, i) => {
                    const mark = (
                      <>
                        <span className="footer-mark-asset">
                          <img
                            src={r.logo}
                            alt={fill(t('uoctc.footer.logoOf', 'شعار {{name}}'), { name: r.name })}
                            width={130}
                            height={60}
                            loading="lazy"
                          />
                        </span>
                        <span className="footer-mark-label">
                          {r.name}
                          {r.href ? <span aria-hidden="true"> ↗</span> : null}
                        </span>
                      </>
                    );
                    const key = `${r.logo}-${i}`;
                    return r.href ? (
                      <a
                        key={key}
                        className="footer-mark"
                        href={r.href}
                        target="_blank"
                        rel="noopener"
                      >
                        {mark}
                      </a>
                    ) : (
                      <span key={key} className="footer-mark">
                        {mark}
                      </span>
                    );
                  })}
                </div>
              </div>
            ) : null}
            <div>
              <h3 className="foot-label footer-align-heading">
                {t('uoctc.footer.contact', 'تواصل معنا')}
              </h3>
              <div className="footer-contact-links">
                {email ? (
                  <a
                    className="footer-email-aligned"
                    dir="ltr"
                    href={`mailto:${email}`}
                    style={{ textAlign: contactAlign }}
                  >
                    {email}
                  </a>
                ) : null}
                {phone ? (
                  <a dir="ltr" href={phone.href} style={{ textAlign: contactAlign }}>
                    {phone.text}
                  </a>
                ) : null}
                {whatsapp ? (
                  <a href={whatsapp} rel="noopener" target="_blank">
                    {t('uoctc.footer.whatsapp', 'واتساب ↗')}
                  </a>
                ) : null}
                {telegram ? (
                  <a href={telegram} rel="noopener" target="_blank">
                    {t('uoctc.footer.telegram', 'تليجرام ↗')}
                  </a>
                ) : null}
                {learnUrl ? (
                  <a href={learnUrl} rel="noopener" target="_blank">
                    {t('uoctc.footer.learn', 'منصة التعلم ↗')}
                  </a>
                ) : null}
              </div>
            </div>
          </div>
          <div className="footer-legal">
            {address || registered || vat ? (
              <p className="footer-legal-line">
                {address ? <span>{address}</span> : null}
                {registered ? (
                  <span>
                    {registered.kind === 'cr'
                      ? t('uoctc.footer.cr', 'السجل التجاري:')
                      : t('uoctc.footer.freelance', 'وثيقة العمل الحر:')}{' '}
                    <bdi dir="ltr">{registered.number}</bdi>
                  </span>
                ) : null}
                {vat ? (
                  <span>
                    {t('uoctc.footer.vat', 'الرقم الضريبي:')} <bdi dir="ltr">{vat}</bdi>
                  </span>
                ) : null}
              </p>
            ) : null}
            <ul className="footer-pay" aria-label={t('uoctc.footer.pay', 'وسائل الدفع')}>
              <li className="footer-pay-label">{t('uoctc.footer.pay', 'وسائل الدفع')}</li>
              <li>{t('uoctc.footer.mada', 'مدى')}</li>
              <li>{t('uoctc.footer.cards', 'البطاقات الائتمانية')}</li>
              <li dir="ltr">Apple Pay</li>
              <li dir="ltr">STC Pay</li>
              <li dir="ltr">Samsung Pay</li>
              <li>{t('uoctc.footer.tabby', 'تابي')}</li>
              <li>{t('uoctc.footer.tamara', 'تمارا')}</li>
            </ul>
          </div>
          <div className="footnote">
            <p>
              © {new Date().getFullYear()} — {t('uoctc.footer.rights', 'جميع الحقوق محفوظة')}
            </p>
            <UoLink to="/">{t('uoctc.footer.top', 'العودة إلى الرئيسية ↑')}</UoLink>
          </div>
        </div>
        <HookSlot name="footer:end" />
      </footer>
    </div>
  );
}
