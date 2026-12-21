/**
 * מייצר את questionnaire-spec.md מתוך questionnaire-config.ts, כדי שהמסמך לא יסטה מהקוד.
 * הרצה:  node scripts/generate-spec.ts
 */
import { writeFileSync } from 'node:fs';
import {
  PROJECT_NAME,
  QUESTIONNAIRE_VERSION,
  SECTION_ORDER,
  buildSurveyQuestions,
  getSectionTitle,
  type InstitutionType,
  type Question,
} from '../questionnaire-config.ts';

const TYPE_LABEL: Record<InstitutionType, string> = { yeshiva: 'ישיבה תיכונית', ulpana: 'אולפנה' };

const typeLabel = (t: Question['type']): string =>
  ({
    shortText: 'טקסט קצר',
    longText: 'טקסט ארוך',
    email: 'מייל',
    phone: 'טלפון',
    singleChoice: 'בחירה יחידה',
    multiChoice: 'בחירה מרובה',
    scale: 'סולם 1–5',
  })[t];

function renderQuestion(q: Question, ulpanaDiffers: boolean): string {
  const flags = [
    q.required ? 'חובה' : 'אופציונלי',
    q.appliesTo === 'ulpana' ? 'אולפנה בלבד' : null,
    ulpanaDiffers ? 'ניסוח שונה בין ישיבה לאולפנה' : null,
    q.sensitive ? 'רגיש' : null,
    q.identifying ? 'שדה מזהה' : null,
    q.xVsYTag ? `X/Y: ${q.xVsYTag}` : null,
  ].filter(Boolean);
  const lines = [`**${q.id}.** ${q.text}`, `- סוג: ${typeLabel(q.type)} | ${flags.join(' | ')}`];
  if (q.options) lines.push(`- אפשרויות: ${q.options.map((o) => o.label).join(' / ')}${q.allowNotApplicable ? ' / לא רלוונטי' : ''}`);
  if (q.scale) lines.push(`- סולם: 1 = ${q.scale.minLabel}, 5 = ${q.scale.maxLabel}${q.allowNotApplicable ? ' (+ "לא רלוונטי")' : ''}`);
  if (q.maxLength) lines.push(`- אורך מרבי: ${q.maxLength} תווים`);
  if (q.helpText) lines.push(`- הסבר בריחוף (?): ${q.helpText}`);
  if (q.validationNote) lines.push(`- הערת תיקוף: ${q.validationNote}`);
  return lines.join('\n');
}

const y = buildSurveyQuestions('yeshiva');
const u = buildSurveyQuestions('ulpana');
const yById = new Map(y.map((q) => [q.id, q]));

const out: string[] = [
  `# מפרט שאלון הורים: ${PROJECT_NAME}`,
  '',
  `גרסת שאלון: ${QUESTIONNAIRE_VERSION}. **מסמך זה נוצר אוטומטית** מ-\`questionnaire-config.ts\` (הרצה: \`node scripts/generate-spec.ts\`). אין לערוך אותו ידנית.`,
  '',
  '## עקרונות',
  '- שדות מזהים (שם, טלפון, מייל, טקסט חופשי) תמיד אופציונליים. כל שאר השדות חובה.',
  '- נושאים רגישים (סמארטפונים, עישון, חרמות, התנהלות הנהלה) מנוסחים כתצפית הורה ולא כעובדה.',
  '- הסתעפות לפי סוג המוסד (שאלה q05a): ישיבה מקבלת את השאלות הכלליות; אולפנה מקבלת גם את ההרחבות u01a–u04 וניסוחים מותאמים.',
  '- בשאלות מסוימות נוסף "לא יודע/ת" או "לא רלוונטי" כדי שהורה לא יהיה מוכרח לנחש בשדה חובה.',
  '- שאלות שפוצלו לצורך מדידה: q05 (סוג + שם מוסד), q14 (אפליקציה + המלצה), q21 (5 / 4 / 3 יחידות), u01 (מדיניות מול אכיפה + אופי ההערות).',
  '- שדה ההערות הפרטי (q46) אינו מתפרסם ואינו משפיע על הציון. שאלה 45 עשויה להתפרסם כציטוט רק אחרי אישור ידני.',
  '- לכל שאלה עם סימן (?) יש `helpText` שמוצג בריחוף.',
  '',
  '## הפקה ל-Google Forms',
  '1. צרו שני טפסים (או טופס אחד עם הסתעפות לפי q05a): ישיבה ואולפנה.',
  '2. כל חלק הוא Section; q05a מוביל, לפי תשובתו, לסקשן המתאים.',
  '3. שדות "חובה" מסומנים Required; שדות מזהים אינם.',
  '4. הסבר בריחוף מועתק לתיאור השאלה (ב-Google Forms אין ריחוף).',
  '5. הטופס האינטרנטי הרגיל שולח ישירות למסד הנתונים; Google Forms הוא גיבוי בלבד.',
  '',
];

for (const type of ['yeshiva', 'ulpana'] as InstitutionType[]) {
  const qs = type === 'yeshiva' ? y : u;
  out.push(`# גרסת ${TYPE_LABEL[type]} (${qs.length} שאלות)`, '');
  for (const section of SECTION_ORDER) {
    const inSection = qs.filter((q) => q.section === section);
    if (inSection.length === 0) continue;
    out.push(`## ${getSectionTitle(section, type)}`, '');
    for (const q of inSection) {
      const differs = type === 'ulpana' && yById.has(q.id) && yById.get(q.id)!.text !== q.text;
      out.push(renderQuestion(q, differs), '');
    }
  }
}

writeFileSync(new URL('../questionnaire-spec.md', import.meta.url), out.join('\n'), 'utf8');
console.log(`questionnaire-spec.md: yeshiva=${y.length}, ulpana=${u.length}`);
