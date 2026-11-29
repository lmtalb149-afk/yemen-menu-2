import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChefHat,
  Clock,
  Copy,
  FileText,
  Image as ImageIcon,
  MessageCircle,
  QrCode,
  Receipt,
  Sparkles,
  Store,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useToast } from '../components/ToastProvider';
import { listActiveRestaurants } from '../services/firestoreService';
import {
  OWNER_JEEB_WALLET,
  OWNER_WHATSAPP_URL,
  PLANS,
  type Restaurant,
} from '../types';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

const CUSTOMER_STEPS = [
  {
    step: '01',
    title: 'مسح رمز QR على الطاولة',
    desc: 'يوجه الزبون كاميرا جواله نحو الكود الخاص بطاولة مطعمك بدون أي تطبيقات.',
  },
  {
    step: '02',
    title: 'تصفح المنيو بالصور والأسعار',
    desc: 'يستعرض الأصناف المصنفة والأسعار المحدثة بالريال اليمني بكل وضوح.',
  },
  {
    step: '03',
    title: 'تحديد الأصناف ورقم الطاولة',
    desc: 'يضيف وجباته للسلة ويدخل رقم الطاولة واسمه ورقم جواله.',
  },
  {
    step: '04',
    title: 'الدفع كاش أو بالمحفظة اليمنية',
    desc: 'يختار الدفع نقداً أو التحويل عبر جيب أو ون كاش أو فلوسك مع إرفاق السند.',
  },
  {
    step: '05',
    title: 'استلام الطلب وطباعة الفاتورة فوراً',
    desc: 'يصل الطلب فوراً لشاشة الكاشير مع فاتورة جاهزة للطباعة.',
  },
];

const FEATURES = [
  {
    icon: QrCode,
    title: 'QR خاص لكل مطعم',
    desc: 'رابط ورمز استجابة سريع معزول ومخصص لمطعمك فقط وجاهز للطباعة على الطاولات.',
  },
  {
    icon: ImageIcon,
    title: 'منيو بالصور',
    desc: 'اعرض وجباتك بصور جذابة وأسعار واضحة وتصنيفات تسهل على الزبون الاختيار.',
  },
  {
    icon: Wallet,
    title: 'محافظ يمنية',
    desc: 'يدعم جيب، ون كاش، فلوسك، الكريمي جوالي، ومحفظة جوالي مع إرفاق صورة السند.',
  },
  {
    icon: Receipt,
    title: 'فواتير للطباعة',
    desc: 'طباعة فواتير الزبائن وفواتير الطلبات وفواتير المصروفات بضغطة زر.',
  },
  {
    icon: FileText,
    title: 'كشف اليوم',
    desc: 'ملخص يومي فوري لإجمالي المبيعات وتفصيل الكاش والمحافظ قابل للطباعة.',
  },
  {
    icon: Users,
    title: 'بدون زحام',
    desc: 'الزبون يطلب من طاولته مباشرة دون انتظار في طابور الكاشير.',
  },
];

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const { showToast } = useToast();
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [activeRestaurants, setActiveRestaurants] = useState<Restaurant[]>([]);

  const handleTryAsCustomer = async () => {
    setLoadingDemo(true);
    try {
      const list = await listActiveRestaurants();
      if (list.length === 1) {
        onNavigate(`/?restaurant=${encodeURIComponent(list[0].id)}`);
        return;
      }
      setActiveRestaurants(list);
      setPickerOpen(true);
    } catch {
      showToast('تعذر جلب قائمة المطاعم النشطة حالياً', 'error');
    } finally {
      setLoadingDemo(false);
    }
  };

  const copyJeeb = () => {
    void navigator.clipboard.writeText(OWNER_JEEB_WALLET);
    showToast('تم نسخ رقم محفظة جيب: 774907728');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9]">
      <div className="max-w-[1440px] mx-auto w-full px-4 py-4 sm:py-6 space-y-4">
        {/* Hero Separate Cards */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Hero Text Card */}
          <div className="lg:col-span-7 bg-white rounded-[18px] border border-neutral-200 p-4 sm:p-8 shadow-sm flex flex-col justify-center">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#0F2A1D] tracking-wide mb-3">
              <span className="w-2 h-2 rounded-full bg-[#C9A227]" aria-hidden="true" />
              <span>نظام الطلب الرقمي للمطاعم والكافيهات اليمنية</span>
            </div>

            <h1
              className="text-2xl sm:text-4xl lg:text-[42px] font-extrabold text-[#0F2A1D] leading-[1.3] mb-4"
              style={{ textWrap: 'balance' }}
            >
              منيو المطعم الذكي للمطاعم اليمنية - لا زحام عند الكاشير بعد اليوم
            </h1>

            <p className="text-sm sm:text-base text-neutral-600 leading-relaxed max-w-2xl mb-6">
              حوّل طاولات مطعمك إلى نقاط طلب فورية عبر رمز QR معزول لكل مطعم، دعم كامل
              للمحافظ الإلكترونية اليمنية، إشعارات طلبات لحظية، وكشوفات وفواتير جاهزة
              للطباعة.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/register?plan=free_14')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-[14px] bg-[#0F2A1D] text-white font-bold text-sm sm:text-base border border-[#C9A227] hover:bg-[#173d2b] transition-colors cursor-pointer min-h-[48px] whitespace-nowrap"
              >
                <Sparkles className="w-5 h-5 text-[#C9A227]" />
                <span>تجربة مجانية 14 يوم</span>
              </button>

              <button
                type="button"
                disabled={loadingDemo}
                onClick={handleTryAsCustomer}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-[14px] bg-[#C9A227] text-[#0F2A1D] font-bold text-sm sm:text-base hover:bg-[#d8b136] transition-colors cursor-pointer min-h-[48px] whitespace-nowrap disabled:opacity-60"
              >
                <QrCode className="w-5 h-5" />
                <span>{loadingDemo ? 'جاري التحميل...' : 'جرب كزبون'}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('/restaurant-login')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-[14px] bg-[#F6F7F9] text-[#0F2A1D] font-bold text-sm sm:text-base border border-neutral-300 hover:bg-neutral-200/70 transition-colors cursor-pointer min-h-[48px] whitespace-nowrap"
              >
                <Store className="w-5 h-5 text-[#0F2A1D]" />
                <span>دخول المطعم</span>
              </button>
            </div>

            <div className="mt-6 pt-4 border-t border-neutral-200 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm text-neutral-600">
              <span>عزل كامل لبيانات كل مطعم</span>
              <span aria-hidden="true">·</span>
              <span>تفعيل فوري بعد قبول المالك</span>
              <span aria-hidden="true">·</span>
              <span>يعمل على جميع الهواتف</span>
            </div>
          </div>

          {/* 5 Steps Card */}
          <div className="lg:col-span-5 flex flex-col bg-[#0F2A1D] text-white rounded-[18px] border border-[#C9A227]/50 overflow-hidden shadow-sm">
            <div className="relative h-48 sm:h-52 w-full bg-[#091c13] overflow-hidden">
              <img
                src="/src/assets/images/hero_yemen_menu_table_1795823715071.jpg"
                alt="طاولة مطعم يمني فاخرة مع منيو QR الذكي"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0F2A1D] via-[#0F2A1D]/30 to-transparent" />
              <div className="absolute bottom-3 right-4 left-4 flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-white">كيف يطلب الزبون</h2>
                <span className="text-xs font-bold text-[#C9A227] font-mono-nums">
                  5 خطوات سريعة
                </span>
              </div>
            </div>

            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
              {CUSTOMER_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="flex items-start gap-3 pb-2.5 border-b border-white/10 last:border-b-0 last:pb-0"
                >
                  <span className="w-7 h-7 rounded-lg bg-[#C9A227]/15 border border-[#C9A227]/50 text-[#C9A227] font-mono-nums font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    {item.step}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-white leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-white/75 leading-relaxed mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features Heading Card */}
        <div className="bg-white rounded-[18px] border border-neutral-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#C9A227]">مميزات المنصة</p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F2A1D]">
              كل ما يحتاجه مطعمك لإدارة الطلبات والدفع باحترافية
            </h2>
          </div>
          <span className="text-xs font-semibold text-neutral-500">
            6 حلول متكاملة في لوحة واحدة
          </span>
        </div>

        {/* Features Grid: Each Feature in a Separate Card */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="bg-white rounded-[18px] border border-neutral-200 p-4 sm:p-5 shadow-sm flex flex-col gap-3 hover:border-[#C9A227] transition-colors"
              >
                <div className="w-11 h-11 rounded-xl bg-[#0F2A1D] text-[#C9A227] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-[#0F2A1D]">{feat.title}</h3>
                <p className="text-sm text-neutral-600 leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </section>

        {/* Pricing Heading Card */}
        <div
          id="pricing"
          className="bg-white rounded-[18px] border border-neutral-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2"
        >
          <div>
            <p className="text-xs font-bold text-[#C9A227]">باقات الاشتراك</p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F2A1D]">
              اختر الباقة المناسبة لمطعمك بأسعار واضحة وثابتة
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-neutral-600">
            منيو لا محدود، طلبات فورية، ومحافظ يمنية كاملة.
          </p>
        </div>

        {/* Pricing Grid: Each Plan in its Own Separate Card */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PLANS.map((plan) => (
            <div
              key={plan.key}
              className={`rounded-[18px] p-4 sm:p-5 shadow-sm flex flex-col justify-between transition-all ${
                plan.popular
                  ? 'bg-[#0F2A1D] text-white border-2 border-[#C9A227]'
                  : 'bg-white text-[#0F2A1D] border border-neutral-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="text-lg font-extrabold">{plan.label}</h3>
                  {plan.popular && (
                    <span className="text-xs font-bold text-[#C9A227]">الأكثر طلبا</span>
                  )}
                </div>

                <div className="my-3">
                  <div className="text-2xl sm:text-3xl font-extrabold font-mono-nums">
                    {plan.priceText}
                  </div>
                  <div
                    className={`text-xs mt-1 flex items-center gap-1.5 ${
                      plan.popular ? 'text-white/75' : 'text-neutral-500'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>المدة: {plan.daysText}</span>
                  </div>
                </div>

                <p
                  className={`text-sm leading-relaxed mb-5 ${
                    plan.popular ? 'text-white/80' : 'text-neutral-600'
                  }`}
                >
                  {plan.description}
                </p>

                <ul className="space-y-2 text-xs mb-5">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#C9A227] shrink-0" />
                    <span>QR مستقل وخاص بالمطعم</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#C9A227] shrink-0" />
                    <span>تحديث فوري للطلبات وكشف اليوم</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#C9A227] shrink-0" />
                    <span>فواتير قابلة للطباعة</span>
                  </li>
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onNavigate(`/register?plan=${plan.key}`)}
                className={`w-full py-3 px-4 rounded-xl font-bold text-sm transition-colors cursor-pointer min-h-[46px] flex items-center justify-center gap-2 ${
                  plan.popular
                    ? 'bg-[#C9A227] text-[#0F2A1D] hover:bg-[#d8b136]'
                    : 'bg-[#0F2A1D] text-white hover:bg-[#173d2b]'
                }`}
              >
                <span>اشترك في هذه الباقة</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>
          ))}
        </section>

        {/* Dedicated Registration CTA Card + Payment Card */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 bg-white rounded-[18px] border border-neutral-200 p-4 sm:p-6 shadow-sm flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-bold text-[#C9A227] mb-1">ابدأ الآن</p>
              <h3 className="text-xl font-extrabold text-[#0F2A1D] mb-2">
                جاهز لإطلاق منيو مطعمك الذكي؟
              </h3>
              <p className="text-sm text-neutral-600">
                سجل بيانات مطعمك في دقيقة واحدة واحصل على 14 يوم تجربة مجانية.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/register?plan=free_14')}
              className="w-full py-3.5 px-6 rounded-[14px] bg-[#C9A227] text-[#0F2A1D] font-extrabold text-base hover:bg-[#d8b136] transition-colors cursor-pointer min-h-[50px] flex items-center justify-center gap-2"
            >
              <Sparkles className="w-5 h-5" />
              <span>تسجيل مطعم جديد الآن</span>
            </button>
          </div>

          <div className="lg:col-span-7 bg-[#0F2A1D] text-white rounded-[18px] border border-[#C9A227]/50 p-4 sm:p-6 shadow-sm flex flex-col justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold text-[#C9A227] mb-1">
                طريقة الدفع وتفعيل الاشتراك
              </h3>
              <p className="text-sm text-white/85 leading-relaxed">
                التحويل عبر <strong>محفظة جيب: {OWNER_JEEB_WALLET}</strong> ثم إرسال صورة
                السند عبر الواتساب لتفعيل مطعمك مباشرة.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={copyJeeb}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm font-bold hover:bg-white/20 cursor-pointer min-h-[44px]"
              >
                <Copy className="w-4 h-4 text-[#C9A227]" />
                <span className="font-mono-nums">{OWNER_JEEB_WALLET}</span>
              </button>
              <a
                href={OWNER_WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C9A227] text-[#0F2A1D] text-sm font-bold hover:bg-[#d8b136] min-h-[44px]"
              >
                <MessageCircle className="w-4 h-4" />
                <span>تواصل واتساب</span>
              </a>
            </div>
          </div>
        </section>
      </div>

      {/* Footer */}
      <footer className="mt-auto bg-[#0F2A1D] text-white py-6 px-4 border-t border-[#C9A227]/30">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <BrandLogo lightText onClick={() => onNavigate('/')} />
          <div className="flex flex-wrap items-center gap-6 text-sm text-white/80">
            <button
              type="button"
              onClick={() => onNavigate('/register')}
              className="hover:text-[#C9A227] cursor-pointer"
            >
              تسجيل مطعم جديد
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/restaurant-login')}
              className="hover:text-[#C9A227] cursor-pointer"
            >
              دخول المطعم
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/owner-login')}
              className="hover:text-[#C9A227] cursor-pointer"
            >
              دخول المالك
            </button>
          </div>
          <p className="text-xs text-white/60">
            © {new Date().getFullYear()} Yemen Menu — منيو المطعم الذكي
          </p>
        </div>
      </footer>

      {/* Active Restaurants Picker Modal (for "جرب كزبون") */}
      {pickerOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[18px] border border-neutral-200 max-w-lg w-full p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold text-[#0F2A1D]">
                اختر مطعماً لتجربة الطلب كزبون
              </h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeRestaurants.length === 0 ? (
              <div className="text-center py-6">
                <ChefHat className="w-10 h-10 text-[#C9A227] mx-auto mb-3" />
                <p className="text-sm font-semibold text-[#0F2A1D] mb-2">
                  لا توجد مطاعم نشطة حالياً في قاعدة البيانات
                </p>
                <p className="text-xs text-neutral-600 mb-6">
                  سجل مطعماً جديداً أو افتح مطعماً من لوحة المالك لتجربة صفحة الزبون المباشرة.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPickerOpen(false);
                      onNavigate('/register?plan=free_14');
                    }}
                    className="px-5 py-2.5 rounded-xl bg-[#0F2A1D] text-white text-sm font-bold cursor-pointer min-h-[44px]"
                  >
                    تسجيل مطعم جديد
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPickerOpen(false);
                      onNavigate('/owner-login');
                    }}
                    className="px-5 py-2.5 rounded-xl bg-[#C9A227] text-[#0F2A1D] text-sm font-bold cursor-pointer min-h-[44px]"
                  >
                    دخول المالك
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 max-h-80 overflow-y-auto">
                {activeRestaurants.map((rest) => (
                  <button
                    key={rest.id}
                    type="button"
                    onClick={() => {
                      setPickerOpen(false);
                      onNavigate(`/?restaurant=${encodeURIComponent(rest.id)}`);
                    }}
                    className="w-full text-right p-4 rounded-[14px] border border-neutral-200 hover:border-[#C9A227] hover:bg-[#F6F7F9] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="font-bold text-[#0F2A1D]">{rest.name}</div>
                      <div className="text-xs text-neutral-500 mt-0.5">
                        أصناف المنيو: {rest.menuCount} · {rest.planLabel}
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#0F2A1D] bg-[#C9A227]/25 px-3 py-1.5 rounded-lg shrink-0">
                      فتح المنيو
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
