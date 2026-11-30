import React, { useState, useEffect, useMemo } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronRight,
  Cloud,
  Download,
  EyeOff,
  FolderUp,
  Lock,
  LogIn,
  LogOut,
  Moon,
  Play,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sun,
  Trash2,
  Youtube,
  Zap,
} from 'lucide-react';
import { FreeTubePreferences, ThemeMode, Video, WatchDurationDayLog } from '../types';
import { apiFetch } from '../services/api';
import { OledIcon, SubscriptionsIcon } from '../components/AppIcons';
import { formatHoursMins, UsageTimeSection } from '../components/UsageTimeSection';

type SettingsSectionId =
  | 'account'
  | 'stream'
  | 'sponsorblock'
  | 'distraction'
  | 'appearance'
  | 'playback'
  | 'privacy';

interface PingResult {
  name: string;
  url: string;
  type: string;
  region: string;
  reachable: boolean;
  status: number | null;
  pingMs: number | null;
}

interface SettingsViewProps {
  theme: ThemeMode;
  onSelectTheme: (mode: ThemeMode) => void;
  onClearAllData: () => void;
  onResetRecommendations?: () => void;
  onOpenDownloadApk?: () => void;
  onOpenImportExport?: () => void;
  preferences?: Partial<FreeTubePreferences>;
  onUpdatePreferences?: (prefs: Partial<FreeTubePreferences>) => void;
  authUser?: { uid: string; displayName: string | null; email: string | null; photoURL: string | null } | null;
  isAuthLoading?: boolean;
  onSignIn?: () => void;
  onSignOut?: () => void;
  // Usage Time & Wellbeing (moved into Settings -> Distraction-Free)
  historyVideos?: Video[];
  watchDurationLog?: Record<string, WatchDurationDayLog>;
  breakReminderMinutes?: number | null;
  onSetBreakReminder?: (mins: number | null) => void;
  bedtimeReminderEnabled?: boolean;
  onToggleBedtimeReminder?: () => void;
  // Encrypted Local Incognito Vault
  isIncognito?: boolean;
  onToggleIncognito?: () => void;
  hasIncognitoVaultData?: boolean;
  onEraseIncognitoVault?: () => Promise<void> | void;
  // Fast App Opening Intro
  introEnabled?: boolean;
  onToggleIntroEnabled?: () => void;
  onPreviewIntro?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  theme,
  onSelectTheme,
  onClearAllData,
  onResetRecommendations,
  onOpenDownloadApk,
  onOpenImportExport,
  preferences,
  onUpdatePreferences,
  authUser,
  isAuthLoading = false,
  onSignIn,
  onSignOut,
  historyVideos = [],
  watchDurationLog = {},
  breakReminderMinutes = null,
  onSetBreakReminder,
  bedtimeReminderEnabled = false,
  onToggleBedtimeReminder,
  isIncognito = false,
  onToggleIncognito,
  hasIncognitoVaultData = false,
  onEraseIncognitoVault,
  introEnabled = true,
  onToggleIntroEnabled,
  onPreviewIntro,
}) => {
  const isLight = theme === 'light';
  const [activeSection, setActiveSection] = useState<SettingsSectionId | null>(null);

  const defaultQuality = preferences?.defaultQuality || '1080p';
  const autoPlayNext = preferences?.autoPlayNext ?? true;
  const streamEngine = preferences?.streamEngine || 'youtube';
  const invidiousInstance = preferences?.invidiousInstance || 'https://inv.nadeko.net';
  const pipedInstance = preferences?.pipedInstance || 'https://piped.video';
  const sponsorBlock = preferences?.sponsorBlockEnabled ?? true;
  const sponsorCategories = preferences?.sponsorCategories || {
    sponsor: true,
    intro: true,
    outro: true,
    selfpromo: true,
    interaction: false,
  };
  const hideComments = preferences?.hideComments ?? false;
  const hideRelated = preferences?.hideRelated ?? false;
  const hideDislikes = preferences?.hideDislikes ?? false;
  const hideViews = preferences?.hideViews ?? false;
  const saveHistory = preferences?.saveHistory ?? true;
  const syncYouTubeHistory = preferences?.syncYouTubeHistory ?? true;

  const [isPinging, setIsPinging] = useState(false);
  const [pingResults, setPingResults] = useState<PingResult[]>([]);
  const [pingError, setPingError] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [recResetSuccess, setRecResetSuccess] = useState(false);
  const [vaultErasedSuccess, setVaultErasedSuccess] = useState(false);

  const commitPrefs = (patch: Partial<FreeTubePreferences>) => {
    onUpdatePreferences?.(patch);
    setSavedSuccess(true);
  };

  useEffect(() => {
    if (!savedSuccess) return;
    const t = setTimeout(() => setSavedSuccess(false), 1600);
    return () => clearTimeout(t);
  }, [savedSuccess]);

  const todayMinutes = useMemo(() => {
    const now = new Date();
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return Math.round(watchDurationLog[key]?.minutes || 0);
  }, [watchDurationLog]);

  const enabledSponsorCount = useMemo(
    () => Object.values(sponsorCategories).filter(Boolean).length,
    [sponsorCategories]
  );

  const handlePingInstances = async () => {
    setIsPinging(true);
    setPingError(null);
    try {
      const res = await apiFetch('/api/instances/ping');
      if (!res.ok) throw new Error('Ping request failed');
      const data = await res.json();
      const rawList = Array.isArray(data.results)
        ? data.results
        : [
            ...(Array.isArray(data.invidious) ? data.invidious : []),
            ...(Array.isArray(data.piped) ? data.piped : []),
          ];
      if (rawList.length > 0) {
        setPingResults(
          rawList.map((r: any) => ({
            name: String(r.name || r.url || 'Instance'),
            url: String(r.url || ''),
            type: String(r.type || 'proxy'),
            region: String(r.region || 'Global'),
            reachable: Boolean(r.reachable ?? r.online),
            status: r.status ?? null,
            pingMs: r.pingMs ?? null,
          }))
        );
      } else {
        setPingError('No proxy instances returned.');
      }
    } catch {
      setPingError('Unable to reach ping endpoint.');
    } finally {
      setIsPinging(false);
    }
  };

  const titleText = isLight ? 'text-slate-900' : 'text-slate-100';
  const subText = isLight ? 'text-slate-500' : 'text-slate-400';

  const groupCardClass = isLight
    ? 'bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden shadow-sm'
    : 'bg-white/[0.025] border border-white/[0.08] rounded-2xl divide-y divide-white/[0.06] overflow-hidden';

  const rowHoverClass = isLight ? 'hover:bg-slate-50' : 'hover:bg-white/[0.04]';

  const selectClass = isLight
    ? 'bg-slate-50 text-slate-900 rounded-xl px-3 py-2 text-xs outline-none border border-slate-300 font-medium'
    : 'bg-slate-900 text-slate-100 rounded-xl px-3 py-2 text-xs outline-none border border-white/[0.12] font-medium';

  const renderToggle = (checked: boolean, onClick: () => void, label: string) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onClick}
      className={`yt-press w-11 h-6 rounded-full p-0.5 transition-colors duration-200 flex-shrink-0 ${
        checked ? 'bg-red-600' : isLight ? 'bg-slate-300' : 'bg-slate-700'
      }`}
    >
      <div
        className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );

  const mainSections: {
    id: SettingsSectionId;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    iconBg: string;
  }[] = [
    {
      id: 'account',
      title: 'Account & Sync',
      subtitle: authUser ? `${authUser.email || authUser.displayName || 'Google Account'} · Synced` : 'Guest session',
      icon: <Cloud size={18} className="text-emerald-500" />,
      iconBg: isLight ? 'bg-emerald-50' : 'bg-emerald-500/12',
    },
    {
      id: 'stream',
      title: 'Stream Engine',
      subtitle:
        streamEngine === 'invidious'
          ? 'Invidious'
          : streamEngine === 'piped'
            ? 'Piped'
            : syncYouTubeHistory
              ? 'YouTube'
              : 'YouTube No-Cookie',
      icon: <Server size={18} className="text-red-500" />,
      iconBg: isLight ? 'bg-red-50' : 'bg-red-500/12',
    },
    {
      id: 'sponsorblock',
      title: 'SponsorBlock',
      subtitle: sponsorBlock ? `On · ${enabledSponsorCount} categories` : 'Off',
      icon: <Zap size={18} className="text-amber-500" />,
      iconBg: isLight ? 'bg-amber-50' : 'bg-amber-500/12',
    },
    {
      id: 'distraction',
      title: 'Distraction-Free',
      subtitle: `Usage time · Today ${formatHoursMins(todayMinutes)}`,
      icon: <EyeOff size={18} className="text-rose-500" />,
      iconBg: isLight ? 'bg-rose-50' : 'bg-rose-500/12',
    },
    {
      id: 'appearance',
      title: 'Appearance',
      subtitle: theme === 'oled' ? 'OLED Black' : theme === 'light' ? 'Light' : 'Dark',
      icon: <Moon size={18} className="text-indigo-500" />,
      iconBg: isLight ? 'bg-indigo-50' : 'bg-indigo-500/12',
    },
    {
      id: 'playback',
      title: 'Playback',
      subtitle: `${defaultQuality} · Autoplay ${autoPlayNext ? 'on' : 'off'}`,
      icon: <Sliders size={18} className="text-sky-500" />,
      iconBg: isLight ? 'bg-sky-50' : 'bg-sky-500/12',
    },
    {
      id: 'privacy',
      title: 'Privacy & Data',
      subtitle: isIncognito
        ? 'Incognito encrypted vault active'
        : saveHistory
          ? 'History on · Encrypted Incognito'
          : 'History paused',
      icon: <ShieldCheck size={18} className="text-emerald-500" />,
      iconBg: isLight ? 'bg-emerald-50' : 'bg-emerald-500/12',
    },
  ];

  const activeSectionMeta = activeSection ? mainSections.find((s) => s.id === activeSection) : null;

  return (
    <div id="freetube-settings-view" className="max-w-2xl mx-auto pb-24 space-y-5 animate-in fade-in duration-150">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2.5 min-w-0">
          {activeSection && (
            <button
              id="settings-back-btn"
              type="button"
              onClick={() => setActiveSection(null)}
              className={`yt-press w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 transition-colors ${
                isLight ? 'hover:bg-slate-200 text-slate-800' : 'hover:bg-white/[0.08] text-slate-200'
              }`}
              aria-label="Back to Settings"
            >
              <ArrowLeft size={20} />
            </button>
          )}
          <h1 className={`text-xl sm:text-2xl font-bold tracking-tight truncate ${titleText}`}>
            {activeSectionMeta ? activeSectionMeta.title : 'Settings'}
          </h1>
        </div>

        {savedSuccess && (
          <span className="flex items-center gap-1 text-xs font-semibold text-emerald-500 whitespace-nowrap flex-shrink-0 animate-in fade-in">
            <Check size={14} /> Saved
          </span>
        )}
      </div>

      {/* ROOT VERTICAL MENU */}
      {!activeSection && (
        <div className="space-y-4 ft-view-enter">
          <div className={groupCardClass}>
            {mainSections.map((sec) => (
              <button
                key={sec.id}
                id={`settings-row-${sec.id}`}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                className={`yt-press-subtle w-full px-4 py-3.5 min-h-[64px] flex items-center justify-between gap-3 text-left transition-colors ${rowHoverClass}`}
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${sec.iconBg}`}>
                    {sec.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-semibold truncate ${titleText}`}>{sec.title}</p>
                    <p className={`text-xs truncate mt-0.5 ${subText}`}>{sec.subtitle}</p>
                  </div>
                </div>
                <ChevronRight size={17} className={`flex-shrink-0 ${subText}`} />
              </button>
            ))}
          </div>

          {(onOpenImportExport || onOpenDownloadApk) && (
            <div className={groupCardClass}>
              {onOpenImportExport && (
                <button
                  type="button"
                  onClick={onOpenImportExport}
                  className={`yt-press-subtle w-full px-4 py-3.5 min-h-[60px] flex items-center justify-between gap-3 text-left transition-colors ${rowHoverClass}`}
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${isLight ? 'bg-slate-100 text-slate-700' : 'bg-white/[0.06] text-slate-200'}`}>
                      <SubscriptionsIcon size={18} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-semibold truncate ${titleText}`}>Import Subscriptions</p>
                      <p className={`text-xs truncate mt-0.5 ${subText}`}>Takeout, NewPipe & OPML</p>
                    </div>
                  </div>
                  <FolderUp size={16} className={`flex-shrink-0 ${subText}`} />
                </button>
              )}

              {onOpenDownloadApk && (
                <button
                  type="button"
                  onClick={onOpenDownloadApk}
                  className={`yt-press-subtle w-full px-4 py-3.5 min-h-[60px] flex items-center justify-between gap-3 text-left transition-colors ${rowHoverClass}`}
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${isLight ? 'bg-slate-100 text-slate-700' : 'bg-white/[0.06] text-slate-200'}`}>
                      <Smartphone size={18} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-semibold truncate ${titleText}`}>Android APK</p>
                      <p className={`text-xs truncate mt-0.5 ${subText}`}>Install package</p>
                    </div>
                  </div>
                  <Download size={16} className={`flex-shrink-0 ${subText}`} />
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* 1. ACCOUNT & SYNC */}
      {activeSection === 'account' && (
        <div className={`${groupCardClass} ft-slide-in-right`}>
          <div className="px-4 py-4 flex items-center justify-between gap-3 min-h-[72px]">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {authUser?.photoURL ? (
                <img
                  src={authUser.photoURL}
                  alt={authUser.displayName || 'Account'}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover flex-shrink-0 border border-emerald-500/30"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-red-600/15 border border-red-500/30 text-red-500 flex items-center justify-center font-bold flex-shrink-0">
                  {authUser ? (authUser.displayName || authUser.email || 'U').charAt(0).toUpperCase() : 'G'}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-semibold truncate ${titleText}`}>
                  {authUser ? authUser.displayName || 'Google Account' : 'Guest Session'}
                </p>
                <p className={`text-xs truncate mt-0.5 ${subText}`}>
                  {authUser ? authUser.email : 'Not signed in'}
                </p>
              </div>
            </div>

            {!authUser && onSignIn ? (
              <button
                type="button"
                onClick={onSignIn}
                disabled={isAuthLoading}
                className="yt-press px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold flex items-center gap-1.5 flex-shrink-0 disabled:opacity-60 whitespace-nowrap"
              >
                <LogIn size={14} />
                <span>{isAuthLoading ? 'Connecting...' : 'Sign in'}</span>
              </button>
            ) : authUser && onSignOut ? (
              <button
                type="button"
                onClick={onSignOut}
                className={`yt-press px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 flex-shrink-0 whitespace-nowrap ${
                  isLight
                    ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
                    : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.1] text-slate-200'
                }`}
              >
                <LogOut size={14} />
                <span>Sign out</span>
              </button>
            ) : null}
          </div>

          <div className="px-4 py-3.5 flex items-center justify-between gap-3 min-h-[64px]">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <Youtube size={18} className="text-red-500 flex-shrink-0" />
              <div className="min-w-0">
                <p className={`text-sm font-medium truncate ${titleText}`}>Sync YouTube History</p>
                <p className={`text-xs truncate ${subText}`}>Standard YouTube embed</p>
              </div>
            </div>
            {renderToggle(
              syncYouTubeHistory,
              () => commitPrefs({ syncYouTubeHistory: !syncYouTubeHistory }),
              'Sync YouTube History'
            )}
          </div>
        </div>
      )}

      {/* 2. STREAM ENGINE */}
      {activeSection === 'stream' && (
        <div className="space-y-4 ft-slide-in-right">
          <div className={groupCardClass}>
            <div className="px-4 py-3.5 flex items-center justify-between gap-3 min-h-[64px]">
              <div className="min-w-0">
                <p className={`text-sm font-medium ${titleText}`}>Primary Engine</p>
                <p className={`text-xs ${subText}`}>Playback source</p>
              </div>
              <select
                value={streamEngine}
                onChange={(e) => commitPrefs({ streamEngine: e.target.value as 'youtube' | 'invidious' | 'piped' })}
                className={selectClass}
              >
                <option value="youtube">
                  {syncYouTubeHistory ? 'YouTube' : 'YouTube (No-Cookie)'}
                </option>
                <option value="invidious">Invidious</option>
                <option value="piped">Piped</option>
              </select>
            </div>

            {streamEngine === 'invidious' && (
              <div className="px-4 py-3.5 flex items-center justify-between gap-3 min-h-[64px]">
                <div className="min-w-0">
                  <p className={`text-sm font-medium ${titleText}`}>Invidious Host</p>
                  <p className={`text-xs ${subText}`}>Mirror instance</p>
                </div>
                <select
                  value={invidiousInstance}
                  onChange={(e) => commitPrefs({ invidiousInstance: e.target.value })}
                  className={selectClass}
                >
                  <option value="https://inv.nadeko.net">inv.nadeko.net</option>
                  <option value="https://invidious.nerdvpn.de">invidious.nerdvpn.de</option>
                  <option value="https://yewtu.be">yewtu.be</option>
                </select>
              </div>
            )}

            {streamEngine === 'piped' && (
              <div className="px-4 py-3.5 flex items-center justify-between gap-3 min-h-[64px]">
                <div className="min-w-0">
                  <p className={`text-sm font-medium ${titleText}`}>Piped Host</p>
                  <p className={`text-xs ${subText}`}>Proxy instance</p>
                </div>
                <select
                  value={pipedInstance}
                  onChange={(e) => commitPrefs({ pipedInstance: e.target.value })}
                  className={selectClass}
                >
                  <option value="https://piped.video">piped.video</option>
                  <option value="https://pipedapi.kavin.rocks">pipedapi.kavin.rocks</option>
                </select>
              </div>
            )}

            <div className="px-4 py-3.5 flex items-center justify-between gap-3 min-h-[60px]">
              <div className="min-w-0">
                <p className={`text-sm font-medium ${titleText}`}>Instance Latency</p>
                <p className={`text-xs ${subText}`}>Check mirror speed</p>
              </div>
              <button
                type="button"
                onClick={handlePingInstances}
                disabled={isPinging}
                className={`yt-press flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold disabled:opacity-60 flex-shrink-0 ${
                  isLight
                    ? 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-800'
                    : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.1] text-slate-200'
                }`}
              >
                <RefreshCw size={13} className={isPinging ? 'animate-spin text-red-500' : ''} />
                <span>{isPinging ? 'Testing...' : 'Test Ping'}</span>
              </button>
            </div>
          </div>

          {pingError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-400 flex items-center gap-2">
              <AlertCircle size={14} />
              <span>{pingError}</span>
            </div>
          )}

          {pingResults.length > 0 && (
            <div className={groupCardClass}>
              {pingResults.map((r) => (
                <div key={r.url} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                  <span className={`truncate font-medium ${titleText}`}>
                    {r.name} <span className={subText}>· {r.region}</span>
                  </span>
                  <span className={`font-mono tabular-nums font-semibold flex-shrink-0 ${r.reachable ? 'text-emerald-500' : 'text-rose-400'}`}>
                    {r.reachable && r.pingMs !== null ? `${r.pingMs} ms` : 'Offline'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. SPONSORBLOCK */}
      {activeSection === 'sponsorblock' && (
        <div className="space-y-4 ft-slide-in-right">
          <div className={groupCardClass}>
            <div className="px-4 py-3.5 flex items-center justify-between gap-3 min-h-[64px]">
              <div className="min-w-0">
                <p className={`text-sm font-semibold ${titleText}`}>Enable SponsorBlock</p>
                <p className={`text-xs ${subText}`}>Auto-skip segments</p>
              </div>
              {renderToggle(
                sponsorBlock,
                () => commitPrefs({ sponsorBlockEnabled: !sponsorBlock }),
                'Enable SponsorBlock'
              )}
            </div>
          </div>

          {sponsorBlock && (
            <div className={groupCardClass}>
              {[
                { id: 'sponsor', label: 'Sponsors', desc: 'Paid promotions' },
                { id: 'intro', label: 'Intros', desc: 'Title animations' },
                { id: 'outro', label: 'Outros', desc: 'Endcards & credits' },
                { id: 'selfpromo', label: 'Self-Promo', desc: 'Merch & channel plugs' },
                { id: 'interaction', label: 'Reminders', desc: 'Like & subscribe prompts' },
              ].map((cat) => {
                const checked = (sponsorCategories as Record<string, boolean>)[cat.id] ?? true;
                return (
                  <div key={cat.id} className="px-4 py-3.5 flex items-center justify-between gap-3 min-h-[60px]">
                    <div className="min-w-0">
                      <p className={`text-sm font-medium ${titleText}`}>{cat.label}</p>
                      <p className={`text-xs ${subText}`}>{cat.desc}</p>
                    </div>
                    {renderToggle(
                      checked,
                      () =>
                        commitPrefs({
                          sponsorCategories: {
                            ...sponsorCategories,
                            [cat.id]: !checked,
                          },
                        }),
                      cat.label
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 4. DISTRACTION-FREE (INCLUDES USAGE TIME MOVED FROM YOU TAB) */}
      {activeSection === 'distraction' && (
        <div className="space-y-6 ft-slide-in-right">
          <UsageTimeSection
            theme={theme}
            historyVideos={historyVideos}
            watchDurationLog={watchDurationLog}
            breakReminderMinutes={breakReminderMinutes}
            onSetBreakReminder={onSetBreakReminder}
            bedtimeReminderEnabled={bedtimeReminderEnabled}
            onToggleBedtimeReminder={onToggleBedtimeReminder}
          />

          <div className="space-y-2.5">
            <h3 className={`text-xs font-semibold px-1 ${subText}`}>Interface Elements</h3>
            <div className={groupCardClass}>
              {[
                { key: 'hideComments' as const, value: hideComments, title: 'Hide Comments' },
                { key: 'hideRelated' as const, value: hideRelated, title: 'Hide Up Next' },
                { key: 'hideDislikes' as const, value: hideDislikes, title: 'Hide Dislikes' },
                { key: 'hideViews' as const, value: hideViews, title: 'Hide View Counts' },
              ].map((item) => (
                <div key={item.key} className="px-4 py-3.5 flex items-center justify-between gap-3 min-h-[58px]">
                  <p className={`text-sm font-medium ${titleText}`}>{item.title}</p>
                  {renderToggle(
                    item.value,
                    () => commitPrefs({ [item.key]: !item.value }),
                    item.title
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. APPEARANCE */}
      {activeSection === 'appearance' && (
        <div className="space-y-4 ft-slide-in-right">
          <div className={groupCardClass}>
            {[
              {
                id: 'dark' as ThemeMode,
                label: 'Dark',
                desc: 'Slate dark',
                icon: <Moon size={18} className="text-indigo-400" />,
              },
              {
                id: 'oled' as ThemeMode,
                label: 'OLED Black',
                desc: 'True black',
                icon: <OledIcon size={18} className="text-rose-400" />,
              },
              {
                id: 'light' as ThemeMode,
                label: 'Light',
                desc: 'Daytime mode',
                icon: <Sun size={18} className="text-amber-500" />,
              },
            ].map((opt) => {
              const selected = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectTheme(opt.id)}
                  className={`yt-press-subtle w-full px-4 py-3.5 min-h-[64px] flex items-center justify-between gap-3 text-left transition-colors ${rowHoverClass}`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${isLight ? 'bg-slate-100' : 'bg-white/[0.06]'}`}>
                      {opt.icon}
                    </div>
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold ${titleText}`}>{opt.label}</p>
                      <p className={`text-xs ${subText}`}>{opt.desc}</p>
                    </div>
                  </div>
                  {selected && <Check size={18} className="text-red-500 flex-shrink-0" />}
                </button>
              );
            })}
          </div>

          {(onToggleIntroEnabled || onPreviewIntro) && (
            <div className={groupCardClass}>
              {onToggleIntroEnabled && (
                <div className="px-4 py-3.5 flex items-center justify-between gap-3 min-h-[64px]">
                  <div className="min-w-0">
                    <p className={`text-sm font-semibold ${titleText}`}>App Opening Intro</p>
                    <p className={`text-xs ${subText}`}>Fast cinema intro on launch</p>
                  </div>
                  {renderToggle(introEnabled, onToggleIntroEnabled, 'App Opening Intro')}
                </div>
              )}
              {onPreviewIntro && (
                <button
                  id="settings-preview-intro-btn"
                  type="button"
                  onClick={onPreviewIntro}
                  className={`yt-press-subtle w-full px-4 py-3.5 min-h-[60px] flex items-center justify-between gap-3 text-left transition-colors ${rowHoverClass}`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${isLight ? 'bg-red-50 text-red-600' : 'bg-red-500/15 text-red-400'}`}>
                      <Play size={16} className="fill-current ml-0.5" />
                    </div>
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold ${titleText}`}>Preview Opening</p>
                      <p className={`text-xs ${subText}`}>Play visual &amp; sound signature</p>
                    </div>
                  </div>
                  <ChevronRight size={17} className={`flex-shrink-0 ${subText}`} />
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* 6. PLAYBACK */}
      {activeSection === 'playback' && (
        <div className={`${groupCardClass} ft-slide-in-right`}>
          <div className="px-4 py-3.5 flex items-center justify-between gap-3 min-h-[64px]">
            <div className="min-w-0">
              <p className={`text-sm font-medium ${titleText}`}>Default Quality</p>
              <p className={`text-xs ${subText}`}>Start resolution</p>
            </div>
            <select
              value={defaultQuality}
              onChange={(e) => commitPrefs({ defaultQuality: e.target.value as FreeTubePreferences['defaultQuality'] })}
              className={selectClass}
            >
              <option value="1080p">1080p HD</option>
              <option value="720p">720p HD</option>
              <option value="480p">480p</option>
              <option value="Auto">Auto</option>
            </select>
          </div>

          <div className="px-4 py-3.5 flex items-center justify-between gap-3 min-h-[64px]">
            <div className="min-w-0">
              <p className={`text-sm font-medium ${titleText}`}>Autoplay Next</p>
              <p className={`text-xs ${subText}`}>Continue queue automatically</p>
            </div>
            {renderToggle(
              autoPlayNext,
              () => commitPrefs({ autoPlayNext: !autoPlayNext }),
              'Autoplay Next'
            )}
          </div>
        </div>
      )}

      {/* 7. PRIVACY & DATA */}
      {activeSection === 'privacy' && (
        <div className="space-y-4 ft-slide-in-right">
          {/* Encrypted Local Incognito Vault Controls */}
          <div className={groupCardClass}>
            {onToggleIncognito && (
              <div className="px-4 py-3.5 flex items-center justify-between gap-3 min-h-[64px]">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <Lock size={17} className={isIncognito ? 'text-purple-400 flex-shrink-0' : `${subText} flex-shrink-0`} />
                  <div className="min-w-0">
                    <p className={`text-sm font-medium ${titleText}`}>Incognito Mode</p>
                    <p className={`text-xs truncate ${subText}`}>AES-256 local encrypted vault</p>
                  </div>
                </div>
                {renderToggle(isIncognito, onToggleIncognito, 'Incognito Mode')}
              </div>
            )}

            {onEraseIncognitoVault && (
              <div className="px-4 py-3.5 flex items-center justify-between gap-3 min-h-[64px]">
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-medium ${titleText}`}>Erase Incognito Vault</p>
                  <p className={`text-xs truncate ${subText}`}>
                    {hasIncognitoVaultData ? 'Wipe encrypted vault & key' : 'Vault is empty'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await onEraseIncognitoVault();
                    setVaultErasedSuccess(true);
                    setTimeout(() => setVaultErasedSuccess(false), 2200);
                  }}
                  className={`yt-press px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 flex-shrink-0 ${
                    vaultErasedSuccess
                      ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                      : isLight
                        ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
                        : 'bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 border-white/[0.1]'
                  }`}
                >
                  {vaultErasedSuccess ? <Check size={14} /> : <Trash2 size={14} />}
                  <span>{vaultErasedSuccess ? 'Erased' : 'Erase'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Standard History & Data Controls */}
          <div className={groupCardClass}>
            <div className="px-4 py-3.5 flex items-center justify-between gap-3 min-h-[64px]">
              <div className="min-w-0">
                <p className={`text-sm font-medium ${titleText}`}>Record Watch History</p>
                <p className={`text-xs ${subText}`}>Save playback progress</p>
              </div>
              {renderToggle(
                saveHistory,
                () => commitPrefs({ saveHistory: !saveHistory }),
                'Record Watch History'
              )}
            </div>

            {onResetRecommendations && (
              <div className="px-4 py-3.5 flex items-center justify-between gap-3 min-h-[64px]">
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-medium ${titleText}`}>Reset Feed Taste</p>
                  <p className={`text-xs truncate ${subText}`}>
                    {isIncognito ? 'Clear Incognito feed profile' : 'Clear learned topics & hidden items'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onResetRecommendations();
                    setRecResetSuccess(true);
                    setTimeout(() => setRecResetSuccess(false), 2200);
                  }}
                  className={`yt-press px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 flex-shrink-0 ${
                    recResetSuccess
                      ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                      : isLight
                        ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
                        : 'bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 border-white/[0.1]'
                  }`}
                >
                  {recResetSuccess ? <Check size={14} /> : <RotateCcw size={14} />}
                  <span>{recResetSuccess ? 'Done' : 'Reset'}</span>
                </button>
              </div>
            )}

            <div className="px-4 py-3.5 flex items-center justify-between gap-3 min-h-[64px]">
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-semibold ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>Clear All App Data</p>
                <p className={`text-xs truncate ${subText}`}>Reset library, vault & preferences</p>
              </div>
              <button
                type="button"
                onClick={onClearAllData}
                className="yt-press px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-semibold rounded-xl text-xs transition-colors flex-shrink-0"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
