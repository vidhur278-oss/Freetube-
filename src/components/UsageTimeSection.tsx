import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  ChevronRight,
  Coffee,
  Flame,
  Moon,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ThemeMode, Video, WatchDurationDayLog } from '../types';

type TimeRangeDays = 7 | 14 | 30;

interface WatchChartDatum {
  dateKey: string;
  shortLabel: string;
  fullDateLabel: string;
  minutes: number;
  videosCount: number;
  topCategory?: string;
  isToday: boolean;
  isPeak: boolean;
}

interface UsageTimeSectionProps {
  theme: ThemeMode;
  historyVideos: Video[];
  watchDurationLog: Record<string, WatchDurationDayLog>;
  breakReminderMinutes?: number | null;
  onSetBreakReminder?: (mins: number | null) => void;
  bedtimeReminderEnabled?: boolean;
  onToggleBedtimeReminder?: () => void;
}

export function formatHoursMins(mins: number): string {
  const rounded = Math.round(mins);
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

export const UsageTimeSection: React.FC<UsageTimeSectionProps> = ({
  theme,
  historyVideos,
  watchDurationLog,
  breakReminderMinutes = null,
  onSetBreakReminder,
  bedtimeReminderEnabled = false,
  onToggleBedtimeReminder,
}) => {
  const isLight = theme === 'light';
  const [chartRange, setChartRange] = useState<TimeRangeDays>(7);
  const [showBreakdownModal, setShowBreakdownModal] = useState(false);

  const watchTimeStats = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const toDateKey = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    const todayKey = toDateKey(today);
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const yesterdayKey = toDateKey(yesterday);

    const loggedKeys = Object.keys(watchDurationLog);
    const hasRealMultiDayLog = loggedKeys.length >= 2;

    const derivedFromHistory: Record<string, { minutes: number; videosCount: number; topCategory?: string }> = {};
    if (!hasRealMultiDayLog && historyVideos.length > 0) {
      historyVideos.forEach((v, idx) => {
        const prog = v.watchedProgress || 10;
        const mins = Math.max(1, Math.round(((v.durationSeconds || 600) * (prog / 100)) / 60));
        const d = new Date(today);
        const dayOffset =
          idx === 0 ? 0 : Math.min(6, Math.floor((idx * 6) / Math.max(historyVideos.length, 2)) + 1);
        d.setDate(today.getDate() - dayOffset);
        const key = toDateKey(d);
        const existing = derivedFromHistory[key] || { minutes: 0, videosCount: 0, topCategory: v.category };
        derivedFromHistory[key] = {
          minutes: existing.minutes + mins,
          videosCount: existing.videosCount + 1,
          topCategory: existing.topCategory || v.category,
        };
      });
    }

    const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    const rawSeries: Omit<WatchChartDatum, 'isPeak'>[] = [];
    for (let offset = chartRange - 1; offset >= 0; offset--) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const dateKey = toDateKey(d);
      const logged = watchDurationLog[dateKey];
      const fallback = derivedFromHistory[dateKey];

      const minutes = logged ? Math.round(logged.minutes) : fallback ? Math.round(fallback.minutes) : 0;
      const videosCount = logged ? logged.videosCount : fallback ? fallback.videosCount : 0;
      const topCategory = logged?.topCategory || fallback?.topCategory;

      const shortLabel =
        chartRange === 7 ? weekdayNames[d.getDay()] : `${monthNames[d.getMonth()]} ${d.getDate()}`;
      const fullDateLabel = `${weekdayNames[d.getDay()]}, ${monthNames[d.getMonth()]} ${d.getDate()}`;

      rawSeries.push({
        dateKey,
        shortLabel,
        fullDateLabel,
        minutes,
        videosCount,
        topCategory,
        isToday: dateKey === todayKey,
      });
    }

    const maxMinutes = rawSeries.reduce((acc, item) => Math.max(acc, item.minutes), 0);
    const chartData: WatchChartDatum[] = rawSeries.map((item) => ({
      ...item,
      isPeak: maxMinutes > 0 && item.minutes === maxMinutes,
    }));

    const totalPeriodMinutes = chartData.reduce((sum, item) => sum + item.minutes, 0);
    const totalVideosInPeriod = chartData.reduce((sum, item) => sum + item.videosCount, 0);
    const activeDaysCount = chartData.filter((item) => item.minutes > 0).length;
    const dailyAverageMinutes = Math.round(totalPeriodMinutes / chartRange);
    const todayEntry = chartData.find((item) => item.dateKey === todayKey);
    const yesterdayEntry = chartData.find((item) => item.dateKey === yesterdayKey);
    const peakEntry = chartData.find((item) => item.isPeak) || null;
    const last7Data = chartData.slice(-7);
    const past7DaysMinutes = last7Data.reduce((sum, item) => sum + item.minutes, 0);

    let streakDays = 0;
    for (let i = chartData.length - 1; i >= 0; i--) {
      if (chartData[i].minutes > 0) {
        streakDays += 1;
      } else if (i === chartData.length - 1) {
        continue;
      } else {
        break;
      }
    }

    return {
      todayMinutes: todayEntry?.minutes || 0,
      yesterdayMinutes: yesterdayEntry?.minutes || 0,
      past7DaysMinutes,
      totalPeriodMinutes,
      totalVideosInPeriod,
      dailyAverageMinutes,
      activeDaysCount,
      peakEntry,
      streakDays,
      chartData,
    };
  }, [historyVideos, watchDurationLog, chartRange]);

  const titleText = isLight ? 'text-slate-900' : 'text-slate-100';
  const subText = isLight ? 'text-slate-500' : 'text-slate-400';
  const surfaceBox = isLight
    ? 'bg-slate-50 border-slate-200'
    : 'bg-white/[0.025] border-white/[0.07]';

  return (
    <div id="settings-usage-time-section" className="space-y-4">
      {/* Header + Range Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <BarChart3 size={17} className="text-red-500 flex-shrink-0" />
          <div className="min-w-0">
            <h3 className={`text-sm font-semibold ${titleText}`}>Usage Time</h3>
            <p className={`text-xs ${subText}`}>
              Today {formatHoursMins(watchTimeStats.todayMinutes)} · 7d {formatHoursMins(watchTimeStats.past7DaysMinutes)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="tablist"
            aria-label="Usage time range"
            className={`inline-flex items-center p-0.5 rounded-lg border ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-black/30 border-white/[0.08]'
            }`}
          >
            {([7, 14, 30] as TimeRangeDays[]).map((days) => {
              const isSelected = chartRange === days;
              return (
                <button
                  key={days}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setChartRange(days)}
                  className={`yt-press px-2.5 py-1 rounded-md text-xs font-semibold tabular-nums transition-colors ${
                    isSelected
                      ? 'bg-red-600 text-white shadow-sm'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {days}D
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowBreakdownModal(true)}
            className="yt-press text-xs font-semibold text-red-500 hover:text-red-400 flex items-center gap-0.5 px-2 py-1 rounded-lg whitespace-nowrap"
          >
            <span>Breakdown</span>
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className={`p-3 rounded-xl border ${surfaceBox}`}>
          <p className={`text-[11px] font-medium ${subText}`}>Past {chartRange} days</p>
          <p className={`text-lg font-bold tabular-nums mt-0.5 ${titleText}`}>
            {formatHoursMins(watchTimeStats.totalPeriodMinutes)}
          </p>
          <p className={`text-[11px] tabular-nums mt-0.5 ${subText}`}>
            {watchTimeStats.totalVideosInPeriod} {watchTimeStats.totalVideosInPeriod === 1 ? 'session' : 'sessions'}
          </p>
        </div>

        <div className={`p-3 rounded-xl border ${surfaceBox}`}>
          <p className={`text-[11px] font-medium ${subText}`}>Daily average</p>
          <p className={`text-lg font-bold tabular-nums mt-0.5 ${titleText}`}>
            {formatHoursMins(watchTimeStats.dailyAverageMinutes)}
          </p>
          <p className={`text-[11px] tabular-nums mt-0.5 ${subText}`}>
            Today {formatHoursMins(watchTimeStats.todayMinutes)}
          </p>
        </div>

        <div className={`p-3 rounded-xl border ${surfaceBox}`}>
          <p className={`text-[11px] font-medium flex items-center gap-1 ${subText}`}>
            <TrendingUp size={12} className="text-amber-500" />
            <span>Peak day</span>
          </p>
          <p className={`text-lg font-bold tabular-nums mt-0.5 ${titleText}`}>
            {watchTimeStats.peakEntry ? formatHoursMins(watchTimeStats.peakEntry.minutes) : '0m'}
          </p>
          <p className={`text-[11px] truncate mt-0.5 ${subText}`}>
            {watchTimeStats.peakEntry ? watchTimeStats.peakEntry.fullDateLabel : 'No activity'}
          </p>
        </div>

        <div className={`p-3 rounded-xl border ${surfaceBox}`}>
          <p className={`text-[11px] font-medium flex items-center gap-1 ${subText}`}>
            <Flame size={12} className="text-red-500" />
            <span>Active days</span>
          </p>
          <p className={`text-lg font-bold tabular-nums mt-0.5 ${titleText}`}>
            {watchTimeStats.activeDaysCount}
            <span className={`text-xs font-medium ${subText}`}>/{chartRange}</span>
          </p>
          <p className={`text-[11px] tabular-nums mt-0.5 ${subText}`}>
            {watchTimeStats.streakDays > 0 ? `${watchTimeStats.streakDays}d streak` : 'No streak'}
          </p>
        </div>
      </div>

      {/* Bar Chart */}
      <div className={`rounded-xl border p-3 sm:p-4 ${surfaceBox}`}>
        {watchTimeStats.totalPeriodMinutes === 0 ? (
          <div className="h-44 flex flex-col items-center justify-center text-center px-4 space-y-1.5">
            <Calendar size={20} className={subText} />
            <p className={`text-xs font-semibold ${titleText}`}>
              No watch time recorded in the last {chartRange} days
            </p>
          </div>
        ) : (
          <div className="w-full h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={watchTimeStats.chartData}
                margin={{ top: 12, right: 10, left: -14, bottom: 2 }}
                barCategoryGap={chartRange === 30 ? '18%' : '26%'}
              >
                <CartesianGrid
                  vertical={false}
                  strokeDasharray="3 3"
                  stroke={isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.06)'}
                />
                <XAxis
                  dataKey="shortLabel"
                  axisLine={false}
                  tickLine={false}
                  interval={chartRange === 30 ? 4 : chartRange === 14 ? 1 : 0}
                  tick={{ fill: isLight ? '#64748b' : '#94a3b8', fontSize: 11, fontWeight: 500 }}
                  dy={6}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  width={46}
                  tickFormatter={(val: number) => (val >= 60 ? `${Math.round((val / 60) * 10) / 10}h` : `${val}m`)}
                  tick={{ fill: isLight ? '#64748b' : '#94a3b8', fontSize: 11 }}
                />
                <Tooltip
                  cursor={{ fill: isLight ? 'rgba(15, 23, 42, 0.05)' : 'rgba(255, 255, 255, 0.05)' }}
                  content={(tooltipProps: {
                    active?: boolean;
                    payload?: ReadonlyArray<{ payload?: WatchChartDatum }>;
                  }) => {
                    const { active, payload } = tooltipProps;
                    if (!active || !payload || !payload.length || !payload[0]?.payload) return null;
                    const d = payload[0].payload;
                    const avg = watchTimeStats.dailyAverageMinutes;
                    const deltaPct = avg > 0 ? Math.round(((d.minutes - avg) / avg) * 100) : 0;

                    return (
                      <div className="rounded-xl bg-slate-950/95 border border-white/[0.14] px-3 py-2 shadow-2xl text-xs text-slate-100 space-y-1 min-w-[160px]">
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-semibold text-slate-200">{d.fullDateLabel}</span>
                          {d.isToday && <span className="text-[10px] font-semibold text-red-400">Today</span>}
                        </div>
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="text-slate-400">Watch time</span>
                          <span className="text-sm font-bold tabular-nums text-white">
                            {formatHoursMins(d.minutes)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3 text-[11px]">
                          <span className="text-slate-400">Sessions</span>
                          <span className="font-medium tabular-nums text-slate-200">{d.videosCount}</span>
                        </div>
                        {avg > 0 && (
                          <div className="flex items-center justify-between gap-3 text-[11px] pt-1 border-t border-white/[0.08]">
                            <span className="text-slate-400">vs {chartRange}D avg</span>
                            <span className={`font-semibold tabular-nums ${deltaPct >= 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                              {deltaPct >= 0 ? `+${deltaPct}%` : `${deltaPct}%`}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
                {watchTimeStats.dailyAverageMinutes > 0 && (
                  <ReferenceLine
                    y={watchTimeStats.dailyAverageMinutes}
                    stroke={isLight ? '#475569' : '#94a3b8'}
                    strokeDasharray="4 4"
                    strokeOpacity={0.65}
                  />
                )}
                <Bar
                  dataKey="minutes"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={chartRange === 7 ? 38 : chartRange === 14 ? 22 : 12}
                >
                  {watchTimeStats.chartData.map((entry) => {
                    let fillColor = isLight ? '#ef4444' : 'rgba(239, 68, 68, 0.72)';
                    if (entry.isToday) fillColor = '#ef4444';
                    else if (entry.isPeak) fillColor = '#f59e0b';
                    else if (entry.minutes === 0) fillColor = isLight ? '#e2e8f0' : 'rgba(255,255,255,0.08)';
                    return <Cell key={entry.dateKey} fill={fillColor} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Wellbeing Reminders */}
      <div className={`rounded-2xl border divide-y overflow-hidden ${isLight ? 'bg-white border-slate-200 divide-slate-100' : 'bg-white/[0.02] border-white/[0.08] divide-white/[0.06]'}`}>
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 min-h-[60px]">
          <div className="flex items-center gap-3 min-w-0">
            <Coffee size={18} className="text-amber-500 flex-shrink-0" />
            <div className="min-w-0">
              <p className={`text-sm font-medium truncate ${titleText}`}>Break reminder</p>
              <p className={`text-xs ${subText}`}>
                {breakReminderMinutes ? `Every ${breakReminderMinutes} min` : 'Off'}
              </p>
            </div>
          </div>
          <select
            value={breakReminderMinutes || 0}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              onSetBreakReminder?.(val === 0 ? null : val);
            }}
            className={`px-3 py-1.5 rounded-xl border text-xs font-medium outline-none focus:border-red-500 flex-shrink-0 ${
              isLight ? 'bg-slate-50 border-slate-300 text-slate-900' : 'bg-slate-900 border-white/[0.1] text-slate-100'
            }`}
          >
            <option value={0}>Off</option>
            <option value={15}>15m</option>
            <option value={30}>30m</option>
            <option value={60}>1h</option>
            <option value={90}>1.5h</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3.5 min-h-[60px]">
          <div className="flex items-center gap-3 min-w-0">
            <Moon size={18} className="text-indigo-500 flex-shrink-0" />
            <div className="min-w-0">
              <p className={`text-sm font-medium truncate ${titleText}`}>Bedtime reminder</p>
              <p className={`text-xs ${subText}`}>
                {bedtimeReminderEnabled ? '11:00 PM – 7:00 AM' : 'Off'}
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={bedtimeReminderEnabled}
            onClick={() => onToggleBedtimeReminder?.()}
            className={`yt-press w-11 h-6 rounded-full p-0.5 transition-colors duration-200 flex-shrink-0 ${
              bedtimeReminderEnabled ? 'bg-red-600' : isLight ? 'bg-slate-300' : 'bg-slate-700'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform ${
                bedtimeReminderEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Breakdown Modal */}
      {showBreakdownModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150"
          onClick={() => setShowBreakdownModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md border rounded-3xl shadow-2xl p-5 space-y-4 ${
              isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-white/[0.1] text-slate-100'
            }`}
          >
            <div className={`flex items-center justify-between border-b pb-3 ${isLight ? 'border-slate-200' : 'border-white/[0.08]'}`}>
              <h3 className="font-bold text-base flex items-center gap-2">
                <BarChart3 size={17} className="text-red-500" />
                <span>Usage Breakdown</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowBreakdownModal(false)}
                className={`yt-press p-1.5 rounded-full ${isLight ? 'text-slate-500 hover:bg-slate-100' : 'text-slate-400 hover:bg-white/[0.08]'}`}
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              {[
                { label: 'Today', value: formatHoursMins(watchTimeStats.todayMinutes) },
                { label: 'Yesterday', value: formatHoursMins(watchTimeStats.yesterdayMinutes) },
                { label: 'Past 7 days', value: formatHoursMins(watchTimeStats.past7DaysMinutes) },
                { label: `Selected (${chartRange}D)`, value: formatHoursMins(watchTimeStats.totalPeriodMinutes) },
              ].map((row) => (
                <div
                  key={row.label}
                  className={`flex items-center justify-between p-3 rounded-xl border ${surfaceBox}`}
                >
                  <span className={subText}>{row.label}</span>
                  <span className="font-bold tabular-nums">{row.value}</span>
                </div>
              ))}
              <div className={`flex items-center justify-between p-3 rounded-xl border ${surfaceBox}`}>
                <span className={subText}>Peak day</span>
                <span className="font-bold tabular-nums text-amber-500">
                  {watchTimeStats.peakEntry
                    ? `${formatHoursMins(watchTimeStats.peakEntry.minutes)} · ${watchTimeStats.peakEntry.fullDateLabel}`
                    : 'None'}
                </span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-red-600/15 border border-red-500/30">
                <span className="text-red-500 font-semibold">Daily average ({chartRange}D)</span>
                <span className="font-bold tabular-nums text-red-500">
                  {formatHoursMins(watchTimeStats.dailyAverageMinutes)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowBreakdownModal(false)}
              className="yt-press w-full py-2.5 bg-red-600 hover:bg-red-500 text-white font-semibold text-xs rounded-xl transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
