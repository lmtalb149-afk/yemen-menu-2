import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getDocsFromServer,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  EMPTY_WALLETS,
  type Invoice,
  type MenuItem,
  type Order,
  type OrderItem,
  type OwnerNotification,
  PLANS,
  type PlanKey,
  type Restaurant,
  type WalletsMap,
} from '../types';
import {
  generateId,
  generateSalt,
  hashPassword,
  normalizePhone,
  verifyPassword,
} from '../utils/crypto';
import {
  addDaysIso,
  formatCurrentTimeArabic,
  getTodayDateKey,
  maxDateIso,
  timestampToMillis,
  todayIsoDate,
} from '../utils/dates';

const DEFAULT_OWNER_USERNAME = 'osama';
const DEFAULT_OWNER_PASS = '772700';

export function getPlanInfo(planKey: PlanKey) {
  return PLANS.find((p) => p.key === planKey) ?? PLANS[0];
}

export async function getRestaurantById(restaurantId: string): Promise<Restaurant | null> {
  const path = `restaurants/${restaurantId}`;
  try {
    const snap = await getDoc(doc(db, 'restaurants', restaurantId));
    if (!snap.exists()) return null;
    return snap.data() as Restaurant;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeRestaurantById(
  restaurantId: string,
  onData: (restaurant: Restaurant | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `restaurants/${restaurantId}`;
  return onSnapshot(
    doc(db, 'restaurants', restaurantId),
    (snap) => {
      onData(snap.exists() ? (snap.data() as Restaurant) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function listActiveRestaurants(): Promise<Restaurant[]> {
  const path = 'restaurants';
  try {
    const q = query(collection(db, 'restaurants'), where('status', '==', 'نشط'));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Restaurant)
      .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeAllRestaurants(
  onData: (restaurants: Restaurant[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'restaurants';
  const q = query(collection(db, 'restaurants'), where('status', 'in', ['pending', 'نشط']));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as Restaurant)
        .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export function subscribeOwnerNotifications(
  onData: (notifications: OwnerNotification[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'ownerNotifications';
  const q = query(
    collection(db, 'ownerNotifications'),
    where('type', '==', 'new_registration')
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as OwnerNotification)
        .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function markNotificationRead(notifId: string): Promise<void> {
  const path = `ownerNotifications/${notifId}`;
  try {
    await updateDoc(doc(db, 'ownerNotifications', notifId), {
      read: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function registerRestaurant(input: {
  name: string;
  ownerName: string;
  phone: string;
  password: string;
  plan: PlanKey;
  autoActivate?: boolean;
}): Promise<Restaurant> {
  const cleanPhone = normalizePhone(input.phone);
  if (cleanPhone.length < 6) {
    throw new Error('رقم الجوال غير صالح');
  }
  if (input.password.trim().length < 4) {
    throw new Error('كلمة المرور يجب أن تكون 4 أحرف على الأقل');
  }

  // Check phone uniqueness
  const phoneRef = doc(db, 'phoneIndex', cleanPhone);
  try {
    const existingPhone = await getDoc(phoneRef);
    if (existingPhone.exists()) {
      throw new Error('رقم الجوال مسجل مسبقاً لمطعم آخر');
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('مسجل مسبقاً')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, `phoneIndex/${cleanPhone}`);
  }

  const planInfo = getPlanInfo(input.plan);
  const restaurantId = generateId('rest');
  const startDate = todayIsoDate();
  const endDate = addDaysIso(startDate, planInfo.days);
  const status: 'pending' | 'نشط' = input.autoActivate ? 'نشط' : 'pending';

  const restaurantDoc = {
    id: restaurantId,
    name: input.name.trim().slice(0, 120),
    ownerName: input.ownerName.trim().slice(0, 100),
    phone: cleanPhone,
    plan: planInfo.key,
    planLabel: planInfo.label,
    planDays: planInfo.days,
    planPrice: planInfo.price,
    status,
    startDate,
    endDate,
    wallets: { ...EMPTY_WALLETS },
    menuCount: 0,
    ordersCount: 0,
    invoicesCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'restaurants', restaurantId), restaurantDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `restaurants/${restaurantId}`);
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(input.password.trim(), salt);

  try {
    await setDoc(doc(db, 'restaurants', restaurantId, 'private', 'auth'), {
      phone: cleanPhone,
      passwordHash,
      salt,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `restaurants/${restaurantId}/private/auth`
    );
  }

  try {
    await setDoc(phoneRef, {
      phone: cleanPhone,
      restaurantId,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `phoneIndex/${cleanPhone}`);
  }

  if (!input.autoActivate) {
    const notifId = generateId('notif');
    try {
      await setDoc(doc(db, 'ownerNotifications', notifId), {
        id: notifId,
        type: 'new_registration',
        restaurantId,
        restaurantName: restaurantDoc.name,
        ownerName: restaurantDoc.ownerName,
        phone: cleanPhone,
        planLabel: planInfo.label,
        message: `طلب اشتراك جديد من مطعم ${restaurantDoc.name} (${planInfo.label})`,
        read: false,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `ownerNotifications/${notifId}`);
    }
  }

  return {
    ...restaurantDoc,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export async function verifyOwnerLogin(
  username: string,
  password: string
): Promise<boolean> {
  const cleanUser = username.trim().toLowerCase();
  const cleanPass = password.trim();
  const configRef = doc(db, 'ownerConfig', 'settings');
  const path = 'ownerConfig/settings';

  try {
    const snap = await getDoc(configRef);
    if (!snap.exists()) {
      if (cleanUser === DEFAULT_OWNER_USERNAME && cleanPass === DEFAULT_OWNER_PASS) {
        const salt = generateSalt();
        const passwordHash = await hashPassword(DEFAULT_OWNER_PASS, salt);
        await setDoc(configRef, {
          username: DEFAULT_OWNER_USERNAME,
          passwordHash,
          salt,
          updatedAt: serverTimestamp(),
        });
        return true;
      }
      return false;
    }

    const data = snap.data() as { username: string; passwordHash: string; salt: string };
    if (cleanUser !== data.username.toLowerCase()) {
      return false;
    }
    return await verifyPassword(cleanPass, data.salt, data.passwordHash);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function changeOwnerPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const path = 'ownerConfig/settings';
  const configRef = doc(db, 'ownerConfig', 'settings');
  if (newPassword.trim().length < 4) {
    throw new Error('كلمة المرور الجديدة يجب أن تكون 4 أحرف على الأقل');
  }

  try {
    const snap = await getDoc(configRef);
    if (!snap.exists()) {
      if (currentPassword.trim() !== DEFAULT_OWNER_PASS) {
        throw new Error('كلمة المرور الحالية غير صحيحة');
      }
      const salt = generateSalt();
      const passwordHash = await hashPassword(newPassword.trim(), salt);
      await setDoc(configRef, {
        username: DEFAULT_OWNER_USERNAME,
        passwordHash,
        salt,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const data = snap.data() as { username: string; passwordHash: string; salt: string };
    const isValid = await verifyPassword(
      currentPassword.trim(),
      data.salt,
      data.passwordHash
    );
    if (!isValid) {
      throw new Error('كلمة المرور الحالية غير صحيحة');
    }

    const newSalt = generateSalt();
    const newHash = await hashPassword(newPassword.trim(), newSalt);
    await updateDoc(configRef, {
      passwordHash: newHash,
      salt: newSalt,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('كلمة المرور')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function verifyRestaurantLogin(
  phone: string,
  password: string
): Promise<Restaurant> {
  const cleanPhone = normalizePhone(phone);
  if (cleanPhone.length < 6) {
    throw new Error('يرجى إدخال رقم جوال صحيح');
  }

  let restaurantId: string;
  try {
    const phoneSnap = await getDoc(doc(db, 'phoneIndex', cleanPhone));
    if (!phoneSnap.exists()) {
      throw new Error('رقم الجوال غير مسجل');
    }
    restaurantId = (phoneSnap.data() as { restaurantId: string }).restaurantId;
  } catch (error) {
    if (error instanceof Error && error.message.includes('غير مسجل')) throw error;
    handleFirestoreError(error, OperationType.GET, `phoneIndex/${cleanPhone}`);
  }

  try {
    const authSnap = await getDoc(
      doc(db, 'restaurants', restaurantId, 'private', 'auth')
    );
    if (!authSnap.exists()) {
      throw new Error('بيانات الدخول غير مكتملة لهذا المطعم');
    }
    const authData = authSnap.data() as { passwordHash: string; salt: string };
    const ok = await verifyPassword(password.trim(), authData.salt, authData.passwordHash);
    if (!ok) {
      throw new Error('كلمة المرور غير صحيحة');
    }
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('غير صحيحة') || error.message.includes('غير مكتملة'))
    ) {
      throw error;
    }
    handleFirestoreError(
      error,
      OperationType.GET,
      `restaurants/${restaurantId}/private/auth`
    );
  }

  const restaurant = await getRestaurantById(restaurantId);
  if (!restaurant) {
    throw new Error('المطعم غير موجود');
  }
  if (restaurant.status !== 'نشط') {
    throw new Error('بانتظار قبول المالك');
  }
  return restaurant;
}

export async function approveRestaurant(restaurant: Restaurant): Promise<void> {
  const path = `restaurants/${restaurant.id}`;
  const startDate = todayIsoDate();
  const endDate = addDaysIso(startDate, restaurant.planDays);
  try {
    await updateDoc(doc(db, 'restaurants', restaurant.id), {
      status: 'نشط',
      startDate,
      endDate,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function renewRestaurant(restaurant: Restaurant): Promise<void> {
  const path = `restaurants/${restaurant.id}`;
  const baseDate = maxDateIso(todayIsoDate(), restaurant.endDate);
  const newEnd = addDaysIso(baseDate, restaurant.planDays);
  try {
    await updateDoc(doc(db, 'restaurants', restaurant.id), {
      status: 'نشط',
      endDate: newEnd,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRestaurantCascade(restaurant: Restaurant): Promise<void> {
  const rid = restaurant.id;

  const subcollections = ['menu', 'orders', 'invoices'] as const;
  for (const sub of subcollections) {
    try {
      const snap = await getDocs(
        query(collection(db, 'restaurants', rid, sub), where('restaurantId', '==', rid))
      );
      for (const d of snap.docs) {
        await deleteDoc(d.ref);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `restaurants/${rid}/${sub}`);
    }
  }

  try {
    await deleteDoc(doc(db, 'restaurants', rid, 'private', 'auth'));
  } catch {
    // Ignore if already absent
  }

  try {
    await deleteDoc(doc(db, 'phoneIndex', restaurant.phone));
  } catch {
    // Ignore if already absent
  }

  try {
    const notifSnap = await getDocs(
      query(collection(db, 'ownerNotifications'), where('type', '==', 'new_registration'))
    );
    for (const d of notifSnap.docs) {
      const data = d.data() as OwnerNotification;
      if (data.restaurantId === rid) {
        await deleteDoc(d.ref);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'ownerNotifications');
  }

  try {
    await deleteDoc(doc(db, 'restaurants', rid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `restaurants/${rid}`);
  }
}

export function subscribeMenu(
  restaurantId: string,
  onData: (items: MenuItem[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `restaurants/${restaurantId}/menu`;
  const q = query(
    collection(db, 'restaurants', restaurantId, 'menu'),
    where('restaurantId', '==', restaurantId)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as MenuItem)
        .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function addMenuItem(input: {
  restaurantId: string;
  name: string;
  price: number;
  category: string;
  imageUrl: string;
  currentMenuCount: number;
}): Promise<void> {
  const itemId = generateId('item');
  const path = `restaurants/${input.restaurantId}/menu/${itemId}`;
  try {
    await setDoc(doc(db, 'restaurants', input.restaurantId, 'menu', itemId), {
      id: itemId,
      restaurantId: input.restaurantId,
      name: input.name.trim().slice(0, 120),
      price: Number(input.price),
      category: input.category.trim().slice(0, 60) || 'أطباق رئيسية',
      imageUrl: input.imageUrl,
      available: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'restaurants', input.restaurantId), {
      menuCount: Math.max(0, input.currentMenuCount + 1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteMenuItem(
  restaurantId: string,
  itemId: string,
  currentMenuCount: number
): Promise<void> {
  const path = `restaurants/${restaurantId}/menu/${itemId}`;
  try {
    await deleteDoc(doc(db, 'restaurants', restaurantId, 'menu', itemId));
    await updateDoc(doc(db, 'restaurants', restaurantId), {
      menuCount: Math.max(0, currentMenuCount - 1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncRestaurantMenuCount(
  restaurantId: string,
  exactCount: number
): Promise<void> {
  const path = `restaurants/${restaurantId}`;
  try {
    await updateDoc(doc(db, 'restaurants', restaurantId), {
      menuCount: Math.max(0, exactCount),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateRestaurantWallets(
  restaurantId: string,
  wallets: WalletsMap
): Promise<void> {
  const path = `restaurants/${restaurantId}`;
  try {
    await updateDoc(doc(db, 'restaurants', restaurantId), {
      wallets: {
        jeeb: wallets.jeeb.trim().slice(0, 40),
        oneCash: wallets.oneCash.trim().slice(0, 40),
        floosak: wallets.floosak.trim().slice(0, 40),
        kuraimi: wallets.kuraimi.trim().slice(0, 40),
        jawali: wallets.jawali.trim().slice(0, 40),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeOrders(
  restaurantId: string,
  onData: (orders: Order[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `restaurants/${restaurantId}/orders`;
  const q = query(
    collection(db, 'restaurants', restaurantId, 'orders'),
    where('restaurantId', '==', restaurantId)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as Order)
        .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function fetchOrdersOnce(restaurantId: string): Promise<Order[]> {
  const path = `restaurants/${restaurantId}/orders`;
  try {
    const q = query(
      collection(db, 'restaurants', restaurantId, 'orders'),
      where('restaurantId', '==', restaurantId)
    );
    const snap = await getDocsFromServer(q);
    return snap.docs
      .map((d) => d.data() as Order)
      .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createOrder(input: {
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
  currentOrdersCount: number;
}): Promise<Order> {
  const orderId = generateId('ord');
  const path = `restaurants/${input.restaurantId}/orders/${orderId}`;
  const time = formatCurrentTimeArabic();
  const dateKey = getTodayDateKey();

  const orderData = {
    id: orderId,
    restaurantId: input.restaurantId,
    name: input.name.trim().slice(0, 100),
    phone: normalizePhone(input.phone).slice(0, 25),
    table: input.table.trim().slice(0, 30),
    pay: input.pay,
    walletName: input.walletName.trim().slice(0, 60),
    walletNumber: input.walletNumber.trim().slice(0, 40),
    items: input.items.slice(0, 50),
    total: Number(input.total),
    receiptUrl: input.receiptUrl,
    time,
    dateKey,
    status: 'جديد' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'restaurants', input.restaurantId, 'orders', orderId), orderData);
    await updateDoc(doc(db, 'restaurants', input.restaurantId), {
      ordersCount: Math.max(0, input.currentOrdersCount + 1),
      updatedAt: serverTimestamp(),
    });
    return {
      ...orderData,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function confirmOrder(restaurantId: string, orderId: string): Promise<void> {
  const path = `restaurants/${restaurantId}/orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'restaurants', restaurantId, 'orders', orderId), {
      status: 'تم',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrder(
  restaurantId: string,
  orderId: string,
  currentOrdersCount: number
): Promise<void> {
  const path = `restaurants/${restaurantId}/orders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'restaurants', restaurantId, 'orders', orderId));
    await updateDoc(doc(db, 'restaurants', restaurantId), {
      ordersCount: Math.max(0, currentOrdersCount - 1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeInvoices(
  restaurantId: string,
  onData: (invoices: Invoice[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `restaurants/${restaurantId}/invoices`;
  const q = query(
    collection(db, 'restaurants', restaurantId, 'invoices'),
    where('restaurantId', '==', restaurantId)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as Invoice)
        .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function createInvoice(input: {
  restaurantId: string;
  title: string;
  amount: number;
  note: string;
  imageUrl: string;
  currentInvoicesCount: number;
}): Promise<void> {
  const invoiceId = generateId('inv');
  const path = `restaurants/${input.restaurantId}/invoices/${invoiceId}`;
  try {
    await setDoc(doc(db, 'restaurants', input.restaurantId, 'invoices', invoiceId), {
      id: invoiceId,
      restaurantId: input.restaurantId,
      title: input.title.trim().slice(0, 120),
      amount: Number(input.amount),
      note: input.note.trim().slice(0, 500),
      imageUrl: input.imageUrl,
      time: formatCurrentTimeArabic(),
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'restaurants', input.restaurantId), {
      invoicesCount: Math.max(0, input.currentInvoicesCount + 1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteInvoice(
  restaurantId: string,
  invoiceId: string,
  currentInvoicesCount: number
): Promise<void> {
  const path = `restaurants/${restaurantId}/invoices/${invoiceId}`;
  try {
    await deleteDoc(doc(db, 'restaurants', restaurantId, 'invoices', invoiceId));
    await updateDoc(doc(db, 'restaurants', restaurantId), {
      invoicesCount: Math.max(0, currentInvoicesCount - 1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
