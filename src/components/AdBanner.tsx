import React from 'react';

export const AdBanner: React.FC = () => {
  return (
    <aside
      aria-label="Advertisement"
      className="shrink-0 w-full bg-slate-900 border-t border-slate-800 px-3 py-1.5 flex items-center justify-center"
    >
      <div
        id="sky-jump-ad-slot"
        data-ad-slot="bottom-banner"
        className="w-full max-w-[728px] h-[50px] sm:h-[58px] rounded-xl bg-slate-800/90 border border-slate-700/80 flex items-center justify-between px-4 gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-[11px] font-semibold text-slate-400 tracking-wide shrink-0">
            Ad
          </span>
          <span className="h-4 w-px bg-slate-700 shrink-0" aria-hidden="true" />
          <p className="text-xs sm:text-sm font-medium text-slate-200 truncate">
            Sponsored Banner Space — 320×50 Mobile / 728×90 Desktop
          </p>
        </div>
        <span className="text-[11px] font-semibold text-sky-300 whitespace-nowrap shrink-0">
          Ad Slot Ready
        </span>
      </div>
    </aside>
  );
};
