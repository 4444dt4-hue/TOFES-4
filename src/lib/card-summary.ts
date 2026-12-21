/**
 * card-summary.ts: בונה כרטיס קטלוג למוסד (בסגנון מפרט + כוכבים + פער X מול Y)
 * ומחבר אותו לפרומפט הסיכום של ה-LLM.
 *
 * הכרטיס נבנה אך ורק מרשימה לבנה של שדות. שדות הקשר (contact_*_opt), עיר המגורים
 * והערות פרטיות (q46) לעולם לא נקראים ולכן לעולם לא מופיעים בו.
 */
import {
  buildLLMSystemPromptForReviewSummary,
  buildSurveyQuestions,
  DEFAULT_PROMPT_CONFIG,
  type InstitutionType,
  type Question,
} from '../../questionnaire-config.ts';
import type { Institution, InstitutionScorecard, SurveySubmission } from '../types/database.ts';
import { calculateGapByQuestion, type ScorableInstitution, type ScorecardResult } from './scoring.ts';

/** הקלט היחיד שהכרטיס קורא ממנו. אין כאן שדות קשר. */
export type CardSubmission = Pick<
  SurveySubmission,
  'school_year' | 'moderation_status' | 'answers_json' | 'quote_approved'
>;

export interface SpecItem {
  key: string;
  label: string;
  /** null = אין מספיק דיווחים. */
  value: string | null;
  based_on: number;
  note: 'לפי הורים שענו' | 'תצפית הורים';
}

export interface XYHighlight {
  question_id: string;
  topic: string;
  direction: 'lower' | 'higher';
  gap: number;
  based_on: number;
  text: string;
}

export interface InstitutionCatalogCard {
  header: {
    institution_id: string;
    name: string;
    institution_type: InstitutionType;
    city: string;
    truth_index: { x_promise: number; y_reality: number; gap: number; stars: number } | null;
    verified_reviews: number;
    low_confidence: boolean;
    confidence_notice: string | null;
  };
  specs: SpecItem[];
  highlights_xy: XYHighlight[];
  governance_split: { point_staff_pct: number; systemic_pct: number; based_on: number } | null;
  quotes_sanitized: { text: string; school_year: string }[];
}

export const MIN_REPORTS_FOR_SPEC = DEFAULT_PROMPT_CONFIG.minReportsForPattern;
const MAX_HIGHLIGHTS = 3;
/** פער קטן מזה לא נחשב "בולט". */
const MIN_NOTABLE_GAP = 10;

const GAP_TOPICS: Record<string, string> = {
  q20: 'רמת 5 יחידות לעומת ההצגה',
  q23: 'המגמות שהובטחו',
  q24: 'הרמה התורנית',
  q35: 'שקיפות עלויות',
  q43: 'התאמה כללית למה שהוצג ביום הפתוח',
  u01a: 'קוד לבוש ואכיפה',
};

// ───────────── ציטוטים: סינון והסרת פרטים מזהים ─────────────
const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
const URL_RE = /(https?:\/\/|www\.)\S+/gi;
const PHONE = /(\+?\d[\d\s\-().]{6,}\d)/g;
/** תואר/תפקיד שאחריו מילה: חשד לשם אדם. נדחה בזהירות יתר, האישור הידני הוא שכבת הביטחון העיקרית. */
const PERSON_TITLE = /(?:הרב|הרבנית|הר"מ|ר"מ|המורה|המורות|המחנך|המחנכת|גב'|גברת|מר)\s+[א-ת]{2,}/;
const DEFAMATORY = ['גנב', 'שקרן', 'נוכל', 'מושחת', 'פדופיל', 'רמאי', 'בריון', 'אידיוט', 'מניאק', 'מטורף'];

/** מחזיר ציטוט נקי, או null אם אין לפרסם אותו. */
export function sanitizeQuote(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const text = raw.replace(EMAIL, '').replace(URL_RE, '').replace(PHONE, '').replace(/\s+/g, ' ').trim();
  if (text.length < 15 || text.length > 280) return null;
  if (PERSON_TITLE.test(text)) return null;
  if (DEFAMATORY.some((w) => text.includes(w))) return null;
  return text;
}

// ───────────── עזרי סטטיסטיקה ─────────────
function optionLabel(q: Question | undefined, value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return q?.options?.find((o) => o.value === value)?.label ?? null;
}

/** האפשרות השכיחה ביותר, ללא "לא יודע" ו"לא רלוונטי". */
function modeSpec(
  key: string,
  label: string,
  q: Question | undefined,
  subs: readonly CardSubmission[],
  note: SpecItem['note'] = 'לפי הורים שענו',
): SpecItem {
  const counts = new Map<string, number>();
  let n = 0;
  for (const s of subs) {
    const v = s.answers_json[q?.id ?? ''];
    if (typeof v !== 'string' || v === 'na' || v === 'unknown') continue;
    counts.set(v, (counts.get(v) ?? 0) + 1);
    n += 1;
  }
  if (n < MIN_REPORTS_FOR_SPEC) return { key, label, value: null, based_on: n, note };
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]!;
  return { key, label, value: optionLabel(q, top[0]), based_on: n, note };
}

/** נושא רגיש: מוצג כ"X מתוך Y דיווחו", לא כעובדה. */
function reportShareSpec(
  key: string,
  label: string,
  q: Question | undefined,
  subs: readonly CardSubmission[],
  isReport: (v: string) => boolean,
): SpecItem {
  let n = 0;
  let hits = 0;
  for (const s of subs) {
    const v = s.answers_json[q?.id ?? ''];
    if (typeof v !== 'string' || v === 'na' || v === 'unknown') continue;
    n += 1;
    if (isReport(v)) hits += 1;
  }
  const value = n < MIN_REPORTS_FOR_SPEC ? null : `${hits} מתוך ${n} הורים דיווחו`;
  return { key, label, value, based_on: n, note: 'תצפית הורים' };
}

function scaleAverageSpec(key: string, label: string, q: Question | undefined, subs: readonly CardSubmission[]): SpecItem {
  const vals: number[] = [];
  for (const s of subs) {
    const v = s.answers_json[q?.id ?? ''];
    if (typeof v === 'number') vals.push(v);
  }
  const value =
    vals.length < MIN_REPORTS_FOR_SPEC
      ? null
      : `${(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1)} מתוך 5`;
  return { key, label, value, based_on: vals.length, note: 'לפי הורים שענו' };
}

function tuitionRange(q: Question | undefined, subs: readonly CardSubmission[]): SpecItem {
  const order = q?.options?.map((o) => o.value) ?? [];
  const idx: number[] = [];
  for (const s of subs) {
    const v = s.answers_json.q32;
    const i = typeof v === 'string' ? order.indexOf(v) : -1;
    if (i >= 0) idx.push(i);
  }
  if (idx.length < MIN_REPORTS_FOR_SPEC) {
    return { key: 'tuition', label: 'שכר לימוד שנתי בפועל', value: null, based_on: idx.length, note: 'לפי הורים שענו' };
  }
  const lo = Math.min(...idx);
  const hi = Math.max(...idx);
  const lbl = (i: number) => q!.options![i]!.label;
  return {
    key: 'tuition',
    label: 'שכר לימוד שנתי בפועל',
    value: lo === hi ? lbl(lo) : `${lbl(lo)} עד ${lbl(hi)}`,
    based_on: idx.length,
    note: 'לפי הורים שענו',
  };
}

// ───────────── בניית הכרטיס ─────────────
export function buildInstitutionCatalogCard(
  institution: Pick<Institution, 'id' | 'name' | 'institution_type' | 'city' | 'has_dormitory'>,
  scorecard: ScorecardResult | Omit<InstitutionScorecard, 'institution_id' | 'computed_at'>,
  submissions: readonly CardSubmission[],
): InstitutionCatalogCard {
  const type = institution.institution_type;
  const qs = new Map(buildSurveyQuestions(type).map((q) => [q.id, q]));
  const verified = submissions.filter((s) => s.moderation_status === 'verified');
  const low = scorecard.low_confidence;

  const truth =
    !low &&
    scorecard.x_promise_score !== null &&
    scorecard.y_reality_score !== null &&
    scorecard.xy_gap_score !== null &&
    scorecard.stars !== null
      ? {
          x_promise: scorecard.x_promise_score,
          y_reality: scorecard.y_reality_score,
          gap: scorecard.xy_gap_score,
          stars: scorecard.stars,
        }
      : null;

  const specs: SpecItem[] = [
    modeSpec('declared_phone_policy', 'מדיניות טלפונים מוצהרת', qs.get('q09'), verified),
    reportShareSpec('phone_deviations', 'טלפונים החורגים מהמדיניות', qs.get('q10'), verified, (v) => v !== 'no'),
    modeSpec('enforcement', 'רמת אכיפה בפועל (תצפית)', qs.get('q11'), verified, 'תצפית הורים'),
    modeSpec('boarding_shabbatot', 'תדירות שבתות פנימייה', qs.get('q28'), verified),
    tuitionRange(qs.get('q32'), verified),
    modeSpec('five_units_actual', 'ניגשים ומסיימים 5 יחידות בפועל', qs.get('q21a'), verified),
    scaleAverageSpec('transfers', 'יחס למעברים באמצע הדרך', qs.get('q39'), verified),
  ].filter((spec) => institution.has_dormitory || spec.key !== 'boarding_shabbatot');

  const highlights: XYHighlight[] = low
    ? []
    : calculateGapByQuestion(verified, institution)
        .filter((g) => g.based_on >= MIN_REPORTS_FOR_SPEC && Math.abs(g.gap) >= MIN_NOTABLE_GAP)
        .slice(0, MAX_HIGHLIGHTS)
        .map((g) => {
          const topic = GAP_TOPICS[g.question_id] ?? qs.get(g.question_id)?.text ?? g.question_id;
          const direction = g.gap < 0 ? 'lower' : 'higher';
          return {
            question_id: g.question_id,
            topic,
            direction,
            gap: g.gap,
            based_on: g.based_on,
            text: `${topic}: לפי ${g.based_on} הורים, המציאות ${direction === 'lower' ? 'נמוכה' : 'גבוהה'} ממה שהוצג`,
          } satisfies XYHighlight;
        });

  let governance: InstitutionCatalogCard['governance_split'] = null;
  if (scorecard.systemic_vs_staff_ratio !== null) {
    const reports = verified.filter((s) => s.answers_json.q41 === 'staff_point' || s.answers_json.q41 === 'systemic').length;
    if (reports >= MIN_REPORTS_FOR_SPEC) {
      const systemic = Math.round(scorecard.systemic_vs_staff_ratio * 100);
      governance = { point_staff_pct: 100 - systemic, systemic_pct: systemic, based_on: reports };
    }
  }

  const quotes: InstitutionCatalogCard['quotes_sanitized'] = [];
  for (const s of verified) {
    if (!s.quote_approved) continue;
    const text = sanitizeQuote(s.answers_json.q45);
    if (text) quotes.push({ text, school_year: s.school_year });
    if (quotes.length >= DEFAULT_PROMPT_CONFIG.maxQuotes) break;
  }

  return {
    header: {
      institution_id: institution.id,
      name: institution.name,
      institution_type: type,
      city: institution.city,
      truth_index: truth,
      verified_reviews: scorecard.verified_count,
      low_confidence: low,
      confidence_notice: low
        ? `מדגם קטן: ${scorecard.verified_count} ביקורות מאומתות (נדרשות לפחות ${DEFAULT_PROMPT_CONFIG.minVerifiedForScore}). הציון יוצג כשיצטברו מספיק ביקורות.`
        : null,
    },
    specs,
    highlights_xy: highlights,
    governance_split: governance,
    quotes_sanitized: quotes,
  };
}

// ───────────── חיבור לפרומפט הסיכום ─────────────
export interface SummaryLLMRequest {
  system: string;
  /** JSON של הכרטיס וציוני המדדים הציבוריים. ללא שדות קשר. */
  user: string;
}

export function buildSummaryLLMRequest(
  card: InstitutionCatalogCard,
  scorecard: Pick<InstitutionScorecard, 'metric_scores' | 'unverified_signal_count' | 'verified_count' | 'low_confidence'>,
  projectName?: string,
): SummaryLLMRequest {
  const system = buildLLMSystemPromptForReviewSummary(card.header.institution_type, projectName ? { projectName } : {});
  const payload = {
    institution: { name: card.header.name, type: card.header.institution_type, city: card.header.city },
    verified_count: scorecard.verified_count,
    low_confidence: scorecard.low_confidence,
    truth_index: card.header.truth_index,
    metric_scores: scorecard.low_confidence ? {} : scorecard.metric_scores,
    unverified_signal_count: scorecard.unverified_signal_count,
    specs: card.specs,
    xy_highlights: card.highlights_xy,
    governance_split: card.governance_split,
    approved_quotes: card.quotes_sanitized,
  };
  return { system, user: JSON.stringify(payload) };
}
