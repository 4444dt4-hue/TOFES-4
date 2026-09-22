import { useEffect } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Accessibility as AccessibilityIcon, Eye, Keyboard, MousePointer, Monitor, Phone, Mail } from 'lucide-react';

const Accessibility = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <main id="main-content">
      {/* Hero Section */}
      <section className="relative pt-44 md:pt-40 pb-16 bg-gradient-hero">
        <div className="container">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 bg-primary-foreground/10 text-primary-foreground px-4 py-2 rounded-full text-sm font-semibold mb-6">
              <AccessibilityIcon className="w-4 h-4" />
              <span>הצהרת נגישות</span>
            </div>
            <h1 className="text-4xl md:text-5xl font-bold text-primary-foreground leading-tight mb-6">
              הצהרת נגישות
            </h1>
            <p className="text-xl text-primary-foreground/80 leading-relaxed">
              T4 פרויקטים מחויבת להנגשת האתר לאנשים עם מוגבלויות בהתאם לחוק שוויון זכויות לאנשים עם מוגבלות
            </p>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section className="py-16 bg-background">
        <div className="container">
          <div className="max-w-4xl mx-auto">
            
            {/* Our Commitment */}
            <div className="bg-card p-8 rounded-2xl shadow-card border border-border/50 mb-8">
              <h2 className="text-2xl font-bold text-foreground mb-4">המחויבות שלנו</h2>
              <p className="text-muted-foreground leading-relaxed mb-4">
                T4 פרויקטים רואה חשיבות רבה במתן שירות שוויוני לכלל האוכלוסייה, כולל אנשים עם מוגבלויות. 
                אנו פועלים להנגשת האתר בהתאם לחוק שוויון זכויות לאנשים עם מוגבלות, התשנ"ח-1998 
                ותקנות שוויון זכויות לאנשים עם מוגבלות (התאמות נגישות לשירות), התשע"ג-2013.
              </p>
              <p className="text-muted-foreground leading-relaxed mb-4">
                האתר מותאם לתקן הישראלי ת"י 5568 ולהנחיות WCAG 2.1 ברמת AA.
              </p>
              <p className="text-muted-foreground leading-relaxed">
                באתר ובברושור הדיגיטלי של החברה הוטמע תוסף נגישות המאפשר שליטה בניגודיות, שינוי גודל גופן והדגשת קישורים, על מנת לשפר את חווית הגלישה.
              </p>
            </div>

            {/* Accessibility Features */}
            <div className="bg-card p-8 rounded-2xl shadow-card border border-border/50 mb-8">
              <h2 className="text-2xl font-bold text-foreground mb-6">התאמות הנגישות באתר</h2>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center flex-shrink-0">
                    <Keyboard className="w-6 h-6 text-primary-foreground" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">ניווט מקלדת</h3>
                    <p className="text-muted-foreground text-sm">האתר תומך בניווט מלא באמצעות מקלדת בלבד</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-accent rounded-xl flex items-center justify-center flex-shrink-0">
                    <Eye className="w-6 h-6 text-accent-foreground" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">ניגודיות צבעים</h3>
                    <p className="text-muted-foreground text-sm">ניגודיות צבעים מספקת בהתאם לתקן WCAG AA</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-secondary rounded-xl flex items-center justify-center flex-shrink-0">
                    <MousePointer className="w-6 h-6 text-secondary-foreground" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">אזורי לחיצה</h3>
                    <p className="text-muted-foreground text-sm">כפתורים ואלמנטים אינטראקטיביים בגודל מספק</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center flex-shrink-0">
                    <Monitor className="w-6 h-6 text-primary-foreground" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">תמיכה בקוראי מסך</h3>
                    <p className="text-muted-foreground text-sm">האתר מותאם לשימוש עם טכנולוגיות מסייעות</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Additional Features */}
            <div className="bg-card p-8 rounded-2xl shadow-card border border-border/50 mb-8">
              <h2 className="text-2xl font-bold text-foreground mb-4">התאמות נוספות</h2>
              <ul className="space-y-3 text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="w-2 h-2 bg-accent rounded-full mt-2 flex-shrink-0"></span>
                  <span>תמיכה מלאה בכיוון RTL (ימין לשמאל) לשפה העברית</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-2 h-2 bg-accent rounded-full mt-2 flex-shrink-0"></span>
                  <span>מבנה סמנטי תקין של כותרות ותוכן</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-2 h-2 bg-accent rounded-full mt-2 flex-shrink-0"></span>
                  <span>תיאורי alt לכל התמונות באתר</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-2 h-2 bg-accent rounded-full mt-2 flex-shrink-0"></span>
                  <span>טפסים עם תוויות ברורות והנחיות מילוי</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-2 h-2 bg-accent rounded-full mt-2 flex-shrink-0"></span>
                  <span>האתר רספונסיבי ומותאם לכל גדלי המסך</span>
                </li>
              </ul>
            </div>

            {/* Contact */}
            <div className="bg-card p-8 rounded-2xl shadow-card border border-border/50 mb-8">
              <h2 className="text-2xl font-bold text-foreground mb-4">יצירת קשר בנושא נגישות</h2>
              <p className="text-muted-foreground leading-relaxed mb-6">
                אם נתקלתם בבעיית נגישות באתר או שיש לכם הצעות לשיפור הנגישות, אנא פנו אלינו ונשמח לטפל בפנייתכם בהקדם.
              </p>
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <Phone className="w-5 h-5 text-primary" />
                  <a href="tel:0524718195" className="text-foreground hover:text-primary transition-smooth">0524718195</a>
                </div>
                <div className="flex items-center gap-3">
                  <Mail className="w-5 h-5 text-primary" />
                  <a href="mailto:4444dt4@gmail.com" className="text-foreground hover:text-primary transition-smooth">4444dt4@gmail.com</a>
                </div>
              </div>
            </div>

            {/* Last Updated */}
            <div className="text-center text-muted-foreground">
              <p>הצהרת נגישות זו עודכנה לאחרונה בתאריך: ינואר 2025</p>
            </div>

          </div>
        </div>
      </section>
      </main>

      <Footer />
    </div>
  );
};

export default Accessibility;
