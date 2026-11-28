export type PlanKey = 'free_14' | 'month_1' | 'months_4' | 'year_1';

export interface PlanInfo {
  key: PlanKey;
  label: string;
  price: number;
  priceText: string;
  days: number;
  daysText: string;
  popular?: boolean;
  description: string;
}

export const PLANS: PlanInfo[] = [
  {
    key: 'free_14',
    label: 'تجربة مجانية 14 يوم',
    price: 0,
    priceText: '0 ريال',
    days: 14,
    daysText: '14 يوم',
    description: 'ابدأ فوراً وجرب جميع مزايا المنيو والطلبات بدون أي تكلفة',
  },
  {
    key: 'month_1',
    label: 'شهر',
    price: 15000,
    priceText: '15,000 ريال',
    days: 30,
    daysText: '30 يوم',
    description: 'مناسب للمطاعم والكافيهات لبدء التشغيل الرقمي الكامل',
  },
  {
    key: 'months_4',
    label: '4 أشهر',
    price: 45000,
    priceText: '45,000 ريال',
    days: 120,
    daysText: '120 يوم',
    popular: true,
    description: 'الخيار الأوفر للمطاعم النشطة مع دعم كامل للمحافظ والفواتير',
  },
  {
    key: 'year_1',
    label: 'سنوي',
    price: 120000,
    priceText: '120,000 ريال',
    days: 365,
    daysText: '365 يوم',
    description: 'باقة العام الكامل بأفضل قيمة سنوية واستقرار تشغيلي مستمر',
  },
];

export interface WalletsMap {
  jeeb: string;
  oneCash: string;
  floosak: string;
  kuraimi: string;
  jawali: string;
}

export const EMPTY_WALLETS: WalletsMap = {
  jeeb: '',
  oneCash: '',
  floosak: '',
  kuraimi: '',
  jawali: '',
};

export const WALLET_LABELS: { key: keyof WalletsMap; label: string }[] = [
  { key: 'jeeb', label: 'محفظة جيب' },
  { key: 'oneCash', label: 'ون كاش' },
  { key: 'floosak', label: 'فلوسك' },
  { key: 'kuraimi', label: 'الكريمي جوالي' },
  { key: 'jawali', label: 'محفظة جوالي' },
];

export const OWNER_JEEB_WALLET = '774907728';
export const OWNER_WHATSAPP_NUMBER = '967774907728';
export const OWNER_WHATSAPP_URL =
  'https://wa.me/967774907728?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%20Yemen%20Menu%20%D8%A3%D8%B1%D9%8A%D8%AF%20%D8%A7%D9%84%D8%A7%D8%B4%D8%AA%D8%B1%D8%A7%D9%83';

export interface Restaurant {
  id: string;
  name: string;
  ownerName: string;
  phone: string;
  plan: PlanKey;
  planLabel: string;
  planDays: number;
  planPrice: number;
  status: 'pending' | 'نشط';
  startDate: string;
  endDate: string;
  wallets: WalletsMap;
  menuCount: number;
  ordersCount: number;
  invoicesCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  name: string;
  price: number;
  category: string;
  imageUrl: string;
  available: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderItem {
  id: string;
  name: string;
  price: number;
  qty: number;
}

export interface Order {
  id: string;
  restaurantId: string;
  name: string;
  phone: string;
  table: string;
  pay: 'كاش' | 'محفظة';
  walletName: string;
  walletNumber: string;
  items: OrderItem[];
  total: number;
  receiptUrl: string;
  time: string;
  dateKey: string;
  status: 'جديد' | 'تم';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Invoice {
  id: string;
  restaurantId: string;
  title: string;
  amount: number;
  note: string;
  imageUrl: string;
  time: string;
  createdAt?: unknown;
}

export interface OwnerNotification {
  id: string;
  type: 'new_registration';
  restaurantId: string;
  restaurantName: string;
  ownerName: string;
  phone: string;
  planLabel: string;
  message: string;
  read: boolean;
  createdAt?: unknown;
}

export type PrintDocumentData =
  | {
      kind: 'qr';
      restaurantName: string;
      phone: string;
      menuUrl: string;
      qrDataUrl: string;
    }
  | {
      kind: 'order';
      restaurantName: string;
      order: Order;
      isCustomerCopy?: boolean;
    }
  | {
      kind: 'daily_report';
      restaurantName: string;
      dateLabel: string;
      orders: Order[];
      totalAmount: number;
      cashAmount: number;
      walletAmount: number;
    }
  | {
      kind: 'invoice';
      restaurantName: string;
      invoice: Invoice;
    };
