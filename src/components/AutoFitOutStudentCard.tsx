import React, { useLayoutEffect, useRef, useState } from 'react';
import { StudentRecord } from '../types';
import { formatElapsedDuration } from '../utils/formatting';

interface OutCardTier {
  stacked: boolean;
  allowWrap: boolean;
  cardPadClass: string;
  nameClass: string;
  timerClass: string;
  btnClass: string;
}

const COMPACT_OUT_TIERS: OutCardTier[] = [
  {
    stacked: false,
    allowWrap: false,
    cardPadClass: 'px-4 py-3',
    nameClass: 'text-xl sm:text-2xl xl:text-3xl leading-tight',
    timerClass: 'px-3 py-1 rounded-xl text-xl sm:text-2xl',
    btnClass: 'px-3.5 py-2 rounded-xl text-xs sm:text-sm',
  },
  {
    stacked: false,
    allowWrap: false,
    cardPadClass: 'px-3.5 py-2.5',
    nameClass: 'text-lg sm:text-xl leading-tight',
    timerClass: 'px-2.5 py-1 rounded-xl text-lg sm:text-xl',
    btnClass: 'px-3 py-1.5 rounded-xl text-xs sm:text-sm',
  },
  {
    stacked: false,
    allowWrap: false,
    cardPadClass: 'px-3.5 py-2.5',
    nameClass: 'text-base sm:text-lg leading-tight',
    timerClass: 'px-2.5 py-0.5 rounded-xl text-base sm:text-lg',
    btnClass: 'px-3 py-1.5 rounded-xl text-xs',
  },
  {
    stacked: true,
    allowWrap: false,
    cardPadClass: 'px-4 py-2.5',
    nameClass: 'text-xl sm:text-2xl xl:text-[28px] leading-tight',
    timerClass: 'px-3 py-1 rounded-xl text-lg sm:text-xl',
    btnClass: 'px-3.5 py-1.5 rounded-xl text-xs sm:text-sm',
  },
  {
    stacked: true,
    allowWrap: false,
    cardPadClass: 'px-3.5 py-2.5',
    nameClass: 'text-lg sm:text-xl leading-tight',
    timerClass: 'px-2.5 py-0.5 rounded-xl text-base sm:text-lg',
    btnClass: 'px-3 py-1.5 rounded-xl text-xs sm:text-sm',
  },
  {
    stacked: true,
    allowWrap: true,
    cardPadClass: 'px-3.5 py-2.5',
    nameClass: 'text-base sm:text-lg leading-snug',
    timerClass: 'px-2.5 py-0.5 rounded-xl text-base sm:text-lg',
    btnClass: 'px-3 py-1.5 rounded-xl text-xs sm:text-sm',
  },
];

const LARGE_OUT_TIERS: OutCardTier[] = [
  {
    stacked: false,
    allowWrap: false,
    cardPadClass: 'px-5 py-4',
    nameClass: 'text-3xl sm:text-4xl lg:text-5xl leading-tight',
    timerClass: 'px-4 py-1.5 rounded-2xl text-3xl sm:text-4xl',
    btnClass: 'px-5 py-3 rounded-2xl text-base sm:text-lg',
  },
  {
    stacked: false,
    allowWrap: false,
    cardPadClass: 'px-5 py-3.5',
    nameClass: 'text-2xl sm:text-3xl lg:text-4xl leading-tight',
    timerClass: 'px-3.5 py-1.5 rounded-2xl text-2xl sm:text-3xl',
    btnClass: 'px-4 py-2.5 rounded-2xl text-base',
  },
  {
    stacked: false,
    allowWrap: false,
    cardPadClass: 'px-4 py-3',
    nameClass: 'text-xl sm:text-2xl lg:text-3xl leading-tight',
    timerClass: 'px-3 py-1 rounded-xl text-xl sm:text-2xl',
    btnClass: 'px-4 py-2 rounded-xl text-sm sm:text-base',
  },
  {
    stacked: true,
    allowWrap: false,
    cardPadClass: 'px-5 py-3.5',
    nameClass: 'text-2xl sm:text-3xl lg:text-4xl leading-tight',
    timerClass: 'px-3.5 py-1 rounded-2xl text-2xl sm:text-3xl',
    btnClass: 'px-4 py-2 rounded-xl text-sm sm:text-base',
  },
  {
    stacked: true,
    allowWrap: true,
    cardPadClass: 'px-4 py-3',
    nameClass: 'text-xl sm:text-2xl leading-snug',
    timerClass: 'px-3 py-1 rounded-xl text-xl sm:text-2xl',
    btnClass: 'px-4 py-2 rounded-xl text-sm sm:text-base',
  },
];

interface AutoFitOutStudentCardProps {
  student: StudentRecord;
  elapsedMs: number;
  isOverFiveMin: boolean;
  variant: 'compact' | 'large';
  onMarkReturned: (student: StudentRecord) => void;
}

export const AutoFitOutStudentCard: React.FC<AutoFitOutStudentCardProps> = ({
  student,
  elapsedMs,
  isOverFiveMin,
  variant,
  onMarkReturned,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const nameRef = useRef<HTMLSpanElement | null>(null);
  const [cardWidth, setCardWidth] = useState(0);
  const [fitState, setFitState] = useState<{ key: string; tierIdx: number }>({
    key: '',
    tierIdx: 0,
  });

  const tiers = variant === 'large' ? LARGE_OUT_TIERS : COMPACT_OUT_TIERS;
  const formattedDuration = formatElapsedDuration(elapsedMs);
  const fitKey = `${student.id}|${student.name}|${variant}|${cardWidth}|${formattedDuration.length}`;
  const effectiveTierIdx =
    fitState.key === fitKey ? Math.min(fitState.tierIdx, tiers.length - 1) : 0;
  const tier = tiers[effectiveTierIdx] ?? tiers[tiers.length - 1];

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const measure = () => {
      const nextW = Math.floor(el.clientWidth);
      setCardWidth((prev) => (prev === nextW ? prev : nextW));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const nameEl = nameRef.current;
    if (!nameEl || cardWidth <= 0) return;

    const maxIdx = tiers.length - 1;
    const overflows =
      !tier.allowWrap && nameEl.clientWidth > 0 && nameEl.scrollWidth > nameEl.clientWidth + 1;

    if (fitState.key !== fitKey) {
      setFitState({ key: fitKey, tierIdx: overflows && maxIdx > 0 ? 1 : 0 });
      return;
    }

    if (overflows && effectiveTierIdx < maxIdx) {
      setFitState({ key: fitKey, tierIdx: effectiveTierIdx + 1 });
    }
  }, [fitKey, fitState.key, effectiveTierIdx, tiers.length, tier.allowWrap, cardWidth]);

  const timerPill = (
    <span
      className={`font-mono tabular-nums font-black shrink-0 ${tier.timerClass} ${
        isOverFiveMin ? 'bg-rose-500/20 text-rose-300' : 'bg-yellow-400/15 text-yellow-300'
      }`}
    >
      {formattedDuration}
    </span>
  );

  const returnBtn = (
    <button
      type="button"
      onClick={() => onMarkReturned(student)}
      className={`bg-emerald-500 hover:bg-emerald-400 text-black font-black shadow-md transition-all whitespace-nowrap cursor-pointer shrink-0 ${tier.btnClass}`}
    >
      Returned
    </button>
  );

  return (
    <div
      ref={cardRef}
      className={`bg-black border-2 rounded-2xl ${tier.cardPadClass} ${
        isOverFiveMin ? 'border-rose-500' : 'border-yellow-400/70'
      }`}
    >
      {tier.stacked ? (
        <div className="flex flex-col gap-2">
          <span
            ref={nameRef}
            className={`block w-full font-black text-white ${
              tier.allowWrap
                ? 'break-words [overflow-wrap:anywhere]'
                : 'whitespace-nowrap overflow-hidden'
            } ${tier.nameClass}`}
          >
            {student.name}
          </span>
          <div className="flex items-center justify-between gap-2">
            {timerPill}
            {returnBtn}
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2.5">
          <span
            ref={nameRef}
            className={`font-black text-white min-w-0 flex-1 whitespace-nowrap overflow-hidden ${tier.nameClass}`}
          >
            {student.name}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {timerPill}
            {returnBtn}
          </div>
        </div>
      )}
    </div>
  );
};
