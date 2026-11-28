import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  Home,
  MessageCircle,
  Send,
  Store,
} from 'lucide-react';
import { useToast } from '../components/ToastProvider';
import { getPlanInfo, registerRestaurant } from '../services/firestoreService';
import {
  OWNER_JEEB_WALLET,
  OWNER_WHATSAPP_NUMBER,
  PLANS,
  type PlanKey,
  type Restaurant,
} from '../types';

interface RegisterPageProps {
  initialPlan?: PlanKey;
  onNavigate: (path: string) => void;
}

export const RegisterPage: React.FC<RegisterPageProps> = ({
  initialPlan = 'free_14',
  onNavigate,
}) => {
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [plan, setPlan] = useState<PlanKey>(initialPlan);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdRestaurant, setCreatedRestaurant] = useState<Restaurant | null>(null);

  const selectedPlan = useMemo(() => getPlanInfo(plan), [plan]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (name.trim().length < 2) {
      setErrorMsg('يرجى إدخال اسم المطعم');
      return;
    }
    if (ownerName.trim().length < 2) {
      setErrorMsg('يرجى إدخال اسم صاحب المطعم');
      return;
    }
    if (phone.trim().length < 6) {
      setErrorMsg('يرجى إدخال رقم جوال صحيح');
      return;
    }
    if (password.trim().length < 4) {
      setErrorMsg('كلمة مرور المطعم يجب أن تكون 4 أحرف على الأقل');
      return;
    }

    setSubmitting(true);
    try {
      const rest = await registerRestaurant({
        name,
        ownerName,
        phone,
        password,
        plan,
      });
      setCreatedRestaurant(rest);
      showToast('تم إرسال طلب تسجيل المطعم بنجاح!');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'حدث خطأ أثناء تسجيل المطعم';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappRequestUrl = useMemo(() => {
    if (!createdRestaurant) return '';
    const text = [
      'مرحبا Yemen Menu، أرغب في تفعيل اشتراك مطعمي:',
      `اسم المطعم: ${createdRestaurant.name}`,
      `صاحب المطعم: ${createdRestaurant.ownerName}`,
      `رقم الجوال: ${createdRestaurant.phone}`,
      `الباقة المختارة: ${createdRestaurant.planLabel} (${selectedPlan.priceText})`,
      `معرف المطعم: ${createdRestaurant.id}`,
    ].join('\n');
    return `https://wa.me/${OWNER_WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
  }, [createdRestaurant, selectedPlan.priceText]);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F6F7F9] py-4 sm:py-6 px-4">
      <div className="max-w-5xl mx-auto space-y-4">
        {/* Top Navigation Row */}
        <div className="bg-white rounded-[18px] border border-neutral-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F6F7F9] text-[#0F2A1D] font-bold text-sm border border-neutral-200 hover:bg-neutral-200/70 cursor-pointer min-h-[42px]"
            >
              <ArrowRight className="w-4 h-4" />
              <span>رجوع</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F2A1D] text-white font-bold text-sm hover:bg-[#173d2b] cursor-pointer min-h-[42px]"
            >
              <Home className="w-4 h-4 text-[#C9A227]" />
              <span>الرئيسية</span>
            </button>
          </div>
          <span className="text-xs font-bold text-neutral-500">تسجيل مطعم جديد</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Right Side: Form or Success */}
          <div className="lg:col-span-7 bg-white rounded-[18px] border border-neutral-200 p-4 sm:p-6 shadow-sm">
            {createdRestaurant ? (
              <div className="text-center py-6">
                <div className="w-16 h-16 rounded-full bg-[#0F2A1D] text-[#C9A227] flex items-center justify-center mx-auto mb-5">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <h1 className="text-2xl font-extrabold text-[#0F2A1D] mb-2">
                  تم تسجيل مطعمك بنجاح!
                </h1>
                <p className="text-sm text-neutral-600 max-w-md mx-auto mb-6 leading-relaxed">
                  طلبك الآن بحالة <strong>بانتظار القبول</strong>. أرسل طلب التفعيل عبر
                  الواتساب للمالك ليتم تفعيل حسابك فوراً.
                </p>

                <div className="bg-[#F6F7F9] rounded-[14px] border border-neutral-200 p-4 text-right text-sm space-y-2 mb-6">
                  <div className="flex justify-between">
                    <span className="text-neutral-500">اسم المطعم:</span>
                    <strong className="text-[#0F2A1D]">{createdRestaurant.name}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">صاحب المطعم:</span>
                    <strong className="text-[#0F2A1D]">{createdRestaurant.ownerName}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">رقم الجوال:</span>
                    <strong className="font-mono-nums text-[#0F2A1D]">
                      {createdRestaurant.phone}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">الباقة:</span>
                    <strong className="text-[#0F2A1D]">{createdRestaurant.planLabel}</strong>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <a
                    href={whatsappRequestUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#0F2A1D] text-white font-bold text-sm border border-[#C9A227] hover:bg-[#173d2b] min-h-[48px]"
                  >
                    <MessageCircle className="w-5 h-5 text-[#C9A227]" />
                    <span>إرسال طلب الاشتراك عبر واتساب 774907728</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => onNavigate('/restaurant-login')}
                    className="px-5 py-3.5 rounded-xl border border-neutral-300 text-[#0F2A1D] font-bold text-sm hover:bg-neutral-100 cursor-pointer min-h-[48px]"
                  >
                    الانتقال لدخول المطعم
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex items-center gap-3 pb-4 border-b border-neutral-200">
                  <div className="w-11 h-11 rounded-xl bg-[#0F2A1D] text-[#C9A227] flex items-center justify-center shrink-0">
                    <Store className="w-5 h-5" />
                  </div>
                  <div>
                    <h1 className="text-xl font-extrabold text-[#0F2A1D]">
                      تسجيل مطعم جديد في Yemen Menu
                    </h1>
                    <p className="text-xs text-neutral-500">
                      أنشئ حساب مطعمك واحصل على منيو QR مستقل خلال دقائق
                    </p>
                  </div>
                </div>

                {errorMsg && (
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-semibold">
                    {errorMsg}
                  </div>
                )}

                <div>
                  <label className="block text-sm font-bold text-[#0F2A1D] mb-1.5">
                    اسم المطعم
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: مطعم الأصالة اليمنية"
                    className="w-full px-4 py-3 rounded-xl border border-neutral-300 focus:outline-none focus:border-[#0F2A1D] text-sm min-h-[46px]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-[#0F2A1D] mb-1.5">
                    اسم صاحب المطعم
                  </label>
                  <input
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="الاسم الكامل للمالك أو المدير"
                    className="w-full px-4 py-3 rounded-xl border border-neutral-300 focus:outline-none focus:border-[#0F2A1D] text-sm min-h-[46px]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-[#0F2A1D] mb-1.5">
                      رقم الجوال (لتسجيل الدخول)
                    </label>
                    <input
                      type="tel"
                      required
                      dir="ltr"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="77xxxxxxx"
                      className="w-full px-4 py-3 rounded-xl border border-neutral-300 focus:outline-none focus:border-[#0F2A1D] text-sm font-mono-nums text-right min-h-[46px]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-[#0F2A1D] mb-1.5">
                      كلمة مرور المطعم
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="4 أحرف أو أكثر"
                      className="w-full px-4 py-3 rounded-xl border border-neutral-300 focus:outline-none focus:border-[#0F2A1D] text-sm min-h-[46px]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-[#0F2A1D] mb-2">
                    اختيار الباقة
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {PLANS.map((p) => (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => setPlan(p.key)}
                        className={`p-3.5 rounded-[14px] border text-right transition-all cursor-pointer ${
                          plan === p.key
                            ? 'bg-[#0F2A1D] text-white border-[#C9A227]'
                            : 'bg-[#F6F7F9] text-[#0F2A1D] border-neutral-200 hover:border-[#0F2A1D]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between font-bold text-sm">
                          <span>{p.label}</span>
                          <span className="font-mono-nums text-[#C9A227]">
                            {p.priceText}
                          </span>
                        </div>
                        <div
                          className={`text-xs mt-1 ${
                            plan === p.key ? 'text-white/75' : 'text-neutral-500'
                          }`}
                        >
                          المدة: {p.daysText}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 px-6 rounded-xl bg-[#0F2A1D] text-white font-bold text-base border border-[#C9A227] hover:bg-[#173d2b] transition-colors cursor-pointer disabled:opacity-60 min-h-[50px] flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4 text-[#C9A227]" />
                  <span>{submitting ? 'جاري التسجيل...' : 'إرسال طلب الاشتراك'}</span>
                </button>
              </form>
            )}
          </div>

          {/* Left Side: Plan & Payment Summary */}
          <div className="lg:col-span-5 bg-[#0F2A1D] text-white rounded-[18px] border border-[#C9A227]/50 p-4 sm:p-6 shadow-sm flex flex-col justify-between">
            <div>
              <p className="text-xs font-bold text-[#C9A227] mb-2">ملخص الاشتراك</p>
              <h2 className="text-2xl font-extrabold mb-3">{selectedPlan.label}</h2>
              <div className="text-3xl font-extrabold font-mono-nums text-[#C9A227] mb-2">
                {selectedPlan.priceText}
              </div>
              <p className="text-sm text-white/80 mb-6">
                مدة الاشتراك: {selectedPlan.daysText} · يبدأ احتساب المدة فور تفعيل المالك
                للمطعم.
              </p>

              <div className="p-4 rounded-[14px] bg-white/5 border border-white/10 space-y-3 text-sm mb-6">
                <div className="font-bold text-[#C9A227]">بيانات السداد عبر محفظة جيب:</div>
                <div className="flex items-center justify-between">
                  <span>رقم المحفظة:</span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(OWNER_JEEB_WALLET);
                      showToast('تم نسخ رقم محفظة جيب');
                    }}
                    className="inline-flex items-center gap-1.5 font-mono-nums font-bold text-[#C9A227] hover:underline cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{OWNER_JEEB_WALLET}</span>
                  </button>
                </div>
                <p className="text-xs text-white/75 leading-relaxed">
                  للتجربة المجانية 14 يوم لا يلزم التحويل، وبعد التسجيل أرسل رسالة التفعيل عبر
                  الواتساب.
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 text-xs text-white/70 space-y-1.5">
              <div>· جميع بيانات مطعمك من منيو وطلبات وفواتير معزولة بالكامل.</div>
              <div>· يمكنك تعديل الأصناف والمحافظ في أي وقت بعد التفعيل.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
