import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, MessageCircle, X } from 'lucide-react';
import { OWNER_WHATSAPP_URL } from '../types';

type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

interface ToastContextValue {
  showToast: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, kind: ToastKind = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismiss = (id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        className="no-print fixed top-5 left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-2 w-[92vw] max-w-md pointer-events-none"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3.5 rounded-[18px] border shadow-lg transition-all duration-200 ${
              t.kind === 'error'
                ? 'bg-[#FFF5F5] border-red-300 text-red-900'
                : t.kind === 'info'
                ? 'bg-white border-[#C9A227] text-[#0F2A1D]'
                : 'bg-[#0F2A1D] border-[#C9A227] text-white'
            }`}
          >
            <div className="flex items-center gap-2.5 text-sm font-semibold">
              {t.kind === 'error' ? (
                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
              ) : t.kind === 'info' ? (
                <Info className="w-5 h-5 text-[#C9A227] shrink-0" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-[#C9A227] shrink-0" />
              )}
              <span>{t.message}</span>
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="p-1 rounded-lg opacity-75 hover:opacity-100 cursor-pointer"
              aria-label="إغلاق التنبيه"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}

export const WhatsAppFloat: React.FC = () => {
  return (
    <a
      href={OWNER_WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      title="تواصل عبر واتساب للاشتراك"
      aria-label="تواصل عبر واتساب للاشتراك"
      className="no-print fixed bottom-0 left-4 mb-[70px] z-40 w-[42px] h-[42px] rounded-full bg-[#0F2A1D] text-[#C9A227] border border-[#C9A227]/80 shadow-md opacity-80 hover:opacity-100 transition-all duration-150 flex items-center justify-center"
    >
      <MessageCircle className="w-5 h-5" />
    </a>
  );
};

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  message,
  confirmLabel = 'تأكيد الحذف',
  cancelLabel = 'إلغاء',
  onConfirm,
  onCancel,
  loading = false,
}) => {
  if (!open) return null;

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-[18px] border border-neutral-200 max-w-md w-full p-5 shadow-xl">
        <h3 className="text-lg font-bold text-[#0F2A1D] mb-2">{title}</h3>
        <p className="text-sm text-neutral-600 leading-relaxed mb-6">{message}</p>
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="px-5 py-2.5 rounded-xl border border-neutral-300 text-sm font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer min-h-[44px]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="px-5 py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-60 cursor-pointer min-h-[44px]"
          >
            {loading ? 'جاري التنفيذ...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center p-6">
          <div className="bg-white border border-neutral-200 rounded-[18px] p-8 max-w-lg w-full text-center shadow-sm">
            <AlertTriangle className="w-10 h-10 text-red-600 mx-auto mb-3" />
            <h2 className="text-xl font-bold text-[#0F2A1D] mb-2">
              حدث خطأ غير متوقع
            </h2>
            <p className="text-sm text-neutral-600 mb-6">
              يرجى إعادة تحميل الصفحة أو التحقق من الاتصال بالإنترنت.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-3 rounded-xl bg-[#0F2A1D] text-white font-semibold hover:bg-[#183f2c] cursor-pointer"
            >
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
