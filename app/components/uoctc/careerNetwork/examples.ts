/**
 * Visitors set side by side on the preview page: in each group they pick the same specialty and
 * differ in stage, qualification, experience or goal, so the merchant sees how the advice changes.
 * The results are worked out from the sheet as it stands; only the choices are written here, by
 * the sheet's Arabic names.
 */
import type { Answers } from './match';
import type { Bi, Engine } from './model';

export interface PreviewExample {
  /** Who the visitor is; without one, the specialty's name in the sheet. */
  label?: Bi;
  answers: Answers;
}

export interface ExampleGroup {
  engine: Engine;
  /** Shown above the group; without one, the specialty's name is. */
  title?: Bi;
  examples: PreviewExample[];
}

const STUDENT = 'طالب';
const GRADUATE = 'حديث التخرج';
const SEEKER = 'باحث عن عمل';
const EMPLOYEE = 'موظف';
const MANAGER = 'مدير أو قيادي';
const SELF = 'أعمل لحسابي الخاص';
const SECONDARY = 'الثانوية العامة';
const DIPLOMA = 'الدبلوم';
const BACHELOR = 'البكالوريوس';
const NONE = 'بدون خبرة';
const UNDER_3 = 'أقل من 3 سنوات';
const Y3_5 = 'من 3 إلى 5 سنوات';
const Y6_10 = 'من 6 إلى 10 سنوات';
const OVER_10 = 'أكثر من 10 سنوات';
const CERTIFICATE = 'الحصول على شهادة احترافية';
const SKILLS = 'تطوير مهاراتي المهنية';
const ADVANCE = 'التقدم الوظيفي';
const MARKET = 'الاستعداد لسوق العمل';
const LEAD = 'تطوير مهاراتي القيادية';
const CHANGE = 'تغيير مساري المهني';

/** Visitors who pick this specialty, each described by the rest of their choices. */
const about =
  (field: string, specialty: string) =>
  (label: Bi, answers: Omit<Answers, 'field' | 'specialty'>): PreviewExample => ({
    label,
    answers: { field, specialty, ...answers },
  });

const projects = about('الإدارة والأعمال', 'إدارة المشاريع');
const quality = about('الإدارة والأعمال', 'إدارة الجودة');
const safety = about('السلامة وإدارة المخاطر', 'السلامة والصحة المهنية');
const civil = about('الهندسة', 'الهندسة المدنية');
const cyber = about('الحاسب وتقنية المعلومات', 'الأمن السيبراني');
const law = about('القانون والأنظمة', 'المحاماة');
const marketing = about('التسويق والإعلام', 'التسويق الرقمي');
const people = about('الإدارة والأعمال', 'إدارة الموارد البشرية');

export const PREVIEW_EXAMPLES: ExampleGroup[] = [
  {
    engine: 'career',
    examples: [
      projects({ ar: 'طالب', en: 'Student' }, { stage: STUDENT, qualification: SECONDARY }),
      projects({ ar: 'حديث التخرج، بكالوريوس', en: "Recent graduate, bachelor's" }, { stage: GRADUATE, qualification: BACHELOR }),
      projects(
        { ar: 'موظف، بكالوريوس، 3–5 سنوات، هدفه شهادة', en: "Employee, bachelor's, 3–5 years, aiming at a certificate" },
        { stage: EMPLOYEE, qualification: BACHELOR, experience: Y3_5, goals: [CERTIFICATE] }
      ),
      projects(
        { ar: 'موظف، ثانوية، أقل من 3 سنوات، هدفه تطوير مهاراته', en: 'Employee, secondary school, under 3 years, building skills' },
        { stage: EMPLOYEE, qualification: SECONDARY, experience: UNDER_3, goals: [SKILLS] }
      ),
    ],
  },
  {
    engine: 'career',
    examples: [
      quality({ ar: 'طالب', en: 'Student' }, { stage: STUDENT, qualification: SECONDARY }),
      quality(
        { ar: 'موظف، بكالوريوس، 3–5 سنوات، هدفه شهادة', en: "Employee, bachelor's, 3–5 years, aiming at a certificate" },
        { stage: EMPLOYEE, qualification: BACHELOR, experience: Y3_5, goals: [CERTIFICATE] }
      ),
    ],
  },
  {
    engine: 'career',
    examples: [
      safety({ ar: 'حديث التخرج، بكالوريوس', en: "Recent graduate, bachelor's" }, { stage: GRADUATE, qualification: BACHELOR }),
      safety(
        { ar: 'موظف، أقل من 3 سنوات، هدفه شهادة', en: 'Employee, under 3 years, aiming at a certificate' },
        { stage: EMPLOYEE, qualification: BACHELOR, experience: UNDER_3, goals: [CERTIFICATE] }
      ),
      safety(
        { ar: 'مدير، أكثر من 10 سنوات، هدفه تطوير مهاراته القيادية', en: 'Manager, over 10 years, building leadership skills' },
        { stage: MANAGER, qualification: BACHELOR, experience: OVER_10, goals: [LEAD] }
      ),
    ],
  },
  {
    engine: 'career',
    examples: [
      civil({ ar: 'طالب', en: 'Student' }, { stage: STUDENT, qualification: SECONDARY }),
      civil({ ar: 'موظف بالدبلوم، 3–5 سنوات', en: 'Employee with a diploma, 3–5 years' }, { stage: EMPLOYEE, qualification: DIPLOMA, experience: Y3_5 }),
      civil(
        { ar: 'موظف بالبكالوريوس، 6–10 سنوات، هدفه التقدم الوظيفي', en: "Employee with a bachelor's, 6–10 years, aiming to advance" },
        { stage: EMPLOYEE, qualification: BACHELOR, experience: Y6_10, goals: [ADVANCE] }
      ),
    ],
  },
  {
    engine: 'career',
    examples: [
      cyber(
        { ar: 'باحث عن عمل بلا خبرة، هدفه الاستعداد لسوق العمل', en: 'Job seeker with no experience, getting ready for work' },
        { stage: SEEKER, qualification: BACHELOR, experience: NONE, goals: [MARKET] }
      ),
      cyber(
        { ar: 'موظف، 6–10 سنوات، هدفه التقدم الوظيفي', en: 'Employee, 6–10 years, aiming to advance' },
        { stage: EMPLOYEE, qualification: BACHELOR, experience: Y6_10, goals: [ADVANCE] }
      ),
    ],
  },
  {
    engine: 'career',
    examples: [
      law({ ar: 'طالب', en: 'Student' }, { stage: STUDENT, qualification: SECONDARY }),
      law({ ar: 'حديث التخرج، بكالوريوس', en: "Recent graduate, bachelor's" }, { stage: GRADUATE, qualification: BACHELOR }),
      law(
        { ar: 'موظف، بكالوريوس، 3–5 سنوات', en: "Employee, bachelor's, 3–5 years" },
        { stage: EMPLOYEE, qualification: BACHELOR, experience: Y3_5 }
      ),
    ],
  },
  {
    engine: 'career',
    examples: [
      marketing({ ar: 'موظف، أقل من 3 سنوات', en: 'Employee, under 3 years' }, { stage: EMPLOYEE, qualification: BACHELOR, experience: UNDER_3 }),
      marketing({ ar: 'يعمل لحسابه الخاص، أقل من 3 سنوات', en: 'Self-employed, under 3 years' }, { stage: SELF, qualification: BACHELOR, experience: UNDER_3 }),
    ],
  },
  {
    engine: 'career',
    examples: [
      people(
        { ar: 'موظف، 3–5 سنوات، هدفه تطوير مهاراته', en: 'Employee, 3–5 years, building skills' },
        { stage: EMPLOYEE, qualification: BACHELOR, experience: Y3_5, goals: [SKILLS] }
      ),
      people(
        { ar: 'موظف، 3–5 سنوات، يريد تغيير مساره', en: 'Employee, 3–5 years, changing career' },
        { stage: EMPLOYEE, qualification: BACHELOR, experience: Y3_5, goals: [CHANGE] }
      ),
    ],
  },
  {
    engine: 'specialty',
    title: { ar: 'الباحث حسب التخصص: لا يُسأل عن مرحلة ولا خبرة', en: 'The specialty finder: no stage or experience asked' },
    examples: [
      { answers: { field: 'الإدارة والأعمال', specialty: 'إدارة المشاريع' } },
      { answers: { field: 'المحاسبة والمالية', specialty: 'المحاسبة' } },
      { answers: { field: 'السياحة والضيافة', specialty: 'الإرشاد السياحي' } },
    ],
  },
];
