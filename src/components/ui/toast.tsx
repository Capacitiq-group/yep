"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils/cn";
import { X } from "lucide-react";

/**
 * Toast notifications — consistent feedback for async outcomes that are
 * not tied to a form (form saves keep their inline alerts). Success and
 * info toasts are announced politely; errors assertively. Auto-dismiss
 * pauses while the user hovers or focuses, and reduced-motion users get
 * instant state changes thanks to the global motion tokens.
 */

export type ToastVariant = "success" | "error" | "info";

export interface ToastOptions {
  title: string;
  message?: string;
  variant?: ToastVariant;
  /** Milliseconds before auto-dismiss. Default 5000 (errors 6500). */
  duration?: number;
}

interface ToastItem extends Required<Omit<ToastOptions, "duration">> {
  id: number;
  duration: number;
}

interface ToastContextValue {
  notify: (options: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const MAX_VISIBLE = 3;
const DEFAULT_DURATION = 5000;
const ERROR_DURATION = 6500;

const variantStyles: Record<ToastVariant, string> = {
  success: "border-positive bg-positive-soft text-ink",
  error: "border-danger bg-danger-soft text-ink",
  info: "border-border-strong bg-surface-elevated text-ink",
};

const titleStyles: Record<ToastVariant, string> = {
  success: "text-positive",
  error: "text-danger",
  info: "text-ink",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback(
    (options: ToastOptions) => {
      const id = nextId.current++;
      const item: ToastItem = {
        id,
        title: options.title,
        message: options.message ?? "",
        variant: options.variant ?? "info",
        duration: options.duration ?? (options.variant === "error" ? ERROR_DURATION : DEFAULT_DURATION),
      };
      // Keep the newest toast visible; drop the oldest beyond the cap.
      setToasts((current) => [...current, item].slice(-MAX_VISIBLE));
    },
    []
  );

  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used inside ToastProvider");
  }
  return context;
}

function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}) {
  return (
    <div
      aria-label="Notifications"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4"
    >
      <ul aria-live="polite" className="pointer-events-none flex w-full max-w-md flex-col gap-2">
        {toasts.map((toast) => (
          <li key={toast.id} className="pointer-events-auto">
            <ToastCard toast={toast} onDismiss={onDismiss} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function ToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss: (id: number) => void;
}) {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => onDismiss(toast.id), toast.duration);
    return () => window.clearTimeout(timer);
  }, [paused, toast.id, toast.duration, onDismiss]);

  return (
    <div
      role={toast.variant === "error" ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      tabIndex={-1}
      className={cn(
        "pointer-events-auto flex w-full items-start gap-3 rounded-lg border px-4 py-3 shadow-dialog",
        "motion-safe:transition-[opacity,transform] duration-(--duration-fast) ease-out-soft",
        variantStyles[toast.variant]
      )}
    >
      <div className="min-w-0 flex-1">
        <p className={cn("text-sm font-bold", titleStyles[toast.variant])}>
          {toast.title}
        </p>
        {toast.message ? (
          <p className="mt-0.5 text-sm leading-relaxed text-ink-secondary">
            {toast.message}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="-m-1 shrink-0 rounded-md p-1 text-ink-secondary transition-colors duration-(--duration-fast) hover:bg-surface-muted hover:text-ink"
      >
        <X size={16} strokeWidth={2.5} aria-hidden="true" />
      </button>
    </div>
  );
}
