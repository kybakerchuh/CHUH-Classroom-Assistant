import { BuiltinSoundPreset } from '../types';

const activeAudioElements = new Set<HTMLAudioElement>();
const activeContexts = new Set<AudioContext>();
let audioGestureUnlocked = false;
let activePlayToken = 0;

export function hasAudioGesture(): boolean {
  if (audioGestureUnlocked) return true;
  if (typeof navigator !== 'undefined') {
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } })
      .userActivation;
    if (ua?.hasBeenActive) {
      audioGestureUnlocked = true;
      return true;
    }
  }
  return false;
}

export function unlockAudioOnGesture(): void {
  audioGestureUnlocked = true;
  const AudioCtx =
    typeof window !== 'undefined'
      ? window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      : undefined;
  if (!AudioCtx) return;

  try {
    activeContexts.forEach((ctx) => {
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
    });
    if (activeContexts.size === 0) {
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      window.setTimeout(() => {
        try {
          if (ctx.state !== 'closed') void ctx.close();
        } catch {
          // Ignore cleanup errors
        }
      }, 250);
    }
  } catch {
    // Ignore AudioContext unlock errors
  }
}

export function installAudioUnlockListener(onUnlock?: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handle = () => {
    const wasUnlocked = audioGestureUnlocked;
    unlockAudioOnGesture();
    if (!wasUnlocked && onUnlock) {
      onUnlock();
    }
  };
  window.addEventListener('pointerdown', handle, { passive: true, capture: true });
  window.addEventListener('keydown', handle, { passive: true, capture: true });
  return () => {
    window.removeEventListener('pointerdown', handle, true);
    window.removeEventListener('keydown', handle, true);
  };
}

function createAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended' && hasAudioGesture()) {
      void ctx.resume();
    }
    activeContexts.add(ctx);
    return ctx;
  } catch {
    return null;
  }
}

const stopSoundsListeners = new Set<() => void>();

export function subscribeStopAllSounds(listener: () => void): () => void {
  stopSoundsListeners.add(listener);
  return () => {
    stopSoundsListeners.delete(listener);
  };
}

export function getActivePlayToken(): number {
  return activePlayToken;
}

export function stopAllBoardSounds(): void {
  activePlayToken += 1;
  activeAudioElements.forEach((audio) => {
    try {
      audio.muted = true;
      audio.pause();
      audio.currentTime = 0;
      audio.removeAttribute('src');
      audio.load();
    } catch {
      // Ignore cleanup errors
    }
  });
  activeAudioElements.clear();

  activeContexts.forEach((ctx) => {
    try {
      if (ctx.state !== 'closed') {
        void ctx.close();
      }
    } catch {
      // Ignore cleanup errors
    }
  });
  activeContexts.clear();

  stopSoundsListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Ignore listener errors
    }
  });
}

export async function playAudioSrc(src: string, onEnded?: () => void): Promise<void> {
  stopAllBoardSounds();
  const myToken = activePlayToken;

  const audio = new Audio(src);
  activeAudioElements.add(audio);

  const silenceIfStale = (): boolean => {
    if (myToken !== activePlayToken) {
      try {
        audio.muted = true;
        audio.pause();
        audio.currentTime = 0;
        audio.removeAttribute('src');
        audio.load();
      } catch {
        // Ignore cleanup errors
      }
      activeAudioElements.delete(audio);
      return true;
    }
    return false;
  };

  audio.addEventListener('play', silenceIfStale);
  audio.addEventListener('ended', () => {
    activeAudioElements.delete(audio);
    if (myToken === activePlayToken) {
      onEnded?.();
    }
  });
  audio.addEventListener('error', () => {
    activeAudioElements.delete(audio);
  });

  try {
    if (silenceIfStale()) return;
    await audio.play();
    silenceIfStale();
  } catch (err) {
    activeAudioElements.delete(audio);
    if (
      myToken !== activePlayToken ||
      (err instanceof DOMException && err.name === 'AbortError')
    ) {
      return;
    }
    throw err;
  }
}

export function playTickSound(): void {
  const ctx = createAudioContext();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, ctx.currentTime);
    gain.gain.setValueAtTime(0.04, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.04);
  } catch {
    // Audio playback blocked or unavailable
  }
}

export function playTimerAlarmSound(): void {
  const ctx = createAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.15);
      gain.gain.setValueAtTime(0.12, now + idx * 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.15 + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.15);
      osc.stop(now + idx * 0.15 + 0.3);
    });
  } catch {
    // Audio playback blocked or unavailable
  }
}

export function playFanfareSound(): void {
  const ctx = createAudioContext();
  if (!ctx) return;
  try {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.07);
      gain.gain.setValueAtTime(0.08, ctx.currentTime + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        ctx.currentTime + idx * 0.07 + 0.25,
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.07);
      osc.stop(ctx.currentTime + idx * 0.07 + 0.25);
    });
  } catch {
    // Audio playback blocked or unavailable
  }
}

export function playShuffleSound(): void {
  const ctx = createAudioContext();
  if (!ctx) return;
  try {
    for (let i = 0; i < 5; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320 + i * 70, ctx.currentTime + i * 0.035);
      gain.gain.setValueAtTime(0.03, ctx.currentTime + i * 0.035);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        ctx.currentTime + i * 0.035 + 0.045,
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.035);
      osc.stop(ctx.currentTime + i * 0.035 + 0.045);
    }
  } catch {
    // Audio playback blocked or unavailable
  }
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export function playBuiltinSound(preset: BuiltinSoundPreset): boolean {
  stopAllBoardSounds();
  const ctx = createAudioContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended' && !hasAudioGesture()) {
    try {
      void ctx.close();
    } catch {
      // Ignore cleanup
    }
    activeContexts.delete(ctx);
    return false;
  }
  const now = ctx.currentTime;

  try {
    switch (preset) {
      case 'bell': {
        [880, 1174.66].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.16);
          gain.gain.setValueAtTime(0.22, now + idx * 0.16);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.75);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.16);
          osc.stop(now + idx * 0.16 + 0.78);
        });
        break;
      }

      case 'ding': {
        [987.77, 1318.51].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + idx * 0.09);
          gain.gain.setValueAtTime(0.2, now + idx * 0.09);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.45);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.09);
          osc.stop(now + idx * 0.09 + 0.48);
        });
        break;
      }

      case 'buzzer': {
        [145, 152].forEach((freq) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, now);
          osc.frequency.linearRampToValueAtTime(freq * 0.88, now + 0.55);
          gain.gain.setValueAtTime(0.14, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.62);
        });
        break;
      }

      case 'drumroll': {
        const buffer = createNoiseBuffer(ctx, 1.45);
        for (let i = 0; i < 18; i++) {
          const t = now + i * 0.068;
          const src = ctx.createBufferSource();
          src.buffer = buffer;
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(1600, t);
          const gain = ctx.createGain();
          const vol = 0.06 + (i / 18) * 0.18;
          gain.gain.setValueAtTime(vol, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
          src.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);
          src.start(t, 0, 0.06);
        }
        // Final crash accent
        const crash = ctx.createBufferSource();
        crash.buffer = buffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(2400, now + 1.25);
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(0.28, now + 1.25);
        cg.gain.exponentialRampToValueAtTime(0.001, now + 1.85);
        crash.connect(hp);
        hp.connect(cg);
        cg.connect(ctx.destination);
        crash.start(now + 1.25, 0, 0.65);
        break;
      }

      case 'tada': {
        const chord = [523.25, 659.25, 783.99, 1046.5];
        chord.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          const startAt = idx < 3 ? now + idx * 0.07 : now + 0.24;
          const dur = idx === 3 ? 0.85 : 0.4;
          osc.frequency.setValueAtTime(freq, startAt);
          gain.gain.setValueAtTime(0.16, startAt);
          gain.gain.exponentialRampToValueAtTime(0.001, startAt + dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(startAt);
          osc.stop(startAt + dur + 0.05);
        });
        break;
      }

      case 'applause': {
        const buffer = createNoiseBuffer(ctx, 1.6);
        for (let i = 0; i < 16; i++) {
          const t = now + i * 0.085 + Math.random() * 0.025;
          const src = ctx.createBufferSource();
          src.buffer = buffer;
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(1100 + Math.random() * 900, t);
          filter.Q.setValueAtTime(1.2, t);
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.15, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
          src.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);
          src.start(t, Math.random() * 0.5, 0.15);
        }
        break;
      }

      case 'airhorn': {
        const bursts = [
          { start: 0, dur: 0.16 },
          { start: 0.2, dur: 0.16 },
          { start: 0.42, dur: 0.52 },
        ];
        bursts.forEach(({ start, dur }) => {
          [440, 554.37, 659.25].forEach((freq) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, now + start);
            gain.gain.setValueAtTime(0.085, now + start);
            gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + start);
            osc.stop(now + start + dur + 0.02);
          });
        });
        break;
      }

      case 'trombone': {
        const notes = [
          { freq: 311.13, start: 0, dur: 0.28 },
          { freq: 293.66, start: 0.32, dur: 0.28 },
          { freq: 277.18, start: 0.64, dur: 0.28 },
          { freq: 261.63, start: 0.96, dur: 0.72, slideTo: 233.08 },
        ];
        notes.forEach(({ freq, start, dur, slideTo }) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, now + start);
          if (slideTo) {
            osc.frequency.linearRampToValueAtTime(slideTo, now + start + dur);
          }
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(950, now + start);
          gain.gain.setValueAtTime(0.14, now + start);
          gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
          osc.connect(lp);
          lp.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + start);
          osc.stop(now + start + dur + 0.03);
        });
        break;
      }
    }
    return true;
  } catch {
    return false;
  }
}

export interface ParsedSoundInput {
  kind: 'myinstants' | 'audio_url';
  source: string;
  suggestedLabel: string;
}

function slugToTitle(slug: string): string {
  const cleaned = slug.replace(/-\d+$/, '').replace(/[-_]+/g, ' ').trim();
  if (!cleaned) return 'MyInstants Sound';
  return cleaned
    .split(/\s+/)
    .slice(0, 5)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
    .slice(0, 50);
}

export function parseSoundUrlOrEmbed(rawInput: string): ParsedSoundInput | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // If user pasted an <iframe> embed code, extract its src="..."
  const iframeSrcMatch = trimmed.match(/src\s*=\s*["'](https?:\/\/[^"']+)["']/i);
  const candidate = (iframeSrcMatch ? iframeSrcMatch[1] : trimmed).trim();

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(candidate);
  } catch {
    return null;
  }

  if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
    return null;
  }

  // Upgrade http -> https cleanly if needed
  const host = parsedUrl.hostname.toLowerCase();
  if (host === 'myinstants.com' || host.endsWith('.myinstants.com')) {
    // Direct MP3 link hosted on myinstants
    if (/\.mp3($|\?)/i.test(parsedUrl.pathname)) {
      const baseName = parsedUrl.pathname.split('/').pop()?.replace(/\.mp3$/i, '') || 'sound';
      return {
        kind: 'audio_url',
        source: `https://${parsedUrl.hostname}${parsedUrl.pathname}`.slice(0, 500),
        suggestedLabel: slugToTitle(baseName),
      };
    }

    // Standard MyInstants sound page or embed path: /en/instant/<slug>/ or /instant/<slug>/embed/
    const instantMatch = parsedUrl.pathname.match(/\/instant\/([a-zA-Z0-9_\-]+)/i);
    if (instantMatch && instantMatch[1]) {
      const slug = instantMatch[1];
      return {
        kind: 'myinstants',
        source: `https://www.myinstants.com/instant/${slug}/embed/`.slice(0, 500),
        suggestedLabel: slugToTitle(slug),
      };
    }

    return null;
  }

  // Any other direct HTTPS audio URL
  if (parsedUrl.protocol === 'https:' || parsedUrl.protocol === 'http:') {
    const safeHttps = candidate.replace(/^http:\/\//i, 'https://').slice(0, 500);
    const fileStem = parsedUrl.pathname.split('/').pop()?.replace(/\.[a-z0-9]+$/i, '') || '';
    return {
      kind: 'audio_url',
      source: safeHttps,
      suggestedLabel: fileStem ? slugToTitle(fileStem) : 'Custom Audio',
    };
  }

  return null;
}

const MYINSTANTS_MP3_CACHE_KEY = 'chuh_myinstants_mp3_cache_v1';

function readMp3Cache(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(MYINSTANTS_MP3_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const cleaned: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'string' && v.startsWith('https://')) {
        cleaned[k] = v;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

function writeMp3CacheEntry(slug: string, mp3Url: string): void {
  try {
    const curr = readMp3Cache();
    curr[slug] = mp3Url;
    window.localStorage.setItem(MYINSTANTS_MP3_CACHE_KEY, JSON.stringify(curr));
  } catch {
    // Ignore quota errors
  }
}

function probeAudioUrl(url: string, timeoutMs = 2400): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof Audio === 'undefined') {
      resolve(false);
      return;
    }
    let settled = false;
    const audio = new Audio();
    audio.preload = 'metadata';

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      audio.removeEventListener('loadedmetadata', onSuccess);
      audio.removeEventListener('canplay', onSuccess);
      audio.removeEventListener('error', onFail);
      try {
        audio.removeAttribute('src');
        audio.load();
      } catch {
        // Ignore cleanup errors
      }
      resolve(ok);
    };

    const onSuccess = () => finish(true);
    const onFail = () => finish(false);

    const timer = window.setTimeout(() => finish(false), timeoutMs);
    audio.addEventListener('loadedmetadata', onSuccess);
    audio.addEventListener('canplay', onSuccess);
    audio.addEventListener('error', onFail);
    audio.src = url;
  });
}

async function firstSuccessfulAudioUrl(urls: string[]): Promise<string | null> {
  if (urls.length === 0) return null;
  return new Promise((resolve) => {
    let remaining = urls.length;
    let settled = false;
    urls.forEach((url) => {
      void probeAudioUrl(url, 2500).then((ok) => {
        if (settled) return;
        if (ok) {
          settled = true;
          resolve(url);
          return;
        }
        remaining -= 1;
        if (remaining === 0) {
          settled = true;
          resolve(null);
        }
      });
    });
  });
}

async function fetchMyInstantsEmbedMp3(slug: string): Promise<string | null> {
  if (typeof fetch === 'undefined') return null;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = window.setTimeout(() => controller?.abort(), 5000);
  try {
    const embedUrl = `https://www.myinstants.com/instant/${encodeURIComponent(slug)}/embed/`;
    const res = await fetch(`https://r.jina.ai/${embedUrl}`, {
      headers: { 'x-return-format': 'html' },
      signal: controller?.signal,
    });
    if (!res.ok) return null;
    const html = await res.text();
    const match = html.match(
      /(?:https?:\/\/www\.myinstants\.com)?\/media\/sounds\/([a-zA-Z0-9._-]+\.(?:mp3|wav|ogg))/i,
    );
    if (!match || !match[1]) return null;
    const candidate = `https://www.myinstants.com/media/sounds/${match[1]}`.slice(0, 500);
    const ok = await probeAudioUrl(candidate, 3000);
    return ok ? candidate : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export function getCachedMyInstantsMp3(slug: string): string | undefined {
  const cache = readMp3Cache();
  return Object.prototype.hasOwnProperty.call(cache, slug) ? cache[slug] : undefined;
}

const inFlightMyInstantsLookups = new Map<string, Promise<string | null>>();

export function resolveMyInstantsDirectMp3(slug: string): Promise<string | null> {
  const normalizedSlug = slug.trim().toLowerCase();
  if (!normalizedSlug) return Promise.resolve(null);

  const cached = getCachedMyInstantsMp3(normalizedSlug);
  if (cached) {
    return Promise.resolve(cached);
  }

  const existing = inFlightMyInstantsLookups.get(normalizedSlug);
  if (existing) {
    return existing;
  }

  const task = (async (): Promise<string | null> => {
    const strippedId = normalizedSlug.replace(/-\d+$/, '');
    const strippedSuffix = strippedId.replace(
      /(?:-(?:sound|effect|sfx|audio|meme|button|mp3|trimmed|short|full))+$/i,
      '',
    );
    const noLeadingThe = strippedSuffix.replace(/^the-/, '');
    const rawNames = Array.from(
      new Set([strippedId, strippedSuffix, noLeadingThe, normalizedSlug].filter(Boolean)),
    );
    const candidates = Array.from(
      new Set(
        rawNames.flatMap((name) => [
          `https://www.myinstants.com/media/sounds/${name}.mp3`,
          `https://www.myinstants.com/media/sounds/${name.replace(/-/g, '_')}.mp3`,
        ]),
      ),
    );

    const directHit = await firstSuccessfulAudioUrl(candidates);
    if (directHit) {
      writeMp3CacheEntry(normalizedSlug, directHit);
      return directHit;
    }

    const extractedHit = await fetchMyInstantsEmbedMp3(normalizedSlug);
    if (extractedHit) {
      writeMp3CacheEntry(normalizedSlug, extractedHit);
      return extractedHit;
    }

    return null;
  })().finally(() => {
    inFlightMyInstantsLookups.delete(normalizedSlug);
  });

  inFlightMyInstantsLookups.set(normalizedSlug, task);
  return task;
}

