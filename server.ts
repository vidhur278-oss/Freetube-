import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { Innertube, Log, Parser } from 'youtubei.js';

// Suppress non-fatal upstream YouTube InnerTube schema drift warnings (e.g. DecoratedAvatarView vs AvatarView)
Log.setLevel(Log.Level.ERROR);
Parser.setParserErrorHandler(() => {});

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

const VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

function isValidVideoId(id: unknown): id is string {
  return typeof id === 'string' && VIDEO_ID_REGEX.test(id);
}

function sanitizeFilename(title: string, ext: string): string {
  const clean = (title || 'freetube_media')
    .replace(/[^\w\s.-]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 72) || 'freetube_media';
  const safeExt = ext.replace(/[^a-z0-9]/gi, '').slice(0, 6) || 'mp4';
  return `${clean}.${safeExt}`;
}

// Strict server-side allowlist for instance ping (prevents SSRF)
const ALLOWED_INSTANCES = {
  invidious: [
    { url: 'https://inv.nadeko.net', name: 'Nadeko Net', region: 'EU' },
    { url: 'https://invidious.nerdvpn.de', name: 'NerdVPN Invidious', region: 'DE' },
    { url: 'https://yewtu.be', name: 'Yewtu.be (Official)', region: 'NL' },
    { url: 'https://invidious.snopyta.org', name: 'Snopyta Instance', region: 'FI' },
    { url: 'https://invidious.jing.rocks', name: 'Jing Rocks Mirror', region: 'US' },
  ],
  piped: [
    { url: 'https://piped.video', name: 'Piped Official', region: 'US' },
    { url: 'https://pipedapi.kavin.rocks', name: 'Kavin Rocks Piped API', region: 'EU' },
    { url: 'https://cf.piped.video', name: 'Cloudflare Piped CDN', region: 'Global' },
  ],
};

// Innertube Singleton
let innertubeInstance: Innertube | null = null;
let innertubePromise: Promise<Innertube> | null = null;

async function getInnertube(region: string = 'IN'): Promise<Innertube> {
  if (innertubeInstance) return innertubeInstance;
  if (!innertubePromise) {
    const config: any = {
      lang: 'en-IN',
      location: region || 'IN',
      retrieve_player: true,
      enable_safety_mode: false,
      device_category: 'mobile',
    };
    if (process.env.YOUTUBE_PO_TOKEN) {
      config.po_token = process.env.YOUTUBE_PO_TOKEN;
    }
    if (process.env.YOUTUBE_VISITOR_DATA) {
      config.visitor_data = process.env.YOUTUBE_VISITOR_DATA;
    }
    innertubePromise = Innertube.create(config).then((instance) => {
      innertubeInstance = instance;
      return instance;
    }).catch((err) => {
      innertubePromise = null;
      throw err;
    });
  }
  return innertubePromise;
}

// Helper to parse YouTube time ago strings into seconds for exact chronological ordering
function parseTimeAgoSeconds(str: string): number {
  if (!str) return 86400 * 30;
  const s = str.toLowerCase().trim();
  
  if (
    s.includes('second') || 
    s.includes('just now') || 
    s.includes('live') || 
    s.includes('streaming') || 
    s.includes('moment') ||
    s.includes('recently')
  ) {
    return 10;
  }

  if (s === 'today') return 3600 * 4;
  if (s === 'yesterday') return 86400 * 1.5;

  // Years: '1 year ago', '2 yrs ago', '3y ago', '1 साल पहले'
  const yearMatch = s.match(/(\d+)\s*(?:year|yr|yrs|y\b|साल)/);
  if (yearMatch) return parseInt(yearMatch[1], 10) * 31536000;

  // Months: '1 month ago', '2 months ago', '1 mo ago', '1mo ago', 'महीने'
  const monthMatch = s.match(/(\d+)\s*(?:month|months|mo\b|महीने|माह)/);
  if (monthMatch) return parseInt(monthMatch[1], 10) * 2592000;

  // Weeks: '1 week ago', '2 weeks ago', '1 w ago', '1w ago', 'सप्ताह'
  const weekMatch = s.match(/(\d+)\s*(?:week|weeks|w\b|सप्ताह|हफ्ते)/);
  if (weekMatch) return parseInt(weekMatch[1], 10) * 604800;

  // Days: '1 day ago', '2 days ago', '1 d ago', '1d ago', 'दिन'
  const dayMatch = s.match(/(\d+)\s*(?:day|days|d\b|दिन)/);
  if (dayMatch) return parseInt(dayMatch[1], 10) * 86400;

  // Hours: '1 hour ago', '2 hours ago', '1 hr ago', '1 h ago', '1h ago', 'घंटे'
  const hourMatch = s.match(/(\d+)\s*(?:hour|hours|hr|hrs|h\b|घंटे)/);
  if (hourMatch) return parseInt(hourMatch[1], 10) * 3600;

  // Minutes: '1 minute ago', '2 minutes ago', '1 min ago', '1 m ago', '1m ago', 'मिनट'
  const minMatch = s.match(/(\d+)\s*(?:minute|minutes|min|mins|m\b|मिनट)/);
  if (minMatch) return parseInt(minMatch[1], 10) * 60;

  // Seconds
  const secMatch = s.match(/(\d+)\s*(?:second|seconds|sec|secs|s\b|सेकंड)/);
  if (secMatch) return parseInt(secMatch[1], 10);

  return 86400 * 7;
}

// Helper to convert Innertube video or search result to uniform FreeTube Video schema
function parseVideoItem(v: any, fallbackCategory: string = 'Trending') {
  if (!v) return null;
  const id = v.id || v.video_id || v.videoId || v.content_id;
  if (!id || typeof id !== 'string') return null;

  let title = 'Untitled Video';
  if (v.title?.text) title = v.title.text;
  else if (v.title?.runs?.[0]?.text) title = v.title.runs[0].text;
  else if (typeof v.title === 'string') title = v.title;
  else if (v.metadata?.title?.text) title = v.metadata.title.text;

  let channelTitle = 'Unknown Creator';
  let channelId = '';
  let channelAvatar = '';

  if (v.author?.name) channelTitle = v.author.name;
  else if (v.ownerText?.runs?.[0]?.text) channelTitle = v.ownerText.runs[0].text;
  else if (v.author?.text) channelTitle = v.author.text;
  else if (v.metadata?.metadata?.metadata_rows?.[0]?.metadata_parts?.[0]?.text?.text) {
    channelTitle = v.metadata.metadata.metadata_rows[0].metadata_parts[0].text.text;
  }

  if (v.author?.id) channelId = v.author.id;
  else if (v.ownerText?.runs?.[0]?.navigationEndpoint?.browseEndpoint?.browseId) {
    channelId = v.ownerText.runs[0].navigationEndpoint.browseEndpoint.browseId;
  } else {
    channelId = `ch-${encodeURIComponent(channelTitle.toLowerCase().replace(/\s+/g, '-'))}`;
  }

  if (v.author?.thumbnails?.[0]?.url) channelAvatar = v.author.thumbnails[0].url;
  else if (v.metadata?.image?.avatar?.image?.[0]?.url) channelAvatar = v.metadata.image.avatar.image[0].url;
  else if (v.metadata?.image?.image?.[0]?.url) channelAvatar = v.metadata.image.image[0].url;
  else if (v.decorated_avatar_view?.avatar?.image?.[0]?.url) channelAvatar = v.decorated_avatar_view.avatar.image[0].url;
  else if (v.channelThumbnailSupportedRenderers?.channelThumbnailWithLinkRenderer?.thumbnail?.thumbnails?.[0]?.url) {
    channelAvatar = v.channelThumbnailSupportedRenderers.channelThumbnailWithLinkRenderer.thumbnail.thumbnails[0].url;
  } else {
    channelAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(channelTitle)}&background=1e293b&color=ef4444`;
  }

  let duration = '0:00';
  let durationSeconds = 0;
  if (v.duration?.text) duration = v.duration.text;
  else if (v.lengthText?.simpleText) duration = v.lengthText.simpleText;
  else if (v.content_image?.overlays?.[0]?.badges?.[0]?.text) duration = v.content_image.overlays[0].badges[0].text;
  else if (typeof v.duration === 'string') duration = v.duration;

  let isLive = false;
  const lowerDuration = duration.toLowerCase();
  if (lowerDuration.includes('live') || v.is_live || v.style === 'LIVE') {
    isLive = true;
    duration = 'LIVE';
  }

  if (!isLive) {
    if (v.duration?.seconds) {
      durationSeconds = v.duration.seconds;
    } else {
      const parts = duration.split(':').map((p: string) => parseInt(p, 10) || 0);
      if (parts.length === 3) durationSeconds = parts[0] * 3600 + parts[1] * 60 + parts[2];
      else if (parts.length === 2) durationSeconds = parts[0] * 60 + parts[1];
    }
  }

  let isShort = false;
  if (
    (!isLive && durationSeconds > 0 && durationSeconds <= 60) ||
    title.toLowerCase().includes('#shorts') ||
    lowerDuration.includes('short')
  ) {
    isShort = true;
  }

  let views = 0;
  let rawViews = v.view_count?.text || v.short_view_count?.text || v.viewCountText?.simpleText || '';
  if (!rawViews && v.metadata?.metadata?.metadata_rows?.[0]?.metadata_parts?.[0]?.text?.text) {
    rawViews = v.metadata.metadata.metadata_rows[0].metadata_parts[0].text.text;
  }
  const numMatch = (rawViews || '0').replace(/,/g, '').match(/\d+(?:\.\d+)?/);
  if (numMatch) {
    const parsedNum = parseFloat(numMatch[0]);
    if (rawViews.toLowerCase().includes('b')) views = Math.round(parsedNum * 1000000000);
    else if (rawViews.toLowerCase().includes('m') || rawViews.toLowerCase().includes('cr')) views = Math.round(parsedNum * 1000000);
    else if (rawViews.toLowerCase().includes('k') || rawViews.toLowerCase().includes('lakh')) views = Math.round(parsedNum * 1000);
    else views = Math.round(parsedNum);
  }

  let publishedAt = 
    v.published?.text || 
    v.published_time?.text || 
    v.published_time || 
    v.publishedTimeText?.simpleText || 
    v.publishedTimeText?.runs?.[0]?.text || 
    v.publishedTimeText?.text || 
    v.publish_date || 
    v.relative_date || '';

  if (!publishedAt && v.metadata?.metadata?.metadata_rows?.[0]?.metadata_parts?.[1]?.text?.text) {
    publishedAt = v.metadata.metadata.metadata_rows[0].metadata_parts[1].text.text;
  }
  if (!publishedAt) publishedAt = 'Recently';

  let thumbnail = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  if (v.content_image?.image?.[0]?.url) {
    thumbnail = v.content_image.image[0].url;
  } else if (Array.isArray(v.thumbnails) && v.thumbnails.length > 0) {
    thumbnail = v.thumbnails[v.thumbnails.length - 1]?.url || v.thumbnails[0]?.url;
  } else if (v.thumbnail?.thumbnails?.length > 0) {
    thumbnail = v.thumbnail.thumbnails[v.thumbnail.thumbnails.length - 1]?.url;
  }

  const description = v.description || v.snippet?.text || '';

  let detectedCategory = fallbackCategory;
  const combined = `${title} ${description}`.toLowerCase();
  if (/music|song|lyrics|audio|mv|official video|track|remix|beats|pop/i.test(combined)) detectedCategory = 'Music';
  else if (/game|gaming|gameplay|walkthrough|fps|esports|minecraft|roblox|gta/i.test(combined)) detectedCategory = 'Gaming';
  else if (/tech|ai|gadget|iphone|android|laptop|review|coding|software|space|science|invention/i.test(combined)) detectedCategory = 'Tech';
  else if (/movie|film|trailer|teaser|cinema|scene|clip|series/i.test(combined)) detectedCategory = 'Movies';
  else if (/news|live|breaking|headline|politics|world|report|daily/i.test(combined)) detectedCategory = 'News';
  else if (/comedy|funny|meme|humor|skit|prank|joke|standup/i.test(combined)) detectedCategory = 'Comedy';

  return {
    id,
    title,
    channelTitle,
    channelId,
    channelAvatar,
    subscriberCount: v.author?.subscribers?.text || '',
    duration,
    durationSeconds,
    views,
    publishedAt,
    thumbnail,
    videoUrl: `https://www.youtube.com/watch?v=${id}`,
    description,
    category: detectedCategory,
    likes: typeof v.like_count === 'number' ? v.like_count : 0,
    isFavorite: false,
    isLive,
    isShort,
  };
}

// Extract YouTube ID from link
function extractVideoIdFromUrl(input: string): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  const regExp = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = trimmed.match(regExp);
  if (match && match[1]) return match[1];
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  return null;
}

// Unified query function using Innertube
async function queryYouTubeSearch(
  query: string,
  options: {
    type?: 'video' | 'channel' | 'playlist' | 'all';
    sortBy?: 'relevance' | 'rating' | 'upload_date' | 'view_count';
    category?: string;
  } = {}
) {
  try {
    const yt = await getInnertube();

    const directId = extractVideoIdFromUrl(query);
    if (directId) {
      try {
        const info = await yt.getInfo(directId);
        const basic = info.basic_info;
        if (basic) {
          const videoObj = {
            id: directId,
            title: basic.title || 'YouTube Video',
            channelTitle: basic.author || 'Creator',
            channelId: basic.channel_id || '',
            channelAvatar: (basic as any).channel?.avatar?.[0]?.url || `https://ui-avatars.com/api/?name=${encodeURIComponent(basic.author || 'Creator')}&background=1e293b&color=ef4444`,
            subscriberCount: 'Subscribers',
            duration: basic.duration ? `${Math.floor(basic.duration / 60)}:${basic.duration % 60 < 10 ? '0' : ''}${basic.duration % 60}` : '0:00',
            durationSeconds: basic.duration || 0,
            views: basic.view_count || 10000,
            publishedAt: 'Recently',
            thumbnail: (basic as any).thumbnail?.[(basic as any).thumbnail.length - 1]?.url || `https://i.ytimg.com/vi/${directId}/hqdefault.jpg`,
            videoUrl: `https://www.youtube.com/watch?v=${directId}`,
            description: basic.short_description || '',
            category: 'Trending',
            likes: typeof basic.like_count === 'number' ? basic.like_count : 0,
            isFavorite: false,
          };
          return [videoObj];
        }
      } catch (err) {
        console.warn('Direct video lookup failed, searching query instead:', err);
      }
    }

    const searchOpts: any = {};
    if (options.type && options.type !== 'all') {
      searchOpts.type = options.type;
    }
    if (options.sortBy) {
      searchOpts.sort_by = options.sortBy;
    }

    const result = await yt.search(query, searchOpts);
    const parsedVideos: any[] = [];
    if (Array.isArray(result.videos)) {
      for (const v of result.videos) {
        const parsed = parseVideoItem(v, options.category || 'Trending');
        if (parsed) parsedVideos.push(parsed);
      }
    }
    if (parsedVideos.length > 0) {
      return parsedVideos;
    }
  } catch (error) {
    console.error('Innertube search error:', error);
  }

  // Resilient fallback to innertube direct endpoint
  try {
    const res = await fetch('https://www.youtube.com/youtubei/v1/search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
      body: JSON.stringify({
        context: {
          client: { clientName: 'WEB', clientVersion: '2.20240101.00.00', hl: 'en', gl: 'IN' },
        },
        query: query,
      }),
    });
    if (res.ok) {
      const data: any = await res.json();
      const contents = data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents?.[0]?.itemSectionRenderer?.contents;
      if (Array.isArray(contents)) {
        return contents
          .filter((c: any) => c.videoRenderer)
          .map((c: any) => parseVideoItem(c.videoRenderer, options.category || 'Trending'))
          .filter(Boolean);
      }
    }
  } catch (err) {
    console.error('Fallback search failed:', err);
  }
  return [];
}

// API Routes
app.get('/api/search', async (req, res) => {
  const query = (req.query.q as string) || 'Trending';
  const type = (req.query.type as any) || 'all';
  const sort = (req.query.sort as any) || 'relevance';
  const durationFilter = (req.query.duration as string) || 'all'; // 'short' | 'medium' | 'long' | 'all'
  const uploadDate = (req.query.upload_date as string) || (req.query.date as string) || 'all'; // 'hour' | 'today' | 'week' | 'month' | 'year' | 'all'
  
  try {
    const yt = await getInnertube();
    const searchOpts: any = {};
    if (type && type !== 'all') searchOpts.type = type;
    if (sort && sort !== 'relevance') searchOpts.sort_by = sort;
    if (durationFilter && durationFilter !== 'all') searchOpts.duration = durationFilter;
    if (uploadDate && uploadDate !== 'all') searchOpts.upload_date = uploadDate;

    const result = await yt.search(query, searchOpts);
    let videos: any[] = [];
    const channels: any[] = [];

    if (Array.isArray(result.videos)) {
      for (const v of result.videos) {
        const parsed = parseVideoItem(v);
        if (parsed) videos.push(parsed);
      }
    }

    if (Array.isArray(result.channels)) {
      for (const c of result.channels) {
        channels.push({
          id: (c as any).id,
          name: (c as any).author?.name || (c as any).author?.text || 'Creator',
          avatar: (c as any).author?.thumbnails?.[0]?.url || `https://ui-avatars.com/api/?name=${encodeURIComponent((c as any).author?.name || 'Creator')}&background=1e293b&color=ef4444`,
          subscriberCount: (c as any).subscribers?.text || 'Subscribers',
          videoCount: (c as any).video_count?.text || 'Videos',
          description: (c as any).description_snippet?.text || '',
          verified: true,
          isSubscribed: false,
        });
      }
    }

    if (videos.length === 0 && type !== 'channel') {
      const fallbackVideos = await queryYouTubeSearch(query, { type, sortBy: sort });
      videos = fallbackVideos;
    }

    // Apply duration filtering if specified
    if (durationFilter === 'short') {
      videos = videos.filter(v => v.durationSeconds > 0 && v.durationSeconds <= 240);
    } else if (durationFilter === 'medium') {
      videos = videos.filter(v => v.durationSeconds > 240 && v.durationSeconds <= 1200);
    } else if (durationFilter === 'long') {
      videos = videos.filter(v => v.durationSeconds > 1200);
    }

    // Apply upload date filtering if specified
    if (uploadDate === 'hour') {
      videos = videos.filter(v => parseTimeAgoSeconds(v.publishedAt) <= 3600);
    } else if (uploadDate === 'today') {
      videos = videos.filter(v => parseTimeAgoSeconds(v.publishedAt) <= 86400 * 2);
    } else if (uploadDate === 'week') {
      videos = videos.filter(v => parseTimeAgoSeconds(v.publishedAt) <= 86400 * 7);
    } else if (uploadDate === 'month') {
      videos = videos.filter(v => parseTimeAgoSeconds(v.publishedAt) <= 86400 * 31);
    } else if (uploadDate === 'year') {
      videos = videos.filter(v => parseTimeAgoSeconds(v.publishedAt) <= 86400 * 365);
    }

    // Apply sorting
    if (sort === 'upload_date') {
      videos.sort((a, b) => parseTimeAgoSeconds(a.publishedAt) - parseTimeAgoSeconds(b.publishedAt));
    } else if (sort === 'view_count') {
      videos.sort((a, b) => b.views - a.views);
    } else if (sort === 'rating') {
      videos.sort((a, b) => b.likes - a.likes);
    }

    res.json({ videos, channels, query, filters: { duration: durationFilter, uploadDate, type, sort } });
  } catch (err) {
    console.error('Error in /api/search:', err);
    const fallbackVideos = await queryYouTubeSearch(query);
    res.json({ videos: fallbackVideos, channels: [], query });
  }
});

const SERVER_ROMAN_MAP: Record<string, number> = {
  i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10,
};

// Helper to extract series title, season, and episode/part number from video metadata
function extractSeriesAndEpisode(title: string) {
  if (!title) return null;
  const clean = title.replace(/[\[\]\(\)]/g, ' ').replace(/\s+/g, ' ').trim();

  // Pattern 1: Season & Episode e.g. S01E05 or Season 2 Episode 4
  const sEpMatch = clean.match(/s(?:eason)?\s*([0-9]{1,2})\s*[-_|\s.,]*e(?:p(?:isode)?)?\.?\s*([0-9]{1,4})\b/i);
  if (sEpMatch) {
    const season = parseInt(sEpMatch[1], 10);
    const episode = parseInt(sEpMatch[2], 10);
    let seriesTitle = clean.split(sEpMatch[0])[0].replace(/[-–—|:]+$/, '').trim();
    if (!seriesTitle || seriesTitle.length < 2) seriesTitle = clean.replace(sEpMatch[0], '').trim();
    return { seriesTitle: cleanSeriesName(seriesTitle), episode, season, pattern: 'season_episode' as const };
  }

  // Pattern 2: Part 2, Pt. 3, Pt 1, Part II
  const partMatch = clean.match(/\b(?:part|pt\.?)\s*[:\-_#]?\s*([0-9]{1,3}|x|ix|viii|vii|vi|v|iv|iii|ii|i)\b/i);
  if (partMatch) {
    const rawVal = partMatch[1].toLowerCase();
    const episode = /^\d+$/.test(rawVal) ? parseInt(rawVal, 10) : SERVER_ROMAN_MAP[rawVal] || 0;
    if (episode > 0 && episode < 500) {
      let seriesTitle = clean.split(partMatch[0])[0].replace(/[-–—|:]+$/, '').trim();
      if (!seriesTitle || seriesTitle.length < 3) seriesTitle = clean.replace(partMatch[0], '').trim();
      return { seriesTitle: cleanSeriesName(seriesTitle || 'Series'), episode, season: 1, pattern: 'part' as const };
    }
  }

  // Pattern 3: Ep 4556, Episode 150, Ep. 45, Ep#45, भाग 12
  const epMatch = clean.match(/(?:\b(?:ep\.?|episode|ep#)|भाग)\s*[:\-_#]?\s*([0-9]{1,5})\b/i);
  if (epMatch) {
    const episode = parseInt(epMatch[1], 10);
    let seriesTitle = clean.split(epMatch[0])[0].replace(/[-–—|:]+$/, '').trim();
    if (!seriesTitle || seriesTitle.length < 3) {
      seriesTitle = clean.replace(epMatch[0], '').replace(/[-–—|:]+/g, ' ').trim();
    }
    return { seriesTitle: cleanSeriesName(seriesTitle), episode, season: 1, pattern: 'episode' as const };
  }

  // Pattern 4: Chapter / Vol / Volume
  const chapMatch = clean.match(/\b(?:chapter|ch\.?|vol\.?|volume)\s*[:\-_#]?\s*([0-9]{1,3})\b/i);
  if (chapMatch) {
    const episode = parseInt(chapMatch[1], 10);
    if (episode > 0 && episode < 500) {
      let seriesTitle = clean.split(chapMatch[0])[0].replace(/[-–—|:]+$/, '').trim();
      if (!seriesTitle || seriesTitle.length < 3) seriesTitle = clean.replace(chapMatch[0], '').trim();
      return { seriesTitle: cleanSeriesName(seriesTitle || 'Series'), episode, season: 1, pattern: 'chapter' as const };
    }
  }

  // Pattern 5: Day N
  const dayMatch = clean.match(/\bday\s*[:\-_#]?\s*([0-9]{1,3})\b/i);
  if (dayMatch) {
    const episode = parseInt(dayMatch[1], 10);
    if (episode > 0 && episode <= 365) {
      let seriesTitle = clean.split(dayMatch[0])[0].replace(/[-–—|:]+$/, '').trim();
      if (!seriesTitle || seriesTitle.length < 3) seriesTitle = clean.replace(dayMatch[0], '').trim();
      return { seriesTitle: cleanSeriesName(seriesTitle || 'Series'), episode, season: 1, pattern: 'day' as const };
    }
  }

  // Pattern 6: Standalone Season N
  const seasonMatch = clean.match(/\bseason\s*[:\-_#]?\s*([0-9]{1,2})\b/i);
  if (seasonMatch) {
    const season = parseInt(seasonMatch[1], 10);
    if (season > 0 && season <= 30) {
      let seriesTitle = clean.split(seasonMatch[0])[0].replace(/[-–—|:]+$/, '').trim();
      if (!seriesTitle || seriesTitle.length < 3) seriesTitle = clean.replace(seasonMatch[0], '').trim();
      return { seriesTitle: cleanSeriesName(seriesTitle || 'Series'), episode: 1, season, pattern: 'season' as const };
    }
  }

  // Pattern 7: #45 or No. 45
  const numHashMatch = clean.match(/(?:#|no\.\s*)([0-9]{1,4})\b/i);
  if (numHashMatch) {
    const episode = parseInt(numHashMatch[1], 10);
    if (episode > 0 && ![1080, 720, 480, 2024, 2025, 2026].includes(episode)) {
      let seriesTitle = clean.split(numHashMatch[0])[0].replace(/[-–—|:]+$/, '').trim();
      return { seriesTitle: cleanSeriesName(seriesTitle || 'Series'), episode, season: 1, pattern: 'hash_number' as const };
    }
  }

  // Pattern 8: Multi-digit episode number e.g. "Taarak Mehta Ka Ooltah Chashmah 4556"
  const multiDigit = clean.match(/\b([0-9]{2,5})\b/);
  if (multiDigit) {
    const episode = parseInt(multiDigit[1], 10);
    if (episode !== 2024 && episode !== 2025 && episode !== 2026 && episode !== 1080 && episode !== 720 && episode !== 480) {
      let seriesTitle = clean.split(multiDigit[0])[0].replace(/[-–—|:]+$/, '').trim();
      return { seriesTitle: cleanSeriesName(seriesTitle || 'Series'), episode, season: 1, pattern: 'episode' as const };
    }
  }

  return null;
}

function cleanSeriesName(raw: string): string {
  if (!raw) return 'Series';
  return raw
    .replace(/\b(Full Episode|Full Ep|HD|4K|1080p|Official|Video|Sony SAB|SET India|Colors TV|Zee TV|Star Plus|Disney|Netflix|Anime)\b/gi, '')
    .replace(/[-–—|:]+$/, '')
    .replace(/^[-–—|:]+/, '')
    .replace(/\s+/g, ' ')
    .trim() || raw.trim();
}

function titleTokenOverlap(seriesTitle: string, candidateTitle: string): number {
  const stop = new Set(['the', 'and', 'for', 'with', 'from', 'full', 'episode', 'part', 'season', 'official', 'video']);
  const tokens = seriesTitle
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !stop.has(t));
  if (tokens.length === 0) return 0;
  const hay = candidateTitle.toLowerCase();
  const hits = tokens.filter((t) => hay.includes(t)).length;
  return hits / tokens.length;
}

function formatSeriesUnitLabel(pattern: string, season: number, episode: number): string {
  if (pattern === 'season_episode') return `S${season}E${episode}`;
  if (pattern === 'season') return `Season ${season}`;
  if (pattern === 'part') return `Part ${episode}`;
  if (pattern === 'chapter') return `Chapter ${episode}`;
  if (pattern === 'day') return `Day ${episode}`;
  if (pattern === 'hash_number') return `#${episode}`;
  return `Ep ${episode}`;
}

function buildNextUnitSearchQuery(seriesTitle: string, pattern: string, season: number, nextEp: number, channelTitle?: string): string {
  const unit =
    pattern === 'season_episode'
      ? `S${String(season).padStart(2, '0')}E${String(nextEp).padStart(2, '0')} OR season ${season} episode ${nextEp}`
      : pattern === 'season'
        ? `season ${season + 1}`
        : pattern === 'part'
          ? `part ${nextEp}`
          : pattern === 'chapter'
            ? `chapter ${nextEp}`
            : pattern === 'day'
              ? `day ${nextEp}`
              : `episode ${nextEp}`;
  const cleanUnit = pattern === 'season_episode' ? `season ${season} episode ${nextEp}` : unit;
  return `${seriesTitle} ${cleanUnit} ${channelTitle || ''}`.replace(/\s+/g, ' ').trim();
}

// 15-minute TTL cache for cross-channel series radar lookups
const seriesRadarCache = new Map<string, { ts: number; result: any | null }>();
const SERIES_RADAR_CACHE_TTL = 15 * 60 * 1000;

// Cross-Channel Next Part / Episode / Season Radar API
app.post('/api/series-radar', async (req, res) => {
  try {
    const trackedSeries = Array.isArray(req.body?.trackedSeries) ? req.body.trackedSeries.slice(0, 4) : [];
    const excludeSet = new Set<string>(
      Array.isArray(req.body?.excludeVideoIds) ? req.body.excludeVideoIds.map(String) : []
    );

    if (trackedSeries.length === 0) {
      return res.json({ items: [] });
    }

    const now = Date.now();
    const results = await Promise.all(
      trackedSeries.map(async (entry: any) => {
        const seriesKey = String(entry?.seriesKey || '').trim();
        const seriesTitle = String(entry?.seriesTitle || '').trim().slice(0, 90);
        const lastEpisode = Number(entry?.lastEpisode || 0);
        const lastSeason = Number(entry?.lastSeason || 1);
        const pattern = String(entry?.pattern || 'episode');
        const lastVideoId = String(entry?.lastVideoId || '');
        const lastChannelTitle = String(entry?.lastChannelTitle || '');

        if (!seriesKey || !seriesTitle || lastEpisode <= 0) return null;

        const cacheKey = `${seriesKey}:${pattern}:${lastSeason}:${lastEpisode}`;
        const cached = seriesRadarCache.get(cacheKey);
        if (cached && now - cached.ts < SERIES_RADAR_CACHE_TTL) {
          if (cached.result && !excludeSet.has(cached.result.video?.id) && cached.result.video?.id !== lastVideoId) {
            return cached.result;
          }
          return null;
        }

        const isSeasonMode = pattern === 'season';
        const targetSeason = isSeasonMode ? lastSeason + 1 : lastSeason;
        const targetEpisode = isSeasonMode ? 1 : lastEpisode + 1;

        // Cross-channel search intentionally OMITS channelTitle so uploads on ANY channel are discovered!
        const crossChannelQuery = buildNextUnitSearchQuery(seriesTitle, pattern, lastSeason, targetEpisode);
        let candidates = await queryYouTubeSearch(crossChannelQuery, { type: 'video' }).catch(() => []);

        // Secondary search for next season if watching a high episode count and next episode wasn't found
        let foundNextSeason = false;
        const scoreCandidate = (v: any, wantSeason: number, wantEp: number, wantSeasonOnly: boolean) => {
          if (!v || !v.id || v.id === lastVideoId || excludeSet.has(v.id)) return -1;
          const overlap = titleTokenOverlap(seriesTitle, v.title || '');
          if (overlap < 0.45) return -1;

          const parsed = extractSeriesAndEpisode(v.title || '');
          let score = overlap * 50;

          if (wantSeasonOnly) {
            const mentionsNextSeason = new RegExp(`\\bseason\\s*${wantSeason}\\b|\\bs0?${wantSeason}\\b`, 'i').test(v.title || '');
            if (!mentionsNextSeason) return -1;
            score += 45;
          } else if (parsed) {
            if (parsed.episode === wantEp && (pattern !== 'season_episode' || parsed.season === wantSeason)) {
              score += 55;
            } else {
              return -1;
            }
          } else {
            // Loose fallback: title explicitly has next unit keyword + number
            const unitRegex = new RegExp(`\\b(?:part|pt\\.?|ep\\.?|episode|chapter|ch\\.?|day|#)\\s*0?${wantEp}\\b`, 'i');
            if (!unitRegex.test(v.title || '')) return -1;
            score += 30;
          }

          // Slightly prefer original channel if BOTH same-channel & different-channel exist,
          // while still readily returning different-channel uploads when original hasn't posted it!
          const sameChannel =
            lastChannelTitle &&
            v.channelTitle &&
            v.channelTitle.toLowerCase().trim() === lastChannelTitle.toLowerCase().trim();
          if (sameChannel) score += 12;

          // Prefer non-tiny videos (avoid 10-second clickbait teasers if real episode exists)
          if (v.durationSeconds >= 120) score += 8;
          if (v.views > 0) score += Math.min(10, Math.log10(v.views));

          return score;
        };

        let bestMatch: { video: any; score: number } | null = null;
        for (const v of candidates) {
          const s = scoreCandidate(v, targetSeason, targetEpisode, isSeasonMode);
          if (s > (bestMatch?.score ?? -1)) {
            bestMatch = { video: v, score: s };
          }
        }

        // If episode N+1 not found yet and user reached episode >= 4, check if Season S+1 dropped!
        if (!bestMatch && !isSeasonMode && lastEpisode >= 4) {
          const nextSeasonQuery = `${seriesTitle} season ${lastSeason + 1} episode 1`;
          const seasonCandidates = await queryYouTubeSearch(nextSeasonQuery, { type: 'video' }).catch(() => []);
          for (const v of seasonCandidates) {
            const s = scoreCandidate(v, lastSeason + 1, 1, true);
            if (s > (bestMatch?.score ?? -1)) {
              bestMatch = { video: v, score: s };
              foundNextSeason = true;
            }
          }
        }

        if (!bestMatch) {
          seriesRadarCache.set(cacheKey, { ts: now, result: null });
          return null;
        }

        const matchedVideo = bestMatch.video;
        const sameChannel =
          Boolean(lastChannelTitle) &&
          Boolean(matchedVideo.channelTitle) &&
          matchedVideo.channelTitle.toLowerCase().trim() === lastChannelTitle.toLowerCase().trim();

        const watchedLabel = formatSeriesUnitLabel(pattern, lastSeason, lastEpisode);
        const nextLabel = foundNextSeason
          ? `Season ${lastSeason + 1}`
          : isSeasonMode
            ? `Season ${lastSeason + 1}`
            : formatSeriesUnitLabel(pattern, targetSeason, targetEpisode);

        const radarItem = {
          seriesKey,
          seriesTitle,
          watchedLabel,
          nextLabel,
          crossChannel: !sameChannel,
          originalChannelTitle: lastChannelTitle,
          video: matchedVideo,
        };

        seriesRadarCache.set(cacheKey, { ts: now, result: radarItem });
        return radarItem;
      })
    );

    const validItems = results.filter(Boolean);
    res.json({ items: validItems });
  } catch (err) {
    console.error('Error in /api/series-radar:', err);
    res.json({ items: [] });
  }
});

// Dedicated YouTube Series & Next Episode Discovery API (with Cross-Channel Fallback)
app.all(['/api/series-episodes', '/api/series-episodes/:videoId'], async (req, res) => {
  try {
    const videoId = (req.params?.videoId as string) || (req.query.videoId as string) || req.body?.videoId || '';
    const title = (req.query.title as string) || req.body?.title || '';
    const channelTitle = (req.query.channelTitle as string) || req.body?.channelTitle || '';

    const seriesInfo = extractSeriesAndEpisode(title);
    if (!seriesInfo) {
      return res.json({
        isEpisodic: false,
        seriesTitle: '',
        currentEpisode: 0,
        nextEpisodeNumber: 0,
        prevEpisodeNumber: null,
        nextEpisode: null,
        prevEpisode: null,
        allEpisodes: [],
      });
    }

    const currentEp = seriesInfo.episode;
    const nextEp = seriesInfo.pattern === 'season' ? 1 : currentEp + 1;
    const prevEp = currentEp - 1 > 0 ? currentEp - 1 : null;
    const seriesTitle = seriesInfo.seriesTitle;

    // Search both on original channel AND cross-channel so next parts uploaded elsewhere are discovered too!
    const nextChannelQuery = buildNextUnitSearchQuery(seriesTitle, seriesInfo.pattern, seriesInfo.season, nextEp, channelTitle);
    const nextCrossChannelQuery = buildNextUnitSearchQuery(seriesTitle, seriesInfo.pattern, seriesInfo.season, nextEp);
    const seriesQuery = `${seriesTitle} episodes ${channelTitle}`.trim();

    const [nextResults, crossResults, seriesResults] = await Promise.all([
      queryYouTubeSearch(nextChannelQuery, { type: 'video' }).catch(() => []),
      queryYouTubeSearch(nextCrossChannelQuery, { type: 'video' }).catch(() => []),
      queryYouTubeSearch(seriesQuery, { type: 'video' }).catch(() => []),
    ]);

    const combinedVideos: any[] = [];
    const seenIds = new Set<string>();
    if (videoId) seenIds.add(videoId);

    for (const v of [...nextResults, ...crossResults, ...seriesResults]) {
      if (v && v.id && !seenIds.has(v.id)) {
        seenIds.add(v.id);
        combinedVideos.push(v);
      }
    }

    // Match exact next episode (preferring high series title overlap)
    let nextEpisode = combinedVideos.find((v) => {
      const parsed = extractSeriesAndEpisode(v.title);
      return parsed && parsed.episode === nextEp && titleTokenOverlap(seriesTitle, v.title) >= 0.4;
    });

    if (!nextEpisode && (nextResults.length > 0 || crossResults.length > 0)) {
      const pool = [...nextResults, ...crossResults];
      nextEpisode =
        pool.find((v) => v.id !== videoId && v.title.includes(String(nextEp)) && titleTokenOverlap(seriesTitle, v.title) >= 0.4) ||
        pool.find((v) => v.id !== videoId && titleTokenOverlap(seriesTitle, v.title) >= 0.5) ||
        null;
    }

    // Match previous episode
    let prevEpisode = prevEp
      ? combinedVideos.find((v) => {
          const parsed = extractSeriesAndEpisode(v.title);
          return parsed && parsed.episode === prevEp && titleTokenOverlap(seriesTitle, v.title) >= 0.4;
        })
      : null;

    // Build all episodes list sorted by episode number
    const episodesWithNum = combinedVideos
      .map((v) => {
        const p = extractSeriesAndEpisode(v.title);
        return { video: v, epNum: p && titleTokenOverlap(seriesTitle, v.title) >= 0.35 ? p.episode : 0 };
      })
      .filter((item) => item.epNum > 0);

    episodesWithNum.sort((a, b) => b.epNum - a.epNum);
    const allEpisodes = episodesWithNum.map((item) => item.video);

    res.json({
      isEpisodic: true,
      seriesTitle,
      currentEpisode: currentEp,
      nextEpisodeNumber: nextEp,
      prevEpisodeNumber: prevEp,
      seasonNumber: seriesInfo.season,
      nextEpisode: nextEpisode || null,
      prevEpisode: prevEpisode || null,
      allEpisodes: allEpisodes.slice(0, 20),
      sourceQuery: nextCrossChannelQuery,
    });
  } catch (err) {
    console.error('Error discovering series episodes:', err);
    res.json({
      isEpisodic: false,
      seriesTitle: '',
      currentEpisode: 0,
      nextEpisodeNumber: 0,
      prevEpisodeNumber: null,
      nextEpisode: null,
      prevEpisode: null,
      allEpisodes: [],
    });
  }
});

app.get('/api/trending', async (req, res) => {
  const category = ((req.query.category as string) || 'all').toLowerCase();

  try {
    // For general Explore/Home 'all', try Innertube HomeFeed first, then blend diverse high-quality topic feeds
    if (category === 'all') {
      try {
        const yt = await getInnertube();
        const homeFeed = await yt.getHomeFeed();
        const feedVideos = (homeFeed as any)?.videos || [];
        const parsedHome = feedVideos
          .map((v: any) => parseVideoItem(v, 'Trending'))
          .filter((v: any) => v && !v.isShort && !/tiktok\s*mashup/i.test(v.title));
        if (parsedHome.length >= 8) {
          return res.json({ videos: parsedHome.slice(0, 32), category });
        }
      } catch {}

      const diverseQueries = [
        'veritasium kurzgesagt science documentary',
        'mkbhd fireship technology 2026',
        'official music video hits 2026',
        'cinema trailer documentary highlights 2026',
      ];
      const batches = await Promise.all(
        diverseQueries.map((q) => queryYouTubeSearch(q, { type: 'video', category: 'Trending' }).catch(() => []))
      );
      const interleaved: any[] = [];
      const seen = new Set<string>();
      const maxLen = Math.max(...batches.map((b) => b.length), 0);
      for (let i = 0; i < maxLen; i++) {
        for (const batch of batches) {
          const item = batch[i];
          if (item && item.id && !seen.has(item.id) && !/tiktok\s*mashup/i.test(item.title)) {
            seen.add(item.id);
            interleaved.push(item);
          }
        }
      }
      return res.json({ videos: interleaved.slice(0, 32), category });
    }

    const categoryQueries: Record<string, { query: string; sort_by?: string }> = {
      music: { query: 'official music video live session vevo 2026' },
      gaming: { query: 'gaming walkthrough review esports championship' },
      tech: { query: 'technology review engineering coding science 2026' },
      movies: { query: 'official movie trailer cinema behind the scenes 2026' },
      news: { query: 'world news analysis live broadcast today', sort_by: 'upload_date' },
      comedy: { query: 'standup comedy sketch show late night' },
    };

    const selected = categoryQueries[category] || { query: `${category} popular official videos` };
    const videos = await queryYouTubeSearch(selected.query, {
      type: 'video',
      sortBy: selected.sort_by as any,
      category: category.charAt(0).toUpperCase() + category.slice(1),
    });
    res.json({ videos: videos.filter((v: any) => !/tiktok\s*mashup/i.test(v.title)), category });
  } catch (err) {
    console.error('Trending fetch error:', err);
    res.json({ videos: [], category });
  }
});

// Personalized Home Refresh Feed: supports both GET (?queries=a|b) and POST ({ queries: [...], excludeIds: [...] })
app.all('/api/personalized-feed', async (req, res) => {
  const bodyQueries = req.body?.queries;
  const queryParam = req.query.queries;
  const excludeIds = new Set<string>(
    Array.isArray(req.body?.excludeIds) ? req.body.excludeIds.map(String) : []
  );

  let parsedQueries: string[] = [];
  if (Array.isArray(bodyQueries)) {
    parsedQueries = bodyQueries
      .filter((q): q is string => typeof q === 'string')
      .map((q) => q.trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, 5);
  } else {
    const raw = typeof bodyQueries === 'string' ? bodyQueries : typeof queryParam === 'string' ? queryParam : '';
    parsedQueries = raw
      .split('|')
      .map((q) => q.trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, 5);
  }

  const queriesToRun =
    parsedQueries.length > 0
      ? parsedQueries
      : ['veritasium science documentary', 'mkbhd fireship technology', 'official music live session'];

  try {
    const batches = await Promise.all(
      queriesToRun.map((q) => queryYouTubeSearch(q, { type: 'video' }).catch(() => []))
    );

    const interleaved: any[] = [];
    const seen = new Set<string>(excludeIds);
    const maxLen = Math.max(...batches.map((b) => b.length), 0);

    for (let i = 0; i < maxLen; i++) {
      for (const batch of batches) {
        const item = batch[i];
        if (item && item.id && !seen.has(item.id) && !/tiktok\s*mashup/i.test(item.title)) {
          seen.add(item.id);
          interleaved.push(item);
        }
      }
    }

    res.json({ videos: interleaved.slice(0, 40), queries: queriesToRun });
  } catch (err) {
    console.error('Personalized feed error:', err);
    res.json({ videos: [], queries: queriesToRun });
  }
});

app.get('/api/suggest', async (req, res) => {
  const query = (req.query.q as string) || '';
  if (!query.trim()) {
    return res.json({ suggestions: [] });
  }
  try {
    const yt = await getInnertube();
    const suggestions = await yt.getSearchSuggestions(query.trim());
    if (Array.isArray(suggestions) && suggestions.length > 0) {
      return res.json({ suggestions });
    }
  } catch (err) {
    console.error('Suggestions error, falling back:', err);
  }

  try {
    const url = `https://suggestqueries.google.com/complete/search?client=youtube&ds=yt&q=${encodeURIComponent(query)}`;
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const text = await r.text();
    const match = text.match(/window\.google\.ac\.h\((.*)\)/);
    if (match && match[1]) {
      const parsed = JSON.parse(match[1]);
      if (Array.isArray(parsed[1])) {
        return res.json({ suggestions: parsed[1].map((item: any) => item[0]) });
      }
    }
  } catch {}
  res.json({ suggestions: [] });
});

app.get('/api/channel', async (req, res) => {
  const channelId = ((req.query.id as string) || '').trim();
  const channelName = ((req.query.name as string) || (req.query.q as string) || 'Creator').trim();
  const searchQuery = ((req.query.search as string) || '').trim();
  const tab = (((req.query.tab as string) || 'videos').toLowerCase()) as 'videos' | 'shorts' | 'live' | 'about';
  const sort = (((req.query.sort as string) || 'latest').toLowerCase()) as 'latest' | 'popular' | 'oldest';

  const applyTabAndSort = (items: any[]) => {
    let list = [...items];
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter((v) => v.title?.toLowerCase().includes(q));
    }
    if (tab === 'shorts') {
      list = list.filter((v) => v.isShort || (v.durationSeconds > 0 && v.durationSeconds <= 65) || v.title?.toLowerCase().includes('#short'));
    } else if (tab === 'live') {
      list = list.filter((v) => v.isLive || v.duration === 'LIVE' || v.title?.toLowerCase().includes('live'));
    } else if (tab === 'videos') {
      // Prefer standard videos unless everything is short
      const nonShorts = list.filter((v) => !v.isShort);
      if (nonShorts.length > 0) list = nonShorts;
    }

    if (sort === 'popular') {
      list.sort((a, b) => (b.views || 0) - (a.views || 0));
    } else if (sort === 'oldest') {
      list.sort((a, b) => parseTimeAgoSeconds(b.publishedAt) - parseTimeAgoSeconds(a.publishedAt));
    } else {
      list.sort((a, b) => parseTimeAgoSeconds(a.publishedAt) - parseTimeAgoSeconds(b.publishedAt));
    }
    return list;
  };

  try {
    const yt = await getInnertube();

    const isValidBrowseId = channelId && ((channelId.startsWith('UC') && channelId.length >= 20) || channelId.startsWith('@'));
    if (isValidBrowseId) {
      try {
        const ch = await yt.getChannel(channelId);
        if (ch) {
          const meta = ch.metadata;
          let rawItems: any[] = [];

          if (tab === 'shorts' && typeof (ch as any).getShorts === 'function') {
            try {
              const shortsTab = await (ch as any).getShorts();
              rawItems = shortsTab?.videos || shortsTab?.current_tab?.content?.contents || [];
            } catch {}
          } else if (tab === 'live' && typeof (ch as any).getLiveStreams === 'function') {
            try {
              const liveTab = await (ch as any).getLiveStreams();
              rawItems = liveTab?.videos || [];
            } catch {}
          } else if (typeof (ch as any).getVideos === 'function') {
            try {
              const vidsTab = await (ch as any).getVideos();
              rawItems = vidsTab?.videos || [];
            } catch {}
          }

          if (!Array.isArray(rawItems) || rawItems.length === 0) {
            rawItems = Array.isArray(ch.videos) ? ch.videos : [];
          }

          const videos: any[] = [];
          for (const v of rawItems) {
            const parsed = parseVideoItem(v);
            if (parsed) {
              parsed.channelTitle = meta?.title || channelName;
              parsed.channelId = channelId;
              if (tab === 'shorts') parsed.isShort = true;
              if (tab === 'live') parsed.isLive = true;
              videos.push(parsed);
            }
          }

          let avatar = 'https://ui-avatars.com/api/?name=' + encodeURIComponent(meta?.title || channelName);
          if (meta?.avatar?.[0]?.url) avatar = meta.avatar[meta.avatar.length - 1]?.url || meta.avatar[0]?.url;
          let banner: string | null = null;
          if ((meta as any)?.banner?.[0]?.url) {
            banner = (meta as any).banner[(meta as any).banner.length - 1]?.url;
          }

          return res.json({
            channel: {
              id: channelId,
              name: meta?.title || channelName,
              avatar,
              banner,
              subscriberCount: (meta as any)?.subscriber_count || 'Subscribers',
              videoCount: videos.length > 0 ? `${videos.length}+ videos` : 'Videos',
              description: meta?.description || `Official channel for ${meta?.title || channelName}.`,
              verified: true,
              isSubscribed: false,
            },
            videos: applyTabAndSort(videos),
            tab,
            sort,
          });
        }
      } catch (e) {
        // Fall through to search-backed channel query
      }
    }

    const tabSuffix = tab === 'shorts' ? 'shorts' : tab === 'live' ? 'live stream' : 'uploads';
    const query = searchQuery ? `${channelName} ${searchQuery}` : `${channelName} ${tabSuffix}`;
    const sortByOpt = sort === 'popular' ? 'view_count' : sort === 'latest' ? 'upload_date' : 'relevance';
    const rawVideos = await queryYouTubeSearch(query, { type: 'video', sortBy: sortByOpt });
    const videos = applyTabAndSort(rawVideos);
    const firstMatch = rawVideos.find((v) => v.channelTitle.toLowerCase().includes(channelName.toLowerCase())) || rawVideos[0];
    const avatar = firstMatch?.channelAvatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(channelName)}&background=1e293b&color=ef4444`;

    res.json({
      channel: {
        id: channelId || `ch-${encodeURIComponent(channelName.toLowerCase().replace(/\s+/g, '-'))}`,
        name: channelName,
        avatar,
        banner: null,
        subscriberCount: firstMatch?.subscriberCount || 'Subscribers',
        videoCount: `${videos.length} videos`,
        description: `Official channel videos for ${channelName}.`,
        verified: true,
        isSubscribed: false,
      },
      videos,
      tab,
      sort,
    });
  } catch (err) {
    console.error('Error fetching channel:', err);
    res.json({
      channel: {
        id: channelId,
        name: channelName,
        avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(channelName)}`,
        banner: null,
        subscriberCount: 'Subscribers',
        videoCount: '0',
        description: '',
        verified: true,
      },
      videos: [],
      tab,
      sort,
    });
  }
});

app.get('/api/channel-search', async (req, res) => {
  const q = (req.query.q as string) || '';
  if (!q.trim()) return res.json({ channels: [] });

  try {
    const yt = await getInnertube();
    const result = await yt.search(q.trim(), { type: 'channel' });
    const channels = (result.channels || []).map((c: any) => ({
      id: c.id,
      name: c.author?.name || c.author?.text || 'Creator',
      avatar: c.author?.thumbnails?.[0]?.url || `https://ui-avatars.com/api/?name=${encodeURIComponent(c.author?.name || 'Creator')}&background=1e293b&color=ef4444`,
      subscriberCount: c.subscribers?.text || 'Subscribers',
      videoCount: (c as any).video_count?.text || 'Videos',
      description: (c as any).description_snippet?.text || '',
      verified: true,
      isSubscribed: false,
    }));
    res.json({ channels });
  } catch (err) {
    console.error('Channel search error:', err);
    res.json({ channels: [] });
  }
});

app.post('/api/subscriptions-feed', async (req, res) => {
  try {
    const { channels = [], filter = 'all' } = req.body || {};
    if (!Array.isArray(channels) || channels.length === 0) {
      const defaultVideos = await queryYouTubeSearch('trending now worldwide', { type: 'video' });
      return res.json({ videos: defaultVideos });
    }

    const yt = await getInnertube();
    const videoPromises = channels.slice(0, 15).map(async (ch: any) => {
      const channelId = typeof ch === 'string' ? ch : ch.id;
      const channelName = typeof ch === 'string' ? ch : (ch.name || ch.title);

      const isValidBrowseId = channelId && (channelId.startsWith('UC') && channelId.length >= 20 || channelId.startsWith('@'));
      if (isValidBrowseId) {
        try {
          const chData = await yt.getChannel(channelId);
          if (Array.isArray(chData.videos) && chData.videos.length > 0) {
            return chData.videos.slice(0, 8).map(v => {
              const parsed = parseVideoItem(v);
              if (parsed) {
                parsed.channelTitle = chData.metadata?.title || channelName;
                parsed.channelId = channelId;
                if (chData.metadata?.avatar?.[0]?.url) {
                  parsed.channelAvatar = chData.metadata.avatar[0].url;
                }
              }
              return parsed;
            }).filter(Boolean);
          }
        } catch (e) {}
      }

      const uploads = await queryYouTubeSearch(`${channelName} latest`, { type: 'video', sortBy: 'upload_date' });
      return uploads.slice(0, 5);
    });

    const results = await Promise.all(videoPromises);
    const flattened: any[] = [];
    const seenIds = new Set<string>();

    for (const arr of results) {
      if (Array.isArray(arr)) {
        for (const item of arr) {
          if (item && item.id && !seenIds.has(item.id)) {
            seenIds.add(item.id);
            flattened.push(item);
          }
        }
      }
    }

    // Sort strictly reverse chronological (newest uploads first - real YouTube subscription feed mechanism)
    flattened.sort((a, b) => {
      const timeA = parseTimeAgoSeconds(a.publishedAt);
      const timeB = parseTimeAgoSeconds(b.publishedAt);
      return timeA - timeB;
    });

    // Optional server-side pre-filtering based on YouTube tabs
    let filtered = flattened;
    if (filter === 'shorts') {
      filtered = flattened.filter(v => v.isShort);
    } else if (filter === 'live') {
      filtered = flattened.filter(v => v.isLive);
    } else if (filter === 'videos') {
      filtered = flattened.filter(v => !v.isShort);
    } else if (filter === 'today') {
      filtered = flattened.filter(v => parseTimeAgoSeconds(v.publishedAt) <= 86400 * 2);
    }

    res.json({ videos: filtered });
  } catch (err) {
    console.error('Error in subscriptions feed:', err);
    res.json({ videos: [] });
  }
});

app.get('/api/comments/:videoId', async (req, res) => {
  const { videoId } = req.params;
  if (!isValidVideoId(videoId)) {
    return res.status(400).json({ comments: [], error: 'Invalid videoId' });
  }
  try {
    const yt = await getInnertube();
    const commentData = await yt.getComments(videoId);
    const comments: any[] = [];
    if (Array.isArray(commentData.contents)) {
      for (const item of commentData.contents.slice(0, 25)) {
        const c = item.comment as any;
        if (c) {
          const authorName = c.author?.name || 'Viewer';
          comments.push({
            id: c.comment_id || `${videoId}-c-${comments.length}`,
            author: authorName,
            authorAvatar: c.author?.thumbnails?.[0]?.url || `https://ui-avatars.com/api/?name=${encodeURIComponent(authorName)}&background=1e293b&color=ef4444`,
            text: c.content?.text || '',
            likes: c.vote_count ? parseInt(String(c.vote_count).replace(/,/g, ''), 10) || 0 : 0,
            timeAgo: c.published?.text || 'Recently',
            isLiked: false,
          });
        }
      }
    }
    return res.json({ comments });
  } catch (err) {
    console.warn('Failed to load comments:', err);
    res.json({ comments: [] });
  }
});

// FreeTube Return YouTube Dislike (RYD) API Proxy — honest unavailable response on error (never fake 12000/420)
app.get('/api/ryd/:videoId', async (req, res) => {
  const { videoId } = req.params;
  if (!isValidVideoId(videoId)) {
    return res.status(400).json({ id: videoId, likes: null, dislikes: null, rating: null, viewCount: null, unavailable: true });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const rydRes = await fetch(`https://returnyoutubedislikeapi.com/votes?videoId=${encodeURIComponent(videoId)}`, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'FreeTube-AIStudio/0.25.2',
      },
    });
    if (rydRes.ok) {
      const data = await rydRes.json();
      return res.json({
        id: data.id || videoId,
        likes: typeof data.likes === 'number' ? data.likes : null,
        dislikes: typeof data.dislikes === 'number' ? data.dislikes : null,
        rating: typeof data.rating === 'number' ? data.rating : null,
        viewCount: typeof data.viewCount === 'number' ? data.viewCount : null,
        unavailable: false,
      });
    }
  } catch {
    // Upstream RYD timed out or failed
  } finally {
    clearTimeout(timer);
  }
  res.json({
    id: videoId,
    likes: null,
    dislikes: null,
    rating: null,
    viewCount: null,
    unavailable: true,
  });
});

// FreeTube SponsorBlock API Proxy
app.get('/api/sponsorblock/:videoId', async (req, res) => {
  const { videoId } = req.params;
  if (!isValidVideoId(videoId)) {
    return res.status(400).json({ segments: [] });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const categories = JSON.stringify(['sponsor', 'intro', 'outro', 'selfpromo', 'interaction']);
    const sbRes = await fetch(
      `https://sponsor.ajay.app/api/skipSegments?videoID=${encodeURIComponent(videoId)}&categories=${encodeURIComponent(categories)}`,
      {
        signal: controller.signal,
        headers: {
          'User-Agent': 'FreeTube-AIStudio/0.25.2',
        },
      }
    );
    if (sbRes.ok) {
      const segments = await sbRes.json();
      return res.json({ segments });
    }
  } catch {
    // 404 or timeout simply means no segments submitted
  } finally {
    clearTimeout(timer);
  }
  res.json({ segments: [] });
});

// FreeTube Direct Stream & Instance Resolution Endpoint
app.get('/api/stream-info/:videoId', async (req, res) => {
  const { videoId } = req.params;
  if (!isValidVideoId(videoId)) {
    return res.status(400).json({ error: 'Invalid videoId' });
  }
  try {
    const yt = await getInnertube();
    const info = await yt.getInfo(videoId);
    const basic: any = info.basic_info || {};
    const secondary: any = (info as any).secondary_info || {};
    const owner: any = secondary?.owner || {};

    const authorName = basic.author || owner?.author?.name || '';
    const channelId = basic.channel_id || owner?.author?.id || '';
    const authorAvatar = owner?.author?.thumbnails?.[0]?.url || '';
    const subscriberCount = owner?.subscriber_count?.text || '';

    // Extract genuine Up Next / Related videos from YouTube's watch_next_feed
    const watchNextRaw: any[] = Array.isArray((info as any).watch_next_feed)
      ? (info as any).watch_next_feed
      : [];
    const relatedVideos: any[] = [];
    const seenRelated = new Set<string>([videoId]);
    for (const item of watchNextRaw) {
      const mapped = parseVideoItem(item, 'Related');
      if (mapped && mapped.id && !seenRelated.has(mapped.id)) {
        seenRelated.add(mapped.id);
        relatedVideos.push(mapped);
        if (relatedVideos.length >= 16) break;
      }
    }

    // Fallback search if watch_next_feed came back empty on this client profile
    if (relatedVideos.length === 0 && (basic.title || authorName)) {
      try {
        const cleanTopic = String(basic.title || authorName)
          .replace(/[^\w\s]/g, ' ')
          .split(/\s+/)
          .filter((w) => w.length > 2)
          .slice(0, 4)
          .join(' ');
        if (cleanTopic) {
          const fallbackItems = await queryYouTubeSearch(cleanTopic, { type: 'video' });
          for (const fv of fallbackItems) {
            if (fv?.id && !seenRelated.has(fv.id)) {
              seenRelated.add(fv.id);
              relatedVideos.push(fv);
              if (relatedVideos.length >= 12) break;
            }
          }
        }
      } catch {}
    }

    const embedSources = [
      { name: 'YouTube (Standard)', url: `https://www.youtube.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1` },
      { name: 'Invidious (Nadeko)', url: `https://inv.nadeko.net/embed/${videoId}?autoplay=1` },
      { name: 'Invidious (NerdVPN)', url: `https://invidious.nerdvpn.de/embed/${videoId}?autoplay=1` },
      { name: 'Invidious (Yewtu.be)', url: `https://yewtu.be/embed/${videoId}?autoplay=1` },
      { name: 'Piped (Official)', url: `https://piped.video/embed/${videoId}?autoplay=1` },
    ];

    const publishDate =
      (info as any).primary_info?.published?.text ||
      (info as any).microformat?.publish_date ||
      basic.publish_date ||
      '';

    res.json({
      videoId,
      title: basic.title || '',
      author: authorName,
      channelId,
      authorAvatar,
      subscriberCount,
      publishDate,
      durationSeconds: Number(basic.duration || 0),
      views: Number(basic.view_count || 0),
      likes: Number(basic.like_count || 0),
      description: basic.short_description || secondary?.description?.text || '',
      thumbnail: basic.thumbnail?.[0]?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      relatedVideos,
      embedSources,
      isPlayable: (info as any).playability_status?.status === 'OK',
      playabilityReason: (info as any).playability_status?.reason || null,
    });
  } catch (err: any) {
    res.json({
      videoId,
      relatedVideos: [],
      embedSources: [
        { name: 'YouTube (Standard)', url: `https://www.youtube.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1` },
        { name: 'Invidious (Nadeko)', url: `https://inv.nadeko.net/embed/${videoId}?autoplay=1` },
        { name: 'Piped (Official)', url: `https://piped.video/embed/${videoId}?autoplay=1` },
      ],
      isPlayable: true,
      error: err?.message,
    });
  }
});

// Real Media Format Inspection Endpoint (using youtubei.js)
app.get('/api/media/formats/:videoId', async (req, res) => {
  const { videoId } = req.params;
  if (!isValidVideoId(videoId)) {
    return res.status(400).json({ error: 'Invalid YouTube video ID' });
  }

  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const ytDlpVideoCmd = `yt-dlp -f "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best" "${watchUrl}"`;
  const ytDlpAudioCmd = `yt-dlp -x --audio-format mp3 --audio-quality 0 "${watchUrl}"`;

  try {
    const yt = await getInnertube();
    const info = await yt.getInfo(videoId);
    const playability = (info as any).playability_status;
    const streaming = (info as any).streaming_data;

    const allFormats = [
      ...(Array.isArray(streaming?.formats) ? streaming.formats : []),
      ...(Array.isArray(streaming?.adaptive_formats) ? streaming.adaptive_formats : []),
    ];

    const mapFormat = (f: any) => {
      const mime = String(f.mime_type || '');
      const isAudio = mime.startsWith('audio/');
      const isVideo = mime.startsWith('video/');
      const container = mime.includes('mp4') ? 'mp4' : mime.includes('webm') ? 'webm' : isAudio ? 'm4a' : 'mp4';
      const bytes = Number(f.content_length) || 0;
      const mb = bytes > 0 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : null;
      return {
        itag: f.itag,
        qualityLabel: f.quality_label || (isAudio ? `${Math.round((f.bitrate || 128000) / 1000)} kbps` : f.quality || 'Standard'),
        mimeType: mime.split(';')[0] || (isAudio ? 'audio/mp4' : 'video/mp4'),
        container,
        bitrate: f.bitrate || 0,
        contentLength: bytes,
        sizeLabel: mb || 'Unknown size',
        hasAudio: Boolean(f.has_audio || isAudio),
        hasVideo: Boolean(f.has_video || isVideo),
        fps: f.fps || null,
      };
    };

    const mapped = allFormats.map(mapFormat);

    // Deduplicate video formats by qualityLabel, preferring combined video+audio (progressive) mp4 first
    const videoByQuality = new Map<string, any>();
    for (const f of mapped.filter((x) => x.hasVideo)) {
      const existing = videoByQuality.get(f.qualityLabel);
      if (
        !existing ||
        (f.hasAudio && !existing.hasAudio) ||
        (f.hasAudio === existing.hasAudio && f.container === 'mp4' && existing.container !== 'mp4')
      ) {
        videoByQuality.set(f.qualityLabel, f);
      }
    }

    const videoFormats = Array.from(videoByQuality.values()).sort((a, b) => {
      const pa = parseInt(a.qualityLabel, 10) || 0;
      const pb = parseInt(b.qualityLabel, 10) || 0;
      return pb - pa;
    });

    const audioFormats = mapped
      .filter((x) => x.hasAudio && !x.hasVideo)
      .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))
      .slice(0, 4);

    const status = playability?.status || 'UNKNOWN';
    const poTokenRequired = status !== 'OK' || (videoFormats.length === 0 && audioFormats.length === 0);

    return res.json({
      videoId,
      title: info.basic_info?.title || 'YouTube Video',
      durationSeconds: info.basic_info?.duration || 0,
      playabilityStatus: status,
      playabilityReason: playability?.reason || null,
      poTokenRequired,
      videoFormats,
      audioFormats,
      ytDlpVideoCmd,
      ytDlpAudioCmd,
    });
  } catch (err: any) {
    const msg = err?.message || 'Failed to inspect formats';
    return res.json({
      videoId,
      title: 'YouTube Video',
      playabilityStatus: 'ERROR',
      playabilityReason: msg,
      poTokenRequired: true,
      videoFormats: [],
      audioFormats: [],
      ytDlpVideoCmd,
      ytDlpAudioCmd,
    });
  }
});

// Real Media Stream Download Endpoint (using youtubei.js)
app.get('/api/media/download/:videoId', async (req, res) => {
  const { videoId } = req.params;
  if (!isValidVideoId(videoId)) {
    return res.status(400).json({ error: 'Invalid YouTube video ID' });
  }

  const mediaType = req.query.type === 'audio' ? 'audio' : 'video';
  const quality = typeof req.query.quality === 'string' ? req.query.quality : 'best';
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const ytDlpCmd =
    mediaType === 'audio'
      ? `yt-dlp -x --audio-format mp3 --audio-quality 0 "${watchUrl}"`
      : `yt-dlp -f "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best" "${watchUrl}"`;

  try {
    const yt = await getInnertube();
    const info = await yt.getInfo(videoId);
    const title = info.basic_info?.title || videoId;

    const downloadOpts: any =
      mediaType === 'audio'
        ? { type: 'audio', quality: 'best', format: 'mp4' }
        : { type: 'video+audio', quality: quality === 'best' ? 'best' : quality, format: 'mp4' };

    const stream = await info.download(downloadOpts);
    const reader = stream.getReader();

    // Read the very first chunk BEFORE sending headers so a 403/BotGuard failure returns clean JSON instead of a 0-byte corrupted file
    const firstChunk = await reader.read();
    if (firstChunk.done || !firstChunk.value || firstChunk.value.byteLength === 0) {
      return res.status(502).json({
        error: 'YouTube returned an empty media stream (BotGuard / PO Token challenge on cloud datacenter IP).',
        poTokenRequired: true,
        ytDlpCmd,
      });
    }

    const ext = mediaType === 'audio' ? 'm4a' : 'mp4';
    const filename = sanitizeFilename(title, ext);
    res.setHeader('Content-Type', mediaType === 'audio' ? 'audio/mp4' : 'video/mp4');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    res.write(Buffer.from(firstChunk.value));
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        if (!res.write(Buffer.from(value))) {
          await new Promise<void>((resolve) => res.once('drain', resolve));
        }
      }
    }
    res.end();
  } catch (err: any) {
    console.warn('Media download blocked or failed:', err?.message || err);
    if (!res.headersSent) {
      res.status(502).json({
        error:
          'YouTube blocked server-side stream extraction from this cloud IP (403 / BotGuard PO Token required). Use the yt-dlp command locally or configure YOUTUBE_PO_TOKEN.',
        details: err?.message || 'Upstream 403',
        poTokenRequired: true,
        ytDlpCmd,
      });
    } else {
      res.end();
    }
  }
});

// FreeTube Public Instances List (static catalog)
app.get('/api/instances', async (_req, res) => {
  res.json(ALLOWED_INSTANCES);
});

// Real Allowlisted Instance Latency Ping Endpoint (measures live RTT with 4s timeout, zero SSRF)
app.get('/api/instances/ping', async (_req, res) => {
  const probe = async (inst: { url: string; name: string; region: string }) => {
    const start = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const response = await fetch(inst.url, {
        method: 'HEAD',
        signal: controller.signal,
        headers: { 'User-Agent': 'FreeTube-Ping/0.25.2' },
      });
      const pingMs = Date.now() - start;
      const online = response.status < 500;
      return { ...inst, online, pingMs, status: response.status };
    } catch {
      return { ...inst, online: false, pingMs: null, status: 0 };
    } finally {
      clearTimeout(timer);
    }
  };

  const [invidious, piped] = await Promise.all([
    Promise.all(ALLOWED_INSTANCES.invidious.map(probe)),
    Promise.all(ALLOWED_INSTANCES.piped.map(probe)),
  ]);

  const sortByLatency = (arr: any[]) =>
    [...arr].sort((a, b) => {
      if (a.online && !b.online) return -1;
      if (!a.online && b.online) return 1;
      return (a.pingMs ?? 99999) - (b.pingMs ?? 99999);
    });

  const sortedInvidious = sortByLatency(invidious);
  const sortedPiped = sortByLatency(piped);
  res.json({
    invidious: sortedInvidious,
    piped: sortedPiped,
    testedAt: Date.now(),
  });
});

// FreeTube Source Code Archive Endpoint
app.get('/api/download-source', (req, res) => {
  const format = req.query.format === 'tar' ? 'tar.gz' : 'zip';
  const filename = format === 'tar.gz' ? 'freetube-latest.tar.gz' : 'freetube-latest.zip';
  const archivePath = path.resolve(process.cwd(), filename);
  res.download(archivePath, filename, (err) => {
    if (err) {
      console.error('Failed to download source archive:', err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Archive not found' });
      }
    }
  });
});

app.get('/api/download-apk', (req, res) => {
  const downloadUrl = 'https://github.com/jayanthc62-commits/God-s-eye/actions';
  const directApkUrl = 'https://github.com/jayanthc62-commits/FreeTubeAndroid/releases/download/v0.25.2-preview/FreeTubeAndroid-arm64-v8a-debug.apk';
  
  if (req.query.direct === 'true') {
    return res.redirect(directApkUrl);
  }
  
  res.json({
    version: 'v0.25.2 Android Release',
    apkName: 'FreeTubeAndroid-debug.apk',
    directDownloadUrl: directApkUrl,
    githubActionsUrl: downloadUrl,
    architectures: ['arm64-v8a', 'armeabi-v7a', 'x86_64', 'universal'],
    fileSizeBytes: 49821420,
    fileSizeHuman: '47.5 MB',
    features: [
      'Zero Ads and No Google Account Required',
      'True Android Native Background Playback',
      'SponsorBlock & Return YouTube Dislike built-in',
      'Local-first watch history and subscription backups'
    ]
  });
});

// Vite middleware & Static server setup
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
