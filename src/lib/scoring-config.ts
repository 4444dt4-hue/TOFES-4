/**
 * scoring-config.ts: כל הפרמטרים של הניקוד במקום אחד.
 * שינוי כאן = העלאת SCORING_CONFIG_VERSION ואז חישוב מחדש של כל כרטיסי הציון.
 * המיפוי "שאלה ← מדד ← ציון תשובה" נמצא ליד השאלות עצמן ב-questionnaire-config.ts.
 */
import type { InstitutionType, MetricId } from '../../questionnaire-config.ts';

export const SCORING_CONFIG_VERSION = '1.0.0';

/** שנת הלימודים הנוכחית (תשפ"ז). לעדכן כל שנה. */
export const CURRENT_SCHOOL_YEAR = '5787';

/** פחות מכמות זו של ביקורות מאומתות: אין ציון נחרץ, רק אזהרת מדגם קטן. */
export const MIN_VERIFIED_FOR_SCORE = 5;
/** מתחת לזה "ביטחון בינוני", מעליו "גבוה". */
export const HIGH_CONFIDENCE_VERIFIED = 15;

export const RECENCY_WEIGHTS = { current: 1.0, previous: 0.75, older: 0.4 } as const;

/** דיווח שלילי על נושא רגיש נספר בציון רק אם לפחות כל כך הרבה ביקורות מאומתות דיווחו עליו. */
export const SENSITIVE_MIN_CORROBORATION = 2;
/** ציון תשובה (0–100) שמתחתיו (כולל) התשובה נחשבת "שלילית" בנושא רגיש. */
export const SENSITIVE_NEGATIVE_MAX_SCORE = 40;

/** משקולות מדדים (סכום 100 לכל סוג). מדד שאינו רלוונטי לסוג המוסד נעדר או 0. */
export const METRIC_WEIGHTS: Record<InstitutionType, Partial<Record<MetricId, number>>> = {
  yeshiva: {
    filtering_integrity: 16, // סינון וסמארטפונים: משקל גבוה
    social_climate: 10,
    academics_5u: 14, // 5 יח"ל בפועל: משקל גבוה
    academics_general: 6,
    torah_atmosphere: 10,
    boarding: 10, // כולל אירוח אצל רבנים/ר"מים
    cost_transparency: 8,
    order_communication: 6,
    governance: 12, // הפרדה בין ר"מ להנהלה
    bottom_line: 8,
  },
  ulpana: {
    dress_code: 8, // קוד לבוש ואכיפה
    appearance_pressure: 8, // נראות ומותגים
    arts_costs: 5, // הפקות ומגמות
    ceremony_proportion: 5, // הכתרה, פורים, שבתות מחזור, שמינית
    filtering_integrity: 6,
    social_climate: 14,
    academics_5u: 8,
    academics_general: 6,
    torah_atmosphere: 8,
    boarding: 8,
    cost_transparency: 6,
    order_communication: 4,
    governance: 10,
    bottom_line: 4,
  },
};
