"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Menggulir container ke bagian paling bawah setiap kali `trigger` berubah.
 * Dipakai pada panel pesan chatbot agar pesan terbaru selalu terlihat tanpa
 * menggeser posisi scroll halaman di luar container.
 */
export function useAutoScroll<T extends HTMLElement>(trigger: unknown): RefObject<T | null> {
  const containerRef = useRef<T>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
  }, [trigger]);

  return containerRef;
}
