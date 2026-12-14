import React, { useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { StudentRecord } from '../types';
import { formatElapsedDuration } from '../utils/formatting';

interface QueueCardTier {
  stacked: boolean;
  allowWrap: boolean;
  cardPadClass: string;
  badgeClass: string;
  nextNameClass: string;
  otherNameClass: string;
  timeClass: string;
  sendBtnClass: string;
  removeBtnClass: string;
  removeIconClass: string;
}

const COMPACT_QUEUE_TIERS: QueueCardTier[] = [
  {
    stacked: false,
    allowWrap: false,
    cardPadClass: 'px-3.5 py-2.5 sm:py-3',
    badgeClass: 'px-2.5 py-1 text-xs sm:text-sm',
    nextNameClass: 'text-xl sm:text-2xl leading-tight',
    otherNameClass: 'text-lg sm:text-xl leading-tight',
    timeClass: 'text-xs sm:text-sm mr-0.5',
    sendBtnClass: 'px-3 py-1.5 text-xs sm:text-sm',
    removeBtnClass: 'p-1.5',
    removeIconClass: 'w-4 h-4',
  },
  {
    stacked: false,
    allowWrap: false,
    cardPadClass: 'px-3.5 py-2.5',
    badgeClass: 'px-2.5 py-1 text-xs sm:text-sm',
    nextNameClass: 'text-lg sm:text-xl leading-tight',
    otherNameClass: 'text-base sm:text-lg leading-tight',
    timeClass: 'text-xs sm:text-sm mr-0.5',
    sendBtnClass: 'px-3 py-1.5 text-xs sm:text-sm',
    removeBtnClass: 'p-1.5',
    removeIconClass: 'w-4 h-4',
  },
  {
    stacked: false,
    allowWrap: false,
    cardPadClass: 'px-3 py-2',
    badgeClass: 'px-2 py-0.5 text-xs',
    nextNameClass: 'text-base sm:text-lg leading-tight',
    otherNameClass: 'text-sm sm:text-base leading-tight',
    timeClass: 'text-xs',
    sendBtnClass: 'px-2.5 py-1 text-xs',
    removeBtnClass: 'p-1.5',
    removeIconClass: 'w-4 h-4',
  },
  {
    stacked: true,
    allowWrap: false,
    cardPadClass: 'px-3.5 py-2.5',
    badgeClass: 'px-2.5 py-1 text-xs sm:text-sm',
    nextNameClass: 'text-xl sm:text-2xl leading-tight',
    otherNameClass: 'text-lg sm:text-xl leading-tight',
    timeClass: 'text-xs sm:text-sm',
    sendBtnClass: 'px-3 py-1.5 text-xs sm:text-sm',
    removeBtnClass: 'p-1.5',
    removeIconClass: 'w-4 h-4',
  },
  {
    stacked: true,
    allowWrap: false,
    cardPadClass: 'px-3.5 py-2',
    badgeClass: 'px-2 py-0.5 text-xs sm:text-sm',
    nextNameClass: 'text-lg sm:text-xl leading-tight',
    otherNameClass: 'text-base sm:text-lg leading-tight',
    timeClass: 'text-xs sm:text-sm',
    sendBtnClass: 'px-3 py-1 text-xs sm:text-sm',
    removeBtnClass: 'p-1.5',
    removeIconClass: 'w-4 h-4',
  },
  {
    stacked: true,
    allowWrap: true,
    cardPadClass: 'px-3.5 py-2',
    badgeClass: 'px-2 py-0.5 text-xs',
    nextNameClass: 'text-base sm:text-lg leading-snug',
    otherNameClass: 'text-sm sm:text-base leading-snug',
    timeClass: 'text-xs sm:text-sm',
    sendBtnClass: 'px-3 py-1 text-xs sm:text-sm',
    removeBtnClass: 'p-1.5',
    removeIconClass: 'w-4 h-4',
  },
];

const LARGE_QUEUE_TIERS: QueueCardTier[] = [
  {
    stacked: false,
    allowWrap: false,
    cardPadClass: 'px-5 py-3.5',
    badgeClass: 'px-3.5 py-1.5 text-lg sm:text-xl',
    nextNameClass: 'text-2xl sm:text-4xl leading-tight',
    otherNameClass: 'text-xl sm:text-3xl leading-tight',
    timeClass: 'text-sm sm:text-base',
    sendBtnClass: 'px-4 py-2 text-sm sm:text-base',
    removeBtnClass: 'p-2',
    removeIconClass: 'w-5 h-5',
  },
  {
    stacked: false,
    allowWrap: false,
    cardPadClass: 'px-5 py-3',
    badgeClass: 'px-3 py-1 text-base sm:text-lg',
    nextNameClass: 'text-xl sm:text-3xl leading-tight',
    otherNameClass: 'text-lg sm:text-2xl leading-tight',
    timeClass: 'text-sm sm:text-base',
    sendBtnClass: 'px-4 py-2 text-sm sm:text-base',
    removeBtnClass: 'p-2',
    removeIconClass: 'w-5 h-5',
  },
  {
    stacked: false,
    allowWrap: false,
    cardPadClass: 'px-4 py-2.5',
    badgeClass: 'px-2.5 py-1 text-sm sm:text-base',
    nextNameClass: 'text-lg sm:text-2xl leading-tight',
    otherNameClass: 'text-base sm:text-xl leading-tight',
    timeClass: 'text-xs sm:text-sm',
    sendBtnClass: 'px-3.5 py-1.5 text-sm',
    removeBtnClass: 'p-1.5',
    removeIconClass: 'w-4 h-4',
  },
  {
    stacked: true,
    allowWrap: false,
    cardPadClass: 'px-5 py-3',
    badgeClass: 'px-3 py-1 text-base sm:text-lg',
    nextNameClass: 'text-2xl sm:text-3xl leading-tight',
    otherNameClass: 'text-xl sm:text-2xl leading-tight',
    timeClass: 'text-sm sm:text-base',
    sendBtnClass: 'px-4 py-2 text-sm sm:text-base',
    removeBtnClass: 'p-2',
    removeIconClass: 'w-5 h-5',
  },
  {
    stacked: true,
    allowWrap: true,
    cardPadClass: 'px-4 py-2.5',
    badgeClass: 'px-2.5 py-1 text-sm sm:text-base',
    nextNameClass: 'text-lg sm:text-xl leading-snug',
    otherNameClass: 'text-base sm:text-lg leading-snug',
    timeClass: 'text-sm sm:text-base',
    sendBtnClass: 'px-4 py-1.5 text-sm sm:text-base',
    removeBtnClass: 'p-1.5',
    removeIconClass: 'w-5 h-5',
  },
];

interface AutoFitQueuedStudentCardProps {
  student: StudentRecord;
  index: number;
  waitMs: number;
  remainingPasses: number;
  variant: 'compact' | 'large';
  onUsePass: (student: StudentRecord) => void;
  onToggleQueue: (student: StudentRecord) => void;
}

export const AutoFitQueuedStudentCard: React.FC<AutoFitQueuedStudentCardProps> = ({
  student,
  index,
  waitMs,
  remainingPasses,
  variant,
  onUsePass,
  onToggleQueue,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const nameRef = useRef<HTMLSpanElement | null>(null);
  const [cardWidth, setCardWidth] = useState(0);
  const [fitState, setFitState] = useState<{ key: string; tierIdx: number }>({
    key: '',
    tierIdx: 0,
  });

  const isNext = index === 0;
  const tiers = variant === 'large' ? LARGE_QUEUE_TIERS : COMPACT_QUEUE_TIERS;
  const formattedWait = formatElapsedDuration(waitMs);
  const fitKey = `${student.id}|${student.name}|${isNext ? 1 : 0}|${String(index + 1).length}|${variant}|${cardWidth}|${formattedWait.length}|${remainingPasses === 0 ? 1 : 0}`;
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

  const positionBadge = (
    <span
      className={`rounded-xl font-mono tabular-nums font-black shrink-0 ${tier.badgeClass} ${
        isNext
          ? 'bg-yellow-400 text-black'
          : 'bg-neutral-900 text-neutral-300 border border-neutral-700'
      }`}
    >
      {isNext ? '#1 NEXT' : `#${index + 1}`}
    </span>
  );

  const nameSpan = (
    <span
      ref={nameRef}
      className={`font-black min-w-0 flex-1 ${
        tier.allowWrap
          ? 'break-words [overflow-wrap:anywhere]'
          : 'whitespace-nowrap overflow-hidden'
      } ${isNext ? `text-white ${tier.nextNameClass}` : `text-neutral-100 ${tier.otherNameClass}`}`}
    >
      {student.name}
    </span>
  );

  const waitLabel = (
    <span className={`font-mono tabular-nums font-bold text-neutral-400 shrink-0 ${tier.timeClass}`}>
      {formattedWait}
    </span>
  );

  const actionsGroup = (
    <div className="flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        disabled={remainingPasses === 0}
        onClick={() => onUsePass(student)}
        className={`font-black rounded-xl transition-all whitespace-nowrap ${tier.sendBtnClass} ${
          remainingPasses === 0
            ? 'bg-neutral-900 text-neutral-500 cursor-not-allowed'
            : 'bg-yellow-400 hover:bg-yellow-300 text-black shadow-md cursor-pointer'
        }`}
      >
        {remainingPasses === 0 ? '0 Left' : 'Send Out'}
      </button>
      <button
        type="button"
        onClick={() => onToggleQueue(student)}
        title="Remove from line"
        className={`bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-rose-400 rounded-xl border border-neutral-800 transition-colors cursor-pointer ${tier.removeBtnClass}`}
      >
        <X className={tier.removeIconClass} />
      </button>
    </div>
  );

  return (
    <div
      ref={cardRef}
      className={`bg-black border-2 rounded-2xl ${tier.cardPadClass} ${
        isNext ? 'border-yellow-400 shadow-lg shadow-yellow-400/15' : 'border-neutral-800'
      }`}
    >
      {tier.stacked ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {positionBadge}
            {nameSpan}
          </div>
          <div className="flex items-center justify-between gap-2">
            {waitLabel}
            {actionsGroup}
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <div className={`flex items-center min-w-0 flex-1 ${variant === 'large' ? 'gap-3.5' : 'gap-2.5'}`}>
            {positionBadge}
            {nameSpan}
          </div>
          <div className={`flex items-center shrink-0 ${variant === 'large' ? 'gap-2.5' : 'gap-1.5'}`}>
            {waitLabel}
            {actionsGroup}
          </div>
        </div>
      )}
    </div>
  );
};
