"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { usePathname } from "next/navigation";

interface SiteTextOverride {
  page: string;
  selector: string;
  value: string;
}

function getSelector(el: HTMLElement): string {
  const parts: string[] = [];
  let cur: HTMLElement | null = el;
  while (cur && cur !== document.body) {
    let seg = cur.tagName.toLowerCase();
    if (cur.id) {
      seg += `#${cur.id}`;
      parts.unshift(seg);
      break;
    }
    const parentEl: HTMLElement | null = cur.parentElement;
    if (parentEl) {
      const siblings = Array.from(parentEl.children).filter((c) => c.tagName === cur!.tagName);
      if (siblings.length > 1) {
        const idx = siblings.indexOf(cur) + 1;
        seg += `:nth-of-type(${idx})`;
      }
    }
    parts.unshift(seg);
    cur = parentEl;
  }
  return parts.join(" > ");
}

function isTextElement(el: HTMLElement): boolean {
  const tag = el.tagName.toLowerCase();
  const textTags = ["h1", "h2", "h3", "h4", "h5", "h6", "p", "span", "a", "li", "td", "th", "label", "button", "strong", "em", "b", "i", "small"];
  if (!textTags.includes(tag)) return false;
  if (el.closest("[data-no-edit]")) return false;
  if (el.querySelector("img, svg, video, canvas, iframe")) return false;
  const text = el.textContent?.trim();
  if (!text || text.length < 2) return false;
  return true;
}

export default function InlineEditor() {
  const [active, setActive] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showButton, setShowButton] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingEl, setEditingEl] = useState<HTMLElement | null>(null);
  const [overrides, setOverrides] = useState<Map<string, string>>(new Map());
  const hoveredRef = useRef<HTMLElement | null>(null);
  const originalTextRef = useRef<string>("");
  const pathname = usePathname();

  useEffect(() => {
    const token = localStorage.getItem("admin_token");
    setIsAdmin(!!token);
    setShowButton(!!token);
  }, []);

  const loadOverrides = useCallback(async () => {
    try {
      const res = await fetch(`/api/site-texts?page=${encodeURIComponent(pathname)}`);
      if (!res.ok) return;
      const data: SiteTextOverride[] = await res.json();
      const map = new Map<string, string>();
      data.forEach((t) => map.set(t.selector, t.value));
      setOverrides(map);
    } catch {}
  }, [pathname]);

  useEffect(() => {
    loadOverrides();
  }, [loadOverrides]);

  useEffect(() => {
    if (overrides.size === 0) return;
    overrides.forEach((value, selector) => {
      try {
        const el = document.querySelector(selector) as HTMLElement | null;
        if (el && el.textContent !== value) {
          el.textContent = value;
        }
      } catch {}
    });
  }, [overrides]);

  const saveText = useCallback(async (selector: string, value: string) => {
    const token = localStorage.getItem("admin_token");
    if (!token) return;
    setSaving(true);
    try {
      await fetch("/api/admin/site-texts", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ page: pathname, selector, value }),
      });
      setOverrides((prev) => new Map(prev).set(selector, value));
    } catch {} finally {
      setSaving(false);
    }
  }, [pathname]);

  useEffect(() => {
    if (!active) return;

    const handleMouseOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("[data-inline-editor]")) return;
      if (!isTextElement(target)) return;
      if (hoveredRef.current && hoveredRef.current !== target) {
        hoveredRef.current.style.outline = "";
        hoveredRef.current.style.outlineOffset = "";
        hoveredRef.current.style.cursor = "";
      }
      target.style.outline = "2px dashed #8B5E3C";
      target.style.outlineOffset = "2px";
      target.style.cursor = "text";
      hoveredRef.current = target;
    };

    const handleMouseOut = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target === editingEl) return;
      target.style.outline = "";
      target.style.outlineOffset = "";
      target.style.cursor = "";
      if (hoveredRef.current === target) hoveredRef.current = null;
    };

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("[data-inline-editor]")) return;
      if (!isTextElement(target)) return;
      e.preventDefault();
      e.stopPropagation();

      if (editingEl && editingEl !== target) {
        finishEditing(editingEl);
      }

      target.contentEditable = "true";
      target.style.outline = "2px solid #8B5E3C";
      target.style.outlineOffset = "2px";
      target.style.background = "rgba(139, 94, 60, 0.05)";
      originalTextRef.current = target.textContent || "";
      setEditingEl(target);
      target.focus();
    };

    const finishEditing = (el: HTMLElement) => {
      el.contentEditable = "false";
      el.style.outline = "";
      el.style.outlineOffset = "";
      el.style.background = "";
      el.style.cursor = "";
      const newText = el.textContent?.trim() || "";
      if (newText && newText !== originalTextRef.current) {
        const selector = getSelector(el);
        saveText(selector, newText);
      }
      setEditingEl(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && editingEl) {
        editingEl.textContent = originalTextRef.current;
        finishEditing(editingEl);
      }
      if (e.key === "Enter" && !e.shiftKey && editingEl) {
        e.preventDefault();
        finishEditing(editingEl);
      }
    };

    const handleBlur = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      if (target === editingEl) {
        setTimeout(() => finishEditing(target), 100);
      }
    };

    document.addEventListener("mouseover", handleMouseOver, true);
    document.addEventListener("mouseout", handleMouseOut, true);
    document.addEventListener("click", handleClick, true);
    document.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("focusout", handleBlur, true);

    return () => {
      document.removeEventListener("mouseover", handleMouseOver, true);
      document.removeEventListener("mouseout", handleMouseOut, true);
      document.removeEventListener("click", handleClick, true);
      document.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("focusout", handleBlur, true);
      if (hoveredRef.current) {
        hoveredRef.current.style.outline = "";
        hoveredRef.current.style.outlineOffset = "";
        hoveredRef.current.style.cursor = "";
      }
    };
  }, [active, editingEl, saveText]);

  if (!isAdmin || !showButton) return null;

  return (
    <div data-inline-editor data-no-edit className="fixed bottom-20 right-4 z-[9998] flex flex-col items-end gap-2">
      {saving && (
        <div className="bg-primary text-white text-xs px-3 py-1.5 rounded-full shadow-lg animate-pulse">
          Сохранение...
        </div>
      )}
      <button
        onClick={() => {
          if (active && editingEl) {
            editingEl.contentEditable = "false";
            editingEl.style.outline = "";
            editingEl.style.outlineOffset = "";
            editingEl.style.background = "";
            setEditingEl(null);
          }
          setActive(!active);
        }}
        className={`flex items-center gap-2 px-4 py-2.5 rounded-full shadow-lg text-sm font-medium transition-all ${
          active
            ? "bg-danger text-white hover:bg-danger/90"
            : "bg-primary text-white hover:bg-primary-dark"
        }`}
      >
        {active ? (
          <>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
            Выйти из редактирования
          </>
        ) : (
          <>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
            </svg>
            Редактировать
          </>
        )}
      </button>
    </div>
  );
}
