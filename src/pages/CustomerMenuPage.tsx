import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  FileDown,
  MessageCircle,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Share2,
  ShoppingBag,
  Trash2,
  Upload,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import { useToast } from '../components/ToastProvider';
import {
  createOrder,
  getRestaurantById,
  subscribeMenu,
} from '../services/firestoreService';
import {
  type MenuItem,
  type Order,
  type OrderItem,
  type Restaurant,
  WALLET_LABELS,
} from '../types';
import { formatPrice } from '../utils/dates';
import {
  buildWhatsAppInvoiceUrl,
  downloadInvoicePdf,
  downloadInvoicePng,
  getInvoiceCode,
} from '../utils/invoiceExport';
import { uploadImageAsset } from '../utils/media';

interface CustomerMenuPageProps {
  restaurantId: string;
  initialTable?: string;
}

export const CustomerMenuPage: React.FC<CustomerMenuPageProps> = ({
  restaurantId,
  initialTable = '',
}) => {
  const { showToast } = useToast();

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notFound, setNotFound] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('الكل');

  // Cart & Order state
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [table, setTable] = useState(() => initialTable.trim());
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [payMethod, setPayMethod] = useState<'كاش' | 'محفظة'>('كاش');
  const [selectedWalletKey, setSelectedWalletKey] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedOrder, setSubmittedOrder] = useState<Order | null>(null);
  const [exportingType, setExportingType] = useState<'png' | 'pdf' | null>(null);

  const tableInputRef = useRef<HTMLInputElement>(null);
  const cartSectionRef = useRef<HTMLElement>(null);

  const loadRestaurant = useCallback(async () => {
    try {
      const rest = await getRestaurantById(restaurantId);
      if (!rest) {
        setNotFound(true);
        return;
      }
      setNotFound(false);
      setRestaurant(rest);
    } catch {
      setNotFound(true);
    }
  }, [restaurantId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);

    loadRestaurant().finally(() => {
      if (active) setLoading(false);
    });

    const unsubMenu = subscribeMenu(restaurantId, (items) => {
      if (!active) return;
      setMenuItems(items.filter((i) => i.available !== false));
    });

    return () => {
      active = false;
      unsubMenu();
    };
  }, [restaurantId, loadRestaurant]);

  useEffect(() => {
    if (initialTable.trim()) {
      setTable(initialTable.trim());
    }
  }, [initialTable]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadRestaurant();
    setRefreshing(false);
    showToast('تم تحديث المنيو');
  };

  const availableWallets = useMemo(() => {
    if (!restaurant) return [];
    return WALLET_LABELS.filter(
      (w) => restaurant.wallets && restaurant.wallets[w.key]?.trim()
    ).map((w) => ({
      key: w.key,
      label: w.label,
      number: restaurant.wallets[w.key].trim(),
    }));
  }, [restaurant]);

  useEffect(() => {
    if (availableWallets.length > 0 && !selectedWalletKey) {
      setSelectedWalletKey(availableWallets[0].key);
    }
  }, [availableWallets, selectedWalletKey]);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(menuItems.map((m) => m.category)));
    return ['الكل', ...cats];
  }, [menuItems]);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      const catOk =
        selectedCategory === 'الكل' || item.category === selectedCategory;
      const searchOk =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [menuItems, selectedCategory, searchQuery]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty, 0),
    [cart]
  );

  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.qty, 0),
    [cart]
  );

  const addToCart = (item: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.id === item.id);
      if (existing) {
        return prev.map((c) =>
          c.id === item.id ? { ...c, qty: c.qty + 1 } : c
        );
      }
      return [...prev, { id: item.id, name: item.name, price: item.price, qty: 1 }];
    });
    showToast(`تمت إضافة ${item.name} للسلة`);
  };

  const updateQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.id === id ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  };

  const handleReceiptPick = (file: File | null) => {
    setReceiptFile(file);
    if (!file) {
      setReceiptPreview('');
      return;
    }
    setReceiptPreview(URL.createObjectURL(file));
  };

  const chosenWallet = availableWallets.find((w) => w.key === selectedWalletKey);

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant) return;

    if (cart.length === 0) {
      showToast('السلة فارغة — أضف أصنافاً أولاً', 'error');
      return;
    }
    if (!table.trim()) {
      showToast('يرجى إدخال رقم الطاولة', 'error');
      tableInputRef.current?.focus();
      return;
    }
    if (customerName.trim().length < 2) {
      showToast('يرجى إدخال اسم الزبون', 'error');
      return;
    }
    if (customerPhone.trim().length < 6) {
      showToast('يرجى إدخال رقم الجوال', 'error');
      return;
    }

    let walletName = '';
    let walletNumber = '';
    let receiptUrl = '';

    if (payMethod === 'محفظة') {
      if (!chosenWallet) {
        showToast('يرجى اختيار محفظة للدفع أو اختيار الدفع كاش', 'error');
        return;
      }
      if (!receiptFile) {
        showToast('يرجى إرفاق صورة سند التحويل', 'error');
        return;
      }
      walletName = chosenWallet.label;
      walletNumber = chosenWallet.number;
    }

    setSubmitting(true);
    try {
      if (payMethod === 'محفظة' && receiptFile) {
        receiptUrl = await uploadImageAsset(
          receiptFile,
          `restaurants/${restaurant.id}/receipts/${Date.now()}_${receiptFile.name}`
        );
      }

      const created = await createOrder({
        restaurantId: restaurant.id,
        name: customerName,
        phone: customerPhone,
        table,
        pay: payMethod,
        walletName,
        walletNumber,
        items: cart,
        total: cartTotal,
        receiptUrl,
        currentOrdersCount: restaurant.ordersCount,
      });

      setSubmittedOrder(created);
      setCart([]);
      setReceiptFile(null);
      setReceiptPreview('');
      showToast('تم إرسال طلبك بنجاح! شكراً لطلبك');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إرسال الطلب', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Restaurant's own WhatsApp link (never platform owner's number)
  const restaurantWhatsAppUrl = useMemo(() => {
    if (!restaurant?.phone) return '';
    const digits = restaurant.phone.replace(/[^\d]/g, '');
    if (!digits) return '';
    const intl = digits.startsWith('967') ? digits : `967${digits}`;
    return `https://wa.me/${intl}`;
  }, [restaurant]);

  // Customer-only header (never shows Yemen Menu public navigation)
  const customerHeader = (
    <header className="no-print sticky top-0 z-30 bg-[#0F2A1D] text-white border-b border-[#C9A227]/50 shadow-sm">
      <div className="max-w-[1440px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-full bg-[#C9A227] text-[#0F2A1D] flex items-center justify-center shrink-0">
            <UtensilsCrossed className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="text-sm sm:text-base font-extrabold truncate">
              🍽️ {restaurant ? `${restaurant.name} - اطلب من طاولتك` : 'منيو الطلب المباشر'}
            </div>
          </div>
        </div>

        {restaurant && restaurant.status === 'نشط' && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                cartSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                setTimeout(() => tableInputRef.current?.focus(), 250);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 text-white text-xs sm:text-sm font-bold border border-white/15 hover:bg-white/20 cursor-pointer min-h-[40px]"
            >
              <span>🪑</span>
              <span>{table.trim() ? `طاولة ${table}` : 'رقم الطاولة'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                cartSectionRef.current?.scrollIntoView({ behavior: 'smooth' })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C9A227] text-[#0F2A1D] text-xs sm:text-sm font-extrabold hover:bg-[#d8b136] cursor-pointer min-h-[40px]"
            >
              <span>🛒</span>
              <span>السلة</span>
              <span className="font-mono-nums">({cartCount})</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F6F7F9]">
        {customerHeader}
        <div className="max-w-[1440px] mx-auto p-4">
          <div className="bg-white rounded-[18px] border border-neutral-200 p-10 text-center text-sm font-bold text-[#0F2A1D] shadow-sm">
            جاري تحميل منيو المطعم...
          </div>
        </div>
      </div>
    );
  }

  if (notFound || !restaurant) {
    return (
      <div className="min-h-screen bg-[#F6F7F9]">
        {customerHeader}
        <div className="max-w-xl mx-auto p-4 mt-8">
          <div className="bg-white rounded-[18px] border border-neutral-200 p-8 text-center shadow-sm">
            <UtensilsCrossed className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
            <h1 className="text-xl font-extrabold text-[#0F2A1D] mb-2">
              المطعم غير موجود
            </h1>
            <p className="text-sm text-neutral-600">
              يرجى التأكد من مسح رمز QR الصحيح على الطاولة.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (restaurant.status !== 'نشط') {
    return (
      <div className="min-h-screen bg-[#F6F7F9]">
        {customerHeader}
        <div className="max-w-xl mx-auto p-4 mt-8">
          <div className="bg-white rounded-[18px] border border-amber-300 p-8 text-center shadow-sm">
            <h1 className="text-xl font-extrabold text-[#0F2A1D] mb-2">
              {restaurant.name}
            </h1>
            <p className="text-sm text-amber-800 font-semibold">
              هذا المطعم غير نشط حالياً لاستقبال الطلبات.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F7F9]">
      {customerHeader}

      <div className="max-w-[1440px] mx-auto px-4 py-4 space-y-4">
        {/* Submitted Customer Invoice Card */}
        {submittedOrder && (
          <div className="bg-white rounded-[18px] border-2 border-[#C9A227] overflow-hidden shadow-sm">
            {/* Luxury Deep Green Invoice Banner */}
            <div className="bg-[#0F2A1D] text-white p-4 sm:p-5 border-b-2 border-[#C9A227] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-[#C9A227] text-[#0F2A1D] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-white">
                    تم إرسال طلبك بنجاح!
                  </h2>
                  <p className="text-xs text-white/80 mt-0.5">
                    {restaurant.name} · طاولة {submittedOrder.table} · {submittedOrder.time}
                  </p>
                </div>
              </div>

              <div className="px-3.5 py-2 rounded-xl bg-white/10 border border-[#C9A227]/70 text-center">
                <div className="text-[11px] font-bold text-[#C9A227]">رقم الفاتورة</div>
                <div
                  dir="ltr"
                  className="text-base font-extrabold font-mono-nums text-white tracking-wider"
                >
                  #{getInvoiceCode(submittedOrder.id)}
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-6 space-y-4">
              {/* Customer & Payment Summary Box */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-[#F6F7F9] rounded-xl p-3.5 text-xs border border-neutral-200">
                <div>
                  <span className="text-neutral-500 block">رقم الطاولة</span>
                  <strong className="text-[#0F2A1D] text-sm">{submittedOrder.table}</strong>
                </div>
                <div>
                  <span className="text-neutral-500 block">الزبون</span>
                  <strong className="text-[#0F2A1D] text-sm">{submittedOrder.name}</strong>
                </div>
                <div>
                  <span className="text-neutral-500 block">الجوال</span>
                  <strong className="text-[#0F2A1D] font-mono-nums text-sm">
                    {submittedOrder.phone}
                  </strong>
                </div>
                <div>
                  <span className="text-neutral-500 block">الدفع</span>
                  <strong className="text-[#0F2A1D] text-sm">
                    {submittedOrder.pay === 'محفظة' && submittedOrder.walletName
                      ? `محفظة (${submittedOrder.walletName})`
                      : submittedOrder.pay}
                  </strong>
                </div>
              </div>

              {/* Itemized List */}
              <div className="space-y-2 text-sm">
                {submittedOrder.items.map((it, i) => (
                  <div
                    key={`${it.id}-${i}`}
                    className="flex items-center justify-between py-1.5 border-b border-dashed border-neutral-200 last:border-b-0"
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

              {/* Total Row */}
              <div className="flex justify-between items-center p-3.5 rounded-xl bg-[#0F2A1D] text-white font-extrabold text-base border border-[#C9A227]">
                <span>الإجمالي</span>
                <span className="font-mono-nums text-[#C9A227] text-lg">
                  {formatPrice(submittedOrder.total)}
                </span>
              </div>

              {/* 3 Customer Action Buttons: PNG, WhatsApp Share, PDF */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <button
                  type="button"
                  disabled={exportingType !== null}
                  onClick={async () => {
                    setExportingType('png');
                    try {
                      await downloadInvoicePng(restaurant.name, submittedOrder);
                      showToast('تم حفظ الفاتورة كصورة PNG');
                    } catch {
                      showToast('تعذر حفظ صورة الفاتورة', 'error');
                    } finally {
                      setExportingType(null);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#0F2A1D] text-white font-bold text-sm border border-[#C9A227] hover:bg-[#173d2b] cursor-pointer disabled:opacity-60 min-h-[46px]"
                >
                  <Download className="w-4 h-4 text-[#C9A227]" />
                  <span>
                    {exportingType === 'png'
                      ? 'جاري تجهيز الصورة...'
                      : 'حفظ الفاتورة كصورة'}
                  </span>
                </button>

                <a
                  href={buildWhatsAppInvoiceUrl(restaurant.name, submittedOrder)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#C9A227] text-[#0F2A1D] font-extrabold text-sm hover:bg-[#d8b136] transition-colors min-h-[46px]"
                >
                  <Share2 className="w-4 h-4" />
                  <span>مشاركة الفاتورة واتساب</span>
                </a>

                <button
                  type="button"
                  disabled={exportingType !== null}
                  onClick={async () => {
                    setExportingType('pdf');
                    try {
                      await downloadInvoicePdf(restaurant.name, submittedOrder);
                      showToast('تم تحميل الفاتورة بصيغة PDF');
                    } catch {
                      showToast('تعذر تحميل ملف PDF', 'error');
                    } finally {
                      setExportingType(null);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#F6F7F9] text-[#0F2A1D] font-bold text-sm border border-[#0F2A1D]/25 hover:bg-neutral-200/70 cursor-pointer disabled:opacity-60 min-h-[46px]"
                >
                  <FileDown className="w-4 h-4 text-[#0F2A1D]" />
                  <span>
                    {exportingType === 'pdf'
                      ? 'جاري تجهيز PDF...'
                      : 'تحميل PDF'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Split Layout: Menu Cards (Right) + Cart & Checkout Card (Left) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Menu Section */}
          <div className="lg:col-span-8 space-y-4">
            {/* Search & Category Filter Card */}
            <div className="bg-white rounded-[18px] border border-neutral-200 p-4 shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-neutral-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث عن وجبة أو مشروب..."
                    className="w-full pr-10 pl-4 py-2.5 rounded-xl bg-[#F6F7F9] border border-neutral-200 focus:outline-none focus:border-[#0F2A1D] text-sm min-h-[44px]"
                  />
                </div>
                <button
                  type="button"
                  disabled={refreshing}
                  onClick={() => void handleRefresh()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#F6F7F9] text-[#0F2A1D] font-bold text-xs border border-neutral-200 hover:bg-neutral-200/70 cursor-pointer min-h-[44px] shrink-0"
                  aria-label="تحديث المنيو"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
                  />
                  <span>تحديث</span>
                </button>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[38px] ${
                      selectedCategory === cat
                        ? 'bg-[#0F2A1D] text-[#C9A227]'
                        : 'bg-[#F6F7F9] text-[#0F2A1D] hover:bg-neutral-200/70'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Menu Grid */}
            {filteredMenu.length === 0 ? (
              <div className="bg-white rounded-[18px] border border-neutral-200 p-10 text-center shadow-sm">
                <UtensilsCrossed className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
                <p className="text-sm font-bold text-[#0F2A1D]">
                  لا توجد أصناف مطابقة للبحث
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredMenu.map((item) => {
                  const inCart = cart.find((c) => c.id === item.id);
                  return (
                    <div
                      key={item.id}
                      className="bg-white rounded-[18px] border border-neutral-200 overflow-hidden shadow-sm flex flex-col justify-between"
                    >
                      <div className="h-44 bg-[#F6F7F9] overflow-hidden">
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

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <div className="text-xs text-neutral-500 mb-0.5">
                            {item.category}
                          </div>
                          <h3 className="text-base font-extrabold text-[#0F2A1D]">
                            {item.name}
                          </h3>
                          <div className="text-base font-extrabold font-mono-nums text-[#C9A227] mt-1">
                            {formatPrice(item.price)}
                          </div>
                        </div>

                        {inCart ? (
                          <div className="flex items-center justify-between bg-[#0F2A1D] text-white rounded-xl p-1.5">
                            <button
                              type="button"
                              onClick={() => updateQty(item.id, 1)}
                              className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                              aria-label="زيادة الكمية"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                            <span className="font-mono-nums font-bold text-sm">
                              {inCart.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQty(item.id, -1)}
                              className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                              aria-label="إنقاص الكمية"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addToCart(item)}
                            className="w-full py-2.5 px-4 rounded-xl bg-[#0F2A1D] text-white font-bold text-sm hover:bg-[#173d2b] transition-colors cursor-pointer min-h-[44px] flex items-center justify-center gap-2"
                          >
                            <Plus className="w-4 h-4 text-[#C9A227]" />
                            <span>إضافة للسلة</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Cart & Checkout Card */}
          <aside
            ref={cartSectionRef}
            className="lg:col-span-4 bg-white rounded-[18px] border border-neutral-200 p-4 sm:p-5 shadow-sm lg:sticky lg:top-20"
          >
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-neutral-200">
              <h2 className="text-lg font-extrabold text-[#0F2A1D] flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#C9A227]" />
                <span>سلة الطلب</span>
              </h2>
              <span className="text-xs font-bold font-mono-nums text-neutral-500">
                {cartCount} أصناف
              </span>
            </div>

            {cart.length === 0 ? (
              <p className="text-sm text-neutral-500 text-center py-6">
                أضف الأصناف من المنيو لبدء طلبك
              </p>
            ) : (
              <div className="space-y-2.5 max-h-60 overflow-y-auto mb-4">
                {cart.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 rounded-xl bg-[#F6F7F9] flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-sm font-bold text-[#0F2A1D]">{c.name}</div>
                      <div className="text-xs font-mono-nums text-neutral-500">
                        {formatPrice(c.price * c.qty)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateQty(c.id, 1)}
                        className="w-8 h-8 rounded-lg bg-white border border-neutral-200 flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-bold font-mono-nums">
                        {c.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(c.id, -1)}
                        className="w-8 h-8 rounded-lg bg-white border border-neutral-200 flex items-center justify-center cursor-pointer"
                      >
                        {c.qty === 1 ? (
                          <Trash2 className="w-3.5 h-3.5 text-red-600" />
                        ) : (
                          <Minus className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between py-3 px-4 rounded-xl bg-[#0F2A1D] text-white font-extrabold mb-5">
              <span>الإجمالي</span>
              <span className="font-mono-nums text-[#C9A227]">
                {formatPrice(cartTotal)}
              </span>
            </div>

            <form onSubmit={handleConfirmOrder} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#0F2A1D] mb-1">
                  رقم الطاولة *
                </label>
                <input
                  ref={tableInputRef}
                  type="text"
                  required
                  value={table}
                  onChange={(e) => setTable(e.target.value)}
                  placeholder="مثال: 5 أو عائلات 2"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F2A1D] mb-1">
                  اسم الزبون *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="الاسم"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F2A1D] mb-1">
                  رقم الجوال *
                </label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="77xxxxxxx"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm font-mono-nums text-right min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F2A1D] mb-1.5">
                  طريقة الدفع *
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <label
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-sm font-bold cursor-pointer min-h-[44px] ${
                      payMethod === 'كاش'
                        ? 'bg-[#0F2A1D] text-white border-[#C9A227]'
                        : 'bg-[#F6F7F9] text-[#0F2A1D] border-neutral-200'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payMethod"
                      checked={payMethod === 'كاش'}
                      onChange={() => setPayMethod('كاش')}
                      className="hidden"
                    />
                    <span>كاش</span>
                  </label>

                  <label
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-sm font-bold cursor-pointer min-h-[44px] ${
                      payMethod === 'محفظة'
                        ? 'bg-[#0F2A1D] text-white border-[#C9A227]'
                        : 'bg-[#F6F7F9] text-[#0F2A1D] border-neutral-200'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payMethod"
                      checked={payMethod === 'محفظة'}
                      onChange={() => setPayMethod('محفظة')}
                      className="hidden"
                    />
                    <Wallet className="w-4 h-4 text-[#C9A227]" />
                    <span>محفظة</span>
                  </label>
                </div>
              </div>

              {payMethod === 'محفظة' && (
                <div className="p-3.5 rounded-xl bg-[#F6F7F9] border border-neutral-200 space-y-3">
                  {availableWallets.length === 0 ? (
                    <p className="text-xs font-semibold text-amber-800">
                      لم يقم المطعم بإضافة أرقام محافظ بعد، يرجى اختيار الدفع كاش.
                    </p>
                  ) : (
                    <>
                      <div>
                        <label className="block text-xs font-bold text-[#0F2A1D] mb-1">
                          اختر المحفظة
                        </label>
                        <select
                          value={selectedWalletKey}
                          onChange={(e) => setSelectedWalletKey(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 bg-white text-sm min-h-[42px]"
                        >
                          {availableWallets.map((w) => (
                            <option key={w.key} value={w.key}>
                              {w.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {chosenWallet && (
                        <div className="flex items-center justify-between bg-white px-3 py-2.5 rounded-xl border border-neutral-200 text-xs">
                          <span className="text-neutral-600">
                            حساب {chosenWallet.label}:
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard.writeText(chosenWallet.number);
                              showToast('تم نسخ رقم المحفظة');
                            }}
                            className="inline-flex items-center gap-1.5 font-mono-nums font-extrabold text-[#0F2A1D] cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5 text-[#C9A227]" />
                            <span>{chosenWallet.number}</span>
                          </button>
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-bold text-[#0F2A1D] mb-1.5">
                          إرفاق صورة سند التحويل *
                        </label>
                        <label className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-white border border-dashed border-[#0F2A1D]/50 text-xs font-bold text-[#0F2A1D] cursor-pointer hover:bg-neutral-50 min-h-[44px]">
                          <Upload className="w-4 h-4 text-[#C9A227]" />
                          <span>
                            {receiptFile ? 'تغيير صورة السند' : 'رفع صورة السند'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              handleReceiptPick(e.target.files?.[0] ?? null)
                            }
                          />
                        </label>
                        {receiptPreview && (
                          <img
                            src={receiptPreview}
                            alt="معاينة السند"
                            className="mt-2 w-full max-h-36 object-contain rounded-xl border border-neutral-200 bg-white"
                          />
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || cart.length === 0}
                className="w-full py-3.5 px-6 rounded-xl bg-[#C9A227] text-[#0F2A1D] font-extrabold text-base hover:bg-[#d8b136] transition-colors cursor-pointer disabled:opacity-50 min-h-[50px]"
              >
                {submitting ? 'جاري إرسال الطلب...' : 'تأكيد الطلب'}
              </button>
            </form>
          </aside>
        </div>
      </div>

      {/* Tiny WhatsApp button ONLY for the restaurant's own phone */}
      {restaurantWhatsAppUrl && (
        <a
          href={restaurantWhatsAppUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={`تواصل مع ${restaurant.name}`}
          aria-label={`واتساب ${restaurant.name}`}
          className="no-print fixed bottom-0 left-4 mb-[70px] z-40 w-[42px] h-[42px] rounded-full bg-[#0F2A1D] text-[#C9A227] border border-[#C9A227]/80 shadow-md opacity-80 hover:opacity-100 transition-all duration-150 flex items-center justify-center"
        >
          <MessageCircle className="w-5 h-5" />
        </a>
      )}
    </div>
  );
};
