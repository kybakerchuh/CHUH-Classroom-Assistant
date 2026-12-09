import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  ExternalLink,
  Link2,
  Music,
  Play,
  Plus,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  COLOR_DEFINITIONS,
  COLOR_PALETTE_ORDER,
  SOUND_EMOJIS,
  SOUND_PRESETS,
} from '../constants';
import { BuiltinSoundPreset, ColorKey, SoundButton } from '../types';
import { parseSoundUrlOrEmbed, playBuiltinSound } from '../utils/audio';

interface SoundboardTabProps {
  cloudButtons: SoundButton[];
  localButtons: SoundButton[];
  onAddCloudButton: (input: {
    label: string;
    emoji: string;
    colorKey: ColorKey;
    kind: 'builtin' | 'myinstants' | 'audio_url';
    source: string;
  }) => Promise<void>;
  onDeleteCloudButton: (buttonId: string) => Promise<void>;
  onAddLocalClip: (input: {
    label: string;
    emoji: string;
    colorKey: ColorKey;
    file: File;
  }) => Promise<void>;
  onDeleteLocalClip: (buttonId: string) => Promise<void>;
  onPlayButton: (button: SoundButton) => void;
  onStopAll: () => void;
  playingId: string | null;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

type AddSourceTab = 'myinstants' | 'upload' | 'builtin' | 'audio_url';

export const SoundboardTab: React.FC<SoundboardTabProps> = ({
  cloudButtons,
  localButtons,
  onAddCloudButton,
  onDeleteCloudButton,
  onAddLocalClip,
  onDeleteLocalClip,
  onPlayButton,
  onStopAll,
  playingId,
  onToast,
}) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [showStarters, setShowStarters] = useState(false);

  const [sourceTab, setSourceTab] = useState<AddSourceTab>('myinstants');
  const [rawUrlInput, setRawUrlInput] = useState('');
  const [selectedPreset, setSelectedPreset] = useState<BuiltinSoundPreset>('bell');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [label, setLabel] = useState('');
  const [emoji, setEmoji] = useState('🔊');
  const [colorKey, setColorKey] = useState<ColorKey>('yellow');
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allButtons = useMemo(
    () =>
      [...cloudButtons, ...localButtons].sort(
        (a, b) => a.order - b.order || a.label.localeCompare(b.label),
      ),
    [cloudButtons, localButtons],
  );

  const existingBuiltinKeys = useMemo(
    () =>
      new Set(
        cloudButtons.filter((b) => b.kind === 'builtin').map((b) => b.source),
      ),
    [cloudButtons],
  );

  const parsedUrlResult = useMemo(
    () => parseSoundUrlOrEmbed(rawUrlInput),
    [rawUrlInput],
  );

  const openModalWithTab = (tab: AddSourceTab) => {
    setSourceTab(tab);
    setRawUrlInput('');
    setSelectedFile(null);
    setLabel('');
    setEmoji('🔊');
    setColorKey('yellow');
    setShowAddModal(true);
  };

  const handleSaveFavorite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    setSaving(true);
    try {
      if (sourceTab === 'myinstants' || sourceTab === 'audio_url') {
        const parsed = parseSoundUrlOrEmbed(rawUrlInput);
        if (!parsed) {
          onToast(
            sourceTab === 'myinstants'
              ? 'Paste a valid MyInstants link or embed code.'
              : 'Paste a valid https:// audio file link.',
            'error',
          );
          return;
        }
        await onAddCloudButton({
          label: label.trim() || parsed.suggestedLabel,
          emoji,
          colorKey,
          kind: parsed.kind,
          source: parsed.source,
        });
        setShowAddModal(false);
        return;
      }

      if (sourceTab === 'builtin') {
        const presetMeta =
          SOUND_PRESETS.find((p) => p.key === selectedPreset) || SOUND_PRESETS[0];
        await onAddCloudButton({
          label: label.trim() || presetMeta.label,
          emoji: emoji || presetMeta.emoji,
          colorKey,
          kind: 'builtin',
          source: presetMeta.key,
        });
        setShowAddModal(false);
        return;
      }

      if (sourceTab === 'upload') {
        if (!selectedFile) {
          onToast('Choose an MP3 or audio file first.', 'error');
          return;
        }
        const fileLabel = selectedFile.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ');
        await onAddLocalClip({
          label: label.trim() || fileLabel || 'My Audio Clip',
          emoji,
          colorKey,
          file: selectedFile,
        });
        setShowAddModal(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleQuickAddPreset = async (presetKey: BuiltinSoundPreset) => {
    const preset = SOUND_PRESETS.find((p) => p.key === presetKey);
    if (!preset) return;
    await onAddCloudButton({
      label: preset.label,
      emoji: preset.emoji,
      colorKey: preset.colorKey,
      kind: 'builtin',
      source: preset.key,
    });
  };

  const showStarterDrawer = allButtons.length === 0 || showStarters;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-5 sm:p-6 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-yellow-300">
            Classroom Soundboard
          </h2>
          <p className="text-base sm:text-lg text-neutral-300 mt-1.5">
            Build just your favorite buttons—add MyInstants links, uploaded MP3 clips, or built-in
            classroom sounds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {allButtons.length > 0 && (
            <button
              type="button"
              onClick={() => setShowStarters((v) => !v)}
              className="px-4 py-3 bg-neutral-900 hover:bg-neutral-800 text-yellow-300 font-extrabold text-sm sm:text-base rounded-xl border border-yellow-400/35 flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              <span>{showStarters ? 'Hide Starter Sounds' : 'Starter Sounds'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onStopAll}
            className="px-4 py-3 bg-neutral-900 hover:bg-neutral-800 text-rose-300 font-extrabold text-sm sm:text-base rounded-xl border border-rose-500/35 flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <VolumeX className="w-4 h-4" />
            <span>Stop All</span>
          </button>

          <button
            type="button"
            onClick={() => openModalWithTab('myinstants')}
            className="px-5 py-3 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 text-black font-black text-sm sm:text-base rounded-xl shadow-lg flex items-center gap-2 transition-all whitespace-nowrap"
          >
            <Plus className="w-5 h-5 stroke-[2.5]" />
            <span>Add Favorite Button</span>
          </button>
        </div>
      </div>

      {/* Quick Starter Classroom Sounds */}
      {showStarterDrawer && (
        <section className="bg-neutral-950 border border-yellow-400/35 rounded-2xl p-5 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-3">
            <div>
              <h3 className="text-lg sm:text-xl font-black text-yellow-300">
                Quick-Add Built-In Favorites
              </h3>
              <p className="text-sm text-neutral-400">
                Works offline and never blocked by school Wi-Fi. Preview any sound or click + to add
                it to your board.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openModalWithTab('myinstants')}
                className="px-3.5 py-2 bg-black hover:bg-neutral-900 text-yellow-300 font-bold text-xs sm:text-sm rounded-xl border border-yellow-400/40 flex items-center gap-1.5"
              >
                <Link2 className="w-4 h-4" />
                <span>Paste MyInstants Link</span>
              </button>
              <button
                type="button"
                onClick={() => openModalWithTab('upload')}
                className="px-3.5 py-2 bg-black hover:bg-neutral-900 text-emerald-300 font-bold text-xs sm:text-sm rounded-xl border border-emerald-500/40 flex items-center gap-1.5"
              >
                <Upload className="w-4 h-4" />
                <span>Upload MP3 File</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {SOUND_PRESETS.map((preset) => {
              const alreadyAdded = existingBuiltinKeys.has(preset.key);
              const color = COLOR_DEFINITIONS[preset.colorKey];
              return (
                <div
                  key={preset.key}
                  className={`bg-black border ${color.cardBorder} rounded-xl p-3.5 flex items-center justify-between gap-2`}
                >
                  <button
                    type="button"
                    onClick={() => playBuiltinSound(preset.key)}
                    title={`Preview ${preset.label}`}
                    className="flex items-center gap-2.5 min-w-0 text-left group flex-1"
                  >
                    <span className="text-2xl shrink-0">{preset.emoji}</span>
                    <div className="min-w-0">
                      <div className="font-black text-sm sm:text-base text-white group-hover:text-yellow-300 truncate">
                        {preset.label}
                      </div>
                      <div className="text-xs text-neutral-400 truncate">
                        Tap to preview
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={alreadyAdded}
                    onClick={() => void handleQuickAddPreset(preset.key)}
                    className={`px-3 py-2 rounded-lg font-black text-xs shrink-0 flex items-center gap-1 transition-colors ${
                      alreadyAdded
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 cursor-default'
                        : 'bg-yellow-400 hover:bg-yellow-300 text-black'
                    }`}
                  >
                    {alreadyAdded ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Added</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Saved Favorite Buttons Grid */}
      {allButtons.length === 0 ? (
        <div className="py-12 px-6 text-center bg-neutral-950/90 border border-neutral-800 rounded-2xl space-y-3">
          <div className="text-5xl">🔊</div>
          <h3 className="text-xl sm:text-2xl font-black text-yellow-300">
            Your Soundboard Is Empty
          </h3>
          <p className="text-sm sm:text-base text-neutral-400 max-w-lg mx-auto">
            Pick a starter sound above, paste a link from <strong className="text-white">myinstants.com</strong>,
            or upload a downloaded <strong className="text-white">.mp3</strong> file to add your
            favorite buttons here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {allButtons.map((btn) => {
            const color = COLOR_DEFINITIONS[btn.colorKey] || COLOR_DEFINITIONS.yellow;
            const isPlaying = playingId === btn.id;

            if (btn.kind === 'myinstants') {
              const directPageUrl = btn.source.replace(/\/embed\/?$/i, '/');
              return (
                <div
                  key={btn.id}
                  className={`bg-neutral-950 border-2 ${color.cardBorder} rounded-2xl p-4 flex flex-col justify-between gap-3 shadow-xl relative`}
                >
                  <button
                    type="button"
                    onClick={() => void onDeleteCloudButton(btn.id)}
                    title="Remove button"
                    className="absolute top-3 right-3 p-1.5 bg-black hover:bg-neutral-800 text-neutral-400 hover:text-rose-400 rounded-lg border border-neutral-800 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>

                  <div className="pr-8">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">{btn.emoji}</span>
                      <h3 className={`text-lg sm:text-xl font-black ${color.headerText} truncate`}>
                        {btn.label}
                      </h3>
                    </div>
                    <span className="text-xs font-bold text-neutral-400 block mt-0.5">
                      MyInstants Button
                    </span>
                  </div>

                  <div className="bg-black border border-neutral-800 rounded-xl py-2 flex items-center justify-center overflow-hidden">
                    <iframe
                      title={btn.label}
                      src={btn.source}
                      width={110}
                      height={190}
                      sandbox="allow-scripts allow-same-origin allow-popups"
                      className="border-0 rounded-lg bg-transparent"
                    />
                  </div>

                  <a
                    href={directPageUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-bold text-neutral-400 hover:text-yellow-300 flex items-center justify-center gap-1 py-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open on MyInstants</span>
                  </a>
                </div>
              );
            }

            const typeLabel =
              btn.kind === 'builtin'
                ? 'Built-In Instant'
                : btn.kind === 'local_file'
                  ? 'Saved MP3 (This Browser)'
                  : 'Audio URL';

            return (
              <div
                key={btn.id}
                className={`bg-neutral-950 border-2 ${color.cardBorder} rounded-2xl p-4 flex flex-col justify-between gap-3 shadow-xl relative transition-all ${
                  isPlaying ? 'ring-4 ring-yellow-400 scale-[1.01]' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    void (btn.kind === 'local_file'
                      ? onDeleteLocalClip(btn.id)
                      : onDeleteCloudButton(btn.id))
                  }
                  title="Remove button"
                  className="absolute top-3 right-3 z-10 p-1.5 bg-black hover:bg-neutral-800 text-neutral-400 hover:text-rose-400 rounded-lg border border-neutral-800 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onPlayButton(btn)}
                  className="flex-1 bg-black hover:bg-neutral-900/90 active:scale-[0.98] border border-white/10 rounded-xl p-5 flex flex-col items-center justify-center text-center gap-3 transition-all cursor-pointer min-h-[180px]"
                >
                  <span
                    className={`text-5xl transition-transform ${
                      isPlaying ? 'scale-110' : ''
                    }`}
                  >
                    {btn.emoji}
                  </span>
                  <div className="space-y-1">
                    <div className={`text-xl sm:text-2xl font-black ${color.headerText} leading-tight`}>
                      {btn.label}
                    </div>
                    <div className="text-xs font-bold text-neutral-400">{typeLabel}</div>
                  </div>
                  <span
                    className={`px-4 py-1.5 rounded-xl font-black text-xs sm:text-sm inline-flex items-center gap-1.5 ${
                      isPlaying
                        ? 'bg-yellow-400 text-black'
                        : `${color.badgeBg} text-black`
                    }`}
                  >
                    {isPlaying ? (
                      <>
                        <Volume2 className="w-4 h-4 animate-pulse" />
                        <span>Playing...</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Play Sound</span>
                      </>
                    )}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Favorite Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-neutral-950 border-2 border-yellow-400 rounded-3xl p-5 sm:p-7 max-w-lg w-full space-y-5 shadow-2xl animate-popIn relative max-h-[92vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="absolute top-4 right-4 text-neutral-400 hover:text-white"
            >
              <X className="w-6 h-6" />
            </button>

            <div className="flex items-center gap-3 border-b border-neutral-800 pb-3 pr-8">
              <div className="w-10 h-10 rounded-xl bg-yellow-400 text-black flex items-center justify-center shrink-0">
                <Music className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <h3 className="text-xl font-black text-white">Add Favorite Sound Button</h3>
                <p className="text-xs text-neutral-400">
                  Paste from MyInstants, upload an MP3, or pick a built-in sound
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-black p-1.5 rounded-xl border border-neutral-800">
              {(
                [
                  { id: 'myinstants', label: 'MyInstants' },
                  { id: 'upload', label: 'Upload MP3' },
                  { id: 'builtin', label: 'Built-In' },
                  { id: 'audio_url', label: 'Audio URL' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSourceTab(tab.id)}
                  className={`py-2 px-2 rounded-lg text-xs font-black transition-all ${
                    sourceTab === tab.id
                      ? 'bg-yellow-400 text-black shadow-sm'
                      : 'text-neutral-300 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <form onSubmit={(e) => void handleSaveFavorite(e)} className="space-y-4">
              {(sourceTab === 'myinstants' || sourceTab === 'audio_url') && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-yellow-300">
                    {sourceTab === 'myinstants'
                      ? 'MyInstants Sound Page Link or Embed Code'
                      : 'Direct HTTPS Audio File URL (.mp3, .wav, .ogg)'}
                  </label>
                  <textarea
                    rows={3}
                    value={rawUrlInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRawUrlInput(val);
                      const parsed = parseSoundUrlOrEmbed(val);
                      if (parsed && !label.trim()) {
                        setLabel(parsed.suggestedLabel);
                      }
                    }}
                    placeholder={
                      sourceTab === 'myinstants'
                        ? 'https://www.myinstants.com/en/instant/... or paste <iframe ...></iframe>'
                        : 'https://example.com/sound.mp3'
                    }
                    className="w-full bg-black border border-neutral-700 rounded-xl p-3 text-sm text-white placeholder-neutral-500 focus:ring-2 focus:ring-yellow-400 focus:outline-none"
                  />
                  {rawUrlInput.trim() && (
                    <p
                      className={`text-xs font-bold ${
                        parsedUrlResult ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {parsedUrlResult
                        ? `Detected: ${parsedUrlResult.kind === 'myinstants' ? 'MyInstants Embed' : 'Direct Audio Link'}`
                        : 'Could not recognize a valid https:// link or MyInstants embed.'}
                    </p>
                  )}
                </div>
              )}

              {sourceTab === 'upload' && (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-yellow-300">
                    Choose Downloaded MP3 / Audio Clip
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*,.mp3,.wav,.ogg,.m4a"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setSelectedFile(f);
                      if (f && !label.trim()) {
                        setLabel(
                          f.name
                            .replace(/\.[a-z0-9]+$/i, '')
                            .replace(/[-_]+/g, ' ')
                            .slice(0, 50),
                        );
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-3 px-4 bg-black hover:bg-neutral-900 border-2 border-dashed border-neutral-700 hover:border-yellow-400 rounded-xl text-sm font-bold text-neutral-200 flex items-center justify-center gap-2 transition-colors"
                  >
                    <Upload className="w-4 h-4 text-yellow-400" />
                    <span>{selectedFile ? selectedFile.name : 'Select Audio File (.mp3, .wav)'}</span>
                  </button>
                  <p className="text-[11px] text-neutral-400">
                    Saved directly in this browser so it works offline without school Wi-Fi blocks.
                  </p>
                </div>
              )}

              {sourceTab === 'builtin' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-yellow-300">
                    Choose Built-In Sound
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {SOUND_PRESETS.map((preset) => (
                      <button
                        key={preset.key}
                        type="button"
                        onClick={() => {
                          setSelectedPreset(preset.key);
                          setLabel(preset.label);
                          setEmoji(preset.emoji);
                          setColorKey(preset.colorKey);
                          playBuiltinSound(preset.key);
                        }}
                        className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition-colors ${
                          selectedPreset === preset.key
                            ? 'bg-yellow-400/15 border-yellow-400 text-white'
                            : 'bg-black border-neutral-800 text-neutral-300 hover:border-neutral-600'
                        }`}
                      >
                        <span className="text-lg">{preset.emoji}</span>
                        <span className="text-xs font-black truncate">{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-yellow-300">Button Label</label>
                <input
                  type="text"
                  maxLength={50}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g., Drumroll, Bruh, Class Bell..."
                  className="w-full bg-black border border-neutral-700 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white focus:ring-2 focus:ring-yellow-400 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-yellow-300">Icon</label>
                <div className="flex flex-wrap gap-1.5">
                  {SOUND_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setEmoji(em)}
                      className={`w-9 h-9 rounded-lg text-lg flex items-center justify-center border transition-all ${
                        emoji === em
                          ? 'bg-yellow-400/20 border-yellow-400 scale-105'
                          : 'bg-black border-neutral-800 hover:border-neutral-600'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-yellow-300">Button Color</label>
                <div className="grid grid-cols-6 gap-1.5">
                  {COLOR_PALETTE_ORDER.map((ck) => {
                    const c = COLOR_DEFINITIONS[ck];
                    return (
                      <button
                        key={ck}
                        type="button"
                        onClick={() => setColorKey(ck)}
                        className={`py-2 rounded-lg border text-xs font-black flex items-center justify-center gap-1 transition-all ${
                          colorKey === ck
                            ? `${c.cardBorder} bg-neutral-900 text-white ring-2 ring-yellow-400/50`
                            : 'border-neutral-800 bg-black text-neutral-400'
                        }`}
                      >
                        <span>{c.dot}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 disabled:opacity-60 text-black font-black text-sm rounded-xl shadow-lg transition-all"
              >
                {saving ? 'Saving...' : 'Save to Soundboard'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
