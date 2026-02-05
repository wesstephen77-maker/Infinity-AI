"use client";
import React from "react";

type Toast = { id: number; text: string };
const Ctx = React.createContext<(msg: string) => void>(() => {});

export function useToast() {
  return React.useContext(Ctx);
}

export default function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<Toast[]>([]);
  const push = (text: string) => {
    const id = Date.now() + Math.floor(Math.random()*1000);
    setToasts((t) => [...t, { id, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  };
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="rounded-lg border border-neutral-200 bg-white/95 px-4 py-2 shadow-md backdrop-blur"
          >
            {t.text}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
