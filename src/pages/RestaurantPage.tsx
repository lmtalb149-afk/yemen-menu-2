import React, { useCallback, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Plus,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  Save,
  ShoppingBag,
  Store,
  Trash2,
  Upload,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react';
import { ConfirmModal, useToast } from '../components/ToastProvider';
import {
  addMenuItem,
  confirmOrder,
  createInvoice,
  deleteInvoice,
  deleteMenuItem,
  deleteOrder,
  fetchOrdersOnce,
  getRestaurantById,
  subscribeInvoices,
  subscribeMenu,
  subscribeOrders,
  subscribeRestaurantById,
  syncRestaurantMenuCount,
  updateRestaurantWallets,
  verifyRestaurantLogin,
} from '../services/firestoreService';
import {
  EMPTY_WALLETS,
  type Invoice,
  type MenuItem,
  type Order,
  OWNER_JEEB_WALLET,
  OWNER_WHATSAPP_URL,
  type PrintDocumentData,
  type Restaurant,
  WALLET_LABELS,
  type WalletsMap,
} from '../types';
import {
  formatArabicDate,
  formatPrice,
  getDaysLeft,
  getTodayDateKey,
} from '../utils/dates';
import { uploadImageAsset } from '../utils/media';

interface RestaurantPageProps {
  restaurant: Restaurant | null;
  onLoginSuccess: (restaurant: Restaurant) => void;
  onLogout: () => void;
  onNavigate: (path: string) => void;
  onPrint: (data: PrintDocumentData) => void;
}

type RestSection = 'hub' | 'overview' | 'menu' | 'orders' | 'invoices' | 'wallets' | 'qr';

const CATEGORY_SUGGESTIONS = [
  'أطباق رئيسية',
  'مندي ومضبي',
  'مشويات',
  'مقبلات وسلطات',
  'عصائر ومشروبات',
  'حلويات',
];

export const RestaurantPage: React.FC<RestaurantPageProps> = ({
  restaurant,
  onLoginSuccess,
  onLogout,
  onNavigate,
  onPrint,
}) => {
  const { showToast } = useToast();

  // Login state
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Dashboard state
  const [liveRestaurant, setLiveRestaurant] = useState<Restaurant | null>(restaurant);
  const [activeSection, setActiveSection] = useState<RestSection>('hub');

  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [acknowledgedOrderIds, setAcknowledgedOrderIds] = useState<Set<string>>(
    () => new Set()
  );
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [wallets, setWallets] = useState<WalletsMap>(
    restaurant?.wallets ?? { ...EMPTY_WALLETS }
  );
  const [qrTable, setQrTable] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Menu form state
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemCategory, setItemCategory] = useState('أطباق رئيسية');
  const [itemImageFile, setItemImageFile] = useState<File | null>(null);
  const [itemImagePreview, setItemImagePreview] = useState('');
  const [addingItem, setAddingItem] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // Invoice form state
  const [invTitle, setInvTitle] = useState('');
  const [invAmount, setInvAmount] = useState('');
  const [invNote, setInvNote] = useState('');
  const [invFile, setInvFile] = useState<File | null>(null);
  const [invPreview, setInvPreview] = useState('');
  const [addingInv, setAddingInv] = useState(false);

  // Wallets saving
  const [savingWallets, setSavingWallets] = useState(false);

  // Orders refresh & delete
  const [refreshingData, setRefreshingData] = useState(false);
  const [deleteOrderTarget, setDeleteOrderTarget] = useState<Order | null>(null);
  const [deletingOrder, setDeletingOrder] = useState(false);

  useEffect(() => {
    setLiveRestaurant(restaurant);
    if (restaurant?.wallets) {
      setWallets({ ...EMPTY_WALLETS, ...restaurant.wallets });
    }
  }, [restaurant]);

  const activeRest = liveRestaurant ?? restaurant;
  const rid = activeRest?.id ?? '';

  // Real-time subscriptions strictly scoped to this restaurantId
  useEffect(() => {
    if (!rid) return;
    const unsubRest = subscribeRestaurantById(rid, (updated) => {
      if (updated) {
        setLiveRestaurant(updated);
      }
    });
    const unsubMenu = subscribeMenu(rid, setMenuItems);
    const unsubOrders = subscribeOrders(rid, setOrders);
    const unsubInvoices = subscribeInvoices(rid, setInvoices);
    return () => {
      unsubRest();
      unsubMenu();
      unsubOrders();
      unsubInvoices();
    };
  }, [rid]);

  // Mark uncompleted orders as read when opening the Orders section
  useEffect(() => {
    if (activeSection === 'orders' && orders.length > 0) {
      setAcknowledgedOrderIds((prev) => {
        const next = new Set(prev);
        let changed = false;
        for (const o of orders) {
          if (o.status !== 'تم' && !next.has(o.id)) {
            next.add(o.id);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }
  }, [activeSection, orders]);

  const refreshAllData = useCallback(
    async (silent = false) => {
      if (!rid) return;
      if (!silent) setRefreshingData(true);
      try {
        const [freshOrders, freshRest] = await Promise.all([
          fetchOrdersOnce(rid),
          getRestaurantById(rid),
        ]);
        setOrders(freshOrders);
        if (freshRest) setLiveRestaurant(freshRest);
        if (!silent) showToast('تم تحديث البيانات');
      } catch {
        if (!silent) showToast('تعذر تحديث البيانات', 'error');
      } finally {
        if (!silent) setRefreshingData(false);
      }
    },
    [rid, showToast]
  );

  // 8-second auto-refresh for orders
  useEffect(() => {
    if (!rid) return;
    const interval = setInterval(() => {
      void refreshAllData(true);
    }, 8000);
    return () => clearInterval(interval);
  }, [rid, refreshAllData]);

  // Unique QR URL per restaurant (root URL + query params, no /r/ path)
  const menuUrl = useMemo(() => {
    if (!activeRest) return '';
    const base = `${window.location.origin}/?restaurant=${encodeURIComponent(
      activeRest.id
    )}`;
    const cleanTable = qrTable.trim();
    return cleanTable
      ? `${base}&table=${encodeURIComponent(cleanTable)}`
      : base;
  }, [activeRest, qrTable]);

  useEffect(() => {
    if (!menuUrl) return;
    QRCode.toDataURL(menuUrl, {
      width: 420,
      margin: 2,
      color: {
        dark: '#0F2A1D',
        light: '#FFFFFF',
      },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [menuUrl]);

  const handleDownloadQr = async () => {
    if (!activeRest || !menuUrl) return;
    try {
      const freshQr = await QRCode.toDataURL(menuUrl, {
        width: 600,
        margin: 2,
        color: {
          dark: '#0F2A1D',
          light: '#FFFFFF',
        },
      });
      const link = document.createElement('a');
      const tableSuffix = qrTable.trim() ? `-table-${qrTable.trim()}` : '';
      link.href = freshQr;
      link.download = `qr-${activeRest.id}${tableSuffix}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('تم تحميل صورة QR بالرابط الجديد');
    } catch {
      showToast('تعذر تحميل صورة QR', 'error');
    }
  };

  // Today stats
  const todayStats = useMemo(() => {
    const todayKey = getTodayDateKey();
    const todayOrders = orders.filter((o) => o.dateKey === todayKey);
    const todayTotal = todayOrders.reduce((s, o) => s + (Number(o.total) || 0), 0);
    const todayCash = todayOrders
      .filter((o) => o.pay === 'كاش')
      .reduce((s, o) => s + (Number(o.total) || 0), 0);
    const todayWallet = todayOrders
      .filter((o) => o.pay === 'محفظة')
      .reduce((s, o) => s + (Number(o.total) || 0), 0);
    return {
      todayOrders,
      todayCount: todayOrders.length,
      todayTotal,
      todayCash,
      todayWallet,
      allCount: orders.length,
    };
  }, [orders]);

  // Unread new orders (status !== 'تم' and not yet acknowledged after opening Orders)
  const unreadNewOrdersCount = useMemo(
    () =>
      orders.filter(
        (o) => o.status !== 'تم' && !acknowledgedOrderIds.has(o.id)
      ).length,
    [orders, acknowledgedOrderIds]
  );

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const rest = await verifyRestaurantLogin(phone, password);
      showToast(`مرحباً بك في لوحة ${rest.name}`);
      onLoginSuccess(rest);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تسجيل الدخول';
      setLoginError(msg);
      showToast(msg, 'error');
    } finally {
      setLoginLoading(false);
    }
  };

  const handlePickMenuImage = (file: File | null) => {
    setItemImageFile(file);
    if (!file) {
      setItemImagePreview('');
      return;
    }
    setItemImagePreview(URL.createObjectURL(file));
  };

  const handleAddMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRest) return;
    const priceNum = Number(itemPrice);
    if (!itemName.trim() || Number.isNaN(priceNum) || priceNum < 0) {
      showToast('يرجى إدخال اسم الصنف والسعر بشكل صحيح', 'error');
      return;
    }

    setAddingItem(true);
    try {
      let imageUrl = '';
      if (itemImageFile) {
        imageUrl = await uploadImageAsset(
          itemImageFile,
          `restaurants/${activeRest.id}/menu/${Date.now()}_${itemImageFile.name}`
        );
      }

      await addMenuItem({
        restaurantId: activeRest.id,
        name: itemName,
        price: priceNum,
        category: itemCategory,
        imageUrl,
        currentMenuCount: menuItems.length,
      });

      setItemName('');
      setItemPrice('');
      setItemImageFile(null);
      setItemImagePreview('');
      showToast('تمت إضافة الصنف إلى المنيو');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إضافة الصنف', 'error');
    } finally {
      setAddingItem(false);
    }
  };

  const handleDeleteMenuItem = async (item: MenuItem) => {
    if (!activeRest) return;
    try {
      await deleteMenuItem(activeRest.id, item.id, menuItems.length);
      showToast('تم حذف الصنف');
    } catch {
      showToast('تعذر حذف الصنف', 'error');
    }
  };

  const handleSaveAndPublish = async () => {
    if (!activeRest) return;
    setPublishing(true);
    try {
      await updateRestaurantWallets(activeRest.id, wallets);
      await syncRestaurantMenuCount(activeRest.id, menuItems.length);
      showToast('تم الحفظ والنشر');
    } catch {
      showToast('تعذر الحفظ والنشر', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleSaveWallets = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRest) return;
    setSavingWallets(true);
    try {
      await updateRestaurantWallets(activeRest.id, wallets);
      showToast('تم حفظ أرقام المحافظ بنجاح');
    } catch {
      showToast('تعذر حفظ المحافظ', 'error');
    } finally {
      setSavingWallets(false);
    }
  };

  const handleConfirmOrder = async (order: Order) => {
    if (!activeRest) return;
    try {
      await confirmOrder(activeRest.id, order.id);
      showToast('تم قبول وتأكيد الطلب');
    } catch {
      showToast('تعذر تحديث حالة الطلب', 'error');
    }
  };

  const handleDeleteOrderConfirmed = async () => {
    if (!activeRest || !deleteOrderTarget) return;
    setDeletingOrder(true);
    try {
      await deleteOrder(activeRest.id, deleteOrderTarget.id, orders.length);
      showToast('تم حذف الطلب');
      setDeleteOrderTarget(null);
    } catch {
      showToast('تعذر حذف الطلب', 'error');
    } finally {
      setDeletingOrder(false);
    }
  };

  const handlePickInvoiceImage = (file: File | null) => {
    setInvFile(file);
    if (!file) {
      setInvPreview('');
      return;
    }
    setInvPreview(URL.createObjectURL(file));
  };

  const handleAddInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRest) return;
    const amountNum = Number(invAmount);
    if (!invTitle.trim() || Number.isNaN(amountNum) || amountNum < 0) {
      showToast('يرجى إدخال اسم الفاتورة والمبلغ بشكل صحيح', 'error');
      return;
    }
    setAddingInv(true);
    try {
      let imageUrl = '';
      if (invFile) {
        imageUrl = await uploadImageAsset(
          invFile,
          `restaurants/${activeRest.id}/invoices/${Date.now()}_${invFile.name}`
        );
      }
      await createInvoice({
        restaurantId: activeRest.id,
        title: invTitle,
        amount: amountNum,
        note: invNote,
        imageUrl,
        currentInvoicesCount: invoices.length,
      });
      setInvTitle('');
      setInvAmount('');
      setInvNote('');
      setInvFile(null);
      setInvPreview('');
      showToast('تم حفظ الفاتورة بنجاح');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ الفاتورة', 'error');
    } finally {
      setAddingInv(false);
    }
  };

  const handleDeleteInvoice = async (inv: Invoice) => {
    if (!activeRest) return;
    try {
      await deleteInvoice(activeRest.id, inv.id, invoices.length);
      showToast('تم حذف الفاتورة');
    } catch {
      showToast('تعذر حذف الفاتورة', 'error');
    }
  };

  // Login View (uses public Header from App.tsx)
  if (!activeRest) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F6F7F9] py-6 px-4 flex items-center justify-center">
        <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-7 bg-white rounded-[18px] border border-neutral-200 p-4 sm:p-8 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-11 h-11 rounded-xl bg-[#0F2A1D] text-[#C9A227] flex items-center justify-center">
                <Store className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-2xl font-extrabold text-[#0F2A1D]">دخول المطعم</h1>
                <p className="text-xs text-neutral-500">
                  أدخل رقم الجوال وكلمة المرور لإدارة المنيو والطلبات
                </p>
              </div>
            </div>

            {loginError && (
              <div className="mb-4 p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-sm font-bold flex flex-col gap-2">
                <span>{loginError}</span>
                {loginError.includes('بانتظار قبول المالك') && (
                  <a
                    href={OWNER_WHATSAPP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-[#0F2A1D] underline"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>تواصل مع المالك عبر واتساب لتفعيل الحساب</span>
                  </a>
                )}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-[#0F2A1D] mb-1.5">
                  رقم الجوال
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
                  كلمة المرور
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="أدخل كلمة مرور المطعم"
                  className="w-full px-4 py-3 rounded-xl border border-neutral-300 focus:outline-none focus:border-[#0F2A1D] text-sm min-h-[46px]"
                />
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full py-3.5 rounded-xl bg-[#0F2A1D] text-white font-bold text-base border border-[#C9A227] hover:bg-[#173d2b] transition-colors cursor-pointer disabled:opacity-60 min-h-[50px]"
              >
                {loginLoading ? 'جاري التحقق...' : 'دخول لوحة المطعم'}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-neutral-200 flex items-center justify-between text-xs text-neutral-600">
              <span>ليس لديك حساب مطعم؟</span>
              <button
                type="button"
                onClick={() => onNavigate('/register')}
                className="font-bold text-[#0F2A1D] underline cursor-pointer"
              >
                سجل مطعمك الآن
              </button>
            </div>
          </div>

          <div className="md:col-span-5 bg-[#0F2A1D] text-white rounded-[18px] border border-[#C9A227]/50 p-4 sm:p-8 shadow-sm flex flex-col justify-between">
            <div>
              <span className="text-xs font-bold text-[#C9A227]">لوحة المطعم الذكية</span>
              <h2 className="text-xl font-extrabold mt-2 mb-3">
                إدارة المنيو والطلبات لحظياً
              </h2>
              <p className="text-sm text-white/80 leading-relaxed">
                أضف أصناف الطعام بالصور، فعل محافظ الدفع اليمنية، اطبع رمز QR الخاص
                بطاولاتك، واستقبل الطلبات فورياً.
              </p>
            </div>
            <div className="pt-6 border-t border-white/10 text-xs text-white/70">
              تعمل كل لوحة بعزل كامل لبيانات مطعمك فقط.
            </div>
          </div>
        </div>
      </div>
    );
  }

  const daysLeft = getDaysLeft(activeRest.endDate);

  return (
    <div className="min-h-screen bg-[#F6F7F9]">
      {/* Dedicated Restaurant Header — NO public site buttons */}
      <header className="no-print sticky top-0 z-30 bg-[#0F2A1D] text-white border-b border-[#C9A227]/50 shadow-sm">
        <div className="max-w-[1280px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-full bg-[#C9A227] text-[#0F2A1D] flex items-center justify-center shrink-0">
              <UtensilsCrossed className="w-4 h-4" />
            </span>
            <span className="text-base sm:text-lg font-extrabold truncate">
              🍽️ {activeRest.name}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeSection !== 'hub' ? (
              <button
                type="button"
                onClick={() => setActiveSection('hub')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 text-white font-bold text-xs sm:text-sm border border-white/15 hover:bg-white/20 cursor-pointer min-h-[40px]"
              >
                <ArrowRight className="w-4 h-4" />
                <span>رجوع لخانات المطعم</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveSection('hub')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 text-white font-bold text-xs sm:text-sm border border-white/15 hover:bg-white/20 cursor-pointer min-h-[40px]"
              >
                <ArrowRight className="w-4 h-4" />
                <span>رجوع</span>
              </button>
            )}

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
        {/* Top New Orders Alert + Refresh Bar */}
        <div className="bg-white rounded-[18px] border border-neutral-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {unreadNewOrdersCount > 0 ? (
              <button
                type="button"
                onClick={() => setActiveSection('orders')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 text-white text-xs sm:text-sm font-extrabold cursor-pointer hover:bg-red-700 min-h-[40px]"
              >
                <Bell className="w-4 h-4" />
                <span>لديك {unreadNewOrdersCount} طلبات جديدة</span>
              </button>
            ) : (
              <span className="text-xs sm:text-sm font-bold text-[#0F2A1D]">
                {activeSection === 'hub'
                  ? 'لوحة إدارة المطعم — اختر القسم المطلوب'
                  : 'قسم نشط في لوحة المطعم'}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={refreshingData}
            onClick={() => void refreshAllData(false)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C9A227] text-[#0F2A1D] font-bold text-xs sm:text-sm hover:bg-[#d8b136] cursor-pointer disabled:opacity-60 min-h-[40px]"
          >
            <RefreshCw
              className={`w-4 h-4 ${refreshingData ? 'animate-spin' : ''}`}
            />
            <span>تحديث</span>
          </button>
        </div>

        {/* Subscription Expiry Warning */}
        {daysLeft <= 3 && (
          <div className="p-4 rounded-[18px] bg-amber-50 border border-amber-300 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-amber-950 text-sm font-bold">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <span>
                تنبيه انتهاء الاشتراك (متبقي {daysLeft} يوم): جدد عبر محفظة جيب{' '}
                <span className="font-mono-nums">{OWNER_JEEB_WALLET}</span>
              </span>
            </div>
            <a
              href={OWNER_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F2A1D] text-white text-xs font-bold shrink-0"
            >
              <MessageCircle className="w-4 h-4 text-[#C9A227]" />
              <span>تجديد عبر واتساب</span>
            </a>
          </div>
        )}

        {/* HUB VIEW: 6 Separate Cards in 2x3 Grid */}
        {activeSection === 'hub' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* 1. نظرة عامة */}
            <button
              type="button"
              onClick={() => setActiveSection('overview')}
              className="bg-white rounded-[18px] border border-neutral-200 p-5 shadow-sm hover:border-[#C9A227] hover:shadow-md transition-all text-right cursor-pointer flex flex-col justify-between gap-4 min-h-[168px]"
            >
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-[#0F2A1D] text-[#C9A227] flex items-center justify-center">
                  <LayoutDashboard className="w-6 h-6" />
                </div>
                <span className="text-xs font-bold font-mono-nums text-neutral-500">
                  {daysLeft} يوم متبقي
                </span>
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-[#0F2A1D]">نظرة عامة</h2>
                <p className="text-xs text-neutral-500 mt-1">
                  مبيعات اليوم ({formatPrice(todayStats.todayTotal)}) وكشف اليوم للطباعة
                </p>
              </div>
            </button>

            {/* 2. المنيو والأسعار */}
            <button
              type="button"
              onClick={() => setActiveSection('menu')}
              className="bg-white rounded-[18px] border border-neutral-200 p-5 shadow-sm hover:border-[#C9A227] hover:shadow-md transition-all text-right cursor-pointer flex flex-col justify-between gap-4 min-h-[168px]"
            >
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-[#0F2A1D] text-[#C9A227] flex items-center justify-center">
                  <UtensilsCrossed className="w-6 h-6" />
                </div>
                <span className="text-xs font-bold font-mono-nums text-neutral-500">
                  {menuItems.length} صنف
                </span>
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-[#0F2A1D]">
                  المنيو والأسعار
                </h2>
                <p className="text-xs text-neutral-500 mt-1">
                  إضافة وتعديل الوجبات بالصور والأسعار وحفظ ونشر
                </p>
              </div>
            </button>

            {/* 3. الطلبات + شارة الإشعارات الحمراء */}
            <button
              type="button"
              onClick={() => setActiveSection('orders')}
              className="relative bg-white rounded-[18px] border border-neutral-200 p-5 shadow-sm hover:border-[#C9A227] hover:shadow-md transition-all text-right cursor-pointer flex flex-col justify-between gap-4 min-h-[168px]"
            >
              {unreadNewOrdersCount > 0 && (
                <span
                  aria-label={`${unreadNewOrdersCount} طلبات جديدة`}
                  className="absolute -top-2 -left-2 w-8 h-8 rounded-full bg-red-600 text-white text-sm font-extrabold font-mono-nums flex items-center justify-center shadow-md border-2 border-white"
                >
                  {unreadNewOrdersCount}
                </span>
              )}
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-[#C9A227] text-[#0F2A1D] flex items-center justify-center">
                  <ShoppingBag className="w-6 h-6" />
                </div>
                <span className="text-xs font-bold font-mono-nums text-neutral-500">
                  {orders.length} طلب إجمالي
                </span>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-extrabold text-[#0F2A1D]">الطلبات</h2>
                  {unreadNewOrdersCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-full bg-red-600 text-white text-xs font-extrabold font-mono-nums">
                      {unreadNewOrdersCount}
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-500 mt-1">
                  استلام طلبات الطاولات لحظياً مع فواتير الطباعة
                </p>
              </div>
            </button>

            {/* 4. الفواتير */}
            <button
              type="button"
              onClick={() => setActiveSection('invoices')}
              className="bg-white rounded-[18px] border border-neutral-200 p-5 shadow-sm hover:border-[#C9A227] hover:shadow-md transition-all text-right cursor-pointer flex flex-col justify-between gap-4 min-h-[168px]"
            >
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-[#0F2A1D] text-[#C9A227] flex items-center justify-center">
                  <Receipt className="w-6 h-6" />
                </div>
                <span className="text-xs font-bold font-mono-nums text-neutral-500">
                  {invoices.length} فاتورة
                </span>
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-[#0F2A1D]">الفواتير</h2>
                <p className="text-xs text-neutral-500 mt-1">
                  رفع وحفظ فواتير المشتريات بالصور وطباعتها
                </p>
              </div>
            </button>

            {/* 5. المحافظ */}
            <button
              type="button"
              onClick={() => setActiveSection('wallets')}
              className="bg-white rounded-[18px] border border-neutral-200 p-5 shadow-sm hover:border-[#C9A227] hover:shadow-md transition-all text-right cursor-pointer flex flex-col justify-between gap-4 min-h-[168px]"
            >
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-[#0F2A1D] text-[#C9A227] flex items-center justify-center">
                  <Wallet className="w-6 h-6" />
                </div>
                <span className="text-xs font-bold text-neutral-500">5 محافظ يمنية</span>
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-[#0F2A1D]">المحافظ</h2>
                <p className="text-xs text-neutral-500 mt-1">
                  جيب، ون كاش، فلوسك، الكريمي جوالي، ومحفظة جوالي
                </p>
              </div>
            </button>

            {/* 6. QR المطعم */}
            <button
              type="button"
              onClick={() => setActiveSection('qr')}
              className="bg-[#0F2A1D] text-white rounded-[18px] border border-[#C9A227]/60 p-5 shadow-sm hover:border-[#C9A227] hover:shadow-md transition-all text-right cursor-pointer flex flex-col justify-between gap-4 min-h-[168px]"
            >
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-[#C9A227] text-[#0F2A1D] flex items-center justify-center">
                  <QrCode className="w-6 h-6" />
                </div>
                <span className="text-xs font-bold text-[#C9A227]">جاهز للطاولات</span>
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-white">QR المطعم</h2>
                <p className="text-xs text-white/75 mt-1">
                  عرض ونسخ رابط المنيو وطباعة كود QR للطاولات
                </p>
              </div>
            </button>
          </div>
        )}

        {/* SECTION 1: OVERVIEW */}
        {activeSection === 'overview' && (
          <div className="space-y-4">
            <div className="bg-white rounded-[18px] border border-neutral-200 p-4 sm:p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-[#0F2A1D] mb-1">
                  نظرة عامة — {activeRest.name}
                </h1>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-neutral-600">
                  <span>
                    الباقة: <strong className="text-[#0F2A1D]">{activeRest.planLabel}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    تاريخ الانتهاء:{' '}
                    <strong className="text-[#0F2A1D]">
                      {formatArabicDate(activeRest.endDate)}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    المتبقي:{' '}
                    <strong className="font-mono-nums text-[#0F2A1D]">
                      {daysLeft} يوم
                    </strong>
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onPrint({
                    kind: 'daily_report',
                    restaurantName: activeRest.name,
                    dateLabel: formatArabicDate(getTodayDateKey()),
                    orders: todayStats.todayOrders,
                    totalAmount: todayStats.todayTotal,
                    cashAmount: todayStats.todayCash,
                    walletAmount: todayStats.todayWallet,
                  })
                }
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0F2A1D] text-white font-bold text-sm border border-[#C9A227] hover:bg-[#173d2b] cursor-pointer min-h-[46px] shrink-0"
              >
                <Printer className="w-4 h-4 text-[#C9A227]" />
                <span>كشف اليوم للطباعة</span>
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white rounded-[18px] border border-neutral-200 p-4 shadow-sm">
                <div className="text-xs text-neutral-500 font-semibold mb-1">
                  طلبات اليوم
                </div>
                <div className="text-2xl font-extrabold font-mono-nums text-[#0F2A1D]">
                  {todayStats.todayCount}
                </div>
              </div>
              <div className="bg-white rounded-[18px] border border-neutral-200 p-4 shadow-sm">
                <div className="text-xs text-neutral-500 font-semibold mb-1">
                  مبلغ اليوم
                </div>
                <div className="text-xl font-extrabold font-mono-nums text-[#0F2A1D]">
                  {formatPrice(todayStats.todayTotal)}
                </div>
              </div>
              <div className="bg-white rounded-[18px] border border-neutral-200 p-4 shadow-sm">
                <div className="text-xs text-neutral-500 font-semibold mb-1">
                  كاش اليوم
                </div>
                <div className="text-xl font-extrabold font-mono-nums text-emerald-700">
                  {formatPrice(todayStats.todayCash)}
                </div>
              </div>
              <div className="bg-white rounded-[18px] border border-neutral-200 p-4 shadow-sm">
                <div className="text-xs text-neutral-500 font-semibold mb-1">
                  محافظ اليوم
                </div>
                <div className="text-xl font-extrabold font-mono-nums text-[#C9A227]">
                  {formatPrice(todayStats.todayWallet)}
                </div>
              </div>
              <div className="bg-white rounded-[18px] border border-neutral-200 p-4 shadow-sm col-span-2 lg:col-span-1">
                <div className="text-xs text-neutral-500 font-semibold mb-1">
                  كل الطلبات
                </div>
                <div className="text-2xl font-extrabold font-mono-nums text-[#0F2A1D]">
                  {todayStats.allCount}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 2: MENU */}
        {activeSection === 'menu' && (
          <div className="space-y-4">
            <div className="bg-white rounded-[18px] border border-neutral-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-[#0F2A1D]">
                  المنيو والأسعار
                </h1>
                <p className="text-xs text-neutral-500">
                  أضف أصناف مطعمك بالصور ثم اضغط حفظ ونشر
                </p>
              </div>
              <button
                type="button"
                disabled={publishing}
                onClick={() => void handleSaveAndPublish()}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0F2A1D] text-white font-bold text-sm border border-[#C9A227] hover:bg-[#173d2b] cursor-pointer disabled:opacity-60 min-h-[46px]"
              >
                <Save className="w-4 h-4 text-[#C9A227]" />
                <span>{publishing ? 'جاري النشر...' : 'حفظ ونشر'}</span>
              </button>
            </div>

            <form
              onSubmit={handleAddMenuItem}
              className="bg-white rounded-[18px] border border-neutral-200 p-4 sm:p-5 shadow-sm space-y-4"
            >
              <h2 className="text-base font-extrabold text-[#0F2A1D]">إضافة صنف جديد</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#0F2A1D] mb-1.5">
                    اسم الصنف
                  </label>
                  <input
                    type="text"
                    required
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder="مثال: مندي لحم تيس"
                    className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 text-sm min-h-[44px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0F2A1D] mb-1.5">
                    السعر (ريال)
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                    placeholder="3500"
                    className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 text-sm font-mono-nums min-h-[44px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0F2A1D] mb-1.5">
                    التصنيف
                  </label>
                  <input
                    type="text"
                    required
                    list="yemen-menu-cats"
                    value={itemCategory}
                    onChange={(e) => setItemCategory(e.target.value)}
                    placeholder="أطباق رئيسية"
                    className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 text-sm min-h-[44px]"
                  />
                  <datalist id="yemen-menu-cats">
                    {CATEGORY_SUGGESTIONS.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F6F7F9] border border-neutral-300 text-sm font-bold text-[#0F2A1D] hover:bg-neutral-200/70 cursor-pointer min-h-[44px]">
                    <Upload className="w-4 h-4 text-[#0F2A1D]" />
                    <span>{itemImageFile ? 'تغيير الصورة' : 'رفع صورة الصنف'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handlePickMenuImage(e.target.files?.[0] ?? null)
                      }
                    />
                  </label>
                  {itemImagePreview && (
                    <img
                      src={itemImagePreview}
                      alt="معاينة"
                      className="w-12 h-12 rounded-xl object-cover border border-neutral-200"
                    />
                  )}
                </div>

                <button
                  type="submit"
                  disabled={addingItem}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#C9A227] text-[#0F2A1D] font-bold text-sm hover:bg-[#d7b035] cursor-pointer disabled:opacity-60 min-h-[46px]"
                >
                  <Plus className="w-4 h-4" />
                  <span>{addingItem ? 'جاري الإضافة...' : 'إضافة الصنف'}</span>
                </button>
              </div>
            </form>

            {menuItems.length === 0 ? (
              <div className="bg-white rounded-[18px] border border-neutral-200 p-10 text-center shadow-sm">
                <UtensilsCrossed className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
                <p className="text-sm font-bold text-[#0F2A1D]">
                  المنيو فارغ حالياً — أضف أول صنف من النموذج أعلاه
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {menuItems.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white rounded-[18px] border border-neutral-200 overflow-hidden shadow-sm flex flex-col justify-between"
                  >
                    <div className="h-44 bg-[#F6F7F9] relative overflow-hidden">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0F2A1D]/5 to-[#C9A227]/15 text-[#0F2A1D]/60">
                          <UtensilsCrossed className="w-8 h-8 mb-1" />
                          <span className="text-xs font-semibold">{item.category}</span>
                        </div>
                      )}
                    </div>
                    <div className="p-4 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs text-neutral-500 mb-0.5">
                          {item.category}
                        </div>
                        <h3 className="font-extrabold text-[#0F2A1D]">{item.name}</h3>
                        <div className="text-sm font-bold font-mono-nums text-[#C9A227] mt-1">
                          {formatPrice(item.price)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteMenuItem(item)}
                        className="p-2.5 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer min-h-[42px] min-w-[42px] flex items-center justify-center"
                        aria-label={`حذف ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SECTION 3: ORDERS */}
        {activeSection === 'orders' && (
          <div className="space-y-4">
            <div className="bg-white rounded-[18px] border border-neutral-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-[#0F2A1D]">الطلبات الواردة</h1>
                <p className="text-xs text-neutral-500">
                  تحديث فوري مباشر + تحديث تلقائي كل 8 ثوانٍ
                </p>
              </div>
              <button
                type="button"
                disabled={refreshingData}
                onClick={() => void refreshAllData(false)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F2A1D] text-white font-bold text-sm border border-[#C9A227] hover:bg-[#173d2b] cursor-pointer disabled:opacity-60 min-h-[44px]"
              >
                <RefreshCw
                  className={`w-4 h-4 text-[#C9A227] ${
                    refreshingData ? 'animate-spin' : ''
                  }`}
                />
                <span>تحديث الطلبات</span>
              </button>
            </div>

            {orders.length === 0 ? (
              <div className="bg-white rounded-[18px] border border-neutral-200 p-10 text-center shadow-sm">
                <ShoppingBag className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
                <p className="text-sm font-bold text-[#0F2A1D]">
                  لا توجد طلبات واردة حتى الآن
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className={`bg-white rounded-[18px] border p-4 sm:p-5 shadow-sm ${
                      ord.status === 'جديد'
                        ? 'border-[#C9A227]'
                        : 'border-neutral-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-neutral-100">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <span className="text-lg font-extrabold text-[#0F2A1D]">
                            طاولة {ord.table}
                          </span>
                          <span
                            className={`text-xs font-bold px-2.5 py-0.5 rounded-lg ${
                              ord.status === 'جديد'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            {ord.status}
                          </span>
                        </div>
                        <div className="text-xs text-neutral-600 mt-1 flex flex-wrap gap-x-3 gap-y-1">
                          <span>الزبون: {ord.name}</span>
                          <span>·</span>
                          <span className="font-mono-nums">{ord.phone}</span>
                          <span>·</span>
                          <span>
                            الدفع: {ord.pay}
                            {ord.walletName ? ` (${ord.walletName})` : ''}
                          </span>
                          <span>·</span>
                          <span>{ord.time}</span>
                        </div>
                      </div>

                      <div className="text-left">
                        <div className="text-xl font-extrabold font-mono-nums text-[#0F2A1D]">
                          {formatPrice(ord.total)}
                        </div>
                      </div>
                    </div>

                    <div className="py-3 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                      <div className="md:col-span-8 space-y-1.5">
                        {ord.items.map((it, idx) => (
                          <div
                            key={`${it.id}-${idx}`}
                            className="flex items-center justify-between text-sm bg-[#F6F7F9] px-3 py-2 rounded-lg"
                          >
                            <span className="font-semibold text-[#0F2A1D]">
                              {it.name} × <span className="font-mono-nums">{it.qty}</span>
                            </span>
                            <span className="font-bold font-mono-nums text-[#0F2A1D]">
                              {formatPrice(it.price * it.qty)}
                            </span>
                          </div>
                        ))}
                      </div>

                      {ord.receiptUrl && (
                        <div className="md:col-span-4 flex flex-col items-start md:items-end">
                          <span className="text-xs font-bold text-neutral-500 mb-1.5">
                            صورة السند:
                          </span>
                          <button
                            type="button"
                            onClick={() => setPreviewImage(ord.receiptUrl)}
                            className="cursor-pointer rounded-xl overflow-hidden border border-neutral-200 hover:border-[#C9A227]"
                          >
                            <img
                              src={ord.receiptUrl}
                              alt="سند التحويل"
                              className="w-28 h-24 object-cover"
                              referrerPolicy="no-referrer"
                            />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-neutral-100 flex flex-wrap items-center gap-2.5">
                      {ord.status === 'جديد' && (
                        <button
                          type="button"
                          onClick={() => void handleConfirmOrder(ord)}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 cursor-pointer min-h-[42px]"
                        >
                          <Check className="w-4 h-4" />
                          <span>موافق / تم</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onPrint({
                            kind: 'order',
                            restaurantName: activeRest.name,
                            order: ord,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F2A1D] text-white text-xs font-bold hover:bg-[#173d2b] cursor-pointer min-h-[42px]"
                      >
                        <Printer className="w-4 h-4 text-[#C9A227]" />
                        <span>طباعة فاتورة</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteOrderTarget(ord)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-bold hover:bg-red-100 cursor-pointer min-h-[42px]"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>حذف</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SECTION 4: INVOICES */}
        {activeSection === 'invoices' && (
          <div className="space-y-4">
            <div className="bg-white rounded-[18px] border border-neutral-200 p-4 shadow-sm">
              <h1 className="text-2xl font-extrabold text-[#0F2A1D]">الفواتير</h1>
              <p className="text-xs text-neutral-500">
                أرشفة فواتير المشتريات والمصروفات مع الصور وإمكانية الطباعة
              </p>
            </div>

            <form
              onSubmit={handleAddInvoice}
              className="bg-white rounded-[18px] border border-neutral-200 p-4 sm:p-5 shadow-sm space-y-4"
            >
              <h2 className="text-base font-extrabold text-[#0F2A1D]">رفع فاتورة جديدة</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#0F2A1D] mb-1.5">
                    اسم الفاتورة
                  </label>
                  <input
                    type="text"
                    required
                    value={invTitle}
                    onChange={(e) => setInvTitle(e.target.value)}
                    placeholder="مثال: فاتورة خضار ولحوم"
                    className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 text-sm min-h-[44px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0F2A1D] mb-1.5">
                    المبلغ (ريال)
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={invAmount}
                    onChange={(e) => setInvAmount(e.target.value)}
                    placeholder="25000"
                    className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 text-sm font-mono-nums min-h-[44px]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F2A1D] mb-1.5">
                  ملاحظات
                </label>
                <textarea
                  rows={2}
                  value={invNote}
                  onChange={(e) => setInvNote(e.target.value)}
                  placeholder="تفاصيل إضافية اختيارية..."
                  className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 text-sm"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F6F7F9] border border-neutral-300 text-sm font-bold text-[#0F2A1D] hover:bg-neutral-200/70 cursor-pointer min-h-[44px]">
                    <Upload className="w-4 h-4" />
                    <span>{invFile ? 'تغيير صورة الفاتورة' : 'رفع صورة الفاتورة'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handlePickInvoiceImage(e.target.files?.[0] ?? null)
                      }
                    />
                  </label>
                  {invPreview && (
                    <img
                      src={invPreview}
                      alt="معاينة الفاتورة"
                      className="w-12 h-12 rounded-xl object-cover border border-neutral-200"
                    />
                  )}
                </div>

                <button
                  type="submit"
                  disabled={addingInv}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0F2A1D] text-white font-bold text-sm border border-[#C9A227] hover:bg-[#173d2b] cursor-pointer disabled:opacity-60 min-h-[46px]"
                >
                  <FileText className="w-4 h-4 text-[#C9A227]" />
                  <span>{addingInv ? 'جاري الحفظ...' : 'حفظ الفاتورة'}</span>
                </button>
              </div>
            </form>

            {invoices.length === 0 ? (
              <div className="bg-white rounded-[18px] border border-neutral-200 p-10 text-center shadow-sm">
                <Receipt className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
                <p className="text-sm font-bold text-[#0F2A1D]">
                  لا توجد فواتير محفوظة حتى الآن
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {invoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="bg-white rounded-[18px] border border-neutral-200 p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-extrabold text-[#0F2A1D] text-base">
                          {inv.title}
                        </h3>
                        <div className="text-xs text-neutral-500 mt-0.5">{inv.time}</div>
                        <div className="text-lg font-extrabold font-mono-nums text-[#C9A227] mt-1">
                          {formatPrice(inv.amount)}
                        </div>
                        {inv.note && (
                          <p className="text-xs text-neutral-600 mt-2">{inv.note}</p>
                        )}
                      </div>
                      {inv.imageUrl && (
                        <button
                          type="button"
                          onClick={() => setPreviewImage(inv.imageUrl)}
                          className="shrink-0 cursor-pointer rounded-xl overflow-hidden border border-neutral-200"
                        >
                          <img
                            src={inv.imageUrl}
                            alt={inv.title}
                            className="w-20 h-20 object-cover"
                            referrerPolicy="no-referrer"
                          />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 pt-3 border-t border-neutral-100">
                      <button
                        type="button"
                        onClick={() =>
                          onPrint({
                            kind: 'invoice',
                            restaurantName: activeRest.name,
                            invoice: inv,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F2A1D] text-white text-xs font-bold hover:bg-[#173d2b] cursor-pointer min-h-[40px]"
                      >
                        <Printer className="w-3.5 h-3.5 text-[#C9A227]" />
                        <span>طباعة هذه الفاتورة</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteInvoice(inv)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-bold hover:bg-red-100 cursor-pointer min-h-[40px]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SECTION 5: WALLETS */}
        {activeSection === 'wallets' && (
          <div className="bg-white rounded-[18px] border border-neutral-200 p-4 sm:p-6 shadow-sm max-w-2xl">
            <h1 className="text-2xl font-extrabold text-[#0F2A1D] mb-1">
              المحافظ اليمنية للمطعم
            </h1>
            <p className="text-xs text-neutral-500 mb-6">
              تظهر أرقام المحافظ التي تدخلها للزبون عند اختيار الدفع بالمحفظة
            </p>
            <form onSubmit={handleSaveWallets} className="space-y-4">
              {WALLET_LABELS.map((w) => (
                <div key={w.key}>
                  <label className="block text-sm font-bold text-[#0F2A1D] mb-1.5">
                    {w.label}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={wallets[w.key]}
                    onChange={(e) =>
                      setWallets((prev) => ({ ...prev, [w.key]: e.target.value }))
                    }
                    placeholder={`رقم حساب ${w.label}`}
                    className="w-full px-4 py-3 rounded-xl border border-neutral-300 text-sm font-mono-nums text-right min-h-[46px]"
                  />
                </div>
              ))}
              <button
                type="submit"
                disabled={savingWallets}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#0F2A1D] text-white font-bold text-sm border border-[#C9A227] hover:bg-[#173d2b] cursor-pointer disabled:opacity-60 min-h-[48px]"
              >
                <Save className="w-4 h-4 text-[#C9A227]" />
                <span>{savingWallets ? 'جاري الحفظ...' : 'حفظ المحافظ'}</span>
              </button>
            </form>
          </div>
        )}

        {/* SECTION 6: QR */}
        {activeSection === 'qr' && (
          <div className="bg-white rounded-[18px] border border-neutral-200 p-4 sm:p-6 shadow-sm max-w-2xl">
            <h1 className="text-2xl font-extrabold text-[#0F2A1D] mb-1">
              QR المطعم الخاص
            </h1>
            <p className="text-xs text-neutral-500 mb-4">
              هذا الرمز والرابط معزول ومخصص لمطعم {activeRest.name} فقط
            </p>

            <div className="mb-4">
              <label className="block text-xs font-bold text-[#0F2A1D] mb-1.5">
                رقم الطاولة (اختياري لإنشاء QR مخصص لطاولة محددة)
              </label>
              <input
                type="text"
                value={qrTable}
                onChange={(e) => setQrTable(e.target.value)}
                placeholder="مثال: 5 أو اتركه فارغاً لرابط المنيو العام"
                className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 text-sm min-h-[44px]"
              />
            </div>

            <div className="flex flex-col items-center text-center p-5 rounded-[14px] bg-[#F6F7F9] border border-neutral-200 mb-6">
              {qrDataUrl ? (
                <div className="p-4 bg-white rounded-2xl border-2 border-[#C9A227] mb-4">
                  <img
                    src={qrDataUrl}
                    alt={`QR ${activeRest.name}`}
                    className="w-60 h-60"
                    referrerPolicy="no-referrer"
                  />
                </div>
              ) : (
                <div className="w-60 h-60 rounded-2xl bg-neutral-200 flex items-center justify-center mb-4">
                  جاري توليد الرمز...
                </div>
              )}

              <div className="text-xs text-neutral-500 mb-1">رابط المنيو المباشر:</div>
              <div
                dir="ltr"
                className="text-xs sm:text-sm font-mono-nums text-[#0F2A1D] bg-white px-3 py-2 rounded-lg border border-neutral-200 break-all max-w-full"
              >
                {menuUrl}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={!qrDataUrl}
                onClick={() => void handleDownloadQr()}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-700 text-white font-bold text-sm hover:bg-emerald-800 cursor-pointer disabled:opacity-60 min-h-[46px]"
              >
                <Download className="w-4 h-4" />
                <span>تحميل QR</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(menuUrl);
                  showToast('تم نسخ رابط المنيو');
                }}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0F2A1D] text-white font-bold text-sm hover:bg-[#173d2b] cursor-pointer min-h-[46px]"
              >
                <Copy className="w-4 h-4 text-[#C9A227]" />
                <span>نسخ الرابط</span>
              </button>

              <button
                type="button"
                disabled={!qrDataUrl}
                onClick={() =>
                  onPrint({
                    kind: 'qr',
                    restaurantName: activeRest.name,
                    phone: activeRest.phone,
                    menuUrl,
                    qrDataUrl,
                  })
                }
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C9A227] text-[#0F2A1D] font-bold text-sm hover:bg-[#d8b136] cursor-pointer disabled:opacity-60 min-h-[46px]"
              >
                <Printer className="w-4 h-4" />
                <span>طباعة QR للطاولات</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const query = qrTable.trim()
                    ? `/?restaurant=${encodeURIComponent(activeRest.id)}&table=${encodeURIComponent(qrTable.trim())}`
                    : `/?restaurant=${encodeURIComponent(activeRest.id)}`;
                  onNavigate(query);
                }}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-neutral-300 text-[#0F2A1D] font-bold text-sm hover:bg-neutral-100 cursor-pointer min-h-[46px]"
              >
                <ExternalLink className="w-4 h-4" />
                <span>فتح صفحة الزبون</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Image Preview Modal */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="no-print fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-[18px] p-3 max-w-xl w-full relative"
          >
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="absolute top-4 left-4 p-2 rounded-full bg-black/60 text-white cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={previewImage}
              alt="معاينة المرفق"
              className="w-full max-h-[80vh] object-contain rounded-xl"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteOrderTarget)}
        title="تأكيد حذف الطلب"
        message={`هل تريد حذف طلب الزبون "${deleteOrderTarget?.name ?? ''}"؟`}
        confirmLabel="حذف الطلب"
        onConfirm={() => void handleDeleteOrderConfirmed()}
        onCancel={() => setDeleteOrderTarget(null)}
        loading={deletingOrder}
      />
    </div>
  );
};
