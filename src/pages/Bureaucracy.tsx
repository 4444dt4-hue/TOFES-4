import { useEffect } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ContactSection from '@/components/ContactSection';
import { Button } from '@/components/ui/button';
import { Puzzle, CheckCircle2, Shield, Lightbulb, Target, ArrowLeft, MessageCircle, FileX, AlertTriangle } from 'lucide-react';

const Bureaucracy = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const scrollToContact = () => {
    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
  };

  const whatsappUrl = 'https://wa.me/972524718195?text=שלום, אני מעוניין לשמוע על שירותי פתרון חסמים בירוקרטיים';

  const challenges = [
    { icon: FileX, title: 'דחיות חוזרות', description: 'בקשות שנדחות שוב ושוב ללא הסבר ברור' },
    { icon: AlertTriangle, title: 'דרישות סותרות', description: 'כל גוף דורש משהו אחר וקשה לעמוד בכולם' },
    { icon: Puzzle, title: 'חסמים לא צפויים', description: 'בעיות שצצות ברגע האחרון ומעכבות את התהליך' },
  ];

  const solutions = [
    { icon: Lightbulb, title: 'פתרונות יצירתיים', description: 'מציאת דרכים חוקיות ויעילות להתמודד עם חסמים' },
    { icon: Target, title: 'התמודדות ממוקדת', description: 'זיהוי הבעיה האמיתית וטיפול ישיר בשורש הבעיה' },
    { icon: Shield, title: 'ניסיון מוכח', description: 'פתרנו עשרות מצבים מורכבים שנראו בלתי אפשריים' },
  ];

  const services = [
    'ניתוח מצב קיים והבנת החסמים',
    'פיתוח אסטרטגיה להתמודדות עם הבעיות',
    'ייצוג מקצועי מול הרשויות',
    'מציאת פתרונות לדרישות סותרות',
    'ליווי עד לפתרון מלא של הבעיה',
    'מניעת חסמים עתידיים',
  ];

  return (
    <div className="min-h-screen bg-background">
      <main id="main-content">
      {/* Hero Section */}
      <section className="relative pt-44 md:pt-40 pb-20 bg-gradient-hero">
        <div className="container">
          <div className="max-w-3xl">
            <span className="inline-block bg-primary-foreground/10 text-primary-foreground px-4 py-2 rounded-full text-sm font-semibold mb-6">
              פרויקטי בירוקרטיות
            </span>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-primary-foreground leading-tight mb-6">
              פתרון חסמים
              <br />
              <span className="text-accent">בירוקרטיים</span>
            </h1>
            <p className="text-xl text-primary-foreground/80 mb-8 leading-relaxed">
              נתקלתם בחסמים? דרישות סותרות? דחיות חוזרות? אנחנו מתמחים במציאת פתרונות יצירתיים 
              למצבים מורכבים. לא משנה כמה הסיטואציה נראית קשה - יש פתרון.
            </p>
            <div className="flex flex-wrap gap-4">
              <Button variant="hero" size="xl" onClick={scrollToContact} className="group">
                ספרו לנו על האתגר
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

      {/* Challenges Section */}
      <section className="py-20 bg-muted/50">
        <div className="container">
          <h2 className="text-3xl md:text-4xl font-bold text-center text-foreground mb-4">
            מכירים את האתגרים האלה?
          </h2>
          <p className="text-lg text-muted-foreground text-center mb-12 max-w-2xl mx-auto">
            הרבה פרויקטים נתקעים בגלל בירוקרטיה - אבל יש דרך להתמודד
          </p>
          <div className="grid md:grid-cols-3 gap-8">
            {challenges.map((challenge) => (
              <div key={challenge.title} className="bg-card p-6 rounded-2xl shadow-card border border-border/50">
                <div className="w-12 h-12 bg-destructive/20 rounded-xl flex items-center justify-center mb-4">
                  <challenge.icon className="w-6 h-6 text-destructive" />
                </div>
                <h3 className="text-lg font-bold text-foreground mb-2">{challenge.title}</h3>
                <p className="text-muted-foreground">{challenge.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Solutions Section */}
      <section className="py-20 bg-background">
        <div className="container">
          <h2 className="text-3xl md:text-4xl font-bold text-center text-foreground mb-4">
            הגישה שלנו
          </h2>
          <p className="text-lg text-muted-foreground text-center mb-12 max-w-2xl mx-auto">
            אנחנו לא מתייאשים. מוצאים פתרונות גם למצבים הכי מורכבים
          </p>
          <div className="grid md:grid-cols-3 gap-8">
            {solutions.map((solution) => (
              <div key={solution.title} className="bg-card p-8 rounded-2xl shadow-card border border-border/50 text-center">
                <div className="w-16 h-16 bg-accent rounded-xl flex items-center justify-center mb-4 mx-auto">
                  <solution.icon className="w-8 h-8 text-accent-foreground" />
                </div>
                <h3 className="text-xl font-bold text-foreground mb-2">{solution.title}</h3>
                <p className="text-muted-foreground">{solution.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section className="py-20 bg-muted/50">
        <div className="container">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl md:text-4xl font-bold text-center text-foreground mb-12">
              מה אנחנו עושים?
            </h2>
            <div className="grid md:grid-cols-2 gap-6">
              {services.map((service) => (
                <div key={service} className="flex items-start gap-3 p-4 bg-card rounded-xl border border-border/50">
                  <CheckCircle2 className="w-5 h-5 text-accent flex-shrink-0 mt-1" />
                  <span className="text-foreground">{service}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-background">
        <div className="container">
          <div className="bg-card p-12 rounded-3xl shadow-elevated border border-border/50 text-center max-w-3xl mx-auto">
            <h2 className="text-3xl font-bold text-foreground mb-4">
              נתקעתם? ספרו לנו
            </h2>
            <p className="text-lg text-muted-foreground mb-8">
              צרו קשר ונבדוק יחד מה האפשרויות במקרה שלכם
            </p>
            <Button variant="hero" size="xl" onClick={scrollToContact}>
              צרו קשר עכשיו
            </Button>
          </div>
        </div>
      </section>

      <ContactSection />
      </main>
      <Footer />
    </div>
  );
};

export default Bureaucracy;
