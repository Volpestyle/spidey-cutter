import { create } from "zustand";

export type ToastType = "success" | "error" | "info";

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastStore {
  toasts: Toast[];
  addToast: (message: string, type?: ToastType) => void;
  removeToast: (id: string) => void;
}

let _nextId = 0;

export const useToastStore = create<ToastStore>((set, get) => ({
  toasts: [],

  addToast(message, type = "info") {
    const id = String(++_nextId);
    const toast: Toast = { id, message, type };
    const current = get().toasts;
    // Keep max 5 visible — drop oldest if needed
    const trimmed = current.length >= 5 ? current.slice(1) : current;
    set({ toasts: [...trimmed, toast] });
  },

  removeToast(id) {
    set({ toasts: get().toasts.filter((t) => t.id !== id) });
  },
}));
