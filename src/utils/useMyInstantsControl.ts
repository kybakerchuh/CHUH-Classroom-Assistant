import { useCallback, useEffect, useState } from 'react';
import {
  notifyMyInstantsActivated,
  stopAllBoardSounds,
  subscribeIframeReset,
} from './audio';

/**
 * Coordinates MyInstants cross-origin embed iframes so that:
 * 1) Clicking any non-iframe sound or Stop All unmounts/remounts active iframes.
 * 2) Clicking a second MyInstants iframe blurs the window, immediately stops any
 *    playing WebAudio/Audio elements + resets all OTHER MyInstants iframes,
 *    and returns focus to the parent window so subsequent iframe clicks also trigger.
 */
export function useMyInstantsControl(
  soundIds: string[],
  onActivateIframe?: (buttonId: string) => void,
) {
  const [iframeEpochs, setIframeEpochs] = useState<Record<string, number>>({});

  const bumpOtherIframes = useCallback(
    (exceptButtonId?: string) => {
      setIframeEpochs((prev) => {
        const next: Record<string, number> = { ...prev };
        soundIds.forEach((id) => {
          if (id !== exceptButtonId) {
            next[id] = (prev[id] || 0) + 1;
          }
        });
        return next;
      });
    },
    [soundIds],
  );

  useEffect(() => {
    return subscribeIframeReset((exceptButtonId) => {
      bumpOtherIframes(exceptButtonId);
    });
  }, [bumpOtherIframes]);

  useEffect(() => {
    let refocusTimer: number | null = null;

    const handleWindowBlur = () => {
      window.setTimeout(() => {
        const activeEl = document.activeElement;
        if (activeEl instanceof HTMLIFrameElement) {
          const clickedId = activeEl.dataset.myinstantsId;
          if (clickedId) {
            stopAllBoardSounds({ exceptIframeId: clickedId });
            notifyMyInstantsActivated(clickedId);
            onActivateIframe?.(clickedId);

            if (refocusTimer !== null) {
              window.clearTimeout(refocusTimer);
            }
            refocusTimer = window.setTimeout(() => {
              try {
                if (document.activeElement instanceof HTMLIFrameElement) {
                  window.focus();
                }
              } catch {
                // Ignore focus restrictions
              }
            }, 90);
          }
        }
      }, 0);
    };

    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('blur', handleWindowBlur);
      if (refocusTimer !== null) {
        window.clearTimeout(refocusTimer);
      }
    };
  }, [onActivateIframe]);

  const reclaimFocusForNextClick = useCallback(() => {
    try {
      if (document.activeElement instanceof HTMLIFrameElement) {
        window.focus();
      }
    } catch {
      // Ignore focus restrictions
    }
  }, []);

  return {
    iframeEpochs,
    reclaimFocusForNextClick,
  };
}
