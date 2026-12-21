/**
 * scoring.ts: מנוע הניקוד (X מול Y). פונקציות טהורות, ללא גישה למסד נתונים.
 *
 * הגדרות:
 *  - Y (y_reality_score): ממוצע משוקלל של מדדי המציאות, 0–100.
 *  - xy_gap_score: ממוצע משוקלל של שאלות הפער, בטווח -100..+100. שלילי = המציאות נמוכה מההבטחה.
 *  - X (x_promise_score): רמת ההבטחה המשתמעת = Y - gap (מוגבלת ל-0..100).
 */
import {
  buildSurveyQuestions,
  type ChoiceOption,
  type InstitutionType,
  type MetricId,
  type Question,
} from '../../questionnaire-config.ts';
import type { AnswerValue, ConfidenceLevel, Institution, InstitutionScorecard, SurveySubmission } from '../types/database.ts';
import {
  CURRENT_SCHOOL_YEAR,
  HIGH_CONFIDENCE_VERIFIED,
  METRIC_WEIGHTS,
  MIN_VERIFIED_FOR_SCORE,
  RECENCY_WEIGHTS,
  SCORING_CONFIG_VERSION,
  SENSITIVE_MIN_CORROBORATION,
  SENSITIVE_NEGATIVE_MAX_SCORE,
} from './scoring-config.ts';

export type ScorableSubmission = Pick<SurveySubmission, 'school_year' | 'moderation_status' | 'answers_json'>;
export type ScorableInstitution = Pick<Institution, 'institution_type' | 'has_dormitory'>;

export interface ScorecardNumbers {
  x_promise_score: number | null;
  y_reality_score: number | null;
  xy_gap_score: number | null;
  stars: number | null;
  systemic_vs_staff_ratio: number | null;
  filtering_integrity_score: number | null;
  cost_transparency_score: number | null;
  academics_5u_reality_score: number | null;
  metric_scores: Record<string, number>;
}

export type ScorecardResult = Omit<InstitutionScorecard, 'institution_id' | 'computed_at'> & {
  /** המספרים האמיתיים גם כשיש מדגם קטן. לצפייה בדשבורד המנהל בלבד, לעולם לא לציבור. */
  admin_preview: ScorecardNumbers;
};

export interface ScoringOptions {
  currentSchoolYear?: string;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

export function recencyWeight(schoolYear: string, currentSchoolYear: string = CURRENT_SCHOOL_YEAR): number {
  const y = Number(schoolYear);
  const c = Number(currentSchoolYear);
  if (!Number.isFinite(y) || !Number.isFinite(c)) return RECENCY_WEIGHTS.older; // 'older' או ערך לא מספרי
  const diff = c - y;
  if (diff <= 0) return RECENCY_WEIGHTS.current;
  if (diff === 1) return RECENCY_WEIGHTS.previous;
  return RECENCY_WEIGHTS.older;
}

export function confidenceLevel(verifiedCount: number): ConfidenceLevel {
  if (verifiedCount === 0) return 'none';
  if (verifiedCount < MIN_VERIFIED_FOR_SCORE) return 'low';
  if (verifiedCount < HIGH_CONFIDENCE_VERIFIED) return 'medium';
  return 'high';
}

export function starsFromScore(score: number): number {
  return clamp(Math.round((1 + (score / 100) * 4) * 2) / 2, 1, 5);
}

interface AnswerEval {
  quality: number | null;
  gap: number | null;
}

function readOption(q: Question, v: AnswerValue | undefined): ChoiceOption | null {
  if (typeof v !== 'string') return null;
  return q.options?.find((o) => o.value === v) ?? null;
}

/** ממיר תשובה לציון איכות (0–100) ולפער (-100..100). null = לא נספר ('na', 'לא יודע', חסר). */
function evaluateAnswer(q: Question, v: AnswerValue | undefined): AnswerEval {
  const none: AnswerEval = { quality: null, gap: null };
  if (v === undefined || v === null || v === 'na') return none;
  if (q.type === 'scale') {
    if (typeof v !== 'number' || v < 1 || v > 5) return none;
    const raw = ((v - 1) / 4) * 100;
    return {
      quality: q.scoring?.invert ? 100 - raw : raw,
      gap: q.xVsYTag === 'gap' ? (v - 5) * 25 : null,
    };
  }
  if (q.type === 'singleChoice') {
    const o = readOption(q, v);
    if (!o) return none;
    return {
      quality: typeof o.score === 'number' ? o.score : null,
      gap: q.xVsYTag === 'gap' && typeof o.gap === 'number' ? o.gap : null,
    };
  }
  return none;
}

function isNegative(q: Question, e: AnswerEval): boolean {
  return e.quality !== null && e.quality <= SENSITIVE_NEGATIVE_MAX_SCORE;
}

interface Weighted {
  value: number;
  weight: number;
}

const weightedMean = (xs: Weighted[]): number | null => {
  const w = xs.reduce((s, x) => s + x.weight, 0);
  return w === 0 ? null : xs.reduce((s, x) => s + x.value * x.weight, 0) / w;
};

const mean = (xs: number[]): number | null => (xs.length === 0 ? null : xs.reduce((s, x) => s + x, 0) / xs.length);

export function calculateInstitutionScorecard(
  submissions: readonly ScorableSubmission[],
  institution: ScorableInstitution,
  options: ScoringOptions = {},
): ScorecardResult {
  const currentYear = options.currentSchoolYear ?? CURRENT_SCHOOL_YEAR;
  const type: InstitutionType = institution.institution_type;
  const questions = buildSurveyQuestions(type).filter((q) => {
    // מוסד ללא פנימייה: שאלות הפנימייה אינן חלק מהניקוד.
    if (!institution.has_dormitory && q.scoring?.metric === 'boarding') return false;
    return true;
  });

  const live = submissions.filter((s) => s.moderation_status !== 'hidden');
  const verified = live.filter((s) => s.moderation_status === 'verified');
  const unverified = live.filter((s) => s.moderation_status === 'pending' || s.moderation_status === 'flagged');
  const weightOf = (s: ScorableSubmission) => recencyWeight(s.school_year, currentYear);

  let unverifiedSignals = 0;
  const qualityByQuestion = new Map<string, Weighted[]>();
  const gapByQuestion = new Map<string, Weighted[]>();
  let staffWeight = 0;
  let systemicWeight = 0;

  for (const q of questions) {
    if (!q.scoring && q.xVsYTag !== 'gap' && q.id !== 'q41') continue;

    // 1) ביקורות שעדיין לא אומתו: נושא רגיש שלילי נספר כאות בלבד.
    if (q.sensitive) {
      for (const s of unverified) {
        if (isNegative(q, evaluateAnswer(q, s.answers_json[q.id]))) unverifiedSignals += 1;
      }
    }

    // 2) ביקורות מאומתות. נושא רגיש שלילי נספר בציון רק אם הוצלב (>= SENSITIVE_MIN_CORROBORATION).
    const evals = verified.map((s) => ({ s, e: evaluateAnswer(q, s.answers_json[q.id]) }));
    let excludeNegatives = false;
    if (q.sensitive) {
      const negatives = evals.filter(({ e }) => isNegative(q, e)).length;
      if (negatives > 0 && negatives < SENSITIVE_MIN_CORROBORATION) {
        excludeNegatives = true;
        unverifiedSignals += negatives;
      }
    }

    for (const { s, e } of evals) {
      if (excludeNegatives && isNegative(q, e)) continue;
      const w = weightOf(s);
      if (q.scoring && e.quality !== null) {
        if (!qualityByQuestion.has(q.id)) qualityByQuestion.set(q.id, []);
        qualityByQuestion.get(q.id)!.push({ value: e.quality, weight: w });
      }
      if (q.xVsYTag === 'gap' && e.gap !== null) {
        if (!gapByQuestion.has(q.id)) gapByQuestion.set(q.id, []);
        gapByQuestion.get(q.id)!.push({ value: e.gap, weight: w });
      }
      if (q.id === 'q41') {
        const v = s.answers_json.q41;
        if (v === 'staff_point') staffWeight += w;
        if (v === 'systemic') systemicWeight += w;
      }
    }
  }

  // ציון לכל מדד = ממוצע ציוני השאלות שבו
  const metricQuestionScores = new Map<MetricId, number[]>();
  for (const q of questions) {
    const m = q.scoring?.metric;
    if (!m) continue;
    const qs = weightedMean(qualityByQuestion.get(q.id) ?? []);
    if (qs === null) continue;
    if (!metricQuestionScores.has(m)) metricQuestionScores.set(m, []);
    metricQuestionScores.get(m)!.push(qs);
  }
  const metricScores: Partial<Record<MetricId, number>> = {};
  for (const [m, xs] of metricQuestionScores) metricScores[m] = round2(mean(xs)!);

  // Y: ממוצע משוקלל של המדדים שיש עליהם נתונים, לפי משקולות סוג המוסד
  const weights = METRIC_WEIGHTS[type];
  const metricParts: Weighted[] = [];
  for (const [m, score] of Object.entries(metricScores) as [MetricId, number][]) {
    if (m === 'boarding' && !institution.has_dormitory) continue;
    const w = weights[m] ?? 0;
    if (w > 0) metricParts.push({ value: score, weight: w });
  }
  const y = weightedMean(metricParts);

  // פער: ממוצע שאלות הפער
  const gapScores = [...gapByQuestion.values()].map((xs) => weightedMean(xs)).filter((n): n is number => n !== null);
  const gapMean = mean(gapScores);
  const gap = gapMean === null ? null : clamp(gapMean, -100, 100);
  const x = y !== null && gap !== null ? clamp(y - gap, 0, 100) : null;

  const ratioDen = staffWeight + systemicWeight;
  const ratio = ratioDen === 0 ? null : systemicWeight / ratioDen;

  const preview: ScorecardNumbers = {
    x_promise_score: x === null ? null : round2(x),
    y_reality_score: y === null ? null : round2(y),
    xy_gap_score: gap === null ? null : round2(gap),
    stars: y === null ? null : starsFromScore(y),
    systemic_vs_staff_ratio: ratio === null ? null : Math.round(ratio * 1000) / 1000,
    filtering_integrity_score: metricScores.filtering_integrity ?? null,
    cost_transparency_score: metricScores.cost_transparency ?? null,
    academics_5u_reality_score: metricScores.academics_5u ?? null,
    metric_scores: metricScores as Record<string, number>,
  };

  const lowConfidence = verified.length < MIN_VERIFIED_FOR_SCORE;
  const hidden: ScorecardNumbers = {
    x_promise_score: null,
    y_reality_score: null,
    xy_gap_score: null,
    stars: null,
    systemic_vs_staff_ratio: null,
    filtering_integrity_score: null,
    cost_transparency_score: null,
    academics_5u_reality_score: null,
    metric_scores: {},
  };

  return {
    submissions_count: live.length,
    verified_count: verified.length,
    low_confidence: lowConfidence,
    confidence_level: confidenceLevel(verified.length),
    unverified_signal_count: unverifiedSignals,
    scoring_config_version: SCORING_CONFIG_VERSION,
    ...(lowConfidence ? hidden : preview),
    admin_preview: preview,
  };
}

export interface GapPoint {
  question_id: string;
  /** -100..+100. שלילי = המציאות נמוכה מההבטחה. */
  gap: number;
  based_on: number;
}

/** פער ממוצע לכל שאלת פער, ממוין מהבולט (בערך מוחלט) לפחות בולט. ביקורות מאומתות בלבד. */
export function calculateGapByQuestion(
  submissions: readonly ScorableSubmission[],
  institution: ScorableInstitution,
  options: ScoringOptions = {},
): GapPoint[] {
  const currentYear = options.currentSchoolYear ?? CURRENT_SCHOOL_YEAR;
  const verified = submissions.filter((s) => s.moderation_status === 'verified');
  const out: GapPoint[] = [];
  for (const q of buildSurveyQuestions(institution.institution_type)) {
    if (q.xVsYTag !== 'gap') continue;
    const parts: Weighted[] = [];
    for (const s of verified) {
      const e = evaluateAnswer(q, s.answers_json[q.id]);
      if (e.gap !== null) parts.push({ value: e.gap, weight: recencyWeight(s.school_year, currentYear) });
    }
    const g = weightedMean(parts);
    if (g !== null) out.push({ question_id: q.id, gap: round2(clamp(g, -100, 100)), based_on: parts.length });
  }
  return out.sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap));
}
