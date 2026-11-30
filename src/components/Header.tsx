import React, { useState, useRef, useEffect } from 'react';
import { ThemeMode, ViewTab } from '../types';
import { apiFetch } from '../services/api';
import {
  BrandPlayMark,
  MenuIcon,
  BackArrowIcon,
  SearchIcon,
  CloseIcon,
  MicIcon,
  FiltersIcon,
  QuickControlsIcon,
  WatchLaterIcon,
  ArrowUpRightIcon,
  DevicePhoneIcon,
  SeriesFilmIcon,
  FastForwardIcon,
  GoogleGIcon,
  ShieldIcon,
} from './AppIcons';

interface HeaderProps {
  onToggleDrawer: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSearchSubmit: (query: string) => void;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  activeTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  activeVideoId?: string | null;
  onBack?: () => void;
  onOpenQuickSettings?: () => void;
  onOpenSearchFilters?: () => void;
  hasActiveFilters?: boolean;
  isIncognito?: boolean;
  onHomeClick?: () => void;
  onOpenDownloadApk?: () => void;
  authUser?: { displayName: string | null; email: string | null; photoURL: string | null } | null;
  onSignIn?: () => void;
  isAuthLoading?: boolean;
  recentSearches?: string[];
  onRemoveRecentSearch?: (term: string) => void;
  onClearRecentSearches?: () => void;
}

const DEFAULT_POPULAR_TOPICS = [
  'Trending Today',
  'Veritasium',
  'Kurzgesagt',
  'Marques Brownlee',
  'Fireship 100 seconds',
  'Lo-Fi Beats to Relax',
  'Technology Innovations',
];

export const Header: React.FC<HeaderProps> = ({
  onToggleDrawer,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  theme = 'dark',
  activeTab,
  onSelectTab,
  activeVideoId,
  onBack,
  onOpenQuickSettings,
  onOpenSearchFilters,
  hasActiveFilters = false,
  isIncognito = false,
  onHomeClick,
  onOpenDownloadApk,
  authUser,
  onSignIn,
  isAuthLoading = false,
  recentSearches = [],
  onRemoveRecentSearch,
  onClearRecentSearches,
}) => {
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [liveSuggestions, setLiveSuggestions] = useState<string[]>([]);
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setLiveSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch(`/api/suggest?q=${encodeURIComponent(searchQuery)}`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.suggestions)) {
            setLiveSuggestions(data.suggestions.slice(0, 7));
          }
        }
      } catch {}
    }, 150);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowSearchDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSubmit = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    onSearchSubmit(trimmed);
    setShowSearchDropdown(false);
  };

  const handleVoiceSearch = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.lang = 'en-US';
        recognition.start();
        setIsVoiceActive(true);
        recognition.onresult = (event: any) => {
          const transcript = event.results?.[0]?.[0]?.transcript;
          if (transcript) {
            onSearchChange(transcript);
            handleSubmit(transcript);
          }
          setIsVoiceActive(false);
        };
        recognition.onerror = () => setIsVoiceActive(false);
        recognition.onend = () => setIsVoiceActive(false);
      } catch {
        setIsVoiceActive(false);
      }
    } else {
      searchInputRef.current?.focus();
    }
  };

  const handleRemoveRecent = (item: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onRemoveRecentSearch?.(item);
  };

  const handleBrandClick = () => {
    if (onHomeClick) {
      onHomeClick();
    } else {
      onSelectTab('dashboard');
    }
  };

  const isLight = theme === 'light';
  const isOled = theme === 'oled';

  return (
    <header
      id="freetube-main-header"
      className={`sticky top-0 left-0 right-0 h-16 border-b z-40 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 select-none transition-colors duration-200 ${
        isLight
          ? 'bg-white border-zinc-200 text-zinc-900'
          : isOled
            ? 'bg-black border-white/[0.1] text-zinc-100'
            : 'bg-[#0b0d12] border-white/[0.08] text-zinc-100'
      }`}
    >
      {/* Left: Drawer Hamburger & Brand Wordmark */}
      <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
        {activeVideoId && onBack ? (
          <button
            id="header-back-btn"
            onClick={onBack}
            className={`p-2 rounded-full active:scale-95 transition-all duration-150 ${
              isLight
                ? 'text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100'
                : 'text-zinc-300 hover:text-white hover:bg-white/[0.08]'
            }`}
            title="Back"
          >
            <BackArrowIcon size={20} />
          </button>
        ) : (
          <button
            id="header-drawer-toggle-btn"
            onClick={onToggleDrawer}
            className={`p-2 rounded-full active:scale-95 transition-all duration-150 ${
              isLight
                ? 'text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100'
                : 'text-zinc-300 hover:text-white hover:bg-white/[0.08]'
            }`}
            title="Open Menu"
          >
            <MenuIcon size={20} />
          </button>
        )}

        <button
          type="button"
          onClick={handleBrandClick}
          className="flex items-center gap-2 cursor-pointer group active:scale-95 transition-transform"
          title="Go to Home"
        >
          <BrandPlayMark size={28} />
          <span className={`hidden sm:inline font-bold text-base tracking-tight whitespace-nowrap ${isLight ? 'text-zinc-950' : 'text-white'}`}>
            FreeTube
          </span>
        </button>
      </div>

      {/* Center: Clean Minimalist Search Bar */}
      <div ref={searchContainerRef} className="flex-1 max-w-2xl relative mx-1 sm:mx-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit(searchQuery);
          }}
          className="relative flex items-center"
        >
          <div className={`absolute left-3.5 pointer-events-none ${isLight ? 'text-zinc-400' : 'text-zinc-400'}`}>
            <SearchIcon size={16} />
          </div>

          <input
            ref={searchInputRef}
            id="freetube-search-input"
            type="text"
            placeholder="Search videos or paste link..."
            value={searchQuery}
            onFocus={() => setShowSearchDropdown(true)}
            onChange={(e) => onSearchChange(e.target.value)}
            className={`w-full h-10 pl-9 pr-20 sm:pl-10 sm:pr-28 rounded-full text-xs sm:text-sm outline-none transition-all duration-150 ${
              isLight
                ? 'bg-zinc-100 hover:bg-zinc-200/70 focus:bg-white border border-zinc-200 focus:border-red-500 text-zinc-900 placeholder-zinc-500'
                : 'bg-white/[0.06] hover:bg-white/[0.08] focus:bg-white/[0.1] border border-white/[0.09] focus:border-red-500/80 text-white placeholder-zinc-400'
            }`}
          />

          <div className="absolute right-2 flex items-center gap-0.5">
            {searchQuery && (
              <button
                type="button"
                id="search-clear-btn"
                onClick={() => {
                  onSearchChange('');
                  searchInputRef.current?.focus();
                }}
                className={`p-1.5 rounded-full active:scale-90 transition-all ${
                  isLight ? 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200' : 'text-zinc-400 hover:text-white hover:bg-white/[0.08]'
                }`}
                title="Clear search"
              >
                <CloseIcon size={14} />
              </button>
            )}

            <button
              type="button"
              id="search-mic-btn"
              onClick={handleVoiceSearch}
              className={`p-1.5 rounded-full transition-all active:scale-90 ${
                isVoiceActive
                  ? 'bg-red-600 text-white'
                  : isLight
                    ? 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.08]'
              }`}
              title="Voice search"
            >
              <MicIcon size={15} />
            </button>

            {onOpenSearchFilters && (
              <button
                type="button"
                id="search-filter-modal-btn"
                onClick={onOpenSearchFilters}
                className={`relative p-1.5 rounded-full transition-all active:scale-90 ${
                  hasActiveFilters
                    ? 'bg-red-600 text-white'
                    : isLight
                      ? 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200'
                      : 'text-zinc-400 hover:text-white hover:bg-white/[0.08]'
                }`}
                title="Search filters"
              >
                <FiltersIcon size={15} />
                {hasActiveFilters && (
                  <span className={`absolute -top-0.5 -right-0.5 w-2 h-2 bg-red-500 rounded-full ring-2 ${isLight ? 'ring-white' : 'ring-black'}`} />
                )}
              </button>
            )}

            {onOpenQuickSettings && (
              <button
                type="button"
                id="header-quick-controls-btn"
                onClick={onOpenQuickSettings}
                className={`p-1.5 rounded-full active:scale-90 transition-all hidden sm:block ${
                  isLight ? 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200' : 'text-zinc-400 hover:text-white hover:bg-white/[0.08]'
                }`}
                title="Playback & Display Controls"
              >
                <QuickControlsIcon size={15} />
              </button>
            )}
          </div>
        </form>

        {/* Dropdown Suggestions — full-width overlay on mobile, anchored below input on desktop */}
        {showSearchDropdown && (
          <div
            className={`fixed top-16 left-3 right-3 sm:absolute sm:top-12 sm:left-0 sm:right-0 rounded-2xl shadow-2xl p-2 z-50 text-xs border backdrop-blur-xl animate-in fade-in duration-150 ${
              isLight
                ? 'bg-white border-zinc-200 text-zinc-800'
                : isOled
                  ? 'bg-zinc-950 border-white/[0.12] text-zinc-200'
                  : 'bg-[#12151e] border-white/[0.12] text-zinc-200'
            }`}
          >
            {(() => {
              const queryEpMatch = searchQuery.match(/(?:ep|episode|ep\.|ep#|part|pt|#)?\s*([0-9]{1,5})/i);
              const epNum = queryEpMatch ? parseInt(queryEpMatch[1], 10) : null;
              if (epNum && epNum > 0 && epNum !== 2024 && epNum !== 2025 && epNum !== 2026 && epNum !== 1080 && epNum !== 720) {
                const prefix = searchQuery.replace(queryEpMatch[0], '').replace(/\s+/g, ' ').trim() || 'Series';
                return (
                  <div className="mb-2 p-2 rounded-xl bg-red-600/10 border border-red-500/25 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[11px] text-red-500 font-semibold truncate">
                      <SeriesFilmIcon size={14} className="flex-shrink-0" />
                      <span className="truncate">Episode {epNum}</span>
                    </div>
                    <button
                      onClick={() => {
                        const nextQ = `${prefix} episode ${epNum + 1}`.trim();
                        onSearchChange(nextQ);
                        handleSubmit(nextQ);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold text-[10px] flex items-center gap-1 transition-all"
                    >
                      <span>Search Ep {epNum + 1}</span>
                      <FastForwardIcon size={11} />
                    </button>
                  </div>
                );
              }
              return null;
            })()}

            {recentSearches.length > 0 && (
              <div className="mb-2">
                <div className={`flex items-center justify-between px-3 py-1 text-[11px] font-medium ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                  <span>{isIncognito ? 'Encrypted searches' : 'Recent searches'}</span>
                  <button
                    type="button"
                    onClick={() => onClearRecentSearches?.()}
                    className="hover:text-red-500 transition-colors"
                  >
                    Clear
                  </button>
                </div>
                {recentSearches.map((term) => (
                  <div
                    key={term}
                    onClick={() => {
                      onSearchChange(term);
                      handleSubmit(term);
                    }}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer group transition-colors ${
                      isLight ? 'hover:bg-zinc-100' : 'hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <WatchLaterIcon size={14} className="text-zinc-400" />
                      <span>{term}</span>
                    </div>
                    <button
                      onClick={(e) => handleRemoveRecent(term, e)}
                      className="text-zinc-400 hover:text-red-500 opacity-0 group-hover:opacity-100 p-1"
                    >
                      <CloseIcon size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div>
              <p className={`px-3 py-1 text-[11px] font-medium ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                {liveSuggestions.length > 0 ? 'Suggestions' : 'Popular topics'}
              </p>
              {(liveSuggestions.length > 0
                ? liveSuggestions
                : DEFAULT_POPULAR_TOPICS.filter((s) => !searchQuery || s.toLowerCase().includes(searchQuery.toLowerCase()))
              )
                .slice(0, 6)
                .map((sug) => (
                  <div
                    key={sug}
                    onClick={() => {
                      onSearchChange(sug);
                      handleSubmit(sug);
                    }}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer transition-colors ${
                      isLight ? 'hover:bg-zinc-100 hover:text-red-600' : 'hover:bg-white/[0.06] hover:text-red-400'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <SearchIcon size={14} className="text-zinc-400 flex-shrink-0" />
                      <span className="truncate">{sug}</span>
                    </div>
                    <ArrowUpRightIcon size={13} className="text-zinc-400" />
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Right: Minimal Quick Controls (Mobile/Desktop) & Clean Account Avatar */}
      <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
        {onOpenQuickSettings && (
          <button
            type="button"
            id="header-quick-controls-mobile-btn"
            onClick={onOpenQuickSettings}
            className={`p-2 rounded-full active:scale-90 transition-all sm:hidden ${
              isLight ? 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100' : 'text-zinc-300 hover:text-white hover:bg-white/[0.08]'
            }`}
            title="Playback & Display Controls"
          >
            <QuickControlsIcon size={18} />
          </button>
        )}

        <button
          type="button"
          id="header-profile-btn"
          onClick={() => onSelectTab('profile')}
          className="flex items-center p-1 cursor-pointer group relative active:scale-95 transition-transform rounded-full"
          title={
            isIncognito
              ? 'Incognito Mode Active · You'
              : authUser
                ? `${authUser.displayName || authUser.email} · Synced`
                : 'You · Sign in & Library'
          }
        >
          {isIncognito ? (
            <div className="w-8 h-8 rounded-full bg-zinc-800 border border-zinc-500/60 flex items-center justify-center text-white">
              <ShieldIcon size={15} />
            </div>
          ) : authUser?.photoURL ? (
            <div className="relative">
              <img
                src={authUser.photoURL}
                alt={authUser.displayName || 'Profile'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-white/15"
              />
              <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ${isLight ? 'ring-white' : 'ring-[#0b0d12]'}`} />
            </div>
          ) : authUser ? (
            <div className="relative w-8 h-8 rounded-full bg-red-600 flex items-center justify-center text-xs font-bold text-white">
              {(authUser.displayName || authUser.email || 'U').charAt(0).toUpperCase()}
              <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ${isLight ? 'ring-white' : 'ring-[#0b0d12]'}`} />
            </div>
          ) : (
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border transition-colors ${
                isLight
                  ? 'bg-zinc-100 border-zinc-300 text-zinc-700 hover:bg-zinc-200'
                  : 'bg-white/[0.08] border-white/[0.14] text-zinc-200 hover:bg-white/[0.14]'
              }`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="8" r="4" />
                <path d="M5 20a7 7 0 0 1 14 0" />
              </svg>
            </div>
          )}
        </button>
      </div>
    </header>
  );
};
