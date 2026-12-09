import React from 'react';
import { CheckCircle2, Clock, OctagonAlert } from 'lucide-react';
import { PASS_LIGHT_META, PASS_LIGHT_ORDER } from '../constants';
import { PassLightStatus } from '../types';

interface PassTrafficLightPanelProps {
  status: PassLightStatus;
  onChange: (status: PassLightStatus) => void;
  compact?: boolean;
}

const LIGHT_STYLES: Record<
  PassLightStatus,
  {
    activeLens: string;
    inactiveLens: string;
    activeCard: string;
    textColor: string;
    badgeBg: string;
  }
> = {
  green: {
    activeLens:
      'bg-gradient-to-br from-emerald-300 via-emerald-400 to-emerald-600 border-emerald-200 shadow-[0_0_26px_rgba(52,211,153,0.95),inset_0_2px_6px_rgba(255,255,255,0.65)] scale-105',
    inactiveLens:
      'bg-gradient-to-br from-emerald-950 via-emerald-950/90 to-black border-emerald-800/70 shadow-inner opacity-80 hover:opacity-100 hover:border-emerald-500/70',
    activeCard:
      'bg-emerald-500/15 border-emerald-400 text-emerald-100 shadow-lg shadow-emerald-500/15',
    textColor: 'text-emerald-300',
    badgeBg: 'bg-emerald-400 text-black',
  },
  yellow: {
    activeLens:
      'bg-gradient-to-br from-yellow-200 via-yellow-400 to-amber-500 border-yellow-100 shadow-[0_0_26px_rgba(250,204,21,0.95),inset_0_2px_6px_rgba(255,255,255,0.7)] scale-105',
    inactiveLens:
      'bg-gradient-to-br from-amber-950 via-yellow-950/90 to-black border-amber-800/70 shadow-inner opacity-80 hover:opacity-100 hover:border-yellow-500/70',
    activeCard:
      'bg-yellow-400/15 border-yellow-400 text-yellow-100 shadow-lg shadow-yellow-400/15',
    textColor: 'text-yellow-300',
    badgeBg: 'bg-yellow-400 text-black',
  },
  red: {
    activeLens:
      'bg-gradient-to-br from-rose-400 via-rose-500 to-red-600 border-rose-200 shadow-[0_0_26px_rgba(244,63,94,0.95),inset_0_2px_6px_rgba(255,255,255,0.6)] scale-105',
    inactiveLens:
      'bg-gradient-to-br from-rose-950 via-red-950/90 to-black border-rose-800/70 shadow-inner opacity-80 hover:opacity-100 hover:border-rose-500/70',
    activeCard:
      'bg-rose-500/15 border-rose-500 text-rose-100 shadow-lg shadow-rose-500/15',
    textColor: 'text-rose-300',
    badgeBg: 'bg-rose-500 text-white',
  },
};

function renderStatusIcon(status: PassLightStatus, className: string) {
  if (status === 'green') return <CheckCircle2 className={className} />;
  if (status === 'yellow') return <Clock className={className} />;
  return <OctagonAlert className={className} />;
}

interface PhysicalTrafficLightProps {
  status: PassLightStatus;
  onChange?: (status: PassLightStatus) => void;
  orientation?: 'vertical' | 'horizontal';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const PhysicalTrafficLight: React.FC<PhysicalTrafficLightProps> = ({
  status,
  onChange,
  orientation = 'vertical',
  size = 'lg',
}) => {
  const lensSize =
    size === 'sm'
      ? 'w-7 h-7'
      : size === 'md'
        ? 'w-10 h-10 sm:w-11 sm:h-11'
        : size === 'xl'
          ? 'w-[clamp(3.25rem,10vh,6rem)] h-[clamp(3.25rem,10vh,6rem)]'
          : 'w-12 h-12 sm:w-14 sm:h-14';

  const hoodPadding =
    size === 'sm' ? 'p-1' : size === 'xl' ? 'p-[clamp(0.25rem,0.7vh,0.55rem)]' : 'p-1.5';

  return (
    <div
      aria-label="Physical Restroom Pass Traffic Light"
      className={`inline-flex ${
        orientation === 'vertical'
          ? size === 'xl'
            ? 'flex-col gap-[clamp(0.45rem,1.3vh,0.95rem)] p-[clamp(0.6rem,1.4vh,1.1rem)] rounded-[28px]'
            : 'flex-col gap-2.5 p-3 rounded-[24px]'
          : 'flex-row items-center gap-2.5 px-3.5 py-2.5 rounded-2xl'
      } bg-gradient-to-b from-neutral-800 via-neutral-900 to-black border-2 border-neutral-600 shadow-[0_10px_28px_rgba(0,0,0,0.85),inset_0_1px_1px_rgba(255,255,255,0.18)] shrink-0`}
    >
      {(['red', 'yellow', 'green'] as PassLightStatus[]).map((light) => {
        const isOn = status === light;
        const style = LIGHT_STYLES[light];
        const label = `${PASS_LIGHT_META[light].label}: ${PASS_LIGHT_META[light].description}`;

        return (
          <div
            key={light}
            className={`rounded-full bg-black/90 border border-neutral-700/80 shadow-[inset_0_3px_6px_rgba(0,0,0,0.95)] ${hoodPadding}`}
          >
            {onChange ? (
              <button
                type="button"
                onClick={() => onChange(light)}
                title={label}
                aria-label={`Set pass light to ${PASS_LIGHT_META[light].label}`}
                aria-pressed={isOn}
                className={`${lensSize} rounded-full border-2 transition-all duration-150 cursor-pointer relative overflow-hidden block ${
                  isOn ? style.activeLens : style.inactiveLens
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-1 left-1.5 w-1/3 h-1/4 rounded-full bg-white/45 blur-[1px] pointer-events-none transition-opacity ${
                    isOn ? 'opacity-90' : 'opacity-20'
                  }`}
                />
              </button>
            ) : (
              <span
                title={label}
                className={`${lensSize} rounded-full border-2 transition-all duration-150 relative overflow-hidden block ${
                  isOn ? style.activeLens : style.inactiveLens
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-1 left-1.5 w-1/3 h-1/4 rounded-full bg-white/45 blur-[1px] pointer-events-none ${
                    isOn ? 'opacity-90' : 'opacity-20'
                  }`}
                />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
};

export const PassTrafficLightPanel: React.FC<PassTrafficLightPanelProps> = ({
  status,
  onChange,
  compact = false,
}) => {
  const activeMeta = PASS_LIGHT_META[status];
  const activeStyle = LIGHT_STYLES[status];

  if (compact) {
    return (
      <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 space-y-3 shadow-xl">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3.5 min-w-0">
            <PhysicalTrafficLight
              status={status}
              onChange={onChange}
              orientation="horizontal"
              size="sm"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-black text-white">Restroom Pass Light</h3>
                <span
                  className={`px-2.5 py-0.5 rounded-lg font-black text-xs inline-flex items-center gap-1 ${activeStyle.badgeBg}`}
                >
                  {renderStatusIcon(status, 'w-3.5 h-3.5')}
                  <span>{activeMeta.label}</span>
                </span>
              </div>
              <p className={`text-sm sm:text-base font-extrabold ${activeStyle.textColor} mt-0.5`}>
                {activeMeta.description}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {PASS_LIGHT_ORDER.map((light) => {
            const meta = PASS_LIGHT_META[light];
            const isSelected = status === light;
            const style = LIGHT_STYLES[light];
            return (
              <button
                key={light}
                type="button"
                onClick={() => onChange(light)}
                className={`text-left rounded-xl border-2 px-3 py-2.5 transition-all flex items-center gap-2.5 ${
                  isSelected
                    ? style.activeCard
                    : 'bg-black border-neutral-800 text-neutral-300 hover:border-neutral-600 hover:text-white'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-5 h-5 rounded-full border-2 shrink-0 transition-all ${
                    isSelected ? style.activeLens : style.inactiveLens
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-sm font-black leading-tight flex items-center gap-1.5">
                    {renderStatusIcon(light, 'w-4 h-4 shrink-0')}
                    <span>{meta.label}</span>
                  </div>
                  <div className="text-xs font-semibold opacity-95 mt-0.5">
                    {meta.description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-5 sm:p-6 shadow-xl h-full flex flex-col justify-between">
      <div className="flex flex-col sm:flex-row items-center sm:items-stretch gap-5 flex-1">
        {/* Large Interactive Physical Stoplight */}
        <div className="flex flex-col items-center justify-center shrink-0">
          <PhysicalTrafficLight
            status={status}
            onChange={onChange}
            orientation="vertical"
            size="lg"
          />
          <span className="text-xs font-bold text-neutral-400 mt-2">
            Tap a light to switch
          </span>
        </div>

        {/* Large Student-Readable Status + Selector Cards */}
        <div className="flex-1 w-full flex flex-col justify-between gap-3 min-w-0">
          <div className="bg-black border border-neutral-800 rounded-2xl p-4 flex flex-col justify-center gap-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="text-xl sm:text-2xl font-black text-white">
                Restroom Pass Light
              </h3>
              <span
                className={`px-3 py-1 rounded-xl font-black text-xs sm:text-sm inline-flex items-center gap-1.5 ${activeStyle.badgeBg}`}
              >
                {renderStatusIcon(status, 'w-4 h-4')}
                <span>{activeMeta.label}</span>
              </span>
            </div>
            <p className={`text-lg sm:text-xl font-black ${activeStyle.textColor}`}>
              {activeMeta.description}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {PASS_LIGHT_ORDER.map((light) => {
              const meta = PASS_LIGHT_META[light];
              const isSelected = status === light;
              const style = LIGHT_STYLES[light];
              return (
                <button
                  key={light}
                  type="button"
                  onClick={() => onChange(light)}
                  className={`text-left rounded-xl border-2 px-3.5 py-2.5 transition-all flex items-center gap-3 ${
                    isSelected
                      ? style.activeCard
                      : 'bg-black border-neutral-800 text-neutral-300 hover:border-neutral-600 hover:text-white'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`w-6 h-6 rounded-full border-2 shrink-0 transition-all ${
                      isSelected ? style.activeLens : style.inactiveLens
                    }`}
                  />
                  <div className="min-w-0 flex-1 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                    <div className="text-base sm:text-lg font-black leading-tight flex items-center gap-1.5">
                      {renderStatusIcon(light, 'w-4 h-4 shrink-0')}
                      <span>{meta.label}</span>
                    </div>
                    <div className="text-xs sm:text-sm font-bold opacity-95">
                      {meta.description}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

interface PassTrafficLightBannerProps {
  status: PassLightStatus;
  onChange?: (status: PassLightStatus) => void;
}

export const PassTrafficLightBanner: React.FC<PassTrafficLightBannerProps> = ({
  status,
  onChange,
}) => {
  const meta = PASS_LIGHT_META[status];
  const style = LIGHT_STYLES[status];

  const bannerBorderBg =
    status === 'green'
      ? 'bg-emerald-950/60 border-emerald-400'
      : status === 'yellow'
        ? 'bg-yellow-950/50 border-yellow-400'
        : 'bg-rose-950/65 border-rose-500';

  return (
    <div
      className={`mb-2.5 border-2 ${bannerBorderBg} rounded-2xl px-4 py-3 shadow-lg flex flex-wrap items-center justify-between gap-4 shrink-0`}
    >
      <div className="flex items-center gap-4 min-w-0">
        <PhysicalTrafficLight
          status={status}
          onChange={onChange}
          orientation="horizontal"
          size="md"
        />

        <div className="flex items-center gap-3 flex-wrap min-w-0">
          <span
            className={`px-4 py-1.5 rounded-xl font-black text-sm sm:text-base lg:text-lg inline-flex items-center gap-2 shrink-0 ${style.badgeBg}`}
          >
            {renderStatusIcon(status, 'w-5 h-5')}
            <span className="uppercase tracking-wide">{meta.label}</span>
          </span>
          <span
            className={`font-black text-2xl sm:text-3xl lg:text-4xl leading-tight ${style.textColor} truncate`}
          >
            {meta.description}
          </span>
        </div>
      </div>

      {onChange && (
        <div className="flex items-center gap-2 shrink-0">
          {PASS_LIGHT_ORDER.map((light) => {
            const isSelected = status === light;
            const btnStyle = LIGHT_STYLES[light];
            return (
              <button
                key={light}
                type="button"
                onClick={() => onChange(light)}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-black border transition-all ${
                  isSelected
                    ? `${btnStyle.badgeBg} border-transparent shadow-sm`
                    : 'bg-black/80 text-neutral-300 border-neutral-700 hover:border-neutral-500'
                }`}
              >
                {PASS_LIGHT_META[light].shortLabel}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface PassTrafficLightProjectorCardProps {
  status: PassLightStatus;
  onChange: (status: PassLightStatus) => void;
}

export const PassTrafficLightProjectorCard: React.FC<PassTrafficLightProjectorCardProps> = ({
  status,
  onChange,
}) => {
  const meta = PASS_LIGHT_META[status];
  const style = LIGHT_STYLES[status];

  const cardSurface =
    status === 'green'
      ? 'bg-emerald-950/35 border-emerald-400'
      : status === 'yellow'
        ? 'bg-yellow-950/35 border-yellow-400'
        : 'bg-rose-950/40 border-rose-500';

  return (
    <div
      className={`h-full min-h-0 rounded-3xl border-2 ${cardSurface} p-4 sm:p-5 flex flex-col items-center justify-between gap-3 shadow-2xl overflow-y-auto`}
    >
      <div className="text-center space-y-1.5 shrink-0">
        <span
          className={`px-4 py-1 rounded-2xl font-black text-sm sm:text-base lg:text-lg inline-flex items-center gap-2 uppercase tracking-wide ${style.badgeBg}`}
        >
          {renderStatusIcon(status, 'w-4 h-4 sm:w-5 sm:h-5')}
          <span>{meta.label}</span>
        </span>
        <h2
          className={`text-2xl sm:text-3xl xl:text-4xl font-black leading-tight tracking-tight ${style.textColor}`}
        >
          {meta.description}
        </h2>
      </div>

      <div className="flex-1 min-h-0 flex items-center justify-center py-1">
        <PhysicalTrafficLight
          status={status}
          onChange={onChange}
          orientation="vertical"
          size="xl"
        />
      </div>

      <div className="w-full grid grid-cols-3 gap-2 shrink-0">
        {PASS_LIGHT_ORDER.map((light) => {
          const isSelected = status === light;
          const btnMeta = PASS_LIGHT_META[light];
          const btnStyle = LIGHT_STYLES[light];
          return (
            <button
              key={light}
              type="button"
              onClick={() => onChange(light)}
              className={`py-2.5 px-2.5 rounded-xl font-black text-xs sm:text-sm xl:text-base border-2 transition-all flex items-center justify-center gap-1.5 ${
                isSelected
                  ? `${btnStyle.badgeBg} border-transparent shadow-lg`
                  : 'bg-black/80 text-neutral-300 border-neutral-700 hover:border-neutral-500 hover:text-white'
              }`}
            >
              {renderStatusIcon(light, 'w-4 h-4 shrink-0')}
              <span>{btnMeta.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
