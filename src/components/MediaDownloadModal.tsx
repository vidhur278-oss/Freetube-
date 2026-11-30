import React, { useState, useEffect } from 'react';
import {
  Download, Music, Video as VideoIcon, Check,
  X, AlertCircle, Loader2, Copy, Terminal, ExternalLink
} from 'lucide-react';
import { Video, ThemeMode } from '../types';
import { apiFetch } from '../services/api';

interface MediaFormatItem {
  itag: number;
  qualityLabel: string;
  mimeType: string;
  container: string;
  bitrate: number;
  contentLength: number;
  sizeLabel: string;
  hasAudio: boolean;
  hasVideo: boolean;
  fps?: number | null;
}

interface FormatsResponse {
  videoId: string;
  title: string;
  playabilityStatus: string;
  playabilityReason?: string | null;
  poTokenRequired: boolean;
  videoFormats: MediaFormatItem[];
  audioFormats: MediaFormatItem[];
  ytDlpVideoCmd: string;
  ytDlpAudioCmd: string;
}

interface MediaDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  video: Video | null;
  theme?: ThemeMode;
}

export const MediaDownloadModal: React.FC<MediaDownloadModalProps> = ({
  isOpen,
  onClose,
  video,
  theme = 'dark',
}) => {
  const [downloadType, setDownloadType] = useState<'video' | 'audio'>('video');
  const [isLoadingFormats, setIsLoadingFormats] = useState(false);
  const [formatsData, setFormatsData] = useState<FormatsResponse | null>(null);
  const [selectedItag, setSelectedItag] = useState<number | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const isLight = theme === 'light';

  useEffect(() => {
    if (!isOpen || !video) return;
    let cancelled = false;
    setDownloadError(null);
    setDownloadSuccess(false);
    setFormatsData(null);
    setSelectedItag(null);

    async function loadFormats() {
      setIsLoadingFormats(true);
      try {
        const res = await apiFetch(`/api/media/formats/${encodeURIComponent(video!.id)}`);
        if (res.ok) {
          const data: FormatsResponse = await res.json();
          if (!cancelled) {
            setFormatsData(data);
            const firstVideo = data.videoFormats?.[0];
            if (firstVideo) setSelectedItag(firstVideo.itag);
          }
        }
      } catch {
        if (!cancelled) {
          setDownloadError('Could not reach media format inspector.');
        }
      } finally {
        if (!cancelled) setIsLoadingFormats(false);
      }
    }

    loadFormats();
    return () => { cancelled = true; };
  }, [isOpen, video?.id]);

  if (!isOpen || !video) return null;

  const activeList = downloadType === 'video'
    ? (formatsData?.videoFormats || [])
    : (formatsData?.audioFormats || []);

  const ytDlpCommand = downloadType === 'audio'
    ? (formatsData?.ytDlpAudioCmd || `yt-dlp -x --audio-format mp3 --audio-quality 0 "https://www.youtube.com/watch?v=${video.id}"`)
    : (formatsData?.ytDlpVideoCmd || `yt-dlp -f "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best" "https://www.youtube.com/watch?v=${video.id}"`);

  const handleCopyCommand = () => {
    navigator.clipboard?.writeText(ytDlpCommand);
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 2000);
  };

  const handleRealDownload = async () => {
    setIsDownloading(true);
    setDownloadError(null);
    setDownloadSuccess(false);

    try {
      const selected = activeList.find((f) => f.itag === selectedItag) || activeList[0];
      const qualityParam = selected?.qualityLabel || 'best';
      const url = `/api/media/download/${encodeURIComponent(video.id)}?type=${downloadType}&quality=${encodeURIComponent(qualityParam)}`;

      const res = await apiFetch(url);
      const contentType = res.headers.get('content-type') || '';

      if (!res.ok || contentType.includes('application/json')) {
        const errBody = await res.json().catch(() => ({}));
        setDownloadError(
          errBody.error ||
            'YouTube rejected server-side extraction from this cloud IP (BotGuard / PO Token challenge). Use the local yt-dlp command below.'
        );
        return;
      }

      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const ext = downloadType === 'audio' ? 'm4a' : 'mp4';
      const safeName = (video.title || 'freetube_video').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `${safeName}.${ext}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
      setDownloadSuccess(true);
    } catch (err: any) {
      setDownloadError(err?.message || 'Download stream failed.');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg border rounded-3xl p-5 sm:p-6 shadow-2xl space-y-5 relative max-h-[92vh] overflow-y-auto scrollbar-none ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-slate-950/95 border-white/[0.12] text-slate-100 shadow-red-950/40'
        }`}
      >
        <button
          onClick={onClose}
          className={`absolute top-4 right-4 p-2 rounded-2xl active:scale-95 transition-all ${
            isLight ? 'text-slate-500 hover:bg-slate-100' : 'text-slate-400 hover:text-white bg-white/[0.05] hover:bg-white/[0.1]'
          }`}
          title="Close"
        >
          <X size={18} />
        </button>

        {/* Top Header */}
        <div className="flex items-center gap-3.5 pr-8">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-red-600 via-rose-600 to-red-500 flex items-center justify-center text-white shadow-lg shadow-red-600/30 flex-shrink-0">
            <Download size={22} />
          </div>
          <div>
            <h2 className="text-lg font-bold">FreeTube Media Downloader</h2>
            <p className={`text-xs mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              Live format extraction via Innertube with local yt-dlp fallback
            </p>
          </div>
        </div>

        {/* Selected Video Preview Card */}
        <div className={`p-3 rounded-2xl border flex items-center gap-3 ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/[0.03] border-white/[0.08]'
        }`}>
          <img
            src={video.thumbnail}
            alt={video.title}
            className="w-20 h-12 rounded-xl object-cover flex-shrink-0 border border-white/10"
          />
          <div className="min-w-0 flex-1">
            <h4 className="text-xs font-semibold truncate">{video.title}</h4>
            <p className={`text-[11px] truncate mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              {video.channelTitle} • {video.duration}
            </p>
          </div>
        </div>

        {/* Type Switcher: Video vs Audio */}
        <div className={`flex items-center gap-2 p-1 border rounded-2xl ${
          isLight ? 'bg-slate-100 border-slate-200' : 'bg-black/40 border-white/[0.08]'
        }`}>
          <button
            onClick={() => {
              setDownloadType('video');
              setSelectedItag(formatsData?.videoFormats?.[0]?.itag ?? null);
              setDownloadError(null);
            }}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold transition-all ${
              downloadType === 'video'
                ? 'bg-red-600 text-white shadow-md'
                : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
            }`}
          >
            <VideoIcon size={14} />
            <span>Video ({formatsData?.videoFormats?.length ?? 0})</span>
          </button>

          <button
            onClick={() => {
              setDownloadType('audio');
              setSelectedItag(formatsData?.audioFormats?.[0]?.itag ?? null);
              setDownloadError(null);
            }}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold transition-all ${
              downloadType === 'audio'
                ? 'bg-red-600 text-white shadow-md'
                : isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Music size={14} />
            <span>Audio ({formatsData?.audioFormats?.length ?? 0})</span>
          </button>
        </div>

        {/* Real Extracted Formats List */}
        <div className="space-y-2">
          <p className={`text-[11px] font-semibold uppercase tracking-wider px-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
            Detected YouTube streams
          </p>

          {isLoadingFormats ? (
            <div className={`p-6 rounded-2xl border flex items-center justify-center gap-2 text-xs ${
              isLight ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-white/[0.02] border-white/[0.06] text-slate-400'
            }`}>
              <Loader2 size={15} className="animate-spin text-red-500" />
              <span>Inspecting available streams from YouTube...</span>
            </div>
          ) : activeList.length > 0 ? (
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {activeList.map((fmt) => {
                const isSelected = selectedItag === fmt.itag;
                return (
                  <div
                    key={fmt.itag}
                    onClick={() => setSelectedItag(fmt.itag)}
                    className={`flex items-center justify-between p-3 rounded-2xl border cursor-pointer transition-all ${
                      isSelected
                        ? isLight
                          ? 'bg-red-50 border-red-500 text-slate-900'
                          : 'bg-white/[0.08] border-red-500/70 text-white shadow-sm'
                        : isLight
                          ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          : 'bg-white/[0.02] border-white/[0.06] text-slate-300 hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-4 h-4 rounded-full border flex items-center justify-center flex-shrink-0 ${
                        isSelected ? 'border-red-500 bg-red-600' : 'border-slate-500'
                      }`}>
                        {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">
                          {fmt.qualityLabel} {fmt.fps ? `${fmt.fps}fps` : ''}{' '}
                          <span className="uppercase text-[10px] opacity-75">({fmt.container})</span>
                        </p>
                        <p className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                          {fmt.hasVideo && fmt.hasAudio
                            ? 'Video + Audio (Direct)'
                            : fmt.hasVideo
                              ? 'Video track (server muxed to best progressive MP4)'
                              : `Audio only • ${Math.round((fmt.bitrate || 0) / 1000)} kbps`}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-mono text-slate-400 font-medium flex-shrink-0 ml-2">
                      {fmt.sizeLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs space-y-1.5">
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle size={15} className="flex-shrink-0" />
                <span>YouTube BotGuard / PO Token check on server IP</span>
              </div>
              <p className="text-[11px] opacity-90 leading-relaxed">
                {formatsData?.playabilityReason ||
                  'YouTube restricts direct media extraction from cloud datacenter IPs without a Proof-of-Origin (PO) token. Copy the local yt-dlp command below to download directly from your device.'}
              </p>
            </div>
          )}
        </div>

        {/* Honest Error or Success Banner */}
        {downloadError && (
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-2">
            <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />
            <span className="leading-relaxed">{downloadError}</span>
          </div>
        )}

        {downloadSuccess && (
          <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs flex items-center gap-2">
            <Check size={15} className="flex-shrink-0" />
            <span>Media file downloaded to your device!</span>
          </div>
        )}

        {/* Primary Server Stream Download Button */}
        <button
          onClick={handleRealDownload}
          disabled={isDownloading || isLoadingFormats}
          className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-red-500 hover:from-red-500 hover:to-rose-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-red-600/30 active:scale-[0.98] transition-all disabled:opacity-50"
        >
          {isDownloading ? <Loader2 size={17} className="animate-spin" /> : <Download size={17} />}
          <span>
            {isDownloading
              ? 'Streaming media from YouTube...'
              : `Download ${downloadType === 'video' ? 'MP4 Video' : 'M4A Audio'}`}
          </span>
        </button>

        {/* Reliable Local yt-dlp Fallback */}
        <div className={`p-3.5 rounded-2xl border space-y-2 ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/[0.02] border-white/[0.07]'
        }`}>
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11px] font-semibold flex items-center gap-1.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
              <Terminal size={13} className="text-red-400" />
              <span>Local yt-dlp command (1080p/4K & guaranteed bypass)</span>
            </span>
            <button
              type="button"
              onClick={handleCopyCommand}
              className="px-2.5 py-1 rounded-lg bg-red-600/15 hover:bg-red-600/25 text-red-400 text-[11px] font-semibold flex items-center gap-1 transition-colors"
            >
              {copiedCmd ? <Check size={12} /> : <Copy size={12} />}
              <span>{copiedCmd ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <code className={`block text-[10px] font-mono p-2 rounded-xl overflow-x-auto whitespace-nowrap ${
            isLight ? 'bg-slate-200/70 text-slate-800' : 'bg-black/50 text-slate-300'
          }`}>
            {ytDlpCommand}
          </code>
          <a
            href={`https://www.youtube.com/watch?v=${video.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-red-400 transition-colors"
          >
            <ExternalLink size={11} />
            <span>Open source video on YouTube</span>
          </a>
        </div>
      </div>
    </div>
  );
};
