import { ProjectorMode, SoundButtonKind } from '../types';

export const REMOTE_CHANNEL_NAME = 'chuh_tiger_remote_channel_v1';
const STORAGE_BRIDGE_KEY = 'chuh_tiger_remote_bridge_msg';
const POST_MESSAGE_TAG = '__chuh_tiger_remote__';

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
  mainInstanceId?: string;
  activeSectionId: string;
  projectorOpen: boolean;
  projectorMode: ProjectorMode;
  audioReady: boolean;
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
  | {
      type: 'CMD_PLAY_SOUND';
      kind: Exclude<SoundButtonKind, 'myinstants'>;
      source: string;
      label: string;
      buttonId?: string;
      requestId?: string;
      visualOnly?: boolean;
    }
  | {
      type: 'CMD_SOUND_ACK';
      requestId: string;
      status: 'started' | 'failed';
      reason?: 'autoplay' | 'error';
    }
  | { type: 'CMD_STOP_SOUNDS' };

interface BridgeEnvelope {
  tag: typeof POST_MESSAGE_TAG;
  msgId: string;
  msg: RemoteMessage;
}

let remoteTargetWindow: Window | null = null;

export function registerRemoteTargetWindow(win: Window | null): void {
  remoteTargetWindow = win;
}

export function postRemoteMessage(msg: RemoteMessage): void {
  if (typeof window === 'undefined') return;

  const msgId = `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  const envelope: BridgeEnvelope = {
    tag: POST_MESSAGE_TAG,
    msgId,
    msg,
  };

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const ch = new BroadcastChannel(REMOTE_CHANNEL_NAME);
      ch.postMessage(envelope);
      ch.close();
    } catch {
      // Fallback handled below
    }
  }

  try {
    localStorage.setItem(STORAGE_BRIDGE_KEY, JSON.stringify(envelope));
  } catch {
    // Ignore storage errors
  }

  // Direct postMessage bridge across window.opener <-> popup even when storage is partitioned
  try {
    const origin = window.location.origin;
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage(envelope, origin);
    }
  } catch {
    // Cross-origin opener unavailable
  }

  try {
    const origin = window.location.origin;
    if (remoteTargetWindow && !remoteTargetWindow.closed) {
      remoteTargetWindow.postMessage(envelope, origin);
    }
  } catch {
    // Cross-origin popup unavailable
  }
}

export function subscribeRemoteMessages(handler: (msg: RemoteMessage) => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const seenIds: string[] = [];
  const seenSet = new Set<string>();

  const dispatchOnce = (raw: unknown) => {
    if (!raw || typeof raw !== 'object') return;
    const maybeEnv = raw as Partial<BridgeEnvelope> & Partial<RemoteMessage>;
    if (maybeEnv.tag === POST_MESSAGE_TAG && maybeEnv.msg && typeof maybeEnv.msg.type === 'string') {
      const id = String(maybeEnv.msgId || '');
      if (id) {
        if (seenSet.has(id)) return;
        seenSet.add(id);
        seenIds.push(id);
        if (seenIds.length > 80) {
          const oldest = seenIds.shift();
          if (oldest) seenSet.delete(oldest);
        }
      }
      handler(maybeEnv.msg);
      return;
    }

    if (typeof maybeEnv.type === 'string') {
      handler(maybeEnv as RemoteMessage);
    }
  };

  let ch: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      ch = new BroadcastChannel(REMOTE_CHANNEL_NAME);
      ch.onmessage = (event: MessageEvent<unknown>) => {
        dispatchOnce(event.data);
      };
    } catch {
      ch = null;
    }
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_BRIDGE_KEY || !e.newValue) return;
    try {
      dispatchOnce(JSON.parse(e.newValue));
    } catch {
      // Ignore malformed JSON
    }
  };

  const onWindowMessage = (e: MessageEvent<unknown>) => {
    if (e.origin !== window.location.origin) return;
    const data = e.data as Partial<BridgeEnvelope> | null;
    if (!data || data.tag !== POST_MESSAGE_TAG) return;
    dispatchOnce(data);
  };

  window.addEventListener('storage', onStorage);
  window.addEventListener('message', onWindowMessage);

  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('message', onWindowMessage);
    if (ch) ch.close();
  };
}

export function getRemoteWindowUrl(): string {
  const url = new URL(window.location.href);
  url.searchParams.set('view', 'remote');
  return url.toString();
}
