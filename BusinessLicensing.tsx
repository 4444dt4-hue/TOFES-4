import { useEffect } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ContactSection from '@/components/ContactSection';
import { Button } from '@/components/ui/button';
import { Store, CheckCircle2, Shield, FileCheck, Clock, ArrowLeft, MessageCircle, Building2 } from 'lucide-react';

const BusinessLicensing = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const scrollToContact = () => {
    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
  };

  const whatsappUrl = 'https://wa.me/972524718195?text=שלום, אני מעוניין לשמוע על שירותי רישוי עסקים';

  const services = [
    { icon: FileCheck, title: 'הגשת בקשה לרישיון עסק', description: 'הכנה והגשה של כל המסמכים הנדרשים לקבלת רישיון עסק' },
    { icon: Building2, title: 'חידוש רישיון עסק', description: 'טיפול בהליך חידוש הרישיון בהתאם לדרישות העדכניות' },
    { icon: Shield, title: 'עמידה בדרישות', description: 'וידוא עמידה בכל הדרישות הרגולטוריות והתקנות' },
    { icon: Store, title: 'שינוי בעלות / מיקום', description: 'טיפול בהעברת רישיון בעת שינוי בעלות או מעבר מיקום' },
  ];

  const benefits = [
    'ליווי מקצועי מתחילת התהליך ועד לקבלת הרישיון',
    'הכרות עמוקה עם דרישות הרשויות השונות',
    'חיסכון בזמן יקר ובהתרוצצויות מיותרות',
    'מניעת עיכובים ודחיות בגלל טעויות',
    'מעקב צמוד אחר התקדמות הבקשה',
    'פתרון חסמים ובעיות שצצות בדרך',
  ];

  const businessTypes = [
    'מסעדות ובתי קפה',
    'חנויות ומרכזי מסחר',
    'מכוני כושר וספורט',
    'מרפאות ומכונים רפואיים',
    'מפעלים ובתי מלאכה',
    'משרדים ושירותים',
  ];

  return (
    <div className="min-h-screen bg-background">
      <main id="main-content">
      {/* Hero Section */}
      <section className="relative pt-44 md:pt-40 pb-20 bg-gradient-hero">
        <div className="container">
          <div className="max-w-3xl">
            <span className="inline-block bg-primary-foreground/10 text-primary-foreground px-4 py-2 rounded-full text-sm font-semibold mb-6">
              רישוי עסקים
            </span>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-primary-foreground leading-tight mb-6">
              רישוי עסקים
              <br />
              <span className="text-accent">מהבקשה ועד לאישור</span>
            </h1>
            <p className="text-xl text-primary-foreground/80 mb-8 leading-relaxed">
              ליווי מקצועי בתהליכי רישוי עסקים - הגשת בקשות, חידוש רישיונות ועמידה בדרישות הרגולטוריות. 
              אנחנו דואגים לכל הבירוקרטיה כדי שתוכלו להתמקד בעסק שלכם.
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

      {/* Services Section */}
      <section className="py-20 bg-background">
        <div className="container">
          <h2 className="text-3xl md:text-4xl font-bold text-center text-foreground mb-12">
            השירותים שלנו
          </h2>
          <div className="grid md:grid-cols-2 gap-8">
            {services.map((service) => (
              <div key={service.title} className="bg-card p-8 rounded-2xl shadow-card border border-border/50 flex items-start gap-4">
                <div className="w-14 h-14 bg-primary rounded-xl flex items-center justify-center flex-shrink-0">
                  <service.icon className="w-7 h-7 text-primary-foreground" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-foreground mb-2">{service.title}</h3>
                  <p className="text-muted-foreground">{service.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Business Types Section */}
      <section className="py-20 bg-muted/50">
        <div className="container">
          <h2 className="text-3xl md:text-4xl font-bold text-center text-foreground mb-4">
            לאיזה עסקים?
          </h2>
          <p className="text-lg text-muted-foreground text-center mb-12 max-w-2xl mx-auto">
            אנחנו מטפלים ברישוי למגוון רחב של סוגי עסקים
          </p>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-4xl mx-auto">
            {businessTypes.map((type) => (
              <div key={type} className="flex items-center gap-3 p-4 bg-card rounded-xl shadow-soft border border-border/50">
                <Store className="w-5 h-5 text-primary flex-shrink-0" />
                <span className="text-foreground font-medium">{type}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-20 bg-background">
        <div className="container">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl md:text-4xl font-bold text-center text-foreground mb-12">
              למה לעבוד איתנו?
            </h2>
            <div className="grid md:grid-cols-2 gap-6">
              {benefits.map((benefit) => (
                <div key={benefit} className="flex items-start gap-3 p-4 bg-card rounded-xl border border-border/50">
                  <CheckCircle2 className="w-5 h-5 text-accent flex-shrink-0 mt-1" />
                  <span className="text-foreground">{benefit}</span>
                </div>
              ))}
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

export default BusinessLicensing;
