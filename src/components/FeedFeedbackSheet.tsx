import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  EyeOff,
  Film,
  Hash,
  RefreshCw,
  Sparkles,
  Tag,
  ThumbsUp,
  User,
  UserX,
  X,
} from 'lucide-react';
import { NotInterestedReason, ThemeMode, Video, VideoSignalChip } from '../types';
import { recommendationEngine } from '../services/recommendationEngine';

export type FeedFeedbackMode = 'more' | 'not_interested';

interface FeedFeedbackSheetProps {
  isOpen: boolean;
  mode: FeedFeedbackMode;
  video: Video | null;
  theme?: ThemeMode;
  onClose: () => void;
  onApplyShowMore: (video: Video, selectedChips: VideoSignalChip[], refreshNow: boolean) => void;
  onApplyNotInterestedReason: (video: Video, reason: NotInterestedReason) => void;
  onBlockChannel?: (channelId: string, channelTitle: string) => void;
}

export const FeedFeedbackSheet: React.FC<FeedFeedbackSheetProps> = ({
  isOpen,
  mode,
  video,
  theme = 'dark',
  onClose,
  onApplyShowMore,
  onApplyNotInterestedReason,
  onBlockChannel,
}) => {
  const isLight = theme === 'light';
  const signals = useMemo(() => (video ? recommendationEngine.extractVideoSignals(video) : []), [video]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!isOpen || !video) return;
    const defaults = new Set(signals.filter((s) => s.defaultSelected).map((s) => s.id));
    if (defaults.size === 0 && signals.length > 0) {
      defaults.add(signals[0].id);
    }
    setSelectedIds(defaults);
  }, [isOpen, video, signals]);

  if (!isOpen || !video) return null;

  const toggleChip = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectedChips = signals.filter((s) => selectedIds.has(s.id));

  const getChipIcon = (type: VideoSignalChip['type']) => {
    switch (type) {
      case 'series':
        return <Film size={13} />;
      case 'creator':
        return <User size={13} />;
      case 'category':
        return <Tag size={13} />;
      default:
        return <Hash size={13} />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-200 ${
          isLight
            ? 'bg-white border-zinc-200 text-zinc-900'
            : theme === 'oled'
              ? 'bg-[#08090c] border-white/[0.12] text-zinc-100'
              : 'bg-[#12151e] border-white/[0.12] text-zinc-100'
        }`}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className={`w-10 h-1 rounded-full ${isLight ? 'bg-zinc-300' : 'bg-white/20'}`} />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-3 pb-3">
          <div className="flex items-center gap-2">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                mode === 'more'
                  ? 'bg-red-600/15 text-red-500'
                  : 'bg-amber-500/15 text-amber-500'
              }`}
            >
              {mode === 'more' ? <ThumbsUp size={15} /> : <EyeOff size={15} />}
            </div>
            <div>
              <h3 className="text-sm font-bold leading-tight">
                {mode === 'more' ? 'Show more like this' : 'Tell us why'}
              </h3>
              <p className={`text-[11px] ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                {mode === 'more'
                  ? 'Pick what you want more of in your Home feed'
                  : 'Fine-tune how your Home feed learns from this'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`p-1.5 rounded-xl transition-colors ${
              isLight ? 'text-zinc-500 hover:bg-zinc-100' : 'text-zinc-400 hover:bg-white/[0.08]'
            }`}
          >
            <X size={16} />
          </button>
        </div>

        {/* Compact Video Context Strip */}
        <div
          className={`mx-5 mb-4 p-2.5 rounded-2xl border flex items-center gap-3 ${
            isLight ? 'bg-zinc-50 border-zinc-200/80' : 'bg-white/[0.03] border-white/[0.07]'
          }`}
        >
          <img
            src={video.thumbnail}
            alt={video.title}
            className="w-16 h-10 rounded-lg object-cover flex-shrink-0 bg-black"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold line-clamp-1">{video.title}</p>
            <p className={`text-[11px] truncate ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
              {video.channelTitle}
            </p>
          </div>
        </div>

        {mode === 'more' ? (
          <div className="px-5 pb-5 space-y-4">
            {/* Selectable Signal Chips */}
            <div className="flex flex-wrap gap-2">
              {signals.map((chip) => {
                const isSelected = selectedIds.has(chip.id);
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => toggleChip(chip.id)}
                    className={`yt-press inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                      isSelected
                        ? 'bg-red-600 text-white border-red-600 shadow-sm shadow-red-600/20'
                        : isLight
                          ? 'bg-zinc-100 hover:bg-zinc-200/80 text-zinc-700 border-zinc-200'
                          : 'bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200 border-white/[0.1]'
                    }`}
                  >
                    {isSelected ? <Check size={13} strokeWidth={2.6} /> : getChipIcon(chip.type)}
                    <span className="max-w-[200px] truncate">{chip.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={selectedChips.length === 0}
                onClick={() => {
                  onApplyShowMore(video, selectedChips, false);
                  onClose();
                }}
                className={`yt-press flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all disabled:opacity-40 ${
                  isLight
                    ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border-zinc-200'
                    : 'bg-white/[0.06] hover:bg-white/[0.12] text-zinc-100 border-white/[0.1]'
                }`}
              >
                Save preference
              </button>
              <button
                type="button"
                disabled={selectedChips.length === 0}
                onClick={() => {
                  onApplyShowMore(video, selectedChips, true);
                  onClose();
                }}
                className="yt-press flex-1 py-2.5 px-3 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-500 text-white shadow-md shadow-red-600/20 flex items-center justify-center gap-1.5 transition-all disabled:opacity-40"
              >
                <RefreshCw size={13} />
                <span>Tune &amp; Refresh</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="px-5 pb-5 space-y-2">
            {(
              [
                {
                  reason: 'already_watched' as NotInterestedReason,
                  title: "I've already watched this",
                  sub: 'Hides this video without changing your topic taste',
                  icon: <CheckCircle2 size={15} className="text-emerald-500" />,
                },
                {
                  reason: 'topic' as NotInterestedReason,
                  title: 'Not interested in this topic',
                  sub: 'Reduces similar topics in your Home feed',
                  icon: <Hash size={15} className="text-amber-500" />,
                },
                {
                  reason: 'creator' as NotInterestedReason,
                  title: `Show less from ${video.channelTitle}`,
                  sub: 'Lowers priority for this channel',
                  icon: <User size={15} className="text-sky-500" />,
                },
                {
                  reason: 'clickbait' as NotInterestedReason,
                  title: 'Clickbait or misleading',
                  sub: 'Hides and downranks similar title patterns',
                  icon: <Sparkles size={15} className="text-rose-500" />,
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.reason}
                type="button"
                onClick={() => {
                  onApplyNotInterestedReason(video, opt.reason);
                  onClose();
                }}
                className={`yt-press w-full flex items-center gap-3 p-3 rounded-2xl border text-left transition-all ${
                  isLight
                    ? 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200/80'
                    : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.07]'
                }`}
              >
                <div className="flex-shrink-0">{opt.icon}</div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold truncate">{opt.title}</p>
                  <p className={`text-[11px] truncate ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                    {opt.sub}
                  </p>
                </div>
              </button>
            ))}

            {onBlockChannel && (
              <button
                type="button"
                onClick={() => {
                  onBlockChannel(video.channelId, video.channelTitle);
                  onClose();
                }}
                className={`yt-press w-full flex items-center justify-center gap-2 py-2.5 mt-1 rounded-xl text-xs font-semibold transition-colors ${
                  isLight
                    ? 'text-rose-600 hover:bg-rose-50'
                    : 'text-rose-400 hover:bg-rose-500/10'
                }`}
              >
                <UserX size={14} />
                <span>Don&apos;t recommend {video.channelTitle}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
