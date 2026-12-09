import { ProjectorMode } from '../types';

export const REMOTE_CHANNEL_NAME = 'chuh_tiger_remote_channel_v1';
const STORAGE_BRIDGE_KEY = 'chuh_tiger_remote_bridge_msg';

export interface MainTimerSnapshot {
  showTimerBanner: boolean;
  timerTotalSec: number;
  timerRemainingSec: number;
  isTimerRunning: boolean;
}

export interface MainSpotlightSnapshot {
  isSpinning: boolean;
  winnerName: string | null;
  winnerGroupName: string | null;
}

export interface MainDisplayState {
  activeSectionId: string;
  projectorOpen: boolean;
  projectorMode: ProjectorMode;
  timer: MainTimerSnapshot;
  spotlight: MainSpotlightSnapshot;
  sentAtMs: number;
}

export type RemoteMessage =
  | { type: 'REMOTE_PING' }
  | { type: 'MAIN_STATE'; payload: MainDisplayState }
  | { type: 'CMD_SET_SECTION'; sectionId: string }
  | { type: 'CMD_SET_PROJECTOR'; open: boolean }
  | { type: 'CMD_SET_PROJECTOR_MODE'; mode: ProjectorMode }
  | { type: 'CMD_SPOTLIGHT_SPIN' }
  | { type: 'CMD_SPOTLIGHT_CLEAR' }
  | { type: 'CMD_TIMER_START'; seconds: number }
  | { type: 'CMD_TIMER_TOGGLE' }
  | { type: 'CMD_TIMER_ADD_MIN' }
  | { type: 'CMD_TIMER_RESET' }
  | { type: 'CMD_TIMER_CLOSE' }
  | { type: 'CMD_PLAY_SOUND'; kind: 'builtin' | 'audio_url'; source: string; label: string }
  | { type: 'CMD_STOP_SOUNDS' };

export function postRemoteMessage(msg: RemoteMessage): void {
  if (typeof window === 'undefined') return;

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const ch = new BroadcastChannel(REMOTE_CHANNEL_NAME);
      ch.postMessage(msg);
      ch.close();
    } catch {
      // Fallback handled below
    }
  }

  try {
    localStorage.setItem(
      STORAGE_BRIDGE_KEY,
      JSON.stringify({ msg, nonce: `${Date.now()}_${Math.random()}` }),
    );
  } catch {
    // Ignore storage errors
  }
}

export function subscribeRemoteMessages(handler: (msg: RemoteMessage) => void): () => void {
  if (typeof window === 'undefined') return () => {};

  let ch: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      ch = new BroadcastChannel(REMOTE_CHANNEL_NAME);
      ch.onmessage = (event: MessageEvent<RemoteMessage>) => {
        if (event.data && typeof event.data.type === 'string') {
          handler(event.data);
        }
      };
    } catch {
      ch = null;
    }
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_BRIDGE_KEY || !e.newValue) return;
    try {
      const parsed = JSON.parse(e.newValue) as { msg?: RemoteMessage };
      if (parsed.msg && typeof parsed.msg.type === 'string') {
        handler(parsed.msg);
      }
    } catch {
      // Ignore malformed JSON
    }
  };

  window.addEventListener('storage', onStorage);

  return () => {
    window.removeEventListener('storage', onStorage);
    if (ch) ch.close();
  };
}

export function getRemoteWindowUrl(): string {
  const url = new URL(window.location.href);
  url.searchParams.set('view', 'remote');
  return url.toString();
}
