import React from 'react';
import { ViewTab, ThemeMode } from '../types';
import {
  BrandPlayMark,
  HomeIcon,
  ExploreIcon,
  SubscriptionsIcon,
  ChannelsIcon,
  ProfileIcon,
  WatchLaterIcon,
  HistoryIcon,
  PlaylistsIcon,
  SettingsIcon,
  InfoIcon,
  ShieldIcon,
  SunIcon,
  MoonIcon,
  OledIcon,
  CloseIcon,
  DevicePhoneIcon,
  ImportExportIcon,
  CloudSyncIcon,
} from './AppIcons';

interface NavigationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  unreadChannelsCount?: number;
  onOpenDownloadApk?: () => void;
  onOpenImportExport?: () => void;
  authUser?: { displayName: string | null; email: string | null } | null;
  isIncognito?: boolean;
}

export const NavigationDrawer: React.FC<NavigationDrawerProps> = ({
  isOpen,
  onClose,
  activeTab,
  onSelectTab,
  theme,
  onToggleTheme,
  unreadChannelsCount = 0,
  onOpenDownloadApk,
  onOpenImportExport,
  authUser,
  isIncognito = false,
}) => {
  const mainNav = [
    { id: 'dashboard' as ViewTab, label: 'Home', icon: HomeIcon },
    { id: 'trending' as ViewTab, label: 'Explore', icon: ExploreIcon },
    { id: 'subscriptions' as ViewTab, label: 'Subscriptions', icon: SubscriptionsIcon, badge: unreadChannelsCount },
    { id: 'channels' as ViewTab, label: 'Channels', icon: ChannelsIcon },
  ];

  const libraryNav = [
    { id: 'profile' as ViewTab, label: 'You & Analytics', icon: ProfileIcon },
    { id: 'watchLater' as ViewTab, label: 'Watch Later', icon: WatchLaterIcon },
    { id: 'history' as ViewTab, label: 'History', icon: HistoryIcon },
    { id: 'playlists' as ViewTab, label: 'Playlists', icon: PlaylistsIcon },
  ];

  const appNav = [
    { id: 'settings' as ViewTab, label: 'Settings', icon: SettingsIcon },
    { id: 'about' as ViewTab, label: 'About', icon: InfoIcon },
  ];

  const isLight = theme === 'light';
  const isOled = theme === 'oled';

  const navItemClass = (isActive: boolean) =>
    isLight
      ? isActive
        ? 'bg-red-50 text-red-700 font-semibold'
        : 'text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950'
      : isActive
        ? 'bg-red-600/15 text-white font-semibold'
        : 'text-zinc-300 hover:bg-white/[0.05] hover:text-white';

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden animate-in fade-in duration-200"
        />
      )}

      {/* Drawer Sidebar */}
      <aside
        id="freetube-navigation-drawer"
        className={`fixed top-0 bottom-0 left-0 w-72 border-r p-4 z-50 flex flex-col justify-between transition-all duration-300 lg:translate-x-0 ${
          isLight
            ? 'bg-white border-zinc-200 text-zinc-900'
            : isOled
              ? 'bg-black border-white/[0.1] text-zinc-100'
              : 'bg-[#0b0d12] border-white/[0.08] text-zinc-100'
        } ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Top Header inside Drawer */}
        <div className="overflow-y-auto scrollbar-none">
          <div className={`flex items-center justify-between px-2 py-2 mb-4 border-b ${isLight ? 'border-zinc-200' : 'border-white/[0.08]'}`}>
            <div className="flex items-center gap-2.5">
              <BrandPlayMark size={26} />
              <span className={`font-bold text-base tracking-tight whitespace-nowrap ${isLight ? 'text-zinc-950' : 'text-white'}`}>
                FreeTube
              </span>
            </div>

            <button
              onClick={onClose}
              className={`lg:hidden p-2 rounded-xl active:scale-90 transition-all ${
                isLight
                  ? 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
              }`}
              title="Close menu"
            >
              <CloseIcon size={18} />
            </button>
          </div>

          {/* Nav Section: Browse */}
          <div className="space-y-1 mb-5">
            <p className={`text-[11px] font-medium px-3 mb-1.5 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
              Browse
            </p>
            {mainNav.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  id={`drawer-tab-${item.id}`}
                  onClick={() => {
                    onSelectTab(item.id);
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] transition-all duration-150 active:scale-[0.98] ${navItemClass(isActive)}`}
                >
                  <div className="flex items-center gap-3.5">
                    <Icon
                      size={18}
                      filled={isActive}
                      className={isActive ? 'text-red-600' : isLight ? 'text-zinc-500' : 'text-zinc-400'}
                    />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </div>
                  {item.badge && item.badge > 0 ? (
                    <span className="px-2 py-0.5 rounded-full bg-red-600 text-[10px] font-bold text-white tabular-nums">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Nav Section: Library */}
          <div className={`space-y-1 mb-5 pt-3 border-t ${isLight ? 'border-zinc-100' : 'border-white/[0.06]'}`}>
            <p className={`text-[11px] font-medium px-3 mb-1.5 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
              Library
            </p>
            {libraryNav.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  id={`drawer-tab-${item.id}`}
                  onClick={() => {
                    onSelectTab(item.id);
                    onClose();
                  }}
                  className={`w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-[13px] transition-all duration-150 active:scale-[0.98] ${navItemClass(isActive)}`}
                >
                  <Icon
                    size={18}
                    filled={isActive}
                    className={isActive ? 'text-red-600' : isLight ? 'text-zinc-500' : 'text-zinc-400'}
                  />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Nav Section: Tools & Settings */}
          <div className={`space-y-1 pt-3 border-t ${isLight ? 'border-zinc-100' : 'border-white/[0.06]'}`}>
            <p className={`text-[11px] font-medium px-3 mb-1.5 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
              Tools &amp; Settings
            </p>
            {onOpenDownloadApk && (
              <button
                id="drawer-download-apk-btn"
                onClick={() => {
                  onOpenDownloadApk();
                  onClose();
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] border transition-all duration-150 active:scale-[0.98] mb-1 ${
                  isLight
                    ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-800'
                    : 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/25 text-emerald-300 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <DevicePhoneIcon size={17} className="text-emerald-500" />
                  <span className="font-semibold whitespace-nowrap">Android APK</span>
                </div>
              </button>
            )}

            {onOpenImportExport && (
              <button
                id="drawer-import-subs-btn"
                onClick={() => {
                  onOpenImportExport();
                  onClose();
                }}
                className={`w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-[13px] transition-all duration-150 active:scale-[0.98] ${navItemClass(false)}`}
              >
                <ImportExportIcon size={17} className="text-red-500" />
                <span className="whitespace-nowrap">Import / Export</span>
              </button>
            )}

            {appNav.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  id={`drawer-tab-${item.id}`}
                  onClick={() => {
                    onSelectTab(item.id);
                    onClose();
                  }}
                  className={`w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-[13px] transition-all duration-150 active:scale-[0.98] ${navItemClass(isActive)}`}
                >
                  <Icon
                    size={18}
                    className={isActive ? 'text-red-600' : isLight ? 'text-zinc-500' : 'text-zinc-400'}
                  />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Drawer Footer (Honest Session & Theme) */}
        <div className={`pt-4 border-t space-y-2.5 ${isLight ? 'border-zinc-200' : 'border-white/[0.08]'}`}>
          <div
            className={`p-3 border rounded-xl flex items-center gap-2.5 ${
              isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-white/[0.03] border-white/[0.08]'
            }`}
          >
            <div
              className={`w-8 h-8 rounded-lg border flex items-center justify-center flex-shrink-0 ${
                authUser
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500'
                  : isLight
                    ? 'bg-zinc-200/60 border-zinc-300 text-zinc-600'
                    : 'bg-white/[0.05] border-white/[0.08] text-zinc-400'
              }`}
            >
              {authUser ? <CloudSyncIcon size={16} /> : <ShieldIcon size={16} />}
            </div>
            <div className="min-w-0">
              <p className={`text-[11px] font-semibold truncate ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
                {isIncognito ? 'Incognito Session' : authUser ? 'Cloud Library Synced' : 'Guest Session'}
              </p>
              <p className={`text-[10px] truncate ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                {isIncognito
                  ? 'Encrypted local vault active'
                  : authUser
                    ? authUser.email || authUser.displayName || 'Connected account'
                    : 'Sign in to sync across devices'}
              </p>
            </div>
          </div>

          <button
            onClick={onToggleTheme}
            className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-all active:scale-95 ${
              isLight
                ? 'bg-zinc-100 hover:bg-zinc-200 border-zinc-200 text-zinc-800'
                : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-zinc-200 hover:text-white'
            }`}
          >
            {theme === 'light' ? (
              <SunIcon size={15} className="text-amber-500" />
            ) : theme === 'oled' ? (
              <OledIcon size={15} className="text-zinc-100" />
            ) : (
              <MoonIcon size={15} className="text-zinc-300" />
            )}
            <span className="capitalize whitespace-nowrap">
              {theme === 'oled' ? 'OLED Black' : `${theme} Mode`}
            </span>
          </button>
        </div>
      </aside>
    </>
  );
};
