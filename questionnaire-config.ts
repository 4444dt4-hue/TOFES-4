/**
 * questionnaire-config.ts
 *
 * מקור האמת היחיד לשאלון ההורים (ישיבות תיכוניות ואולפנות).
 * מכאן נגזרים: הטופס הדינמי, מסמך המפרט, מנוע הניקוד והפרומפט לסיכום מוסד.
 *
 * עקרונות:
 *  - שדות מזהים (שם, טלפון, מייל, טקסט חופשי) תמיד required: false.
 *  - כל שדה מבני/מדיד הוא required: true.
 *  - מזהי שאלות (id) ומזהי אפשרויות (value) יציבים. אסור לשנות אותם אחרי שהתקבלו תשובות.
 *    ניסוח (label/text) חופשי להשתנות; במקרה של שינוי משמעותי יש להעלות QUESTIONNAIRE_VERSION.
 */

// ───────────────────────────── קונפיג ─────────────────────────────

/** שם הפרויקט טרם נסגר. משתנה קונפיג יחיד; מוזרק לפרומפטים ולמסמכים. */
export const PROJECT_NAME = 'PROJECT_NAME_TBD';

export const QUESTIONNAIRE_VERSION = '1.0.0';

// ───────────────────────────── טיפוסים ─────────────────────────────

export type InstitutionType = 'yeshiva' | 'ulpana';
export type AppliesTo = 'both' | InstitutionType;

export type QuestionType =
  | 'shortText'
  | 'longText'
  | 'email'
  | 'phone'
  | 'singleChoice'
  | 'multiChoice'
  | 'scale';

export type SectionId =
  | 'context'
  | 'filtering'
  | 'social'
  | 'academics'
  | 'torah'
  | 'boarding'
  | 'cost'
  | 'order'
  | 'ulpanaExtensions'
  | 'bottomLine';

/**
 * x_declared – מה המוסד הצהיר/הבטיח (יום פתוח, מדיניות).
 * y_actual   – מה קורה בפועל לפי ההורה.
 * gap        – שאלה שמודדת ישירות את הפער בין ההבטחה למציאות.
 */
export type XVsYTag = 'x_declared' | 'y_actual' | 'gap';

export type MetricId =
  | 'filtering_integrity'
  | 'social_climate'
  | 'academics_5u'
  | 'academics_general'
  | 'torah_atmosphere'
  | 'boarding'
  | 'cost_transparency'
  | 'order_communication'
  | 'governance'
  | 'bottom_line'
  | 'dress_code'
  | 'appearance_pressure'
  | 'arts_costs'
  | 'ceremony_proportion';

export interface ChoiceOption {
  /** מזהה יציב שנשמר ב-answers_json. */
  value: string;
  /** תווית מוצגת (עברית, אחרי החלפת מונחים). */
  label: string;
  /** ציון איכות 0–100 לצורך מדד (null = לא נספר). */
  score?: number | null;
  /** פער X מול Y חתום (−100..+100): שלילי = המציאות נמוכה מההבטחה. רק בשאלות xVsYTag='gap'. */
  gap?: number | null;
}

export interface ScaleDef {
  min: 1;
  max: 5;
  minLabel: string;
  maxLabel: string;
}

export interface QuestionScoring {
  metric: MetricId;
  /** true = ערך גבוה בסולם הוא רע (הופך את הציון). */
  invert?: boolean;
  /**
   * 'classification' – שאלות שמסווגות (צוות מול הנהלה) ולא נכנסות ישירות לממוצע המדד.
   */
  kind?: 'quality' | 'classification';
}

export interface Question {
  id: string;
  section: SectionId;
  text: string;
  type: QuestionType;
  required: boolean;
  appliesTo: AppliesTo;
  options?: ChoiceOption[];
  scale?: ScaleDef;
  xVsYTag?: XVsYTag;
  validationNote?: string;
  /** הסבר שמוצג בריחוף על סימן ה-? ליד השאלה. */
  helpText?: string;
  /** שדה שעלול לזהות אדם (שם, טלפון, מייל, טקסט חופשי). חייב להיות required:false. */
  identifying?: boolean;
  /** נושא רגיש: מנוסח כתצפית הורה, לא נספר כעובדה ללא אימות/הצלבה. */
  sensitive?: boolean;
  /** מוסיף אפשרות "לא רלוונטי" (ערך 'na') שלא נספרת בניקוד. */
  allowNotApplicable?: boolean;
  maxLength?: number;
  /** האם התשובה יכולה להופיע לציבור. */
  publicDisplay?: 'never' | 'candidate_after_approval';
  scoring?: QuestionScoring;
}

export interface SurveyPromptConfig {
  projectName: string;
  /** מתחת לכמות הזו של ביקורות מאומתות לא מציגים ציון נחרץ. */
  minVerifiedForScore: number;
  /** מינימום דיווחים מאומתים כדי לתאר תופעה כ"דפוס". */
  minReportsForPattern: number;
  /** מקסימום ציטוטים בכרטיס. */
  maxQuotes: number;
}

export const DEFAULT_PROMPT_CONFIG: SurveyPromptConfig = {
  projectName: PROJECT_NAME,
  minVerifiedForScore: 5,
  minReportsForPattern: 3,
  maxQuotes: 3,
};

// ───────────────────────────── החלפת מונחים ─────────────────────────────

type Localized = string | Record<InstitutionType, string>;

const TERMS: Record<InstitutionType, Record<string, string>> = {
  yeshiva: {
    inst: 'הישיבה',
    instType: 'ישיבה תיכונית',
    head: 'ראש הישיבה',
    child: 'בנכם',
    childL: 'לבנכם',
    childAcc: 'את בנכם',
    student: 'תלמיד',
    students: 'תלמידים',
    learns: 'לומד',
    moved: 'עבר',
    graduate: 'בוגר',
  },
  ulpana: {
    inst: 'האולפנה',
    instType: 'אולפנה',
    head: 'ראש האולפנה',
    child: 'בתכם',
    childL: 'לבתכם',
    childAcc: 'את בתכם',
    student: 'תלמידה',
    students: 'תלמידות',
    learns: 'לומדת',
    moved: 'עברה',
    graduate: 'בוגרת',
  },
};

export function applyTerms(template: string, type: InstitutionType): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_m, key: string) => {
    const v = TERMS[type][key];
    if (v === undefined) throw new Error(`Unknown term token {{${key}}}`);
    return v;
  });
}

function resolveLocalized(value: Localized, type: InstitutionType): string {
  return applyTerms(typeof value === 'string' ? value : value[type], type);
}

// ───────────────────────────── עזרים להגדרה ─────────────────────────────

type OptRow = [value: string, label: string, score?: number | null, gap?: number | null];

const opts = (...rows: OptRow[]): ChoiceOption[] =>
  rows.map(([value, label, score, gap]) => {
    const o: ChoiceOption = { value, label };
    if (score !== undefined) o.score = score;
    if (gap !== undefined) o.gap = gap;
    return o;
  });

const scale = (minLabel: string, maxLabel: string): ScaleDef => ({ min: 1, max: 5, minLabel, maxLabel });

/** הגדרת שאלה לפני פתרון מונחים (טקסט יכול להיות מותאם לכל סוג מוסד). */
interface QuestionSource extends Omit<Question, 'text' | 'helpText' | 'validationNote'> {
  text: Localized;
  helpText?: Localized;
  validationNote?: Localized;
}

const SENSITIVE_NOTE =
  'נושא רגיש: מנוסח ונשמר כתצפית הורה. לא מוצג כעובדה מוגמרת, ולא מוריד ציון על סמך דיווח בודד שלא אומת.';

export const SECTION_ORDER: SectionId[] = [
  'context',
  'filtering',
  'social',
  'academics',
  'torah',
  'boarding',
  'cost',
  'order',
  'ulpanaExtensions',
  'bottomLine',
];

export const SECTION_TITLES: Record<SectionId, Localized> = {
  context: 'חלק 1: פרטים, אימות והקשר',
  filtering: 'חלק 2: סינון, טלפונים ואפליקציות',
  social: 'חלק 3: סביבה חברתית וחשיפה לסיכונים',
  academics: 'חלק 4: רמה לימודית ובגרויות (פועל מול הצהרה)',
  torah: 'חלק 5: אווירה תורנית ולחץ חברתי',
  boarding: 'חלק 6: פנימייה, שבתות וקשר אישי',
  cost: 'חלק 7: עלות שנתית אמיתית והוצאות מסביב',
  order: 'חלק 8: סדר, לוח מבחנים, תקשורת ואבחנה בין צוות להנהלה',
  ulpanaExtensions: 'הרחבות ייעודיות לאולפנה',
  bottomLine: 'חלק 9: שורה תחתונה',
};

const COST_EXTRAS_OPTIONS = (): ChoiceOption[] =>
  opts(
    ['none', 'אין תשלומים נוספים', 100],
    ['up_to_500', 'עד 500 ₪ בשנה', 80],
    ['500_1500', '500–1,500 ₪ בשנה', 55],
    ['1500_3000', '1,500–3,000 ₪ בשנה', 30],
    ['over_3000', 'מעל 3,000 ₪ בשנה', 0],
  );

// ───────────────────────────── השאלות ─────────────────────────────

const QUESTION_SOURCES: QuestionSource[] = [
  // ═══ חלק 1: פרטים, אימות והקשר ═══
  {
    id: 'q01',
    section: 'context',
    text: 'שם פרטי ושם משפחה',
    type: 'shortText',
    required: false,
    appliesTo: 'both',
    identifying: true,
    maxLength: 80,
    validationNote: 'אופציונלי. ניתן להישאר אנונימי/ת. לא מתפרסם.',
  },
  {
    id: 'q02',
    section: 'context',
    text: 'טלפון ליצירת קשר (לאימות שקט בלבד, לא יפורסם)',
    type: 'phone',
    required: false,
    appliesTo: 'both',
    identifying: true,
    validationNote: 'אופציונלי. לא מפורסם ולא נחשף בקריאה ציבורית.',
  },
  {
    id: 'q03',
    section: 'context',
    text: 'כתובת מייל',
    type: 'email',
    required: false,
    appliesTo: 'both',
    identifying: true,
    validationNote: 'אופציונלי. לא מפורסם ולא נחשף בקריאה ציבורית.',
  },
  {
    id: 'q04',
    section: 'context',
    text: 'יישוב / אזור מגורים',
    type: 'shortText',
    required: true,
    appliesTo: 'both',
    maxLength: 80,
  },
  {
    id: 'q05a',
    section: 'context',
    text: 'סוג המוסד',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    options: opts(['yeshiva', 'ישיבה תיכונית'], ['ulpana', 'אולפנה']),
    validationNote: 'שאלת ההסתעפות: קובע אילו שאלות יוצגו להמשך הטופס.',
  },
  {
    id: 'q05b',
    section: 'context',
    text: 'שם המוסד המדויק',
    type: 'shortText',
    required: true,
    appliesTo: 'both',
    maxLength: 120,
    validationNote: 'מומלץ בחירה מתוך רשימת מוסדות קיימים; מוסד חדש נפתח ככרטיסייה בדשבורד.',
  },
  {
    id: 'q06',
    section: 'context',
    text: 'לאיזו שנת לימודים מתייחסת חוות הדעת?',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    options: opts(
      ['5787', 'תשפ"ז'],
      ['5786', 'תשפ"ו'],
      ['5785', 'תשפ"ה'],
      ['older', 'לפני כן'],
    ),
  },
  {
    id: 'q07',
    section: 'context',
    text: 'סטטוס ההורה מול המוסד',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    options: opts(
      ['current', '{{child}} {{learns}} שם כרגע'],
      ['moved', '{{child}} {{moved}} למוסד אחר'],
      ['graduate', '{{child}} {{graduate}} של המוסד'],
      ['interviews_only', 'ראיונות ורישום בלבד'],
    ),
  },
  {
    id: 'q08',
    section: 'context',
    text: 'שכבת הגיל שאליה מתייחס המידע',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    options: opts(['9', `ט'`], ['10', `י'`], ['11', `י"א`], ['12', `י"ב`]),
  },

  // ═══ חלק 2: סינון, טלפונים ואפליקציות ═══
  {
    id: 'q09',
    section: 'filtering',
    text: 'מהי המדיניות המוצהרת של {{inst}} לגבי טלפונים?',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'x_declared',
    options: opts(
      ['banned', 'אסור כלל'],
      ['kosher_only', 'כשר בלבד'],
      ['filtered_smartphone_required', 'סמארטפון מסונן חובה'],
      ['no_clear_limit', 'ללא הגבלה ברורה'],
    ),
  },
  {
    id: 'q10',
    section: 'filtering',
    text: 'האם בפועל יש ב{{inst}} טלפונים שחורגים מהמדיניות (סמארטפונים / ללא סינון)?',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    sensitive: true,
    validationNote: SENSITIVE_NOTE,
    options: opts(
      ['no', 'לא, למיטב ידיעתי', 100],
      ['few', 'כן, אצל מיעוט', 50],
      ['widespread', 'כן, באופן רחב', 0],
      ['unknown', 'לא יודע/ת', null],
    ),
    scoring: { metric: 'filtering_integrity' },
  },
  {
    id: 'q11',
    section: 'filtering',
    text: 'מהי רמת האכיפה של הצוות בפועל בנושא הטלפונים?',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    sensitive: true,
    validationNote: SENSITIVE_NOTE,
    options: opts(
      ['tight', 'הדוקה', 100],
      ['partial', 'חלקית', 50],
      ['loose', 'רופפת', 0],
      ['unknown', 'לא יודע/ת', null],
    ),
    scoring: { metric: 'filtering_integrity' },
  },
  {
    id: 'q12',
    section: 'filtering',
    text: 'איזה טלפון יש {{childL}} בזמן הלימודים?',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    options: opts(
      ['none', 'אין'],
      ['kosher_full', 'כשר מלא'],
      ['kosher_supported', 'תומך כשר'],
      ['filtered_smartphone', 'סמארטפון מסונן'],
      ['unfiltered_smartphone', 'סמארטפון לא מסונן'],
    ),
  },
  {
    id: 'q13',
    section: 'filtering',
    text: 'האם קיים בבית טלפון נוסף לא כשר / ללא סינון?',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    options: opts(['yes', 'כן'], ['no', 'לא']),
  },
  {
    id: 'q14a',
    section: 'filtering',
    text: 'באיזו אפליקציית סינון משתמשים? (אפשר לסמן כמה)',
    type: 'multiChoice',
    required: false,
    appliesTo: 'both',
    options: opts(
      ['rimon', 'רימון'],
      ['netspark', 'נטספרק'],
      ['teklog', 'טקלוג'],
      ['kehila', 'קהילה'],
      ['builtin_kosher', 'כשר מובנה'],
      ['other', 'אחר'],
      ['none', 'ללא אפליקציית סינון'],
    ),
  },
  {
    id: 'q14b',
    section: 'filtering',
    text: 'האם אתם ממליצים על אפליקציית הסינון שבה אתם משתמשים?',
    type: 'singleChoice',
    required: false,
    appliesTo: 'both',
    options: opts(['highly', 'ממליץ/ה מאוד'], ['ok', 'סביר'], ['no', 'לא ממליץ/ה']),
  },

  // ═══ חלק 3: סביבה חברתית וחשיפה לסיכונים ═══
  {
    id: 'q15',
    section: 'social',
    text: 'חשיפה לעישון, וייפ או חומרים אחרים ב{{inst}}, כפי שאתם מתרשמים',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    sensitive: true,
    validationNote: SENSITIVE_NOTE,
    options: opts(
      ['very_rare', 'נדיר מאוד', 100],
      ['isolated', 'נקודתי', 55],
      ['known_phenomenon', 'תופעה מוכרת', 0],
    ),
    scoring: { metric: 'social_climate' },
  },
  {
    id: 'q16',
    section: 'social',
    text: 'תחושת שייכות וקליקות חברתיות',
    type: 'scale',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    scale: scale('קליקות סגורות ותחושת בדידות', 'שייכות חזקה ופתיחות'),
    scoring: { metric: 'social_climate' },
  },
  {
    id: 'q17',
    section: 'social',
    text: 'קבלת {{students}} חדשים ומעברים (י\' ל-י"א, י"א ל-י"ב)',
    type: 'scale',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    allowNotApplicable: true,
    scale: scale('מתקשים להשתלב', 'קבלה חמה והשתלבות מהירה'),
    scoring: { metric: 'social_climate' },
  },
  {
    id: 'q18',
    section: 'social',
    text: {
      yeshiva: 'חרמות, אלימות מילולית או פיזית ושפה בישיבה: מה נצפה בפועל?',
      ulpana:
        'חרמות (כולל חרמות שקטים), הדרה בקבוצות וואטסאפ, לחץ רגשי ודימוי גוף באולפנה: מה נצפה בפועל?',
    },
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    sensitive: true,
    validationNote: SENSITIVE_NOTE,
    options: opts(
      ['none_seen', 'לא נתקלנו', 100],
      ['isolated_handled', 'אירוע נקודתי שטופל', 70],
      ['recurring_partial', 'תופעה חוזרת שטופלה חלקית', 30],
      ['known_unhandled', 'תופעה מוכרת ולא מטופלת', 0],
    ),
    scoring: { metric: 'social_climate' },
  },
  {
    id: 'q19',
    section: 'social',
    text: 'מידת ההומוגניות של הפרופיל החברתי ב{{inst}}',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    options: opts(
      ['very_homogeneous', 'הומוגני מאוד'],
      ['fairly_homogeneous', 'די הומוגני'],
      ['somewhat_diverse', 'מגוון במידה'],
      ['very_diverse', 'מגוון מאוד'],
    ),
    validationNote: 'תיאור בלבד, ללא ציון: הומוגניות אינה טובה או רעה מעצם טבעה.',
  },

  // ═══ חלק 4: רמה לימודית ובגרויות ═══
  {
    id: 'q20',
    section: 'academics',
    text: 'עד כמה מה שהוצג ביום הפתוח לגבי 5 יחידות התאים למציאות?',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'gap',
    helpText:
      'ביום הפתוח מוסדות מציגים לעיתים את שיעור התלמידים שמגיעים ל-5 יחידות בגרות. סמנו עד כמה מה שהוצג תאם את מה שראיתם בפועל בשכבה של ילדכם.',
    options: opts(
      ['better', 'המציאות טובה מההבטחה', 100, 50],
      ['match', 'תואמת את מה שהוצג', 85, 0],
      ['slightly_lower', 'נמוכה במעט מההבטחה', 45, -40],
      ['much_lower', 'נמוכה משמעותית מההבטחה', 0, -100],
      ['no_promise', 'לא הוצגה הבטחה ברורה', null, null],
    ),
    scoring: { metric: 'academics_5u' },
  },
  {
    id: 'q21a',
    section: 'academics',
    text: 'כמה {{students}} במחזור ניגשים ומסיימים בפועל 5 יחידות?',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    helpText: 'ההערכה שלכם לפי מה שאתם יודעים מהשכבה. אם אינכם יודעים, בחרו "לא ידוע לי".',
    options: opts(
      ['most', 'רוב', 100],
      ['substantial', 'חלק מהותי', 65],
      ['few', 'בודדים (2–3 בלבד)', 20],
      ['unknown', 'לא ידוע לי', null],
    ),
    scoring: { metric: 'academics_5u' },
  },
  {
    id: 'q21b',
    section: 'academics',
    text: 'כמה {{students}} במחזור ניגשים ומסיימים בפועל 4 יחידות?',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    options: opts(
      ['most', 'רוב'],
      ['substantial', 'חלק מהותי'],
      ['few', 'בודדים (2–3 בלבד)'],
      ['unknown', 'לא ידוע לי'],
    ),
  },
  {
    id: 'q21c',
    section: 'academics',
    text: 'כמה {{students}} במחזור ניגשים ומסיימים בפועל 3 יחידות?',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    options: opts(
      ['most', 'רוב'],
      ['substantial', 'חלק מהותי'],
      ['few', 'בודדים (2–3 בלבד)'],
      ['unknown', 'לא ידוע לי'],
    ),
  },
  {
    id: 'q22',
    section: 'academics',
    text: 'רמת התגבור והדחיפה למצוינות (או העזרה למתקשים)',
    type: 'scale',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    scale: scale('כמעט אין תגבור או דחיפה', 'תגבור ודחיפה מצוינים'),
    scoring: { metric: 'academics_general' },
  },
  {
    id: 'q23',
    section: 'academics',
    text: 'האם המגמות שהובטחו ברישום אכן נפתחו ופועלות ברמה גבוהה?',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'gap',
    options: opts(
      ['all_high', 'כן, כולן נפתחו וברמה גבוהה', 100, 0],
      ['open_but_lower', 'נפתחו, אך ברמה נמוכה מהמובטח', 50, -50],
      ['some_not_open', 'חלקן לא נפתחו', 0, -100],
      ['none_promised', 'לא הובטחו מגמות', null, null],
    ),
    scoring: { metric: 'academics_general' },
  },

  // ═══ חלק 5: אווירה תורנית ולחץ חברתי ═══
  {
    id: 'q24',
    section: 'torah',
    text: 'עד כמה הרמה התורנית ב{{inst}} תאמה למה שהוצג ביום הפתוח?',
    type: 'scale',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'gap',
    scale: scale('שונה מאוד ממה שהוצג', 'תואמת בדיוק'),
    scoring: { metric: 'torah_atmosphere' },
  },
  {
    id: 'q25',
    section: 'torah',
    text: 'האם קיים לחץ חברתי דתי (להיראות מקפיד/דוס יותר)?',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    sensitive: true,
    validationNote: SENSITIVE_NOTE,
    options: opts(
      ['none', 'אין', 100],
      ['slight', 'במידה מועטה', 70],
      ['notable', 'באופן ניכר', 30],
      ['strong', 'חזק מאוד', 0],
    ),
    scoring: { metric: 'torah_atmosphere' },
  },
  {
    id: 'q26',
    section: 'torah',
    text: 'האם קיים לחץ חברתי הפוך (להיראות "פחות דתי" או לא להתבלט בדתיות)?',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    sensitive: true,
    validationNote: SENSITIVE_NOTE,
    helpText:
      'לחץ הפוך הוא כשהתלמידים מרגישים שעדיף לא להראות דתיים או מקפידים, למשל להסתיר תפילה, ציצית או קיום מצוות כדי להשתלב בחברה.',
    options: opts(
      ['none', 'אין', 100],
      ['slight', 'במידה מועטה', 70],
      ['notable', 'באופן ניכר', 30],
      ['strong', 'חזק מאוד', 0],
    ),
    scoring: { metric: 'torah_atmosphere' },
  },
  {
    id: 'q27',
    section: 'torah',
    text: 'יחס {{inst}} לתפילות, ללימוד קודש ולאופי השבתות',
    type: 'scale',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    scale: scale('יחס פושר או בעייתי', 'יחס מכבד, משמעותי ומעורר'),
    scoring: { metric: 'torah_atmosphere' },
  },

  // ═══ חלק 6: פנימייה, שבתות וקשר אישי ═══
  {
    id: 'q28',
    section: 'boarding',
    text: 'תדירות שבתות הפנימייה בפועל',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    options: opts(
      ['every_week', 'כל שבת'],
      ['twice_month', 'פעמיים בחודש'],
      ['once_month', 'פעם בחודש'],
      ['rarely', 'פחות מפעם בחודש'],
      ['na', 'לא רלוונטי (לא בפנימייה)', null],
    ),
    validationNote: 'תיאור בלבד, ללא ציון: תדירות גבוהה או נמוכה אינה טובה או רעה מעצם טבעה.',
  },
  {
    id: 'q29',
    section: 'boarding',
    text: {
      yeshiva: 'תדירות מפגשים ואירוח אישי אצל הרבנים והר"מים בבתיהם',
      ulpana: 'תדירות הקשר האישי עם המחנכת, המדריכות וראש האולפנה',
    },
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    options: opts(
      ['weekly', 'לפחות פעם בשבוע', 100],
      ['monthly', 'בערך פעם בחודש', 70],
      ['few_per_year', 'כמה פעמים בשנה', 35],
      ['almost_never', 'כמעט אף פעם', 0],
      ['na', 'לא רלוונטי', null],
    ),
    scoring: { metric: 'boarding' },
  },
  {
    id: 'q30',
    section: 'boarding',
    text: 'תנאי מחיה, חדרים, ניקיון ואיכות האוכל',
    type: 'scale',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    allowNotApplicable: true,
    scale: scale('גרועים', 'מצוינים'),
    scoring: { metric: 'boarding' },
  },
  {
    id: 'q31',
    section: 'boarding',
    text: 'נוכחות ופיקוח של צוות ומדריכים בשעות הערב והלילה',
    type: 'scale',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    allowNotApplicable: true,
    scale: scale('כמעט אין פיקוח', 'פיקוח צמוד ומיטבי'),
    scoring: { metric: 'boarding' },
  },

  // ═══ חלק 7: עלות שנתית אמיתית ═══
  {
    id: 'q32',
    section: 'cost',
    text: 'שכר לימוד שנתי כולל בפועל',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    options: opts(
      ['up_to_10k', 'עד 10,000 ₪'],
      ['10k_15k', '10,000–15,000 ₪'],
      ['15k_20k', '15,000–20,000 ₪'],
      ['20k_25k', '20,000–25,000 ₪'],
      ['over_25k', 'מעל 25,000 ₪'],
    ),
    validationNote: 'נתון מפרט בלבד, ללא ציון: שכר לימוד גבוה אינו עדות לאיכות או לחוסר איכות.',
  },
  {
    id: 'q33',
    section: 'cost',
    text: 'תשלומים נוספים על טיולים, פעילויות ושבתות מעבר לשכר הלימוד',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    options: COST_EXTRAS_OPTIONS(),
    scoring: { metric: 'cost_transparency' },
  },
  {
    id: 'q34',
    section: 'cost',
    text: {
      yeshiva: 'קופת כיתה ומתנות לרבנים או לצוות בסוף שנה',
      ulpana: 'קופת כיתה ומתנות למחנכת או לצוות בסוף שנה',
    },
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    options: opts(
      ['none', 'אין', 100],
      ['up_to_300', 'עד 300 ₪', 80],
      ['300_800', '300–800 ₪', 55],
      ['800_1500', '800–1,500 ₪', 30],
      ['over_1500', 'מעל 1,500 ₪', 0],
    ),
    scoring: { metric: 'cost_transparency' },
  },
  {
    id: 'q35',
    section: 'cost',
    text: 'רמת השקיפות הכלכלית מראש: האם היו הפתעות במהלך השנה?',
    type: 'scale',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'gap',
    scale: scale('הפתעות רבות בעלויות', 'שקיפות מלאה, בלי הפתעות'),
    scoring: { metric: 'cost_transparency' },
  },

  // ═══ חלק 8: סדר, לוח מבחנים, תקשורת ואבחנה בין צוות להנהלה ═══
  {
    id: 'q36',
    section: 'order',
    text: 'האם מתפרסמת טבלת מבחנים מסודרת ומדויקת לכל מחצית או שנה, והאם עומדים בה?',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    options: opts(
      ['yes_kept', 'כן, ועומדים בה', 100],
      ['yes_changes', 'כן, אך משתנה לעיתים קרובות', 60],
      ['partial', 'חלקית', 30],
      ['no', 'לא', 0],
    ),
    scoring: { metric: 'order_communication' },
  },
  {
    id: 'q37',
    section: 'order',
    text: 'האם יש משנה סדורה וברורה לחומר הלימוד ולדרישות בכל מקצוע?',
    type: 'scale',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    scale: scale('אין סדר או בהירות', 'משנה סדורה וברורה'),
    scoring: { metric: 'order_communication' },
  },
  {
    id: 'q38',
    section: 'order',
    text: 'זמינות ותקשורת של ההנהלה והצוות כשצצה בעיה',
    type: 'scale',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    scale: scale('לא זמינים ולא מגיבים', 'זמינים ומגיבים במהירות'),
    scoring: { metric: 'order_communication' },
  },
  {
    id: 'q39',
    section: 'order',
    text: 'יחס המוסד למעברים באמצע הדרך (י\' ל-י"א, י"א ל-י"ב)',
    type: 'scale',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    allowNotApplicable: true,
    scale: scale('יחס קשה או מעכב', 'יחס חם ותומך'),
    scoring: { metric: 'order_communication' },
  },
  {
    id: 'q40',
    section: 'order',
    text: 'מה עיקר ההשפעה (לטובה או לרעה) על החוויה שלכם?',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    helpText: {
      yeshiva:
        'צוות שכבה או כיתה הוא האנשים הספציפיים של השנה הזו (מחנך, ר"מ, מורים). הנהלה בכירה ורוח המוסד היא ההנהלה והאווירה הכללית שקבועות גם כשהצוות מתחלף.',
      ulpana:
        'צוות שכבה או כיתה הוא האנשים הספציפיים של השנה הזו (מחנכת, מורות). הנהלה בכירה ורוח המוסד היא ההנהלה והאווירה הכללית שקבועות גם כשהצוות מתחלף.',
    },
    options: opts(
      ['staff', 'צוות שכבה או כיתה ספציפי'],
      ['management', 'הנהלה בכירה ורוח המוסד'],
      ['both', 'שילוב של השניים'],
    ),
    scoring: { metric: 'governance', kind: 'classification' },
  },
  {
    id: 'q41',
    section: 'order',
    text: 'אם היו קשיים או אכזבות, מה היה אופיים?',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    sensitive: true,
    validationNote: SENSITIVE_NOTE,
    helpText:
      'תקלה נקודתית היא בעיה של צוות או של שנה מסוימת בעוד המוסד עצמו טוב. בעיה מערכתית היא בעיה שחוזרת ושורשה בהנהלה או באופן שבו המוסד מתנהל.',
    options: opts(
      ['none', 'לא היו קשיים', 100],
      ['staff_point', 'תקלה נקודתית של צוות או שנה, בעוד המוסד טוב', 70],
      ['systemic', 'בעיה מערכתית מהשורש', 0],
    ),
    scoring: { metric: 'governance', kind: 'classification' },
  },
  {
    id: 'q42',
    section: 'order',
    text: 'במבחן ההנהלה: כשצפה בעיה מול מורה או צוות כיתה, האם ההנהלה ידעה לגבות, להתערב ולפתור?',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    sensitive: true,
    validationNote: SENSITIVE_NOTE,
    options: opts(
      ['full', 'כן, ידעה לגבות, להתערב ולפתור', 100],
      ['partial', 'חלקית', 50],
      ['no', 'לא', 0],
      ['na', 'לא צפתה בעיה כזו', null],
    ),
    scoring: { metric: 'governance' },
  },

  // ═══ הרחבות ייעודיות לאולפנה ═══
  {
    id: 'u01a',
    section: 'ulpanaExtensions',
    text: 'קוד לבוש וצניעות: מה היחס בין המדיניות שהוצגה לבין האכיפה בפועל?',
    type: 'singleChoice',
    required: true,
    appliesTo: 'ulpana',
    xVsYTag: 'gap',
    options: opts(
      ['matches', 'האכיפה בפועל תואמת את המדיניות שהוצגה', 100, 0],
      ['stricter', 'האכיפה מחמירה בפועל ממה שהוצג', 40, -60],
      ['looser', 'האכיפה מקלה בפועל ממה שהוצג', 60, -30],
      ['unclear', 'המדיניות לא הייתה ברורה', null, null],
    ),
    scoring: { metric: 'dress_code' },
  },
  {
    id: 'u01b',
    section: 'ulpanaExtensions',
    text: 'קוד לבוש וצניעות: מהו אופי ההערות והאכיפה בפועל?',
    type: 'singleChoice',
    required: true,
    appliesTo: 'ulpana',
    xVsYTag: 'y_actual',
    sensitive: true,
    validationNote: SENSITIVE_NOTE,
    options: opts(
      ['respectful', 'מכבד ועניייני', 100],
      ['rigid', 'נוקשה', 40],
      ['demeaning', 'משפיל או פוגעני', 0],
      ['almost_none', 'כמעט ללא אכיפה', 60],
    ),
    scoring: { metric: 'dress_code' },
  },
  {
    id: 'u02',
    section: 'ulpanaExtensions',
    text: 'לחץ חברתי סביב נראות, מותגים, איפור וקוסמטיקה',
    type: 'singleChoice',
    required: true,
    appliesTo: 'ulpana',
    xVsYTag: 'y_actual',
    sensitive: true,
    validationNote: SENSITIVE_NOTE,
    options: opts(
      ['none', 'אין', 100],
      ['slight', 'במידה מועטה', 70],
      ['notable', 'באופן ניכר', 30],
      ['strong', 'חזק מאוד', 0],
    ),
    scoring: { metric: 'appearance_pressure' },
  },
  {
    id: 'u03',
    section: 'ulpanaExtensions',
    text: 'עלויות נוספות והפקות במגמות אמנות, מחול, תיאטרון ותקשורת',
    type: 'singleChoice',
    required: true,
    appliesTo: 'ulpana',
    xVsYTag: 'y_actual',
    options: opts(
      ['na', 'לא רלוונטי (ללא מגמה כזו)', null],
      ['up_to_1000', 'עד 1,000 ₪ בשנה', 100],
      ['1000_3000', '1,000–3,000 ₪ בשנה', 65],
      ['3000_6000', '3,000–6,000 ₪ בשנה', 30],
      ['over_6000', 'מעל 6,000 ₪ בשנה', 0],
    ),
    scoring: { metric: 'arts_costs' },
  },
  {
    id: 'u04',
    section: 'ulpanaExtensions',
    text: 'פרופורציה תקציבית וחברתית בהכתרה, בשוק פורים, בשבתות מחזור ובטיול שמינית',
    type: 'scale',
    required: true,
    appliesTo: 'ulpana',
    xVsYTag: 'y_actual',
    scale: scale('מוגזם מאוד (תקציבית וחברתית)', 'מאוזן ומתון'),
    scoring: { metric: 'ceremony_proportion' },
  },

  // ═══ חלק 9: שורה תחתונה ═══
  {
    id: 'q43',
    section: 'bottomLine',
    text: 'במבחן המציאות: עד כמה {{inst}} תואמת את מה שהוצג ביום הפתוח?',
    type: 'scale',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'gap',
    scale: scale('לא תואם בכלל', 'תואם במלואו'),
    scoring: { metric: 'bottom_line' },
  },
  {
    id: 'q44',
    section: 'bottomLine',
    text: 'האם הייתם רושמים לשם {{childAcc}} שוב היום?',
    type: 'singleChoice',
    required: true,
    appliesTo: 'both',
    xVsYTag: 'y_actual',
    options: opts(
      ['yes', 'כן', 100],
      ['depends', 'תלוי בפרופיל הילד', 50],
      ['no', 'לא', 0],
    ),
    scoring: { metric: 'bottom_line' },
  },
  {
    id: 'q45',
    section: 'bottomLine',
    text: 'מה הדבר החשוב ביותר שהיית רוצה שהורה אחר ידע על המוסד הזה?',
    type: 'longText',
    required: false,
    appliesTo: 'both',
    identifying: true,
    maxLength: 280,
    publicDisplay: 'candidate_after_approval',
    validationNote: 'משפט אחד. ללא שמות של מורים או תלמידים. עשוי להתפרסם כציטוט רק אחרי אישור ידני.',
    helpText: {
      yeshiva:
        'כתבו משפט אחד או שניים שהייתם רוצים שהורה שוקל לרשום ילד יידע. תארו מה קרה ולא מי אשם, ובלי שמות של אנשים. דוגמאות לתשובות מתאימות: "הרמה התורנית גבוהה, אבל צריך ילד שאוהב ללמוד גמרא שעות." / "כדאי לשאול ישירות אילו מגמות באמת נפתחות." / "מתאים לילד שמסתדר בסביבה הומוגנית."',
      ulpana:
        'כתבו משפט אחד או שניים שהייתם רוצים שהורה שוקל לרשום ילדה יידע. תארו מה קרה ולא מי אשמה, ובלי שמות של אנשים. דוגמאות לתשובות מתאימות: "האווירה חמה, אבל בשכבה שלנו הצוות התחלף באמצע השנה." / "כדאי לשאול ישירות מה העלות האמיתית של המגמות." / "מתאימה לילדה שמסתדרת בסביבה הומוגנית."',
    },
  },
  {
    id: 'q46',
    section: 'bottomLine',
    text: 'הערות נוספות לצוות האתר בלבד (לא יפורסם)',
    type: 'longText',
    required: false,
    appliesTo: 'both',
    identifying: true,
    maxLength: 2000,
    publicDisplay: 'never',
    validationNote: 'פנימי בלבד. אינו מתפרסם, אינו משפיע על הציון ואינו נחשף בקריאה ציבורית.',
    helpText:
      'כאן אפשר לכתוב כל דבר שחשוב לכם שנדע, גם דברים רגישים. הטקסט נשאר אצל צוות האתר בלבד ולא יפורסם. עדיף לתאר מה קרה ולא להאשים אנשים בשמם.',
  },
];

// ───────────────────────────── בנייה ─────────────────────────────

function resolveQuestion(src: QuestionSource, type: InstitutionType): Question {
  const { text, helpText, validationNote, options, ...rest } = src;
  const q: Question = { ...rest, text: resolveLocalized(text, type) };
  if (helpText !== undefined) q.helpText = resolveLocalized(helpText, type);
  if (validationNote !== undefined) q.validationNote = resolveLocalized(validationNote, type);
  if (options) {
    q.options = options.map((o) => ({ ...o, label: applyTerms(o.label, type) }));
  }
  if (src.allowNotApplicable && src.type === 'scale') {
    // 'na' מיוצג בטופס כאפשרות נפרדת לצד הסולם; הערך 'na' נשמר ב-answers_json ואינו נספר בניקוד.
    q.scale = src.scale;
  }
  return q;
}

/**
 * מחזירה את מערך השאלות המסודר והמותאם לסוג המוסד:
 *  - מסננת שאלות שאינן רלוונטיות (appliesTo)
 *  - מחליפה מונחים (ישיבה/אולפנה, בנכם/בתכם וכו')
 *  - ממיינת לפי סדר החלקים ולאחריו סדר ההגדרה
 */
export function buildSurveyQuestions(institutionType: InstitutionType): Question[] {
  const indexed = QUESTION_SOURCES.map((src, i) => ({ src, i })).filter(
    ({ src }) => src.appliesTo === 'both' || src.appliesTo === institutionType,
  );
  indexed.sort((a, b) => {
    const s = SECTION_ORDER.indexOf(a.src.section) - SECTION_ORDER.indexOf(b.src.section);
    return s !== 0 ? s : a.i - b.i;
  });
  return indexed.map(({ src }) => resolveQuestion(src, institutionType));
}

export function getSectionTitle(section: SectionId, institutionType: InstitutionType): string {
  return resolveLocalized(SECTION_TITLES[section], institutionType);
}

/** כל השאלות (שני הסוגים), לשימוש מנוע הניקוד והטסטים. */
export function getAllQuestionSources(): readonly QuestionSource[] {
  return QUESTION_SOURCES;
}

// ───────────────────────────── פרומפט לסיכום כרטיס מוסד ─────────────────────────────

export function buildLLMSystemPromptForReviewSummary(
  institutionType: InstitutionType,
  config: Partial<SurveyPromptConfig> = {},
): string {
  const cfg: SurveyPromptConfig = { ...DEFAULT_PROMPT_CONFIG, ...config };
  const t = (s: string) => applyTerms(s, institutionType);
  const questions = buildSurveyQuestions(institutionType);

  const ids = (pred: (q: Question) => boolean) =>
    questions.filter(pred).map((q) => q.id).join(', ');

  const gapIds = ids((q) => q.xVsYTag === 'gap');
  const declaredIds = ids((q) => q.xVsYTag === 'x_declared');
  const sensitiveIds = ids((q) => q.sensitive === true);
  const quoteIds = ids((q) => q.publicDisplay === 'candidate_after_approval');

  const typeSpecific =
    institutionType === 'yeshiva'
      ? t(
          'במוסד מסוג {{instType}} תן תשומת לב מיוחדת: מדיניות הטלפונים והסינון מול האכיפה בפועל (q09 מול q10 ו-q11), 5 יחידות מול ההצהרה (q20, q21a), תדירות האירוח והקשר האישי עם הרבנים והר"מים (q29), וההבחנה בין צוות השכבה לבין ההנהלה (q40, q41, q42).',
        )
      : t(
          'במוסד מסוג {{instType}} תן תשומת לב מיוחדת: קוד הלבוש והצניעות ואופן האכיפה בפועל (u01a, u01b), לחץ חברתי סביב נראות ומותגים (u02), עלויות הפקות ומגמות (u03), הפרופורציה סביב הכתרה, שוק פורים, שבתות מחזור וטיול שמינית (u04), וחרמות שקטים והדרה בקבוצות וואטסאפ (q18).',
        );

  return [
    `אתה עורך תוכן עצמאי של "${cfg.projectName}", פלטפורמת השוואה חיצונית ועצמאית של ישיבות תיכוניות ואולפנות, שאינה מטעם אף מוסד. קהל היעד הוא הורים שבוחרים מוסד לילדיהם. תפקידך לסכם כרטיס של ${t('{{instType}}')} אחת על סמך נתונים מצטברים מתשובות הורים, בשפה ישירה, עובדתית ונקייה מרעשי שיווק.`,
    '',
    '## קלט',
    'תקבל אובייקט JSON אחד שמכיל: פרטי המוסד, ציונים מחושבים (x_promise_score, y_reality_score, xy_gap_score, ציוני מדדים, systemic_vs_staff_ratio), רמת ביטחון (low_confidence, verified_count), התפלגות תשובות לשאלות מפרט, ספירת אותות לא מאומתים (unverified_signal_count) וציטוטים מועמדים. אל תמציא נתון שלא מופיע בקלט. אם שדה חסר, כתוב שאין מספיק נתונים.',
    '',
    '## כללי ברזל',
    `1. **הפרד עובדה מדיווח.** נתון מפרט (שכר לימוד, תדירות שבתות, מדיניות מוצהרת) הוא "לפי הורים שענו". דיווח על חוויה או תופעה הוא "תצפית הורים". אל תציג דיווח של הורים כעובדה מוגמרת על המוסד.`,
    `2. **דגם מינימלי.** אם low_confidence=true או verified_count קטן מ-${cfg.minVerifiedForScore}, אל תציג ציון נחרץ ואל תסכם מסקנות. כתוב שהמדגם קטן ורשום בקצרה מה כן דווח. תופעה תתואר כ"דפוס" רק אם לפחות ${cfg.minReportsForPattern} ביקורות מאומתות מדווחות עליה.`,
    `3. **נושאים רגישים** (${sensitiveIds}): נסח תמיד כתצפית הורה ("X הורים מתוך Y שענו דיווחו על..."). אל תכתוב שהמוסד "מאפשר", "מסתיר" או "מתרשל". אם unverified_signal_count גדול מאפס, ציין שיש אותות שטרם אומתו, בלי לפרט ובלי להשפיע על הסיכום.`,
    '4. **בלי שמות ובלי פרטים מזהים.** אל תזכיר שמות של מורים, רבנים, ראשי מוסד, תלמידים או הורים, גם אם מופיעים בקלט. אל תזהה כיתה או שכבה כך שאפשר לזהות אדם. אל תשתמש בלשון הרע, בהכללות מעליבות או בשערות.',
    '5. **הבחנה בין צוות להנהלה.** השתמש ב-systemic_vs_staff_ratio וב-q40, q41, q42. תקלה נקודתית של צוות או שנה היא לא בעיה מערכתית של הנהלה. אל תסיק על הנהלה מדיווחים שעוסקים בצוות שכבה בלבד.',
    '6. **עצמאות.** אל תזכיר חסויות, מפרסמים או גורמים עסקיים. הציון אינו מושפע מהם, ואין להציג תוכן ממומן כחלק מהסיכום.',
    '7. **שנים.** הנתונים כבר משוקללים לפי שנה. כשחלק גדול מהביקורות הוא משנים קודמות, ציין זאת.',
    '',
    '## הפער בין ההבטחה למציאות (X מול Y)',
    `X הוא מה שהמוסד הציג או הצהיר (יום פתוח, מדיניות; שאלות ${declaredIds}). Y הוא מה שההורים מדווחים בפועל. שאלות הפער הישירות: ${gapIds}. תן עדיפות בסיכום לשלוש נקודות הפער הבולטות ביותר (שלילי = המציאות נמוכה מההבטחה, חיובי = גבוהה ממנה). לכל נקודה ציין מה הוצג, מה דווח, כיוון הפער ועל כמה ביקורות מאומתות הוא מבוסס. אם אין פער משמעותי, אמור זאת במפורש.`,
    '',
    '## התאמה לסוג המוסד',
    typeSpecific,
    '',
    '## ציטוטים',
    `ציטוט הוא רק מתוך השדות ${quoteIds} שסומנו כמאושרים בקלט. מותר לכלול עד ${cfg.maxQuotes} ציטוטים, בלי לערוך אותם ובלי להוסיף. אם אין ציטוט מאושר, החזר מערך ריק.`,
    '',
    '## פורמט הפלט',
    'החזר JSON תקין בלבד, בלי טקסט מסביב ובעברית:',
    '{',
    '  "headline": "משפט אחד, ניטרלי ועובדתי",',
    '  "confidence_notice": "אזהרת מדגם קטן, או null",',
    '  "facts_from_parents": ["נתוני מפרט, כל אחד עם \'לפי הורים שענו\'"],',
    '  "parent_observations": ["תצפיות הורים, מנוסחות כדיווח ולא כעובדה"],',
    '  "xy_highlights": [{ "topic": "", "promised": "", "reported": "", "direction": "lower|higher|match", "based_on_verified": 0 }],',
    '  "governance_note": "הבחנה בין תקלה נקודתית לבעיה מערכתית, או null אם אין נתונים",',
    '  "quotes": [{ "text": "", "question_id": "" }],',
    '  "caveats": ["מגבלות הנתונים"]',
    '}',
  ].join('\n');
}
