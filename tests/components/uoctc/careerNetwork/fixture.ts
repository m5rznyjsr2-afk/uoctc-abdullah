import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseCsv } from '../../../../app/components/uoctc/careerNetwork/csv';
import {
  buildNetwork,
  NETWORK_TABS,
  type TabKey,
} from '../../../../app/components/uoctc/careerNetwork/model';

/*
 * The merchant's sheet as the site reads it: one CSV per tab, written from the sheet's own
 * content (tests/fixtures/career-network/<gid>.csv). Tests add rows to show a change.
 */

// Tests run from the theme's root.
const dir = resolve(process.cwd(), 'tests/fixtures/career-network');

export type Tables = Record<TabKey, string[][]>;

/** The tabs of the sheet, each a fresh copy: header row first. */
export function sheetTables(): Tables {
  const tables = {} as Tables;
  for (const [key, { gid }] of Object.entries(NETWORK_TABS) as [TabKey, { gid: number }][])
    tables[key] = parseCsv(readFileSync(resolve(dir, `${gid}.csv`), 'utf8'));
  return tables;
}

/** A row of a tab from its column titles, the rest left empty. */
export function row(tables: Tables, tab: TabKey, cells: Record<string, string>): string[] {
  const header = tables[tab][0];
  const unknown = Object.keys(cells).filter((c) => !header.includes(c));
  if (unknown.length) throw new Error(`unknown columns in ${tab}: ${unknown.join(', ')}`);
  return header.map((h) => cells[h] ?? '');
}

export function addRows(tables: Tables, tab: TabKey, ...rows: Record<string, string>[]): Tables {
  tables[tab].push(...rows.map((cells) => row(tables, tab, cells)));
  return tables;
}

/** Change cells of the recommendation with this number. */
export function editRecommendation(tables: Tables, id: string, cells: Record<string, string>) {
  const rows = tables.recommendations;
  const target = rows.find((r, i) => i > 0 && r[0] === id);
  if (!target) throw new Error(`no recommendation ${id}`);
  for (const [column, value] of Object.entries(cells)) {
    const index = rows[0].indexOf(column);
    if (index < 0) throw new Error(`unknown column ${column}`);
    target[index] = value;
  }
  return tables;
}

export const network = (tables: Tables = sheetTables()) => buildNetwork(tables);

/**
 * «R007», the walkthrough: a new recommendation added from scratch, as the sheet holds it. Its
 * first point comes from the skills library (and rests on the library's evidence), the other two
 * are written here and cite their own, and the third is linked to a product. The specialty already
 * has advice of its own (ES041), so its priority puts it first.
 */
export function withR007(tables: Tables, status = 'مسودة'): Tables {
  addRows(tables, 'recommendations', {
    'رقم التوصية': 'R007',
    الحالة: status,
    المحرك: 'الاثنين',
    المجال: 'الإدارة والأعمال',
    التخصص: 'إدارة الجودة',
    الأولوية: '1',
    'المسار المقترح': 'مدقق أنظمة إدارة الجودة',
    العنوان: 'من فهم المواصفة إلى قيادة التدقيق',
    Title: 'From understanding the standard to leading audits',
    'لماذا تناسبه':
      'ISO 9001:2026 هو الإصدار الحالي من المواصفة، وحلّ محل ISO 9001:2015 مع الإبقاء على الهيكل الموحد لمواصفات أنظمة الإدارة. وشهادة المدقق الرئيسي لدى PECB مثلًا تشترط خبرة في إدارة الجودة وساعات في التدقيق، فابدأ بفهم المتطلبات وتطبيقها.',
    'Why it fits':
      'ISO 9001:2026 is the current edition of the standard, replacing ISO 9001:2015 and retaining the Harmonized Structure used across ISO management system standards. A lead auditor credential, at PECB for example, requires experience in quality management and audit hours, so start by understanding the requirements and applying them.',
    'أدلة لماذا تناسبه': 'ISO-9001-2026، PECB-9001LA-REQ',
    'الخطوة التالية':
      'اطّلع على الفروق بين ISO 9001:2026 وISO 9001:2015، ثم قارن نظام إدارة الجودة في جهة عملك بمتطلبات الإصدار الجديد: أين يستوفيها، وأين يحتاج إلى تحسين.',
    'Next step':
      'Review the differences between ISO 9001:2026 and ISO 9001:2015, then compare the quality management system where you work with the new edition’s requirements: where it already meets them and where improvements are needed.',
    'أدلة الخطوة التالية': 'ISO-9001-GAP',
  });
  addRows(
    tables,
    'points',
    {
      'رقم التوصية': 'R007',
      الترتيب: '1',
      النوع: 'مهارة',
      'مهارة من المكتبة': 'تحليل الفجوات وفق متطلبات ISO 9001',
    },
    {
      'رقم التوصية': 'R007',
      الترتيب: '2',
      النوع: 'خطوة عملية',
      النص: 'شارك في أنشطة التدقيق في جهة عملك، مثل تخطيط التدقيق وإجرائه في الموقع وكتابة تقاريره، ووثّق ساعاتها.',
      Text: 'Take part in audit activities where you work, such as planning an audit, conducting on-site audits and drafting audit reports, and log their hours.',
      لماذا:
        'تشترط شهادة المدقق الرئيسي ISO 9001 لدى PECB مثلًا خمس سنوات خبرة مهنية، منها سنتان في إدارة الجودة، و300 ساعة خبرة في تدقيق أنظمة الإدارة أو تقييمها، وتذكر PECB من أنشطة التدقيق: تخطيط التدقيق، وإجراءه في الموقع، وكتابة تقاريره. أما مستوى «المدقق المؤقت» فلا يشترط خبرة.',
      Why: 'An ISO 9001 lead auditor credential, at PECB for example, requires five years of professional experience, two of them in quality management, and 300 hours of management system audit or assessment experience; the audit activities PECB lists include planning an audit, drafting audit reports and conducting on-site audits. The Provisional Auditor level requires no experience.',
      الأدلة: 'PECB-9001LA-REQ',
    },
    {
      'رقم التوصية': 'R007',
      الترتيب: '3',
      النوع: 'شهادة',
      'شهادة من المكتبة': 'المدقق الرئيسي ISO 9001',
      'شرط أو خيار': 'خيار',
      لماذا:
        'خيار يفيدك إن أردت إجراء عمليات تدقيق أنظمة إدارة الجودة وقيادتها؛ فدورة المدقق الرئيسي لدى PECB مثلًا موجهة للمدققين الساعين إلى ذلك، وللمسؤولين عن الحفاظ على مطابقة متطلبات ISO 9001 في منشآتهم.',
      Why: "An option if you want to perform and lead QMS audits: PECB's lead auditor course, for example, is intended for auditors seeking to perform and lead QMS audits, and for individuals responsible for maintaining conformity to the requirements of ISO 9001 in an organization.",
      الأدلة: 'PECB-9001LA-WHO',
      // The number typed in Arabic digits, as a merchant may.
      'أرقام المنتجات': '٢١٣١٧٤٦٥٨٦',
      'سبب ترشيح المنتج':
        'دورتنا لإعداد وتأهيل المدقق الرئيسي على ISO 9001، وتغطي متطلبات المواصفة ومهارات التخطيط وإجراء عمليات التدقيق وإعداد التقارير ودعم التحسين المستمر.',
      'Why this program':
        "Our course prepares and qualifies lead auditors for ISO 9001, covering the standard's requirements and the skills to plan and conduct audits, write reports and support continual improvement.",
    }
  );
  return tables;
}
