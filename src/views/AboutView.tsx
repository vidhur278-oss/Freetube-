import React from 'react';
import { 
  Github, ShieldCheck,
  ExternalLink, Download,
  BookOpen, Bug, Smartphone
} from 'lucide-react';

import { ThemeMode } from '../types';

interface AboutViewProps {
  onOpenDownloadApk?: () => void;
  onOpenImportExport?: () => void;
  theme?: ThemeMode;
}

export const AboutView: React.FC<AboutViewProps> = ({
  onOpenDownloadApk,
  theme = 'dark',
}) => {
  const isLight = theme === 'light';
  return (
    <div id="freetube-about-view" className="space-y-6 max-w-3xl mx-auto pb-24">
      {/* App Badge Banner */}
      <div className={`p-6 sm:p-8 border rounded-3xl text-center space-y-4 relative overflow-hidden shadow-2xl ${
        isLight
          ? 'bg-white border-slate-200 text-slate-900'
          : 'bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border-slate-800/80 text-slate-100'
      }`}>
        <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-red-600 to-rose-500 flex items-center justify-center text-white font-black text-2xl mx-auto shadow-xl shadow-red-600/30 border border-white/20">
          FT
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center justify-center gap-2">
            FreeTube
          </h1>
          <p className={`text-xs sm:text-sm mt-1 max-w-md mx-auto ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
            Clean, customizable media player with SponsorBlock, Return YouTube Dislike, and distraction-free controls.
          </p>
        </div>

        {/* Prominent Direct APK Download Card right here */}
        {onOpenDownloadApk && (
          <div className="pt-2">
            <button
              id="about-download-apk-hero-btn"
              onClick={onOpenDownloadApk}
              className="inline-flex items-center gap-2.5 px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs sm:text-sm shadow-xl shadow-emerald-950/30 active:scale-95 transition-all"
            >
              <Smartphone size={18} />
              <span>Download FreeTube Android APK (.apk)</span>
              <Download size={16} />
            </button>
            <p className="text-[11px] text-emerald-500 mt-1.5 font-medium">
              arm64-v8a • Android WebView package
            </p>
          </div>
        )}
      </div>

      {/* Links & Community Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Source Code */}
        <a
          href="https://github.com/FreeTubeApp/FreeTube"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-start gap-3.5 p-4 rounded-3xl bg-slate-900/80 hover:bg-slate-900 border border-slate-800/80 hover:border-slate-700 transition-all group"
        >
          <div className="w-10 h-10 rounded-2xl bg-slate-800 flex items-center justify-center text-slate-200 group-hover:text-red-400 flex-shrink-0">
            <Github size={20} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-100 group-hover:text-red-400 transition-colors">
                Source Code
              </h3>
              <ExternalLink size={14} className="text-slate-500" />
            </div>
            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
              Licensed under AGPLv3. Free and open source on GitHub.
            </p>
          </div>
        </a>

        {/* Releases & Changelog */}
        <a
          href="https://github.com/jayanthc62-commits/God-s-eye/actions"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-start gap-3.5 p-4 rounded-3xl bg-slate-900/80 hover:bg-slate-900 border border-slate-800/80 hover:border-slate-700 transition-all group"
        >
          <div className="w-10 h-10 rounded-2xl bg-slate-800 flex items-center justify-center text-slate-200 group-hover:text-red-400 flex-shrink-0">
            <Download size={20} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-100 group-hover:text-red-400 transition-colors">
                GitHub Actions & APK Builds
              </h3>
              <ExternalLink size={14} className="text-slate-500" />
            </div>
            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
              Automated CI/CD build artifacts & release downloads.
            </p>
          </div>
        </a>

        {/* Help & Wiki */}
        <a
          href="https://docs.freetubeapp.io/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-start gap-3.5 p-4 rounded-3xl bg-slate-900/80 hover:bg-slate-900 border border-slate-800/80 hover:border-slate-700 transition-all group"
        >
          <div className="w-10 h-10 rounded-2xl bg-slate-800 flex items-center justify-center text-slate-200 group-hover:text-red-400 flex-shrink-0">
            <BookOpen size={20} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-100 group-hover:text-red-400 transition-colors">
                Documentation & FAQ
              </h3>
              <ExternalLink size={14} className="text-slate-500" />
            </div>
            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
              Setup guides, keyboard shortcuts, and proxy troubleshooting.
            </p>
          </div>
        </a>

        {/* Report a Problem */}
        <a
          href="https://github.com/FreeTubeApp/FreeTube/issues"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-start gap-3.5 p-4 rounded-3xl bg-slate-900/80 hover:bg-slate-900 border border-slate-800/80 hover:border-slate-700 transition-all group"
        >
          <div className="w-10 h-10 rounded-2xl bg-slate-800 flex items-center justify-center text-slate-200 group-hover:text-red-400 flex-shrink-0">
            <Bug size={20} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-100 group-hover:text-red-400 transition-colors">
                Report an Issue
              </h3>
              <ExternalLink size={14} className="text-slate-500" />
            </div>
            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
              Submit bug reports or request features on GitHub issues.
            </p>
          </div>
        </a>
      </div>

      {/* Privacy Manifesto Card */}
      <div className="p-5 bg-slate-900/90 border border-slate-800/80 rounded-3xl space-y-2">
        <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
          <ShieldCheck size={18} className="text-emerald-400" />
          Account &amp; Playback Controls
        </h2>
        <p className="text-xs text-slate-300 leading-relaxed">
          You control how your playback and library work: sign in with Google to sync Watch History, Watch Later, Liked Videos, Playlists, and Subscriptions via Cloud Firestore, enable Incognito Mode to pause tracking at any time, or switch between standard YouTube embeds (browser YouTube history sync) and privacy-enhanced Invidious/Piped mirrors.
        </p>
      </div>
    </div>
  );
};
