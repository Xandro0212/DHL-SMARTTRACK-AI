/** Kelas bersama untuk field form agar konsisten di seluruh aplikasi. */
export const labelClass = "mb-1.5 block text-sm font-semibold text-ink";

export const inputClass =
  "h-11 w-full rounded-xl border border-line bg-white px-3.5 text-sm text-ink shadow-soft outline-none transition placeholder:text-neutral-400 focus:border-brand-red focus:ring-4 focus:ring-brand-red/10 disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:text-neutral-500 aria-[invalid=true]:border-brand-red aria-[invalid=true]:ring-brand-red/10";

export const textareaClass =
  "w-full resize-y rounded-xl border border-line bg-white px-3.5 py-3 text-sm leading-relaxed text-ink shadow-soft outline-none transition placeholder:text-neutral-400 focus:border-brand-red focus:ring-4 focus:ring-brand-red/10 disabled:cursor-not-allowed disabled:bg-neutral-50 aria-[invalid=true]:border-brand-red";

export const selectClass = `${inputClass} cursor-pointer pr-9`;

export const fieldErrorClass = "mt-1.5 text-xs font-medium text-brand-red";

export const cardClass = "rounded-2xl border border-line/80 bg-white shadow-card";
