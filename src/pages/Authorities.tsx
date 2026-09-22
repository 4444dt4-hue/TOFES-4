import { useEffect } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ContactSection from '@/components/ContactSection';
import { Button } from '@/components/ui/button';
import { Building2, CheckCircle2, Shield, Users, ArrowLeft, MessageCircle, FileCheck, Flame, Droplets, Zap } from 'lucide-react';

const Authorities = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const scrollToContact = () => {
    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
  };

  const whatsappUrl = 'https://wa.me/972524718195?text=שלום, אני מעוניין לשמוע על שירותי עבודה מול רשויות';

  const authorities = [
    { icon: Flame, title: 'כיבוי אש', description: 'תיאום בדיקות, אישורי בטיחות אש ועמידה בתקנות כיבוי' },
    { icon: Shield, title: 'הגנה אזרחית (הג"א)', description: 'אישורי ממ"ד, מקלטים ועמידה בדרישות הג"א' },
    { icon: Droplets, title: 'תאגיד מים', description: 'אישורי חיבור מים וביוב, עמידה בתקנות תאגידי המים' },
    { icon: Zap, title: 'חברת חשמל', description: 'אישורי חיבור חשמל, בדיקות חשמל ואישורים נדרשים' },
    { icon: Building2, title: 'רשויות מקומיות', description: 'עבודה מול מחלקות הנדסה, וועדות תכנון ומחלקות רישוי' },
    { icon: FileCheck, title: 'גופים רגולטוריים', description: 'מול כל גוף רגולטורי הנדרש לאישור הפרויקט' },
  ];

  const benefits = [
    { icon: Users, title: 'הכרת השטח', description: 'אנחנו מכירים את הדרישות הספציפיות של כל רשות ויודעים מה צפוי' },
    { icon: Shield, title: 'מניעת הפתעות', description: 'ניסיון עמוק בזיהוי מוקדם של בעיות פוטנציאליות' },
    { icon: FileCheck, title: 'תיעוד מושלם', description: 'הכנת כל המסמכים הנדרשים בצורה מקצועית ומדויקת' },
  ];

  return (
    <div className="min-h-screen bg-background">
      <main id="main-content">
      {/* Hero Section */}
      <section className="relative pt-44 md:pt-40 pb-20 bg-gradient-hero">
        <div className="container">
          <div className="max-w-3xl">
            <span className="inline-block bg-primary-foreground/10 text-primary-foreground px-4 py-2 rounded-full text-sm font-semibold mb-6">
              רשויות
            </span>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-primary-foreground leading-tight mb-6">
              עבודה מול רשויות
              <br />
              <span className="text-accent">הכרת השטח והדרישות</span>
            </h1>
            <p className="text-xl text-primary-foreground/80 mb-4 leading-relaxed">
              אחריות מלאה על הממשק מול הרשויות - כיבוי אש, הג"א, תאגיד מים, חברת חשמל ורשויות מקומיות. 
              אנחנו מנהלים גם את תהליך קבלת היתרי הבניה מול הוועדות המקומיות - מהגשה ועד אישור.
            </p>
            <p className="text-lg text-accent font-medium mb-8">
              אנחנו לא באים לתקן – אנחנו באים למנוע.
            </p>
            <div className="flex flex-wrap gap-4">
              <Button variant="hero" size="xl" onClick={scrollToContact} className="group">
                קבלו הצעת מחיר
                <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
              </Button>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-[#25D366] hover:bg-[#20BD5A] text-white px-6 py-3 rounded-xl font-medium transition-all duration-300 hover:scale-105"
              >
                <span>דברו איתנו בווצאפ</span>
                <MessageCircle className="w-5 h-5" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Authorities Grid */}
      <section className="py-20 bg-background">
        <div className="container">
          <h2 className="text-3xl md:text-4xl font-bold text-center text-foreground mb-4">
            הרשויות שאנחנו עובדים מולן
          </h2>
          <p className="text-lg text-muted-foreground text-center mb-12 max-w-2xl mx-auto">
            אנחנו יחידת הבקרה המקצועית שלכם שתבטיח סגירה חלקה של הפרויקט
          </p>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {authorities.map((authority) => (
              <div key={authority.title} className="bg-card p-6 rounded-2xl shadow-card border border-border/50">
                <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center mb-4">
                  <authority.icon className="w-6 h-6 text-primary-foreground" />
                </div>
                <h3 className="text-lg font-bold text-foreground mb-2">{authority.title}</h3>
                <p className="text-muted-foreground">{authority.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Cost Section */}
      <section className="py-16 bg-primary/5">
        <div className="container">
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4">
              כמה עולה לכם כל חודש עיכוב בטופס 4?
            </h2>
            <p className="text-lg text-muted-foreground">
              (רמז: זה הרבה יותר מהעלות שלנו)
            </p>
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-20 bg-muted/50">
        <div className="container">
          <h2 className="text-3xl md:text-4xl font-bold text-center text-foreground mb-12">
            למה אנחנו?
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            {benefits.map((benefit) => (
              <div key={benefit.title} className="bg-card p-8 rounded-2xl shadow-card border border-border/50 text-center">
                <div className="w-16 h-16 bg-accent rounded-xl flex items-center justify-center mb-4 mx-auto">
                  <benefit.icon className="w-8 h-8 text-accent-foreground" />
                </div>
                <h3 className="text-xl font-bold text-foreground mb-2">{benefit.title}</h3>
                <p className="text-muted-foreground">{benefit.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* What We Do Section */}
      <section className="py-20 bg-background">
        <div className="container">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl md:text-4xl font-bold text-center text-foreground mb-12">
              מה אנחנו עושים עבורכם?
            </h2>
            <div className="grid md:grid-cols-2 gap-6">
              <div className="flex items-start gap-3 p-4 bg-card rounded-xl border border-border/50">
                <CheckCircle2 className="w-5 h-5 text-accent flex-shrink-0 mt-1" />
                <span className="text-foreground">תיאום מלא מול כל הרשויות הרלוונטיות</span>
              </div>
              <div className="flex items-start gap-3 p-4 bg-card rounded-xl border border-border/50">
                <CheckCircle2 className="w-5 h-5 text-accent flex-shrink-0 mt-1" />
                <span className="text-foreground">הכנת כל המסמכים הנדרשים</span>
              </div>
              <div className="flex items-start gap-3 p-4 bg-card rounded-xl border border-border/50">
                <CheckCircle2 className="w-5 h-5 text-accent flex-shrink-0 mt-1" />
                <span className="text-foreground">ייצוג מקצועי בפגישות ובדיקות</span>
              </div>
              <div className="flex items-start gap-3 p-4 bg-card rounded-xl border border-border/50">
                <CheckCircle2 className="w-5 h-5 text-accent flex-shrink-0 mt-1" />
                <span className="text-foreground">מעקב אחר סטטוס האישורים</span>
              </div>
              <div className="flex items-start gap-3 p-4 bg-card rounded-xl border border-border/50">
                <CheckCircle2 className="w-5 h-5 text-accent flex-shrink-0 mt-1" />
                <span className="text-foreground">פתרון חסמים ובעיות שצצות</span>
              </div>
              <div className="flex items-start gap-3 p-4 bg-card rounded-xl border border-border/50">
                <CheckCircle2 className="w-5 h-5 text-accent flex-shrink-0 mt-1" />
                <span className="text-foreground">עדכונים שוטפים לאורך התהליך</span>
              </div>
            </div>
            <div className="text-center mt-12">
              <Button variant="hero" size="xl" onClick={scrollToContact}>
                צרו קשר עכשיו
              </Button>
            </div>
          </div>
        </div>
      </section>

      <ContactSection />
      </main>
      <Footer />
    </div>
  );
};

export default Authorities;
