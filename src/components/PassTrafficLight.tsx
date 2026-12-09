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
    activeLamp: string;
    inactiveLamp: string;
    activeCard: string;
    textColor: string;
    badgeBg: string;
  }
> = {
  green: {
    activeLamp:
      'bg-emerald-400 border-emerald-200 shadow-[0_0_20px_rgba(52,211,153,0.95)] scale-105',
    inactiveLamp: 'bg-emerald-950/50 border-emerald-900/60 opacity-45',
    activeCard: 'bg-emerald-500/15 border-emerald-400 text-emerald-200 shadow-lg shadow-emerald-500/15',
    textColor: 'text-emerald-300',
    badgeBg: 'bg-emerald-400 text-black',
  },
  yellow: {
    activeLamp:
      'bg-yellow-400 border-yellow-100 shadow-[0_0_20px_rgba(250,204,21,0.95)] scale-105',
    inactiveLamp: 'bg-yellow-950/50 border-yellow-900/60 opacity-45',
    activeCard: 'bg-yellow-400/15 border-yellow-400 text-yellow-200 shadow-lg shadow-yellow-400/15',
    textColor: 'text-yellow-300',
    badgeBg: 'bg-yellow-400 text-black',
  },
  red: {
    activeLamp:
      'bg-rose-500 border-rose-200 shadow-[0_0_20px_rgba(244,63,94,0.95)] scale-105',
    inactiveLamp: 'bg-rose-950/50 border-rose-900/60 opacity-45',
    activeCard: 'bg-rose-500/15 border-rose-500 text-rose-200 shadow-lg shadow-rose-500/15',
    textColor: 'text-rose-300',
    badgeBg: 'bg-rose-500 text-white',
  },
};

function renderStatusIcon(status: PassLightStatus, className: string) {
  if (status === 'green') return <CheckCircle2 className={className} />;
  if (status === 'yellow') return <Clock className={className} />;
  return <OctagonAlert className={className} />;
}

export const PassTrafficLightPanel: React.FC<PassTrafficLightPanelProps> = ({
  status,
  onChange,
  compact = false,
}) => {
  const activeMeta = PASS_LIGHT_META[status];
  const activeStyle = LIGHT_STYLES[status];

  return (
    <div
      className={`bg-neutral-950 border border-neutral-800 rounded-2xl ${
        compact ? 'p-3.5 space-y-3' : 'p-5 sm:p-6 space-y-4'
      } shadow-xl`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          {/* Physical Traffic Signal Housing */}
          <div
            aria-label="Restroom Pass Traffic Light"
            className={`bg-black border border-neutral-700 rounded-2xl flex items-center gap-2 ${
              compact ? 'px-2.5 py-2' : 'px-3 py-2.5'
            }`}
          >
            {(['red', 'yellow', 'green'] as PassLightStatus[]).map((light) => {
              const isOn = status === light;
              const style = LIGHT_STYLES[light];
              return (
                <button
                  key={light}
                  type="button"
                  onClick={() => onChange(light)}
                  title={`${PASS_LIGHT_META[light].label}: ${PASS_LIGHT_META[light].description}`}
                  aria-label={`Set pass light to ${PASS_LIGHT_META[light].label}`}
                  className={`rounded-full border-2 transition-all cursor-pointer ${
                    compact ? 'w-5 h-5' : 'w-6 h-6 sm:w-7 sm:h-7'
                  } ${isOn ? style.activeLamp : style.inactiveLamp}`}
                />
              );
            })}
          </div>

          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className={`${compact ? 'text-base sm:text-lg' : 'text-xl'} font-black text-white`}>
                Restroom Pass Light
              </h3>
              <span
                className={`px-2.5 py-0.5 rounded-lg font-black text-xs inline-flex items-center gap-1 ${activeStyle.badgeBg}`}
              >
                {renderStatusIcon(status, 'w-3.5 h-3.5')}
                <span>{activeMeta.label}</span>
              </span>
            </div>
            <p className={`${compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'} font-bold ${activeStyle.textColor} mt-0.5`}>
              {activeMeta.description}
            </p>
          </div>
        </div>
      </div>

      <div className={`grid grid-cols-1 ${compact ? 'sm:grid-cols-3 gap-2' : 'md:grid-cols-3 gap-3'}`}>
        {PASS_LIGHT_ORDER.map((light) => {
          const meta = PASS_LIGHT_META[light];
          const isSelected = status === light;
          const style = LIGHT_STYLES[light];
          return (
            <button
              key={light}
              type="button"
              onClick={() => onChange(light)}
              className={`text-left rounded-xl border-2 transition-all flex items-center gap-3 ${
                compact ? 'px-3 py-2.5' : 'px-4 py-3.5'
              } ${
                isSelected
                  ? style.activeCard
                  : 'bg-black border-neutral-800 text-neutral-300 hover:border-neutral-600 hover:text-white'
              }`}
            >
              <span
                aria-hidden="true"
                className={`rounded-full border-2 shrink-0 transition-all ${
                  compact ? 'w-4 h-4' : 'w-5 h-5'
                } ${isSelected ? style.activeLamp : style.inactiveLamp}`}
              />
              <div className="min-w-0">
                <div className={`${compact ? 'text-sm' : 'text-base'} font-black leading-tight flex items-center gap-1.5`}>
                  {renderStatusIcon(light, 'w-4 h-4 shrink-0')}
                  <span>{meta.label}</span>
                </div>
                <div className={`${compact ? 'text-xs' : 'text-xs sm:text-sm'} font-semibold opacity-90 mt-0.5`}>
                  {meta.description}
                </div>
              </div>
            </button>
          );
        })}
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
      className={`mb-2 border-2 ${bannerBorderBg} rounded-2xl px-4 py-2.5 shadow-lg flex flex-wrap items-center justify-between gap-3 shrink-0`}
    >
      <div className="flex items-center gap-3.5 min-w-0">
        {/* Three-lens horizontal traffic signal */}
        <div className="bg-black border border-neutral-700 rounded-xl px-2.5 py-1.5 flex items-center gap-2 shrink-0">
          {(['red', 'yellow', 'green'] as PassLightStatus[]).map((light) => {
            const isOn = status === light;
            const lightStyle = LIGHT_STYLES[light];
            return onChange ? (
              <button
                key={light}
                type="button"
                onClick={() => onChange(light)}
                title={`${PASS_LIGHT_META[light].label}: ${PASS_LIGHT_META[light].description}`}
                aria-label={`Switch pass light to ${PASS_LIGHT_META[light].label}`}
                className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full border-2 transition-all cursor-pointer ${
                  isOn ? lightStyle.activeLamp : lightStyle.inactiveLamp
                }`}
              />
            ) : (
              <span
                key={light}
                className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full border-2 block ${
                  isOn ? lightStyle.activeLamp : lightStyle.inactiveLamp
                }`}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap min-w-0">
          <span
            className={`px-3 py-1 rounded-lg font-black text-xs sm:text-sm inline-flex items-center gap-1.5 shrink-0 ${style.badgeBg}`}
          >
            {renderStatusIcon(status, 'w-4 h-4')}
            <span className="uppercase tracking-wide">{meta.label}</span>
          </span>
          <span className={`font-black text-base sm:text-xl ${style.textColor} truncate`}>
            {meta.description}
          </span>
        </div>
      </div>

      {onChange && (
        <div className="flex items-center gap-1.5 shrink-0">
          {PASS_LIGHT_ORDER.map((light) => {
            const isSelected = status === light;
            const btnStyle = LIGHT_STYLES[light];
            return (
              <button
                key={light}
                type="button"
                onClick={() => onChange(light)}
                className={`px-2.5 py-1 rounded-lg text-xs font-black border transition-all ${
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
