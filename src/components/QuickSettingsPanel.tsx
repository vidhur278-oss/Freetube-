import React from 'react';
import {
  Sun, Moon, Volume2, Eye,
  RotateCcw, Shield, Zap, Music, Play,
  Pause, X, Clock, Headphones, Film, EyeOff
} from 'lucide-react';
import { Video, ThemeMode } from '../types';
import { OledIcon } from './AppIcons';

interface QuickSettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  activeVideo: Video | null;
  isPlaying?: boolean;
  onTogglePlay?: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  volume: number;
  onVolumeChange: (vol: number) => void;
  brightness: number;
  onBrightnessChange: (b: number) => void;
  eyeComfort: boolean;
  onToggleEyeComfort: () => void;
  ambientGlow: boolean;
  onToggleAmbientGlow: () => void;
  sleepTimer: number | null; // selected preset in minutes
  sleepTimerSecondsLeft?: number | null;
  onSetSleepTimer: (mins: number | null) => void;
  loopVideo: boolean;
  onToggleLoop: () => void;
  audioOnly: boolean;
  onToggleAudioOnly: () => void;
  sponsorBlockEnabled?: boolean;
  onToggleSponsorBlock?: () => void;
  isIncognito?: boolean;
  onToggleIncognito?: () => void;
}

function formatCountdown(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const QuickSettingsPanel: React.FC<QuickSettingsPanelProps> = ({
  isOpen,
  onClose,
  activeVideo,
  isPlaying = false,
  onTogglePlay,
  theme,
  onToggleTheme,
  volume,
  onVolumeChange,
  brightness,
  onBrightnessChange,
  eyeComfort,
  onToggleEyeComfort,
  ambientGlow,
  onToggleAmbientGlow,
  sleepTimer,
  sleepTimerSecondsLeft,
  onSetSleepTimer,
  loopVideo,
  onToggleLoop,
  audioOnly,
  onToggleAudioOnly,
  sponsorBlockEnabled = true,
  onToggleSponsorBlock,
  isIncognito = false,
  onToggleIncognito,
}) => {
  if (!isOpen) return null;

  const isLight = theme === 'light';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-md animate-in fade-in duration-200 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-sm sm:max-w-md rounded-[36px] border p-5 sm:p-6 shadow-2xl backdrop-blur-3xl space-y-4 ${
          isLight
            ? 'bg-white/95 border-slate-200 text-slate-900'
            : 'bg-[#12151e]/95 border-white/[0.12] text-white'
        }`}
      >
        {/* Top Header */}
        <div className={`flex items-center justify-between border-b pb-3 ${isLight ? 'border-slate-200' : 'border-white/[0.08]'}`}>
          <div>
            <span className={`text-sm font-bold ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>Quick Controls</span>
            <p className={`text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Audio, Display & Live Playback</p>
          </div>
          <button
            onClick={onClose}
            className={`p-2 rounded-full transition-all active:scale-95 ${
              isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-600' : 'bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 hover:text-white'
            }`}
            title="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* Media Player Tile */}
        <div className={`rounded-3xl border p-3.5 flex items-center justify-between gap-3 ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/[0.04] border-white/[0.08]'
        }`}>
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-11 h-11 rounded-2xl bg-slate-900 border border-white/[0.1] overflow-hidden flex-shrink-0 flex items-center justify-center">
              {activeVideo ? (
                <img src={activeVideo.thumbnail} alt="" className="w-full h-full object-cover" />
              ) : (
                <Music size={20} className="text-slate-400" />
              )}
            </div>
            <div className="min-w-0">
              <p className={`text-xs font-bold truncate ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
                {activeVideo ? activeVideo.title : 'Not playing'}
              </p>
              <p className={`text-[11px] truncate ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {activeVideo ? activeVideo.channelTitle : 'Select a video'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              onClick={onTogglePlay}
              disabled={!activeVideo}
              className="w-10 h-10 rounded-2xl bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white flex items-center justify-center shadow-md active:scale-90 transition-all"
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause size={17} className="fill-white" /> : <Play size={17} className="fill-white ml-0.5" />}
            </button>
          </div>
        </div>

        {/* Dual Vertical Sliders: Brightness & Volume */}
        <div className="grid grid-cols-2 gap-3.5">
          {/* Brightness Slider */}
          <div className={`rounded-3xl border p-3.5 flex flex-col items-center justify-between h-40 ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/[0.04] border-white/[0.08]'
          }`}>
            <div className={`w-full flex justify-between items-center text-[11px] font-semibold ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
              <Sun size={15} className="text-amber-500" />
              <span className="tabular-nums">{Math.round(brightness * 100)}%</span>
            </div>
            <div className={`relative w-8 h-24 rounded-2xl overflow-hidden flex flex-col justify-end p-1 ${isLight ? 'bg-slate-200' : 'bg-white/10'}`}>
              <div
                className="w-full bg-amber-400 rounded-xl transition-all duration-150"
                style={{ height: `${brightness * 100}%` }}
              />
              <input
                type="range"
                min="0.2"
                max="1"
                step="0.05"
                value={brightness}
                onChange={(e) => onBrightnessChange(parseFloat(e.target.value))}
                className="absolute inset-0 opacity-0 cursor-pointer h-full w-full"
              />
            </div>
            <span className={`text-[10px] font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Brightness</span>
          </div>

          {/* Volume Slider */}
          <div className={`rounded-3xl border p-3.5 flex flex-col items-center justify-between h-40 ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/[0.04] border-white/[0.08]'
          }`}>
            <div className={`w-full flex justify-between items-center text-[11px] font-semibold ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
              <Volume2 size={15} className="text-blue-500" />
              <span className="tabular-nums">{Math.round(volume * 100)}%</span>
            </div>
            <div className={`relative w-8 h-24 rounded-2xl overflow-hidden flex flex-col justify-end p-1 ${isLight ? 'bg-slate-200' : 'bg-white/10'}`}>
              <div
                className="w-full bg-blue-500 rounded-xl transition-all duration-150"
                style={{ height: `${volume * 100}%` }}
              />
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={volume}
                onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                className="absolute inset-0 opacity-0 cursor-pointer h-full w-full"
              />
            </div>
            <span className={`text-[10px] font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Player Volume</span>
          </div>
        </div>

        {/* Circular Quick Toggles Grid — 100% real interactive controls */}
        <div className="grid grid-cols-4 gap-2.5 pt-1">
          {/* Dark / OLED / Light Toggle */}
          <div className="flex flex-col items-center gap-1">
            <button
              onClick={onToggleTheme}
              className={`w-12 h-12 rounded-full flex items-center justify-center border transition-all active:scale-90 ${
                theme !== 'light'
                  ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-600/30'
                  : 'bg-slate-100 border-slate-300 text-slate-700'
              }`}
            >
              {theme === 'oled' ? <OledIcon size={18} /> : theme === 'light' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <span className={`text-[10px] truncate font-medium ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
              {theme === 'oled' ? 'OLED' : theme === 'dark' ? 'Dark' : 'Light'}
            </span>
          </div>

          {/* Eye Comfort Toggle */}
          <div className="flex flex-col items-center gap-1">
            <button
              onClick={onToggleEyeComfort}
              className={`w-12 h-12 rounded-full flex items-center justify-center border transition-all active:scale-90 ${
                eyeComfort
                  ? 'bg-amber-500 border-amber-300 text-slate-950 shadow-lg shadow-amber-500/30'
                  : isLight ? 'bg-slate-100 border-slate-300 text-slate-600' : 'bg-white/[0.05] border-white/[0.1] text-slate-300'
              }`}
            >
              <Eye size={18} />
            </button>
            <span className={`text-[10px] truncate font-medium ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>Eye Comfort</span>
          </div>

          {/* Ambient Glow Toggle */}
          <div className="flex flex-col items-center gap-1">
            <button
              onClick={onToggleAmbientGlow}
              className={`w-12 h-12 rounded-full flex items-center justify-center border transition-all active:scale-90 ${
                ambientGlow
                  ? 'bg-purple-600 border-purple-400 text-white shadow-lg shadow-purple-600/30'
                  : isLight ? 'bg-slate-100 border-slate-300 text-slate-600' : 'bg-white/[0.05] border-white/[0.1] text-slate-300'
              }`}
            >
              <Film size={18} />
            </button>
            <span className={`text-[10px] truncate font-medium ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>Ambient</span>
          </div>

          {/* Sleep Timer Toggle (Live Countdown) */}
          <div className="flex flex-col items-center gap-1">
            <button
              onClick={() => {
                if (!sleepTimer) onSetSleepTimer(15);
                else if (sleepTimer === 15) onSetSleepTimer(30);
                else if (sleepTimer === 30) onSetSleepTimer(60);
                else onSetSleepTimer(null);
              }}
              className={`w-12 h-12 rounded-full flex items-center justify-center border transition-all active:scale-90 ${
                sleepTimer
                  ? 'bg-emerald-600 border-emerald-400 text-white shadow-lg shadow-emerald-600/30'
                  : isLight ? 'bg-slate-100 border-slate-300 text-slate-600' : 'bg-white/[0.05] border-white/[0.1] text-slate-300'
              }`}
            >
              <Clock size={18} />
            </button>
            <span className={`text-[10px] truncate font-medium tabular-nums ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
              {sleepTimerSecondsLeft && sleepTimerSecondsLeft > 0
                ? formatCountdown(sleepTimerSecondsLeft)
                : sleepTimer
                  ? `${sleepTimer}m`
                  : 'Sleep Off'}
            </span>
          </div>

          {/* Loop Video */}
          <div className="flex flex-col items-center gap-1">
            <button
              onClick={onToggleLoop}
              className={`w-12 h-12 rounded-full flex items-center justify-center border transition-all active:scale-90 ${
                loopVideo
                  ? 'bg-indigo-600 border-indigo-400 text-white shadow-lg shadow-indigo-600/30'
                  : isLight ? 'bg-slate-100 border-slate-300 text-slate-600' : 'bg-white/[0.05] border-white/[0.1] text-slate-300'
              }`}
            >
              <RotateCcw size={18} />
            </button>
            <span className={`text-[10px] truncate font-medium ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>Loop</span>
          </div>

          {/* Audio Only Mode */}
          <div className="flex flex-col items-center gap-1">
            <button
              onClick={onToggleAudioOnly}
              className={`w-12 h-12 rounded-full flex items-center justify-center border transition-all active:scale-90 ${
                audioOnly
                  ? 'bg-rose-600 border-rose-400 text-white shadow-lg shadow-rose-600/30'
                  : isLight ? 'bg-slate-100 border-slate-300 text-slate-600' : 'bg-white/[0.05] border-white/[0.1] text-slate-300'
              }`}
            >
              <Headphones size={18} />
            </button>
            <span className={`text-[10px] truncate font-medium ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>Audio Only</span>
          </div>

          {/* SponsorBlock Live Toggle */}
          <div className="flex flex-col items-center gap-1">
            <button
              onClick={onToggleSponsorBlock}
              className={`w-12 h-12 rounded-full flex items-center justify-center border transition-all active:scale-90 ${
                sponsorBlockEnabled
                  ? 'bg-emerald-600 border-emerald-400 text-white shadow-lg shadow-emerald-600/30'
                  : isLight ? 'bg-slate-100 border-slate-300 text-slate-600' : 'bg-white/[0.05] border-white/[0.1] text-slate-300'
              }`}
              title="Toggle SponsorBlock auto-skipping"
            >
              <Zap size={18} />
            </button>
            <span className={`text-[10px] truncate font-medium ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
              {sponsorBlockEnabled ? 'Skip On' : 'Skip Off'}
            </span>
          </div>

          {/* Incognito Live Toggle */}
          <div className="flex flex-col items-center gap-1">
            <button
              onClick={onToggleIncognito}
              className={`w-12 h-12 rounded-full flex items-center justify-center border transition-all active:scale-90 ${
                isIncognito
                  ? 'bg-purple-600 border-purple-400 text-white shadow-lg shadow-purple-600/30'
                  : isLight ? 'bg-slate-100 border-slate-300 text-slate-600' : 'bg-white/[0.05] border-white/[0.1] text-slate-300'
              }`}
              title="Toggle Incognito Session"
            >
              {isIncognito ? <EyeOff size={18} /> : <Shield size={18} />}
            </button>
            <span className={`text-[10px] truncate font-medium ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
              {isIncognito ? 'Incognito' : 'Standard'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
