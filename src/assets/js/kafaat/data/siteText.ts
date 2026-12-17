import type { UoLocale } from '../i18n';

/**
 * No longer read by the pages: these texts moved word for word to the locale files
 * (`uoctc.nav.*`, `uoctc.issuers.*`), which the pages read. The file stays until the owner
 * decides on removing it.
 *
 * English for the site data in `site.ts`. The Arabic values there stay the keys the pages
 * filter and match on; these functions only give the text to show. In Arabic each returns its
 * input unchanged. Fields and specialties of the training taxonomy are not here: they are the
 * store's categories and keep their store names.
 */

const NAV_EN: Record<string, string> = {
  '/about': 'About Us',
  '/training': 'Training & Development',
  '/certifications': 'Professional Certifications',
  '/professional': 'Career Services',
  '/business': 'Business Solutions',
  '/resources': 'Knowledge & Resources',
};

/** Awarding bodies, by short name: [English name, fields]. */
const ISSUERS_EN: Record<string, [name: string, field: string]> = {
  PMI: ['Project Management Institute', 'Project, program and portfolio management'],
  NEBOSH: [
    'National Examination Board in Occupational Safety and Health',
    'Occupational health, safety and the environment',
  ],
  IOSH: [
    'Institution of Occupational Safety and Health',
    'Occupational safety and health, and professional development',
  ],
  ISC2: ['ISC2', 'Cybersecurity'],
  ISACA: ['ISACA', 'IT governance, audit, security and risk'],
  ASQ: [
    'American Society for Quality',
    'Quality, process improvement and organizational excellence',
  ],
  SHRM: ['Society for Human Resource Management', 'Human resources'],
  CIPD: [
    'Chartered Institute of Personnel and Development',
    'Human resources, learning and development',
  ],
  'CFA Institute': ['CFA Institute', 'Finance and investment'],
  PeopleCert: ['PeopleCert', 'Project management and IT service management'],
  'The IIA': ['The Institute of Internal Auditors', 'Internal audit, risk and governance'],
  PECB: ['PECB', 'Management systems, audit and risk'],
  CMI: ['Chartered Management Institute', 'Management and leadership'],
  ICMA: [
    'International City/County Management Association',
    'Public administration and local government',
  ],
  CIWEM: [
    'Chartered Institution of Water and Environmental Management',
    'Environment, sustainability and environmental engineering',
  ],
  IIBA: ['International Institute of Business Analysis', 'Business and data analysis'],
  IMA: ['Institute of Management Accountants', 'Management accounting and finance'],
  CIPS: ['Chartered Institute of Procurement & Supply', 'Procurement and supply chain'],
};

const ISSUER_NOTES_EN: Record<string, string[]> = {
  PMI: [
    'A professional body that develops project management standards and awards certifications for different career stages.',
    'Examples include the PMP for project managers and the CAPM for foundational knowledge of the field.',
  ],
  NEBOSH: [
    'An awarding body for qualifications in occupational health and safety, risk management and the environment.',
    'Its qualifications include general certificates in occupational health and safety and advanced diplomas.',
  ],
  IOSH: [
    'A professional body for occupational safety and health that offers qualifications and development paths for practitioners.',
    'The IOSH directory separates regulated qualifications, training courses and membership grades.',
  ],
  ISC2: [
    'A professional body that awards cybersecurity certifications across different levels of experience.',
    'Examples include the CC for those entering the field and the CISSP for experienced practitioners.',
  ],
  ISACA: [
    'A professional body focused on IT governance, systems audit, risk management and information security.',
    'Examples include the CISA for information systems audit and the CISM for information security management.',
  ],
  ASQ: [
    'A professional society dedicated to quality, auditing and process improvement.',
    'Its certifications include paths such as quality engineering and quality auditing.',
  ],
  SHRM: [
    'A professional society focused on the practice and management of human resources.',
    'It offers the SHRM-CP for professional roles and the SHRM-SCP for strategic roles.',
  ],
  CIPD: [
    'A professional body for human resources, learning and development.',
    'Its qualifications cover foundation, intermediate and advanced levels, depending on the path.',
  ],
  'CFA Institute': [
    'A professional organization for investment analysis, asset management and professional ethics.',
    'The CFA Program is a multi-level path in investment; review its professional requirements as well as the exams.',
  ],
  PeopleCert: [
    'An organization that runs exams and professional certifications in project management and IT service management.',
    'The paths it examines include PRINCE2 and ITIL.',
  ],
  'The IIA': [
    'A professional body for internal audit, governance and risk.',
    'Examples include the Certified Internal Auditor (CIA) certification.',
  ],
  PECB: [
    'An organization that awards professional certifications in management systems, auditing and risk.',
    'It offers paths such as Lead Auditor and Lead Implementer for a number of ISO standards.',
  ],
  CMI: [
    'A professional institute specializing in management, leadership and manager development.',
    'It offers qualifications at several levels; the right level depends on experience and responsibility.',
  ],
  ICMA: [
    'A professional association for local government and city and county management.',
    'It runs a voluntary credentialing program for local government managers, subject to its requirements.',
  ],
  CIWEM: [
    'A professional institution for water and environmental management and environmental engineering.',
    'Its paths include professional registrations in the environment, based on the qualifications and experience required.',
  ],
  IIBA: [
    'An international institute dedicated to business analysis and the development of its practice.',
    'Its certifications cover different stages, including the ECBA for foundational knowledge and the CBAP for experienced practitioners.',
  ],
  IMA: [
    'A professional association for management accounting and finance within organizations.',
    'Its best-known certification is the CMA in management accounting.',
  ],
  CIPS: [
    'A professional body for procurement and supply management.',
    'It offers tiered qualifications in procurement and supply chain, from foundation certificates to diplomas.',
  ],
};

/** English text when the page is English and a translation exists; else the Arabic as given. */
function pick(locale: UoLocale, arabic: string, english: string | undefined): string {
  return locale === 'en' && english ? english : arabic;
}

export function navLabel(path: string, arabic: string, locale: UoLocale): string {
  return pick(locale, arabic, NAV_EN[path]);
}

export function issuerName(short: string, arabic: string, locale: UoLocale): string {
  return pick(locale, arabic, ISSUERS_EN[short]?.[0]);
}

export function issuerField(short: string, arabic: string, locale: UoLocale): string {
  return pick(locale, arabic, ISSUERS_EN[short]?.[1]);
}

export function issuerNotesFor(
  short: string,
  arabic: string[] | undefined,
  locale: UoLocale
): string[] | undefined {
  return locale === 'en' ? (ISSUER_NOTES_EN[short] ?? arabic) : arabic;
}

/** Every Arabic key above has its English text: checked by the tests. */
export const SITE_TEXT_EN = {
  nav: NAV_EN,
  issuers: ISSUERS_EN,
  issuerNotes: ISSUER_NOTES_EN,
};
