"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

type Scheme = "light" | "dark";

function getSystemScheme(): Scheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getEffectiveScheme(): Scheme {
  if (typeof window === "undefined") return "light";
  try {
    const stored = localStorage.getItem("color-scheme");
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // ignore storage errors
  }
  return getSystemScheme();
}

export function ThemeToggle() {
  const [scheme, setScheme] = useState<Scheme>("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setScheme(getEffectiveScheme());

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onMediaChange = () => setScheme(getEffectiveScheme());
    const onStorage = (e: StorageEvent) => {
      if (e.key === "color-scheme") {
        const meta = document.querySelector('meta[name="color-scheme"]');
        if (meta) {
          meta.setAttribute("content", e.newValue ?? "light dark");
        }
        setScheme(getEffectiveScheme());
      }
    };

    mq.addEventListener("change", onMediaChange);
    window.addEventListener("storage", onStorage);
    return () => {
      mq.removeEventListener("change", onMediaChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const toggleTheme = () => {
    const current = getEffectiveScheme();
    const target: Scheme = current === "dark" ? "light" : "dark";
    const system = getSystemScheme();

    const meta = document.querySelector('meta[name="color-scheme"]');
    try {
      if (target !== system) {
        localStorage.setItem("color-scheme", target);
        meta?.setAttribute("content", target);
      } else {
        localStorage.removeItem("color-scheme");
        meta?.setAttribute("content", "light dark");
      }
    } catch {
      meta?.setAttribute("content", target);
    }

    setScheme(target);
  };

  const isDark = mounted && scheme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E4E7EC] bg-white text-[#475569] hover:text-[#0F172A] transition-colors"
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}
