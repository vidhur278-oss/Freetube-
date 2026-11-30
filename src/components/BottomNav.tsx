import React from 'react';
import { motion } from 'motion/react';
import { ViewTab, ThemeMode } from '../types';
import {
  HomeIcon,
  ExploreIcon,
  PlusIcon,
  SubscriptionsIcon,
  ProfileIcon,
} from './AppIcons';

interface BottomNavProps {
  activeTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  unreadSubsCount?: number;
  onOpenQuickAction?: () => void;
  theme?: ThemeMode;
  authUser?: { displayName: string | null; email: string | null; photoURL: string | null } | null;
  isIncognito?: boolean;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  unreadSubsCount = 0,
  onOpenQuickAction,
  theme = 'dark',
  authUser,
  isIncognito = false,
}) => {
  const isLight = theme === 'light';
  const isOled = theme === 'oled';
  const activeText = isLight ? 'text-red-600 font-semibold' : 'text-white font-semibold';
  const idleText = isLight ? 'text-zinc-500 hover:text-zinc-900' : 'text-zinc-400 hover:text-zinc-100';
  const userInitial = authUser ? (authUser.displayName || authUser.email || 'U').charAt(0).toUpperCase() : null;

  const renderActiveBar = (isActive: boolean) =>
    isActive ? (
      <motion.span
        layoutId="bottom-nav-active-pill"
        transition={{ type: 'spring', stiffness: 480, damping: 34 }}
        className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-[2.5px] rounded-full bg-red-600"
      />
    ) : null;

  return (
    <nav
      id="freetube-bottom-nav"
      className={`fixed bottom-0 left-0 right-0 h-16 border-t z-40 lg:hidden px-2 flex items-center justify-around select-none safe-area-bottom transition-colors duration-200 ${
        isLight
          ? 'bg-white/95 border-zinc-200 text-zinc-800 backdrop-blur-xl'
          : isOled
            ? 'bg-black/95 border-white/[0.1] text-zinc-100 backdrop-blur-xl'
            : 'bg-[#0b0d12]/95 border-white/[0.08] text-zinc-100 backdrop-blur-xl'
      }`}
    >
      {/* 1. Home */}
      <button
        id="bottom-nav-dashboard"
        onClick={() => onSelectTab('dashboard')}
        className={`relative flex-1 min-h-[44px] py-1.5 flex flex-col items-center justify-center gap-1 transition-colors duration-150 active:scale-90 ${
          activeTab === 'dashboard' ? activeText : idleText
        }`}
      >
        {renderActiveBar(activeTab === 'dashboard')}
        <motion.div
          animate={{ y: activeTab === 'dashboard' ? -1 : 0, scale: activeTab === 'dashboard' ? 1.07 : 1 }}
          transition={{ type: 'spring', stiffness: 460, damping: 28 }}
        >
          <HomeIcon
            size={21}
            filled={activeTab === 'dashboard'}
            className={activeTab === 'dashboard' ? 'text-red-600' : ''}
          />
        </motion.div>
        <span className="text-[10px] tracking-tight leading-none whitespace-nowrap">Home</span>
      </button>

      {/* 2. Explore */}
      <button
        id="bottom-nav-explore"
        onClick={() => onSelectTab('trending')}
        className={`relative flex-1 min-h-[44px] py-1.5 flex flex-col items-center justify-center gap-1 transition-colors duration-150 active:scale-90 ${
          activeTab === 'trending' ? activeText : idleText
        }`}
      >
        {renderActiveBar(activeTab === 'trending')}
        <motion.div
          animate={{ y: activeTab === 'trending' ? -1 : 0, scale: activeTab === 'trending' ? 1.07 : 1 }}
          transition={{ type: 'spring', stiffness: 460, damping: 28 }}
        >
          <ExploreIcon
            size={21}
            filled={activeTab === 'trending'}
            className={activeTab === 'trending' ? 'text-red-600' : ''}
          />
        </motion.div>
        <span className="text-[10px] tracking-tight leading-none whitespace-nowrap">Explore</span>
      </button>

      {/* 3. Center (+) Quick Add Action Button */}
      <div className="flex-1 flex items-center justify-center">
        <button
          id="bottom-nav-quick-add"
          onClick={onOpenQuickAction}
          className={`w-10 h-10 rounded-full border flex items-center justify-center active:scale-90 hover:rotate-90 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isLight
              ? 'border-zinc-300 bg-zinc-100 hover:bg-zinc-200 text-zinc-900'
              : 'border-white/15 bg-white/[0.08] hover:bg-white/[0.14] text-white'
          }`}
          title="Play URL or create playlist"
        >
          <PlusIcon size={21} />
        </button>
      </div>

      {/* 4. Subscriptions */}
      <button
        id="bottom-nav-subscriptions"
        onClick={() => onSelectTab('subscriptions')}
        className={`relative flex-1 min-h-[44px] py-1.5 flex flex-col items-center justify-center gap-1 transition-colors duration-150 active:scale-90 ${
          activeTab === 'subscriptions' ? activeText : idleText
        }`}
      >
        {renderActiveBar(activeTab === 'subscriptions')}
        <motion.div
          animate={{ y: activeTab === 'subscriptions' ? -1 : 0, scale: activeTab === 'subscriptions' ? 1.07 : 1 }}
          transition={{ type: 'spring', stiffness: 460, damping: 28 }}
          className="relative"
        >
          <SubscriptionsIcon
            size={21}
            filled={activeTab === 'subscriptions'}
            className={activeTab === 'subscriptions' ? 'text-red-600' : ''}
          />
          {unreadSubsCount > 0 && (
            <span
              className={`absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-red-600 ring-2 ${
                isLight ? 'ring-white' : isOled ? 'ring-black' : 'ring-[#0b0d12]'
              }`}
            />
          )}
        </motion.div>
        <span className="text-[10px] tracking-tight leading-none whitespace-nowrap">Subscriptions</span>
      </button>

      {/* 5. You / Library */}
      <button
        id="bottom-nav-profile"
        onClick={() => onSelectTab('profile')}
        className={`relative flex-1 min-h-[44px] py-1.5 flex flex-col items-center justify-center gap-1 transition-colors duration-150 active:scale-90 ${
          activeTab === 'profile' ? activeText : idleText
        }`}
      >
        {renderActiveBar(activeTab === 'profile')}
        <motion.div
          animate={{ y: activeTab === 'profile' ? -1 : 0, scale: activeTab === 'profile' ? 1.07 : 1 }}
          transition={{ type: 'spring', stiffness: 460, damping: 28 }}
        >
          {isIncognito ? (
            <div
              className={`w-6 h-6 rounded-full bg-zinc-800 border border-zinc-500/60 flex items-center justify-center text-[9px] font-bold text-white ${
                activeTab === 'profile' ? 'ring-2 ring-red-500' : ''
              }`}
            >
              Inc
            </div>
          ) : authUser?.photoURL ? (
            <img
              src={authUser.photoURL}
              alt={authUser.displayName || 'You'}
              referrerPolicy="no-referrer"
              className={`w-6 h-6 rounded-full object-cover ${
                activeTab === 'profile' ? 'ring-2 ring-red-600' : ''
              }`}
            />
          ) : userInitial ? (
            <div
              className={`w-6 h-6 rounded-full bg-red-600 flex items-center justify-center text-[11px] font-bold text-white ${
                activeTab === 'profile' ? 'ring-2 ring-red-500 ring-offset-1' : ''
              }`}
            >
              {userInitial}
            </div>
          ) : (
            <ProfileIcon
              size={21}
              filled={activeTab === 'profile'}
              className={activeTab === 'profile' ? 'text-red-600' : ''}
            />
          )}
        </motion.div>
        <span className="text-[10px] tracking-tight leading-none whitespace-nowrap">You</span>
      </button>
    </nav>
  );
};
