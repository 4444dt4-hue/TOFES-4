import { useEffect } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ContactSection from '@/components/ContactSection';
import { Button } from '@/components/ui/button';
import { MessageSquare, CheckCircle2, Lightbulb, Target, Compass, ArrowLeft, MessageCircle } from 'lucide-react';

const Consulting = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const scrollToContact = () => {
    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
  };

  const whatsappUrl = 'https://wa.me/972524718195?text=שלום, אני מעוניין בשירותי ייעוץ';

  const consultingTypes = [
    { 
      icon: Compass, 
      title: 'ייעוץ לפני בנייה', 
      description: 'הבנת הדרישות והמכשולים הפוטנציאליים לפני שמתחילים לבנות' 
    },
    { 
      icon: Target, 
      title: 'אבחון מצב קיים', 
      description: 'בדיקה מקיפה של הנכס והבנת מה נדרש לקבלת טופס 4' 
    },
    { 
      icon: Lightbulb, 
      title: 'פתרון חסמים', 
      description: 'ייעוץ לפתרון בעיות שצצות במהלך תהליך קבלת טופס 4' 
    },
    { 
      icon: MessageSquare, 
      title: 'ייעוץ רגולטורי', 
      description: 'הבנת הדרישות של הרשויות השונות וכיצד לעמוד בהן' 
    },
  ];

  const processSteps = [
    { step: '01', title: 'פגישת היכרות', description: 'נבין את הצרכים שלכם ואת המצב הנוכחי' },
    { step: '02', title: 'אבחון מקיף', description: 'נבדוק את כל המסמכים והדרישות הרלוונטיות' },
    { step: '03', title: 'דוח ייעוץ', description: 'נספק דוח מפורט עם המלצות ותוכנית פעולה' },
    { step: '04', title: 'ליווי מתמשך', description: 'נהיה זמינים לכל שאלה גם לאחר הייעוץ' },
  ];

  return (
    <div className="min-h-screen bg-background">
      <main id="main-content">
      {/* Hero Section */}
      <section className="relative pt-44 md:pt-40 pb-20 bg-gradient-hero">
        <div className="container">
          <div className="max-w-3xl">
            <span className="inline-block bg-primary-foreground/10 text-primary-foreground px-4 py-2 rounded-full text-sm font-semibold mb-6">
              שירותי ייעוץ - טופס 4
            </span>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-primary-foreground leading-tight mb-6">
              ייעוץ מקצועי
              <br />
              <span className="text-accent">לכל שאלה בנושא טופס 4</span>
            </h1>
            <p className="text-xl text-primary-foreground/80 mb-8 leading-relaxed">
              לא בטוחים מה נדרש? יש לכם חסמים בתהליך? צריכים עזרה להבין את הדרישות?
              הצוות המקצועי שלנו כאן כדי לעזור לכם לנווט את התהליך.
            </p>
            <div className="flex flex-wrap gap-4">
              <Button variant="hero" size="xl" onClick={scrollToContact} className="group">
                קבעו פגישת ייעוץ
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

      {/* Consulting Types Section */}
      <section className="py-20 bg-background">
        <div className="container">
          <h2 className="text-3xl md:text-4xl font-bold text-center text-foreground mb-12">
            סוגי ייעוץ
          </h2>
          <div className="grid md:grid-cols-2 gap-8">
            {consultingTypes.map((type) => (
              <div key={type.title} className="bg-card p-8 rounded-2xl shadow-card border border-border/50 flex items-start gap-4">
                <div className="w-14 h-14 bg-secondary rounded-xl flex items-center justify-center flex-shrink-0">
                  <type.icon className="w-7 h-7 text-secondary-foreground" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-foreground mb-2">{type.title}</h3>
                  <p className="text-muted-foreground">{type.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Process Section */}
      <section className="py-20 bg-muted/50">
        <div className="container">
          <h2 className="text-3xl md:text-4xl font-bold text-center text-foreground mb-4">
            איך זה עובד?
          </h2>
          <p className="text-lg text-muted-foreground text-center mb-12 max-w-2xl mx-auto">
            תהליך הייעוץ שלנו פשוט ויעיל
          </p>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {processSteps.map((step) => (
              <div key={step.step} className="text-center">
                <div className="text-5xl font-bold text-primary/20 mb-4">{step.step}</div>
                <h3 className="text-lg font-bold text-foreground mb-2">{step.title}</h3>
                <p className="text-muted-foreground text-sm">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Us Section */}
      <section className="py-20 bg-background">
        <div className="container">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-6">
                למה לקבל ייעוץ?
              </h2>
              <p className="text-lg text-muted-foreground mb-8">
                ייעוץ נכון בתחילת הדרך יכול לחסוך לכם הרבה כסף, זמן ועגמת נפש
              </p>
              <ul className="space-y-4">
                <li className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-accent flex-shrink-0" />
                  <span className="text-foreground">הימנעו מטעויות יקרות</span>
                </li>
                <li className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-accent flex-shrink-0" />
                  <span className="text-foreground">קבלו תמונה ברורה של מה נדרש</span>
                </li>
                <li className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-accent flex-shrink-0" />
                  <span className="text-foreground">חסכו זמן בהתרוצצות מיותרת</span>
                </li>
                <li className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-accent flex-shrink-0" />
                  <span className="text-foreground">קבלו פתרונות לחסמים קיימים</span>
                </li>
              </ul>
            </div>
            <div className="bg-card p-8 rounded-2xl shadow-elevated border border-border/50">
              <h3 className="text-2xl font-bold text-foreground mb-4">מוכנים לפגישת ייעוץ?</h3>
              <p className="text-muted-foreground mb-6">
                צרו קשר עוד היום ונקבע פגישה ראשונית
              </p>
              <Button variant="hero" size="xl" className="w-full" onClick={scrollToContact}>
                צרו קשר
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

export default Consulting;
