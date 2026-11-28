import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  ClipboardList,
  Crown,
  ExternalLink,
  KeyRound,
  LogOut,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Store,
  Trash2,
} from 'lucide-react';
import { ConfirmModal, useToast } from '../components/ToastProvider';
import {
  approveRestaurant,
  changeOwnerPassword,
  deleteRestaurantCascade,
  listActiveRestaurants,
  markNotificationRead,
  registerRestaurant,
  renewRestaurant,
  subscribeAllRestaurants,
  subscribeOwnerNotifications,
  verifyOwnerLogin,
} from '../services/firestoreService';
import {
  type OwnerNotification,
  PLANS,
  type PlanKey,
  type Restaurant,
} from '../types';
import { formatArabicDate, formatPrice, getDaysLeft } from '../utils/dates';

interface OwnerPageProps {
  isAuthenticated: boolean;
  onAuthSuccess: () => void;
  onLogout: () => void;
  onNavigate: (path: string) => void;
  onEnterRestaurant: (restaurant: Restaurant) => void;
}

type OwnerSection = 'hub' | 'restaurants' | 'create' | 'password';

export const OwnerPage: React.FC<OwnerPageProps> = ({
  isAuthenticated,
  onAuthSuccess,
  onLogout,
  onEnterRestaurant,
}) => {
  const { showToast } = useToast();

  // Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Dashboard state
  const [activeSection, setActiveSection] = useState<OwnerSection>('hub');
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [notifications, setNotifications] = useState<OwnerNotification[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'نشط' | 'pending'>('all');
  const [actionId, setActionId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Restaurant | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Manual restaurant form
  const [newRestName, setNewRestName] = useState('');
  const [newRestOwner, setNewRestOwner] = useState('');
  const [newRestPhone, setNewRestPhone] = useState('');
  const [newRestPass, setNewRestPass] = useState('');
  const [newRestPlan, setNewRestPlan] = useState<PlanKey>('month_1');
  const [creatingRest, setCreatingRest] = useState(false);

  // Change owner password form
  const [currPass, setCurrPass] = useState('');
  const [nextPass, setNextPass] = useState('');
  const [confirmNextPass, setConfirmNextPass] = useState('');
  const [savingPass, setSavingPass] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    setLoadingData(true);
    const unsubRest = subscribeAllRestaurants(
      (list) => {
        setRestaurants(list);
        setLoadingData(false);
      },
      () => {
        setLoadingData(false);
        showToast('تعذر تحميل قائمة المطاعم', 'error');
      }
    );
    const unsubNotif = subscribeOwnerNotifications((list) => {
      setNotifications(list);
    });
    return () => {
      unsubRest();
      unsubNotif();
    };
  }, [isAuthenticated, showToast]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await listActiveRestaurants();
      showToast('تم تحديث بيانات المالك');
    } catch {
      showToast('تعذر تحديث البيانات', 'error');
    } finally {
      setRefreshing(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const ok = await verifyOwnerLogin(username, password);
      if (!ok) {
        setLoginError('اسم المستخدم أو كلمة المرور غير صحيحة');
        showToast('بيانات الدخول غير صحيحة', 'error');
        return;
      }
      showToast('مرحباً بك في لوحة تحكم المالك');
      onAuthSuccess();
    } catch {
      setLoginError('حدث خطأ أثناء التحقق من بيانات المالك');
      showToast('تعذر تسجيل الدخول', 'error');
    } finally {
      setLoginLoading(false);
    }
  };

  const stats = useMemo(() => {
    const total = restaurants.length;
    const active = restaurants.filter((r) => r.status === 'نشط').length;
    const pending = restaurants.filter((r) => r.status !== 'نشط').length;
    const totalRevenue = restaurants
      .filter((r) => r.status === 'نشط')
      .reduce((sum, r) => sum + (Number(r.planPrice) || 0), 0);
    return { total, active, pending, totalRevenue };
  }, [restaurants]);

  const filteredRestaurants = useMemo(() => {
    if (statusFilter === 'all') return restaurants;
    return restaurants.filter((r) => r.status === statusFilter);
  }, [restaurants, statusFilter]);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const handleApprove = async (rest: Restaurant) => {
    setActionId(rest.id);
    try {
      await approveRestaurant(rest);
      showToast('تم القبول');
    } catch {
      showToast('تعذر قبول المطعم', 'error');
    } finally {
      setActionId(null);
    }
  };

  const handleRenew = async (rest: Restaurant) => {
    setActionId(rest.id);
    try {
      await renewRestaurant(rest);
      showToast('تم التجديد');
    } catch {
      showToast('تعذر تجديد الاشتراك', 'error');
    } finally {
      setActionId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteRestaurantCascade(deleteTarget);
      showToast('تم حذف المطعم نهائياً');
      setDeleteTarget(null);
    } catch {
      showToast('تعذر حذف المطعم', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      newRestName.trim().length < 2 ||
      newRestPhone.trim().length < 6 ||
      newRestPass.trim().length < 4
    ) {
      showToast('يرجى إكمال جميع الحقول بشكل صحيح', 'error');
      return;
    }
    setCreatingRest(true);
    try {
      await registerRestaurant({
        name: newRestName,
        ownerName: newRestOwner.trim() || newRestName.trim(),
        phone: newRestPhone,
        password: newRestPass,
        plan: newRestPlan,
        autoActivate: true,
      });
      setNewRestName('');
      setNewRestOwner('');
      setNewRestPhone('');
      setNewRestPass('');
      showToast('تم فتح وتفعيل المطعم بنجاح');
      setActiveSection('restaurants');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إنشاء المطعم', 'error');
    } finally {
      setCreatingRest(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nextPass.trim().length < 4) {
      showToast('كلمة المرور الجديدة قصيرة جداً', 'error');
      return;
    }
    if (nextPass !== confirmNextPass) {
      showToast('كلمتا المرور غير متطابقتين', 'error');
      return;
    }
    setSavingPass(true);
    try {
      await changeOwnerPassword(currPass, nextPass);
      setCurrPass('');
      setNextPass('');
      setConfirmNextPass('');
      showToast('تم تغيير كلمة مرور المالك بنجاح');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر تغيير كلمة المرور',
        'error'
      );
    } finally {
      setSavingPass(false);
    }
  };

  // Login View (uses public Header from App.tsx)
  if (!isAuthenticated) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F6F7F9] py-6 px-4 flex items-center justify-center">
        <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-7 bg-white rounded-[18px] border border-neutral-200 p-4 sm:p-8 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-11 h-11 rounded-xl bg-[#0F2A1D] text-[#C9A227] flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-2xl font-extrabold text-[#0F2A1D]">دخول المالك</h1>
                <p className="text-xs text-neutral-500">
                  إدارة المطاعم والاشتراكات والتفعيلات
                </p>
              </div>
            </div>

            {loginError && (
              <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-semibold">
                {loginError}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-[#0F2A1D] mb-1.5">
                  اسم المستخدم
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="أدخل اسم المستخدم"
                  className="w-full px-4 py-3 rounded-xl border border-neutral-300 focus:outline-none focus:border-[#0F2A1D] text-sm min-h-[46px]"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#0F2A1D] mb-1.5">
                  كلمة المرور
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="أدخل كلمة المرور"
                  className="w-full px-4 py-3 rounded-xl border border-neutral-300 focus:outline-none focus:border-[#0F2A1D] text-sm min-h-[46px]"
                />
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full py-3.5 rounded-xl bg-[#0F2A1D] text-white font-bold text-base border border-[#C9A227] hover:bg-[#173d2b] transition-colors cursor-pointer disabled:opacity-60 min-h-[50px]"
              >
                {loginLoading ? 'جاري التحقق...' : 'دخول لوحة المالك'}
              </button>
            </form>
          </div>

          <div className="md:col-span-5 bg-[#0F2A1D] text-white rounded-[18px] border border-[#C9A227]/50 p-4 sm:p-8 shadow-sm flex flex-col justify-between">
            <div>
              <span className="text-xs font-bold text-[#C9A227]">Yemen Menu Admin</span>
              <h2 className="text-xl font-extrabold mt-2 mb-3">
                تحكم مركزي كامل بجميع المطاعم
              </h2>
              <p className="text-sm text-white/80 leading-relaxed">
                من هنا يمكنك قبول طلبات الاشتراك الجديدة، تجديد الباقات، فتح مطاعم
                جديدة يدوياً، والدخول المباشر لأي مطعم لمتابعة الدعم الفني.
              </p>
            </div>
            <div className="pt-6 border-t border-white/10 text-xs text-white/70">
              بيانات الدخول الافتراضية محفوظة ومشفرة عبر Firestore.
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F7F9]">
      {/* Dedicated Owner Header — NO public site buttons */}
      <header className="no-print sticky top-0 z-30 bg-[#0F2A1D] text-white border-b border-[#C9A227]/50 shadow-sm">
        <div className="max-w-[1280px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-[#C9A227] text-[#0F2A1D] flex items-center justify-center shrink-0">
              <Crown className="w-4 h-4" />
            </span>
            <span className="text-base sm:text-lg font-extrabold">👑 لوحة المالك</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveSection('hub')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 text-white font-bold text-xs sm:text-sm border border-white/15 hover:bg-white/20 cursor-pointer min-h-[40px]"
            >
              <ArrowRight className="w-4 h-4" />
              <span>رجوع</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600/90 text-white font-bold text-xs sm:text-sm hover:bg-red-700 cursor-pointer min-h-[40px]"
            >
              <LogOut className="w-4 h-4" />
              <span>خروج</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-[1280px] mx-auto px-4 py-4 space-y-4">
        {/* Section Toolbar */}
        <div className="bg-white rounded-[18px] border border-neutral-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-extrabold text-[#0F2A1D]">
            {activeSection === 'hub'
              ? 'إدارة المنصة والمطاعم'
              : activeSection === 'restaurants'
              ? 'كل المطاعم'
              : activeSection === 'create'
              ? 'فتح مطعم جديد'
              : 'تغيير كلمة المرور'}
          </span>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => void handleRefresh()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C9A227] text-[#0F2A1D] font-bold text-xs sm:text-sm hover:bg-[#d8b136] cursor-pointer disabled:opacity-60 min-h-[40px]"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
        </div>

        {/* Top KPI Stats Row (Separate Cards) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-[18px] border border-neutral-200 p-4 shadow-sm">
            <div className="text-xs text-neutral-500 font-semibold mb-1">
              إجمالي المطاعم
            </div>
            <div className="text-2xl font-extrabold font-mono-nums text-[#0F2A1D]">
              {stats.total}
            </div>
          </div>
          <div className="bg-white rounded-[18px] border border-neutral-200 p-4 shadow-sm">
            <div className="text-xs text-neutral-500 font-semibold mb-1">نشط</div>
            <div className="text-2xl font-extrabold font-mono-nums text-emerald-700">
              {stats.active}
            </div>
          </div>
          <div className="bg-white rounded-[18px] border border-neutral-200 p-4 shadow-sm">
            <div className="text-xs text-neutral-500 font-semibold mb-1">
              بانتظار القبول
            </div>
            <div className="text-2xl font-extrabold font-mono-nums text-amber-600">
              {stats.pending}
            </div>
          </div>
          <div className="bg-white rounded-[18px] border border-neutral-200 p-4 shadow-sm">
            <div className="text-xs text-neutral-500 font-semibold mb-1">
              إجمالي الاشتراكات
            </div>
            <div className="text-xl sm:text-2xl font-extrabold font-mono-nums text-[#0F2A1D]">
              {formatPrice(stats.totalRevenue)}
            </div>
          </div>
        </div>

        {/* HUB VIEW: 3 Separate Cards */}
        {activeSection === 'hub' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => setActiveSection('restaurants')}
                className="relative bg-white rounded-[18px] border border-neutral-200 p-5 shadow-sm hover:border-[#C9A227] hover:shadow-md transition-all text-right cursor-pointer flex flex-col justify-between gap-4 min-h-[160px]"
              >
                {stats.pending > 0 && (
                  <span className="absolute top-4 left-4 w-7 h-7 rounded-full bg-red-600 text-white text-xs font-extrabold font-mono-nums flex items-center justify-center shadow-sm">
                    {stats.pending}
                  </span>
                )}
                <div className="w-12 h-12 rounded-2xl bg-[#0F2A1D] text-[#C9A227] flex items-center justify-center">
                  <ClipboardList className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-[#0F2A1D]">كل المطاعم</h2>
                  <p className="text-xs text-neutral-500 mt-1">
                    قبول، تجديد، حذف، والدخول المباشر لأي مطعم ({stats.total} مطعم)
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('create')}
                className="bg-white rounded-[18px] border border-neutral-200 p-5 shadow-sm hover:border-[#C9A227] hover:shadow-md transition-all text-right cursor-pointer flex flex-col justify-between gap-4 min-h-[160px]"
              >
                <div className="w-12 h-12 rounded-2xl bg-[#C9A227] text-[#0F2A1D] flex items-center justify-center">
                  <PlusCircle className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-[#0F2A1D]">فتح مطعم جديد</h2>
                  <p className="text-xs text-neutral-500 mt-1">
                    إنشاء وتفعيل حساب مطعم جديد يدوياً وبشكل فوري
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('password')}
                className="bg-white rounded-[18px] border border-neutral-200 p-5 shadow-sm hover:border-[#C9A227] hover:shadow-md transition-all text-right cursor-pointer flex flex-col justify-between gap-4 min-h-[160px]"
              >
                <div className="w-12 h-12 rounded-2xl bg-[#0F2A1D] text-[#C9A227] flex items-center justify-center">
                  <KeyRound className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-[#0F2A1D]">
                    تغيير كلمة المرور
                  </h2>
                  <p className="text-xs text-neutral-500 mt-1">
                    تحديث كلمة مرور حساب المالك بشكل مشفر
                  </p>
                </div>
              </button>
            </div>

            {/* Notifications Card */}
            {notifications.length > 0 && (
              <div className="bg-white rounded-[18px] border border-neutral-200 p-4 sm:p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base font-extrabold text-[#0F2A1D] flex items-center gap-2">
                    <Bell className="w-5 h-5 text-[#C9A227]" />
                    <span>إشعارات التسجيل الجديدة</span>
                  </h2>
                  <span className="text-xs font-semibold text-neutral-500 font-mono-nums">
                    {unreadNotificationsCount} غير مقروء
                  </span>
                </div>
                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-3.5 rounded-[14px] border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                        n.read
                          ? 'bg-[#F6F7F9] border-neutral-200'
                          : 'bg-[#FFFDF5] border-[#C9A227]'
                      }`}
                    >
                      <div className="text-sm">
                        <div className="font-bold text-[#0F2A1D]">{n.message}</div>
                        <div className="text-xs text-neutral-500 mt-0.5">
                          المالك: {n.ownerName} · الجوال:{' '}
                          <span className="font-mono-nums">{n.phone}</span>
                        </div>
                      </div>
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => void markNotificationRead(n.id)}
                          className="text-xs font-bold text-[#0F2A1D] underline cursor-pointer shrink-0"
                        >
                          تحديد كمقروء
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SECTION: ALL RESTAURANTS */}
        {activeSection === 'restaurants' && (
          <div className="space-y-4">
            <div className="bg-white rounded-[18px] border border-neutral-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-extrabold text-[#0F2A1D]">
                قائمة المطاعم المسجلة
              </h2>
              <div className="flex items-center gap-1 p-1 bg-[#F6F7F9] rounded-xl border border-neutral-200">
                {(
                  [
                    { key: 'all', label: 'الكل' },
                    { key: 'نشط', label: 'نشط' },
                    { key: 'pending', label: 'بانتظار القبول' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      statusFilter === tab.key
                        ? 'bg-[#0F2A1D] text-white'
                        : 'text-neutral-600 hover:text-[#0F2A1D]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {loadingData ? (
              <div className="bg-white rounded-[18px] border border-neutral-200 p-10 text-center text-sm text-neutral-500 shadow-sm">
                جاري تحميل بيانات المطاعم...
              </div>
            ) : filteredRestaurants.length === 0 ? (
              <div className="bg-white rounded-[18px] border border-neutral-200 p-10 text-center shadow-sm">
                <Store className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
                <p className="text-sm font-bold text-[#0F2A1D] mb-1">
                  لا توجد مطاعم في هذا التصنيف حالياً
                </p>
                <button
                  type="button"
                  onClick={() => setActiveSection('create')}
                  className="mt-3 px-5 py-2.5 rounded-xl bg-[#0F2A1D] text-white text-sm font-bold cursor-pointer"
                >
                  فتح مطعم جديد يدوياً
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredRestaurants.map((rest) => {
                  const daysLeft = getDaysLeft(rest.endDate);
                  const isActive = rest.status === 'نشط';
                  const isBusy = actionId === rest.id;
                  return (
                    <div
                      key={rest.id}
                      className="bg-white rounded-[18px] border border-neutral-200 p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div>
                            <h3 className="text-lg font-extrabold text-[#0F2A1D]">
                              {rest.name}
                            </h3>
                            <div className="text-xs text-neutral-500 mt-0.5">
                              المالك: {rest.ownerName} ·{' '}
                              <span className="font-mono-nums">{rest.phone}</span>
                            </div>
                          </div>
                          <span
                            className={`text-xs font-bold px-2.5 py-1 rounded-lg shrink-0 ${
                              isActive
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {isActive ? 'نشط' : 'بانتظار القبول'}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs bg-[#F6F7F9] p-3 rounded-xl mb-3">
                          <div>
                            <span className="text-neutral-500">الباقة: </span>
                            <strong className="text-[#0F2A1D]">{rest.planLabel}</strong>
                          </div>
                          <div>
                            <span className="text-neutral-500">الانتهاء: </span>
                            <strong className="text-[#0F2A1D]">
                              {formatArabicDate(rest.endDate)}
                            </strong>
                          </div>
                          <div>
                            <span className="text-neutral-500">المتبقي: </span>
                            <strong
                              className={`font-mono-nums ${
                                daysLeft <= 3 ? 'text-red-600' : 'text-[#0F2A1D]'
                              }`}
                            >
                              {daysLeft} يوم
                            </strong>
                          </div>
                          <div>
                            <span className="text-neutral-500">البيانات: </span>
                            <strong className="font-mono-nums text-[#0F2A1D]">
                              {rest.menuCount} صنف · {rest.ordersCount} طلب ·{' '}
                              {rest.invoicesCount} فاتورة
                            </strong>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {!isActive && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleApprove(rest)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 cursor-pointer disabled:opacity-60 min-h-[40px]"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>قبول / تفعيل</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleRenew(rest)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#0F2A1D] text-white text-xs font-bold hover:bg-[#173d2b] cursor-pointer disabled:opacity-60 min-h-[40px]"
                        >
                          <RefreshCw className="w-3.5 h-3.5 text-[#C9A227]" />
                          <span>تجديد</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onEnterRestaurant(rest)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#C9A227] text-[#0F2A1D] text-xs font-bold hover:bg-[#d6b137] cursor-pointer min-h-[40px]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>دخول مطعمه</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(rest)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-bold hover:bg-red-100 cursor-pointer min-h-[40px]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>إلغاء</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SECTION: CREATE RESTAURANT */}
        {activeSection === 'create' && (
          <section className="bg-white rounded-[18px] border border-neutral-200 p-4 sm:p-6 shadow-sm max-w-2xl">
            <h2 className="text-xl font-extrabold text-[#0F2A1D] mb-1">
              فتح مطعم جديد وتفعيله مباشرة
            </h2>
            <p className="text-xs text-neutral-500 mb-6">
              يُنشأ المطعم بحالة نشطة فوراً مع مدة الاشتراك المحددة
            </p>
            <form onSubmit={handleCreateManual} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-[#0F2A1D] mb-1.5">
                  اسم المطعم
                </label>
                <input
                  type="text"
                  required
                  value={newRestName}
                  onChange={(e) => setNewRestName(e.target.value)}
                  placeholder="اسم المطعم"
                  className="w-full px-4 py-3 rounded-xl border border-neutral-300 text-sm min-h-[46px]"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-[#0F2A1D] mb-1.5">
                  اسم صاحب المطعم
                </label>
                <input
                  type="text"
                  value={newRestOwner}
                  onChange={(e) => setNewRestOwner(e.target.value)}
                  placeholder="اسم المالك (اختياري)"
                  className="w-full px-4 py-3 rounded-xl border border-neutral-300 text-sm min-h-[46px]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-[#0F2A1D] mb-1.5">
                    رقم الجوال
                  </label>
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    value={newRestPhone}
                    onChange={(e) => setNewRestPhone(e.target.value)}
                    placeholder="77xxxxxxx"
                    className="w-full px-4 py-3 rounded-xl border border-neutral-300 text-sm font-mono-nums text-right min-h-[46px]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#0F2A1D] mb-1.5">
                    كلمة المرور
                  </label>
                  <input
                    type="password"
                    required
                    value={newRestPass}
                    onChange={(e) => setNewRestPass(e.target.value)}
                    placeholder="كلمة مرور دخول المطعم"
                    className="w-full px-4 py-3 rounded-xl border border-neutral-300 text-sm min-h-[46px]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-[#0F2A1D] mb-1.5">
                  الباقة
                </label>
                <select
                  value={newRestPlan}
                  onChange={(e) => setNewRestPlan(e.target.value as PlanKey)}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-300 text-sm min-h-[46px] bg-white"
                >
                  {PLANS.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label} — {p.priceText} ({p.daysText})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={creatingRest}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#0F2A1D] text-white font-bold text-sm border border-[#C9A227] hover:bg-[#173d2b] cursor-pointer disabled:opacity-60 min-h-[48px]"
              >
                <CheckCircle2 className="w-4 h-4 text-[#C9A227]" />
                <span>{creatingRest ? 'جاري الإنشاء...' : 'فتح وتفعيل المطعم'}</span>
              </button>
            </form>
          </section>
        )}

        {/* SECTION: CHANGE PASSWORD */}
        {activeSection === 'password' && (
          <section className="bg-white rounded-[18px] border border-neutral-200 p-4 sm:p-6 shadow-sm max-w-xl">
            <h2 className="text-xl font-extrabold text-[#0F2A1D] mb-1">
              تغيير كلمة مرور المالك
            </h2>
            <p className="text-xs text-neutral-500 mb-6">
              يتم تحديث كلمة المرور وتشفيرها وحفظها في قاعدة البيانات
            </p>
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-[#0F2A1D] mb-1.5">
                  كلمة المرور الحالية
                </label>
                <input
                  type="password"
                  required
                  value={currPass}
                  onChange={(e) => setCurrPass(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-300 text-sm min-h-[46px]"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-[#0F2A1D] mb-1.5">
                  كلمة المرور الجديدة
                </label>
                <input
                  type="password"
                  required
                  value={nextPass}
                  onChange={(e) => setNextPass(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-300 text-sm min-h-[46px]"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-[#0F2A1D] mb-1.5">
                  تأكيد كلمة المرور الجديدة
                </label>
                <input
                  type="password"
                  required
                  value={confirmNextPass}
                  onChange={(e) => setConfirmNextPass(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-300 text-sm min-h-[46px]"
                />
              </div>
              <button
                type="submit"
                disabled={savingPass}
                className="px-6 py-3.5 rounded-xl bg-[#0F2A1D] text-white font-bold text-sm border border-[#C9A227] hover:bg-[#173d2b] cursor-pointer disabled:opacity-60 min-h-[48px]"
              >
                {savingPass ? 'جاري الحفظ...' : 'حفظ كلمة المرور الجديدة'}
              </button>
            </form>
          </section>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="تأكيد إلغاء وحذف المطعم"
        message={`هل أنت متأكد من حذف مطعم "${deleteTarget?.name ?? ''}" وجميع بياناته (المنيو، الطلبات، الفواتير)؟ لا يمكن التراجع عن هذا الإجراء.`}
        confirmLabel="نعم، احذف المطعم"
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />
    </div>
  );
};
