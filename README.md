# T4 פרויקטים – אתר טופס 4

אתר תדמית בעברית (RTL) של **T4 פרויקטים** ([tofes4.co.il](https://tofes4.co.il)), חברה שמנהלת תהליכים רגולטוריים לקבלת **טופס 4** (אישור אכלוס) והיתרי בנייה.
האתר מציג את השירותים: עבודה מול רשויות, פתרון חסמים בירוקרטיים, רישוי עסקים וייעוץ. יש בו גם הצהרת נגישות ותוסף נגישות.
הפרויקט נבנה ב-Lovable עם Vite, React, TypeScript, Tailwind CSS ו-shadcn/ui.

## מבנה הקבצים

כל הקבצים במאגר נמצאים כרגע בתיקייה הראשית. בעמודה "מיקום מקורי" מופיע המקום של כל קובץ בפרויקט Vite. המיקום נקבע לפי נתיבי הייבוא (`@/components/ui`, `@/hooks`) ולפי `components.json`.

### עמודי האתר (`src/pages/`)

| קובץ | הסבר |
|------|------|
| `Index.tsx` | דף הבית. מרכיב את Header, Hero, שירותים, אודות, פתרונות, צור קשר ו-Footer |
| `Authorities.tsx` | עבודה מול רשויות: כיבוי אש, הג"א, תאגיד מים, חברת חשמל ורשויות מקומיות |
| `Bureaucracy.tsx` | פתרון חסמים בירוקרטיים: אתגרים נפוצים, הגישה של החברה והשירותים |
| `BusinessLicensing.tsx` | רישוי עסקים: הגשה, חידוש, שינוי בעלות ומיקום, וסוגי העסקים שהחברה מטפלת בהם |
| `Consulting.tsx` | ייעוץ בנושא טופס 4: סוגי הייעוץ ותהליך העבודה בארבעה שלבים |
| `Accessibility.tsx` | הצהרת נגישות לפי ת"י 5568 ו-WCAG 2.1 ברמה AA |

### רכיבי ממשק (`src/components/ui/`)

רכיבי shadcn/ui סטנדרטיים: `accordion.tsx`, `alert.tsx`, `alert-dialog.tsx`, `sidebar.tsx`, `skeleton.tsx`, `sonner.tsx` (הודעות toast).

### Hooks (`src/hooks/`)

| קובץ | הסבר |
|------|------|
| `useAccessibility.tsx` | מנהל את הגדרות הנגישות: ניגודיות גבוהה, גווני אפור, גודל גופן בין 90% ל-130% והדגשת קישורים. ההגדרות נשמרות ב-`localStorage` ומוחלות כמחלקות CSS על `<html>` |
| `use-mobile.tsx` | בודק אם רוחב המסך קטן מ-768px |
| `use-toast.ts` | מנהל הודעות toast |

### נכסים וקבצים סטטיים

| קובץ | הסבר |
|------|------|
| `logo.jpg` | הלוגו של החברה |
| `construction-cranes.jpg` | תמונת רקע של עגורני בנייה |
| `robots.txt` | מתיר לכל מנועי החיפוש לסרוק את האתר (שייך ל-`public/`) |

### קבצי תצורה (בתיקייה הראשית)

| קובץ | הסבר |
|------|------|
| `index.html` | דף ה-HTML הראשי (`lang="he" dir="rtl"`) עם תגיות SEO, Open Graph ואימות Google |
| `package.json` | התלויות והסקריפטים (`dev`, `build`, `lint`, `preview`) |
| `components.json` | הגדרות shadcn/ui והכינויים (aliases) לנתיבים |
| `eslint.config.js` | הגדרות ESLint ל-TypeScript ו-React |
| `gitignore.txt` | תוכן קובץ `.gitignore`. צריך לשנות את שמו ל-`.gitignore` |

## הרצת הפרויקט

**שימו לב:** המאגר מכיל רק חלק מקבצי הפרויקט ולא יעבוד כמו שהוא. חסרים בו בין היתר `src/main.tsx`, `App.tsx`, רכיבים כמו `Header`, `Footer`, `HeroSection` ו-`ContactSection`, `src/lib/utils.ts`, `vite.config.ts`, `tailwind.config.ts`, `tsconfig.json` ו-`src/index.css`.

אחרי שמשלימים את הקבצים החסרים (למשל מהפרויקט ב-Lovable) ומחזירים כל קובץ למקומו, אפשר להריץ:

```bash
npm install        # התקנת תלויות
npm run dev        # שרת פיתוח מקומי
npm run build      # בנייה לפרודקשן (לתיקייה dist/)
npm run preview    # תצוגה מקדימה של הבנייה
npm run lint       # בדיקת קוד עם ESLint
```

נדרשת Node.js בגרסה 18 ומעלה.
