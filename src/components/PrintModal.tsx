import React, { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import { type PrintDocumentData } from '../types';
import { formatPrice } from '../utils/dates';

interface PrintModalProps {
  data: PrintDocumentData | null;
  onClose: () => void;
}

export const PrintModal: React.FC<PrintModalProps> = ({ data, onClose }) => {
  useEffect(() => {
    if (!data) return;
    const timer = setTimeout(() => {
      window.print();
    }, 300);
    return () => clearTimeout(timer);
  }, [data]);

  if (!data) return null;

  return (
    <div className="fixed inset-0 z-[90] bg-black/60 overflow-y-auto print:static print:bg-white print:overflow-visible">
      {/* Screen-only toolbar */}
      <div className="no-print sticky top-0 z-10 bg-[#0F2A1D] text-white px-4 sm:px-8 py-3 flex items-center justify-between gap-4 border-b border-[#C9A227]/40">
        <span className="text-sm font-bold text-[#C9A227]">معاينة الطباعة</span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#C9A227] text-[#0F2A1D] font-bold text-sm hover:bg-[#d6b23e] cursor-pointer min-h-[42px]"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة الآن</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 text-white font-semibold text-sm hover:bg-white/20 cursor-pointer min-h-[42px]"
          >
            <X className="w-4 h-4" />
            <span>إغلاق</span>
          </button>
        </div>
      </div>

      {/* Printable Sheet */}
      <div className="print-only-sheet max-w-2xl mx-auto my-6 bg-white text-[#0F2A1D] p-8 rounded-2xl border border-neutral-200 shadow-xl print:my-0 print:p-4 print:border-none print:shadow-none">
        {data.kind === 'qr' && (
          <div className="text-center border-2 border-[#0F2A1D] rounded-2xl p-8">
            <div className="inline-block px-4 py-1 text-xs font-bold tracking-wide text-[#C9A227] bg-[#0F2A1D] rounded-lg mb-4">
              Yemen Menu · منيو المطعم الذكي
            </div>
            <h1 className="text-3xl font-extrabold text-[#0F2A1D] mb-2">
              {data.restaurantName}
            </h1>
            <p className="text-base text-neutral-600 mb-6">
              امسح الرمز بكاميرا الجوال لاستعراض المنيو والطلب من طاولتك مباشرة
            </p>
            <div className="inline-block p-4 bg-white border-2 border-[#C9A227] rounded-2xl mb-6">
              <img
                src={data.qrDataUrl}
                alt={`رمز QR لمطعم ${data.restaurantName}`}
                className="w-64 h-64 mx-auto"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="text-sm text-neutral-700 font-semibold mb-1">
              للتواصل: <span className="font-mono-nums">{data.phone}</span>
            </div>
            <div className="text-xs text-neutral-500 break-all" dir="ltr">
              {data.menuUrl}
            </div>
          </div>
        )}

        {data.kind === 'order' && (
          <div>
            <div className="flex items-start justify-between border-b-2 border-[#0F2A1D] pb-4 mb-5">
              <div>
                <h1 className="text-2xl font-extrabold text-[#0F2A1D]">
                  {data.restaurantName}
                </h1>
                <p className="text-sm text-neutral-600 mt-1">
                  {data.isCustomerCopy ? 'فاتورة طلب الزبون' : 'فاتورة طلب مطعم'} · Yemen Menu
                </p>
              </div>
              <div className="text-left text-xs text-neutral-600">
                <div className="font-bold text-[#0F2A1D] font-mono-nums">
                  #{data.order.id.slice(-8).toUpperCase()}
                </div>
                <div>{data.order.time}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm bg-[#F6F7F9] p-4 rounded-xl mb-5">
              <div>
                <span className="text-neutral-500">رقم الطاولة: </span>
                <strong className="text-[#0F2A1D]">{data.order.table}</strong>
              </div>
              <div>
                <span className="text-neutral-500">اسم الزبون: </span>
                <strong className="text-[#0F2A1D]">{data.order.name}</strong>
              </div>
              <div>
                <span className="text-neutral-500">الجوال: </span>
                <strong className="font-mono-nums text-[#0F2A1D]">
                  {data.order.phone}
                </strong>
              </div>
              <div>
                <span className="text-neutral-500">طريقة الدفع: </span>
                <strong className="text-[#0F2A1D]">
                  {data.order.pay}
                  {data.order.walletName ? ` (${data.order.walletName})` : ''}
                </strong>
              </div>
            </div>

            <table className="w-full text-sm border-collapse mb-5">
              <thead>
                <tr className="border-b border-neutral-300 text-neutral-600">
                  <th className="py-2.5 text-right font-bold">الصنف</th>
                  <th className="py-2.5 text-center font-bold">الكمية</th>
                  <th className="py-2.5 text-center font-bold">السعر</th>
                  <th className="py-2.5 text-left font-bold">المجموع</th>
                </tr>
              </thead>
              <tbody>
                {data.order.items.map((item, idx) => (
                  <tr key={`${item.id}-${idx}`} className="border-b border-neutral-100">
                    <td className="py-2.5 font-semibold">{item.name}</td>
                    <td className="py-2.5 text-center font-mono-nums">{item.qty}</td>
                    <td className="py-2.5 text-center font-mono-nums">
                      {formatPrice(item.price)}
                    </td>
                    <td className="py-2.5 text-left font-bold font-mono-nums">
                      {formatPrice(item.price * item.qty)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex items-center justify-between border-t-2 border-[#0F2A1D] pt-4 text-lg font-extrabold">
              <span>الإجمالي النهائي</span>
              <span className="font-mono-nums text-[#0F2A1D]">
                {formatPrice(data.order.total)}
              </span>
            </div>

            {data.order.receiptUrl && (
              <div className="mt-5 pt-4 border-t border-neutral-200">
                <p className="text-xs font-bold text-neutral-600 mb-2">
                  سند التحويل المرفق:
                </p>
                <img
                  src={data.order.receiptUrl}
                  alt="سند التحويل"
                  className="max-h-56 rounded-lg border border-neutral-200"
                  referrerPolicy="no-referrer"
                />
              </div>
            )}
          </div>
        )}

        {data.kind === 'daily_report' && (
          <div>
            <div className="flex items-start justify-between border-b-2 border-[#0F2A1D] pb-4 mb-5">
              <div>
                <h1 className="text-2xl font-extrabold text-[#0F2A1D]">
                  كشف مبيعات اليوم — {data.restaurantName}
                </h1>
                <p className="text-sm text-neutral-600 mt-1">
                  التاريخ: {data.dateLabel} · Yemen Menu
                </p>
              </div>
              <div className="text-left text-sm font-bold text-[#0F2A1D]">
                عدد الطلبات: <span className="font-mono-nums">{data.orders.length}</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-6 text-center">
              <div className="p-4 rounded-xl bg-[#F6F7F9] border border-neutral-200">
                <div className="text-xs text-neutral-600 mb-1">إجمالي اليوم</div>
                <div className="text-lg font-extrabold font-mono-nums text-[#0F2A1D]">
                  {formatPrice(data.totalAmount)}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#F6F7F9] border border-neutral-200">
                <div className="text-xs text-neutral-600 mb-1">كاش اليوم</div>
                <div className="text-lg font-extrabold font-mono-nums text-[#0F2A1D]">
                  {formatPrice(data.cashAmount)}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#F6F7F9] border border-neutral-200">
                <div className="text-xs text-neutral-600 mb-1">محافظ اليوم</div>
                <div className="text-lg font-extrabold font-mono-nums text-[#0F2A1D]">
                  {formatPrice(data.walletAmount)}
                </div>
              </div>
            </div>

            {data.orders.length === 0 ? (
              <p className="text-center text-neutral-500 py-8">
                لا توجد طلبات مسجلة لهذا اليوم.
              </p>
            ) : (
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-neutral-300 text-neutral-600">
                    <th className="py-2 text-right font-bold">الطاولة</th>
                    <th className="py-2 text-right font-bold">الزبون</th>
                    <th className="py-2 text-center font-bold">الدفع</th>
                    <th className="py-2 text-center font-bold">الحالة</th>
                    <th className="py-2 text-left font-bold">الإجمالي</th>
                  </tr>
                </thead>
                <tbody>
                  {data.orders.map((ord) => (
                    <tr key={ord.id} className="border-b border-neutral-100">
                      <td className="py-2 font-semibold">{ord.table}</td>
                      <td className="py-2">{ord.name}</td>
                      <td className="py-2 text-center">
                        {ord.pay}
                        {ord.walletName ? ` (${ord.walletName})` : ''}
                      </td>
                      <td className="py-2 text-center">{ord.status}</td>
                      <td className="py-2 text-left font-bold font-mono-nums">
                        {formatPrice(ord.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {data.kind === 'invoice' && (
          <div>
            <div className="flex items-start justify-between border-b-2 border-[#0F2A1D] pb-4 mb-5">
              <div>
                <h1 className="text-2xl font-extrabold text-[#0F2A1D]">
                  {data.restaurantName}
                </h1>
                <p className="text-sm text-neutral-600 mt-1">
                  مستند فاتورة محفوظة · Yemen Menu
                </p>
              </div>
              <div className="text-left text-xs text-neutral-600">
                <div>{data.invoice.time}</div>
              </div>
            </div>

            <div className="space-y-3 bg-[#F6F7F9] p-5 rounded-xl mb-5">
              <div className="flex justify-between items-center">
                <span className="text-sm text-neutral-600">اسم الفاتورة:</span>
                <strong className="text-base text-[#0F2A1D]">{data.invoice.title}</strong>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-neutral-600">المبلغ:</span>
                <strong className="text-lg font-extrabold font-mono-nums text-[#0F2A1D]">
                  {formatPrice(data.invoice.amount)}
                </strong>
              </div>
              {data.invoice.note && (
                <div className="pt-2 border-t border-neutral-200">
                  <span className="text-sm text-neutral-600 block mb-1">ملاحظات:</span>
                  <p className="text-sm text-[#0F2A1D]">{data.invoice.note}</p>
                </div>
              )}
            </div>

            {data.invoice.imageUrl && (
              <div>
                <p className="text-xs font-bold text-neutral-600 mb-2">صورة الفاتورة:</p>
                <img
                  src={data.invoice.imageUrl}
                  alt={data.invoice.title}
                  className="w-full max-h-[520px] object-contain rounded-xl border border-neutral-200"
                  referrerPolicy="no-referrer"
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
