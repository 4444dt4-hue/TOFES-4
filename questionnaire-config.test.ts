import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSurveyQuestions,
  buildLLMSystemPromptForReviewSummary,
  getAllQuestionSources,
  type InstitutionType,
  type Question,
} from './questionnaire-config.ts';

const TYPES: InstitutionType[] = ['yeshiva', 'ulpana'];

test('אין שדות מזהים (שם, טלפון, מייל, טקסט חופשי) שמוגדרים required:true', () => {
  for (const type of TYPES) {
    const qs = buildSurveyQuestions(type);
    for (const q of qs) {
      const looksIdentifying =
        q.identifying === true || q.type === 'phone' || q.type === 'email' || q.type === 'longText';
      if (looksIdentifying) assert.equal(q.required, false, `${q.id} (${type}) חייב להיות required:false`);
    }
    for (const id of ['q01', 'q02', 'q03']) {
      assert.equal(qs.find((q) => q.id === id)?.required, false, id);
    }
  }
});

test('שדות מבניים ומדידים הם required:true, חוץ מהרשימה המפורשת', () => {
  const optional = new Set(['q01', 'q02', 'q03', 'q14a', 'q14b', 'q45', 'q46']);
  for (const type of TYPES) {
    for (const q of buildSurveyQuestions(type)) {
      assert.equal(q.required, !optional.has(q.id), `${q.id} (${type})`);
    }
  }
});

test('ישיבה לא מקבלת שאלות של אולפנה', () => {
  const qs = buildSurveyQuestions('yeshiva');
  assert.equal(qs.filter((q) => q.appliesTo === 'ulpana').length, 0);
  assert.ok(!qs.some((q) => q.id.startsWith('u0')));
});

test('אולפנה מקבלת גם את ההרחבות הייחודיות לה', () => {
  const qs = buildSurveyQuestions('ulpana');
  const ext = qs.filter((q) => q.appliesTo === 'ulpana').map((q) => q.id);
  assert.deepEqual(ext, ['u01a', 'u01b', 'u02', 'u03', 'u04']);
  // וכל שאלות ה-both נשארות
  const yeshiva = buildSurveyQuestions('yeshiva');
  for (const q of yeshiva) assert.ok(qs.some((x) => x.id === q.id), q.id);
});

test('החלפת מונחים: בלי תבניות לא פתורות ובלי דליפת מונחים בין הסוגים', () => {
  const leaks: Record<InstitutionType, RegExp> = {
    yeshiva: /אולפנ|בתכם|תלמידות|מחנכת/,
    ulpana: /ישיבה|בנכם|ר"מ|רבנים/,
  };
  for (const type of TYPES) {
    for (const q of buildSurveyQuestions(type)) {
      const parts = [q.text, q.helpText ?? '', q.validationNote ?? '', ...(q.options ?? []).map((o) => o.label)];
      for (const p of parts) {
        assert.ok(!p.includes('{{'), `${q.id}: תבנית לא פתורה`);
        // שאלת סוג המוסד מציגה את שתי האפשרויות בכוונה
        if (q.id !== 'q05a') assert.ok(!leaks[type].test(p), `${q.id} (${type}) דליפה: ${p}`);
      }
    }
  }
});

test('מזהי שאלות ואפשרויות ייחודיים; בחירה כוללת אפשרויות; סולם כולל תוויות', () => {
  const ids = getAllQuestionSources().map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const type of TYPES) {
    for (const q of buildSurveyQuestions(type) as Question[]) {
      if (q.type === 'singleChoice' || q.type === 'multiChoice') {
        assert.ok(q.options && q.options.length >= 2, q.id);
        const vals = q.options!.map((o) => o.value);
        assert.equal(new Set(vals).size, vals.length, `${q.id} ערכים כפולים`);
      }
      if (q.type === 'scale') assert.ok(q.scale && q.scale.minLabel && q.scale.maxLabel, q.id);
    }
  }
});

test('שאלות רגישות כוללות הערת תיקוף; שאלות פער כוללות ציון פער', () => {
  for (const q of buildSurveyQuestions('ulpana')) {
    if (q.sensitive) assert.ok(q.validationNote, `${q.id} חסרה validationNote`);
    if (q.xVsYTag === 'gap' && q.type === 'singleChoice') {
      assert.ok(q.options!.some((o) => typeof o.gap === 'number'), `${q.id} חסר gap באפשרויות`);
    }
  }
});

test('הפרומפט נבנה לשני הסוגים ללא דליפה וללא תבניות', () => {
  const y = buildLLMSystemPromptForReviewSummary('yeshiva', { projectName: 'בדיקה' });
  const u = buildLLMSystemPromptForReviewSummary('ulpana');
  assert.ok(y.includes('בדיקה') && !y.includes('{{'));
  assert.ok(y.includes('q29') && !y.includes('u01a'));
  assert.ok(u.includes('u01a') && u.includes('u04'));
  assert.ok(!/ישיבה תיכונית/.test(u));
});
