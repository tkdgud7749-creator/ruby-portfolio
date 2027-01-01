// 채널(계정)별 인스타 + 구글 시트(X 링크·수동 분류)를 모아 site/data/feed.json 을 만든다.
// 채널 추가는 config.json 의 channels 에 한 덩어리를 더 넣으면 된다.
// GitHub Actions 에서 1시간마다 실행된다. 로컬 실행: node scripts/build-feed.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(ROOT, 'site');
const FEED = path.join(SITE, 'data', 'feed.json');
const THUMBS = path.join(SITE, 'thumbs');
const IG = 'https://graph.instagram.com/v21.0';
const FB = 'https://graph.facebook.com/v21.0';

const cfg = JSON.parse(await fs.readFile(path.join(ROOT, 'config.json'), 'utf8'));
const loaded = await fs.readFile(FEED, 'utf8').then(JSON.parse).catch(() => null);
const prev = loaded && !loaded.demo && loaded.channels ? loaded : { items: [], channels: [] }; // 샘플·옛 형식은 이어받지 않는다
const prevItems = prev.items || [];
// 캡션에 적힌 제작 플랫폼(예: "Made with higgsfield.ai", "#DomoAI")을 배지로.
// 생성 모델(Seedance·Kling 등)은 플랫폼이 아니라서 넣지 않는다 — 모델은 config.json mediaKit.model 에 따로 적는다
const TOOLS = [
  ['Higgsfield', /higgsfield/i], ['DomoAI', /domo\s*ai|@domoai|#domo/i], ['Pollo AI', /pollo/i],
  ['Dreamina', /dreamina/i], ['Hailuo', /hailuo|minimax/i], ['Runway', /runway/i],
  ['PixVerse', /pixverse/i], ['Vidu', /\bvidu\b/i],
];
const TOOL_NAMES = new Set(TOOLS.map(([n]) => n));
const toolsOf = (text) => TOOLS.filter(([, re]) => re.test(String(text || ''))).map(([n]) => n);
const prevCount = (ch, key) => (prev.channels.find((c) => c.key === ch)?.followers || []).find((f) => f.key === key)?.count ?? null;
const channels = cfg.channels || [];
const log = (...a) => console.log('[feed]', ...a);

// ---------- helpers ----------
async function getJSON(url, headers = {}) {
  const r = await fetch(url, { headers });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = body?.error;
    // Meta 오류는 code·subcode가 있어야 원인(앱 제한·토큰 만료 등)을 알 수 있다
    const meta = e ? [e.type, e.code && `code ${e.code}`, e.error_subcode && `sub ${e.error_subcode}`, e.error_user_title].filter(Boolean).join(' / ') : '';
    throw new Error(`${r.status} ${e?.message || body?.title || ''}${meta ? ` (${meta})` : ''}`.trim());
  }
  return body;
}
async function pool(arr, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, arr.length) }, async () => { while (i < arr.length) await fn(arr[i++]); }));
}
const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, '');
// 해시태그·링크·빈 괄호를 걷어낸 뒤 글자가 남는 첫 줄을 제목으로 쓴다 ("[#광고]" 같은 줄은 건너뜀)
function cleanTitle(text) {
  for (const line of String(text || '').split('\n')) {
    const t = line.replace(/https?:\/\/\S+/g, '').replace(/#[\p{L}\p{N}_]+/gu, '').replace(/[\[(【]\s*[\])】]/g, '').replace(/\s{2,}/g, ' ').trim();
    if (/[\p{L}\p{N}]/u.test(t)) return t.length > 60 ? t.slice(0, 58) + '…' : t;
  }
  return '';
}
function episodeOf(title) {
  const m = String(title || '').match(/(?:ep|episode)\s*\.?\s*(\d+)/i) || String(title || '').match(/(\d+)\s*화/);
  return m ? Number(m[1]) : null;
}
function seasonOf(title) {
  const t = String(title || '');
  const m = t.match(/(\d+)\s*기(?![가-힣])/) || t.match(/\bseason\s*(\d+)/i) || t.match(/\bS(\d+)\s*E\d+/i);
  return m ? Number(m[1]) : null;
}
const firstMention = (text) => (String(text || '').match(/@([A-Za-z0-9_]{2,15})/) || [])[1] || null;
function seriesFromTitle(title, ch) {
  const t = norm(title);
  for (const [name, kws] of Object.entries(ch?.seriesKeywords || {})) if (kws.some((k) => t.includes(norm(k)))) return name;
  // "새시리즈 Ep.01" 처럼 쓰면 새 시리즈가 자동으로 생긴다
  const m = String(title || '').match(/^\s*(.{1,30}?)[\s\-–:|]*(?:ep|episode)\s*\.?\s*\d+/i);
  if (m) return m[1].trim();
  // 이름 없이 "EP.23 — ..." 로 시작하면 채널의 기본 시리즈로
  if (ch?.episodeSeries && /^\s*(?:ep|episode)\s*\.?\s*\d+/i.test(String(title || ''))) return ch.episodeSeries;
  return null;
}
// 제목에 시리즈 이름이 없어도 캡션 해시태그(#TheCrimsonCheckmate 등)로 시리즈를 잡는다 — config seriesHashtags
function seriesFromTags(caption, ch) {
  const tags = (String(caption || '').match(/#[\p{L}\p{N}_]+/gu) || []).map((h) => norm(h.slice(1)));
  for (const [name, list] of Object.entries(ch?.seriesHashtags || {})) if (list.some((k) => tags.includes(norm(k)))) return name;
  return null;
}
function isAd(text) {
  const tags = (String(text || '').match(/#[\p{L}\p{N}_]+/gu) || []).map((h) => h.slice(1).toLowerCase());
  const adTags = (cfg.adHashtags || []).map((h) => h.toLowerCase());
  if (tags.some((t) => adTags.includes(t))) return true;
  const low = String(text || '').toLowerCase();
  return (cfg.adPhrases || []).some((p) => low.includes(p.toLowerCase()));
}
const igCode = (url) => (String(url).match(/instagram\.com\/(?:[^/]+\/)?(?:reels?|p|tv)\/([A-Za-z0-9_-]+)/) || [])[1];
const xId = (url) => (String(url).match(/(?:x|twitter)\.com\/[^/]+\/status(?:es)?\/(\d+)/) || [])[1];
const truthy = (v) => /^(o|y|yes|true|1|v|✓|✔|광고)$/i.test(String(v || '').trim());

// ---------- Instagram ----------
async function fetchByDiscovery(ch, t, via) {
  const user = ch.instagram.handle;
  const F = 'id,caption,media_type,media_product_type,thumbnail_url,permalink,timestamp,like_count,comments_count,view_count';
  const media = [];
  let after = '', info = null;
  for (let n = 0; n < 30; n++) {
    const m = after ? `media.after(${after}).limit(50){${F}}` : `media.limit(50){${F}}`;
    const r = await getJSON(`${FB}/${via}?fields=business_discovery.username(${user}){username,followers_count,profile_picture_url,${m}}&access_token=${t}`);
    const bd = r.business_discovery;
    info ||= bd;
    media.push(...(bd.media?.data || []));
    after = bd.media?.paging?.cursors?.after;
    if (!after || !bd.media?.paging?.next && (bd.media?.data || []).length < 50) break;
  }
  const videos = media.filter((m) => m.media_type === 'VIDEO');
  log(`${ch.key}: @${info.username} 공개 정보로 영상 ${videos.length}개, 팔로워 ${info.followers_count}`);
  return {
    followers: info.followers_count ?? null,
    username: info.username,
    // 공개 정보로 읽는 계정은 프로필 사진이 아직 없을 때만 받는다 (이미 있는 사진은 그대로)
    avatarSrc: ch.instagram.publicOnly ? info.profile_picture_url || null : null,
    items: videos.map((m) => ({
      id: `ig-${m.id}`, platform: 'instagram', channel: ch.key, url: m.permalink, code: igCode(m.permalink),
      caption: m.caption || '', title: cleanTitle(m.caption), thumbSrc: m.thumbnail_url || null, video: null,
      views: m.view_count ?? null, likes: m.like_count ?? null, date: m.timestamp,
    })),
  };
}

// 미디어킷용 계정 통계: 최근 30일 도달·조회·상호작용, 팔로워 연령·성별·국가 (인스타 공식 인사이트)
async function accountStats(ch, t, node) {
  const out = { asOf: new Date().toISOString().slice(0, 10) };
  const until = Math.floor(Date.now() / 1000), since = until - 30 * 86400;
  for (const m of ['reach', 'views', 'total_interactions', 'accounts_engaged']) {
    try {
      const r = await getJSON(`${FB}/${node}/insights?metric=${m}&period=day&metric_type=total_value&since=${since}&until=${until}&access_token=${t}`);
      const v = r.data?.[0]?.total_value?.value;
      if (v != null) out[m] = v;
    } catch (e) { log(`${ch.key}: 인사이트 ${m} 실패`, e.message); }
  }
  for (const b of ['age', 'gender', 'country']) {
    try {
      const r = await getJSON(`${FB}/${node}/insights?metric=follower_demographics&period=lifetime&metric_type=total_value&breakdown=${b}&access_token=${t}`);
      const rows = r.data?.[0]?.total_value?.breakdowns?.[0]?.results || [];
      const total = rows.reduce((a, x) => a + (x.value || 0), 0);
      if (total) out[b] = rows.map((x) => ({ k: x.dimension_values?.[0], p: Math.round((x.value / total) * 1000) / 10 })).sort((a, z) => z.p - a.p);
    } catch (e) { log(`${ch.key}: 팔로워 ${b} 분포 실패`, e.message); }
  }
  return out;
}

async function saveImage(src, file, opts) {
  if (!sharp || !src) return false;
  try {
    const r = await fetch(src);
    if (!r.ok) throw new Error(r.status);
    let img = sharp(Buffer.from(await r.arrayBuffer())).resize(opts);
    img = file.endsWith('.jpg') ? img.jpeg({ quality: 80 }) : img.webp({ quality: 80 });
    await img.toFile(file);
    return true;
  } catch (e) { log('이미지 저장 실패', path.basename(file), e.message); return false; }
}

async function fetchInstagram(ch) {
  const acc = ch.instagram;
  const token = process.env[acc.tokenEnv];
  if (!token) { log(`${ch.key}: 인스타 토큰 없음(${acc.tokenEnv}) → 이전 데이터 유지`); return null; }
  const t = encodeURIComponent(token);
  // 토큰에 연결되지 않은 계정(다른 비즈니스 포트폴리오)은 처음부터 공개 정보로만 읽는다
  if (acc.publicOnly) {
    let err = new Error('공개 정보를 읽을 연결 계정이 없음');
    for (const via of cfg.channels.map((c) => c.instagram?.igUserId).filter(Boolean)) {
      try { return await fetchByDiscovery(ch, t, via); } catch (e) { err = e; }
    }
    throw err;
  }
  // 인스타 로그인 토큰(graph.instagram.com)과 통합 로그인·시스템 사용자 토큰(graph.facebook.com) 모두 지원
  let base = IG, node = 'me', me;
  try {
    me = await getJSON(`${IG}/me?fields=user_id,username,followers_count&access_token=${t}`);
  } catch {
    base = FB;
    node = acc.igUserId;
    if (!node) {
      const acc2 = await getJSON(`${FB}/me/accounts?fields=instagram_business_account{id,username}&limit=100&access_token=${t}`);
      const igs = (acc2.data || []).map((p) => p.instagram_business_account).filter(Boolean);
      node = (igs.find((a) => a.username?.toLowerCase() === acc.handle?.toLowerCase()) || igs[0])?.id;
    }
    if (!node) throw new Error('인스타 계정 ID를 찾지 못함 (config의 instagram.igUserId 필요)');
    try {
      me = await getJSON(`${FB}/${node}?fields=id,username,followers_count,media_count,profile_picture_url&access_token=${t}`);
    } catch (e) {
      // 직접 권한이 없으면, 같은 토큰으로 읽히는 다른 채널 계정을 통해 공개 정보(비즈니스 디스커버리)로 가져온다
      const viaList = cfg.channels.map((c) => c.instagram?.igUserId).filter((id) => id && id !== node);
      for (const via of viaList) {
        try { return await fetchByDiscovery(ch, t, via); } catch {}
      }
      throw e;
    }
  }
  const media = [];
  let url = `${base}/${node}/media?fields=id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count&limit=50&access_token=${t}`;
  while (url && media.length < 1000) { const page = await getJSON(url); media.push(...(page.data || [])); url = page.paging?.next; }
  const videos = media.filter((m) => m.media_type === 'VIDEO');
  await pool(videos, 4, async (m) => {
    try {
      const ins = await getJSON(`${base}/${m.id}/insights?metric=views&access_token=${t}`);
      const d = ins.data?.[0];
      m.views = d?.total_value?.value ?? d?.values?.[0]?.value ?? null;
    } catch { m.views = null; }
  });
  // 인사이트 views는 인스타 단독 수치. 인스타 앱에 보이는 숫자(페이스북 공유 재생 포함)는 공개 정보의 view_count라 그걸 우선 쓴다
  if (base === FB) {
    try {
      const pub = await fetchByDiscovery(ch, t, node);
      const map = new Map(pub.items.map((i) => [i.id, i.views]));
      for (const m of videos) { const v = map.get(`ig-${m.id}`); if (v != null) m.views = v; }
    } catch (e) { log(`${ch.key}: 공개 조회수 실패 → 인스타 단독 조회수 사용`, e.message); }
  }
  log(`${ch.key}: @${me.username} 영상 ${videos.length}개, 팔로워 ${me.followers_count}`);
  const stats = base === FB ? await accountStats(ch, t, node) : null;
  return {
    followers: me.followers_count ?? null,
    username: me.username,
    avatarSrc: me.profile_picture_url || null,
    mediaCount: me.media_count ?? null,
    stats,
    items: videos.map((m) => ({
      id: `ig-${m.id}`,
      platform: 'instagram',
      channel: ch.key,
      url: m.permalink,
      code: igCode(m.permalink),
      caption: m.caption || '',
      title: cleanTitle(m.caption),
      thumbSrc: m.thumbnail_url || null,
      video: m.media_url || null,
      views: m.views ?? null,
      likes: m.like_count ?? null,
      date: m.timestamp,
    })),
  };
}

// ---------- X (공개 임베드 데이터, 무료) ----------
const xToken = (id) => ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, '');
// 다른 계정 인스타 영상(프롬프트 메뉴용): 공개 임베드 페이지에서 썸네일·캡션·작성자를 읽는다.
// 날짜는 임베드에 없어서 게시물 코드에 들어 있는 시각을 풀어 쓴다.
const IG_A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function igDate(code) {
  let n = 0n;
  for (const c of code) { const v = IG_A.indexOf(c); if (v < 0) return null; n = n * 64n + BigInt(v); }
  const ms = Number(n >> 23n) + 1314220021721;
  return ms > 1.3e12 && ms < Date.now() + 864e5 ? new Date(ms).toISOString() : null;
}
const unEnt = (t) => t.replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&#x([\da-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
async function fetchIgEmbed(code, link) {
  const r = await fetch(`https://www.instagram.com/p/${code}/embed/captioned/`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!r.ok) throw new Error(`임베드 ${r.status}`);
  const html = await r.text();
  const img = (html.match(/class="EmbeddedMediaImage"[^>]*\ssrc="([^"]+)"/) || [])[1];
  const author = (html.match(/class="UsernameText">([^<]+)</) || [])[1] || null;
  const capHtml = (html.match(/class="Caption">([\s\S]*?)<div class="CaptionComments"/) || [])[1] || '';
  const caption = unEnt(capHtml.replace(/<a class="CaptionUsername"[\s\S]*?<\/a>/, '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')).trim();
  const dim = html.match(/dimensions\\?":\{\\?"height\\?":(\d+),\\?"width\\?":(\d+)/);
  const views = (html.match(/video_view_count\\?":(\d+)/) || [])[1];
  if (!img && !caption) throw new Error('임베드에 내용 없음');
  return {
    id: `ig-link-${code}`, platform: 'instagram', url: link, code, author,
    caption, title: cleanTitle(caption), thumbSrc: img ? unEnt(img) : null, video: null,
    views: views ? +views : null, aspect: dim ? Math.round((+dim[2] / +dim[1]) * 1000) / 1000 : null, date: igDate(code),
  };
}

// ---------- YouTube (공개 정보, 키 없음) ----------
// 영상은 공식 RSS(최근 15개), 구독자·프로필 사진은 채널 페이지에서 읽는다. 둘 중 하나가 막혀도 나머지는 갱신한다
async function fetchYouTube(ch) {
  const y = ch.youtube;
  const out = { items: null, complete: false, followers: null, avatarSrc: null };
  try {
    const r = await fetch(`https://www.youtube.com/@${y.handle}?hl=en`, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140 Safari/537.36', 'Accept-Language': 'en' } });
    const html = await r.text();
    const m = html.match(/"([\d.,]+)\s*([KMB]?) subscribers?\b/);
    if (m) out.followers = Math.round(Number(m[1].replace(/,/g, '')) * ({ K: 1e3, M: 1e6, B: 1e9 }[m[2]] || 1));
    else log(`${ch.key}: 유튜브 구독자 수를 찾지 못함(${r.status}) → 이전 값 유지`);
    out.avatarSrc = (html.match(/<meta property="og:image" content="([^"]+)"/) || [])[1] || null;
  } catch (e) { log(`${ch.key} 유튜브 채널 페이지 실패`, e.message); }
  try {
    const r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${y.channelId}`);
    if (!r.ok) throw new Error(`RSS ${r.status}`);
    const entries = (await r.text()).split('<entry>').slice(1);
    const pick = (e, re) => unEnt((e.match(re) || [])[1] || '');
    out.complete = entries.length < 15;
    out.items = await Promise.all(entries.map(async (e) => {
      const id = pick(e, /<yt:videoId>([^<]+)/);
      const url = pick(e, /<link rel="alternate" href="([^"]+)"/) || `https://www.youtube.com/watch?v=${id}`;
      const short = url.includes('/shorts/');
      const big = `https://i.ytimg.com/vi/${id}/${short ? 'oardefault' : 'maxresdefault'}.jpg`;
      const has = await fetch(big, { method: 'HEAD' }).then((x) => x.ok).catch(() => false);
      const views = (e.match(/<media:statistics views="(\d+)"/) || [])[1];
      return {
        id: `yt-${id}`, platform: 'youtube', channel: ch.key, url, code: id,
        caption: pick(e, /<media:description>([\s\S]*?)<\/media:description>/), title: cleanTitle(pick(e, /<title>([^<]*)/)),
        thumbSrc: has ? big : `https://i.ytimg.com/vi/${id}/mqdefault.jpg`, video: null,
        views: views ? +views : null, aspect: short ? 0.5625 : 1.778, date: pick(e, /<published>([^<]+)/),
      };
    }));
    log(`${ch.key}: 유튜브 @${y.handle} 영상 ${out.items.length}개, 구독자 ${out.followers}`);
  } catch (e) { log(`${ch.key} 유튜브 영상 실패 → 이전 데이터 유지`, e.message); }
  return out;
}

// X 임베드 데이터가 막혔을 때(403)만 쓰는 예비 경로. 글 번호만 보낸다. 결과를 임베드 데이터와 같은 모양으로 바꾼다
async function fetchTweetFx(id) {
  const t = (await getJSON(`https://api.fxtwitter.com/status/${id}`)).tweet;
  if (!t) throw new Error('fxtwitter: 글 없음');
  return {
    text: t.text,
    created_at: t.created_timestamp ? new Date(t.created_timestamp * 1000).toISOString() : null,
    user: { screen_name: t.author?.screen_name },
    mediaDetails: (t.media?.all || []).map((m) => ({
      type: m.type === 'gif' ? 'animated_gif' : m.type,
      media_url_https: m.thumbnail_url || (m.type === 'photo' ? m.url : null),
      original_info: { width: m.width, height: m.height },
      video_info: { variants: m.variants || [] },
    })),
  };
}
async function fetchTweet(id, link) {
  let d;
  try { d = await getJSON(`https://cdn.syndication.twimg.com/tweet-result?id=${id}&lang=ko&token=${xToken(id)}`); }
  catch (e) {
    try { d = await fetchTweetFx(id); }
    catch (e2) { throw new Error(`${e.message} / 예비 ${e2.message}`); }
  }
  const md = (d.mediaDetails || []).find((m) => m.type === 'video' || m.type === 'animated_gif') || (d.mediaDetails || [])[0];
  const mp4 = (md?.video_info?.variants || []).filter((v) => v.content_type === 'video/mp4').sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
  const pick = mp4.find((v) => (v.bitrate || 0) <= 2_500_000) || mp4[mp4.length - 1];
  const oi = md?.original_info;
  return {
    id: `x-${id}`,
    platform: 'x',
    author: d.user?.screen_name || null,
    url: link,
    caption: d.text || '',
    title: cleanTitle(d.text),
    thumbSrc: md?.media_url_https || d.video?.poster || null,
    video: pick?.url || null,
    views: d.video?.viewCount || null, // 임베드 데이터는 보통 0을 준다 → 시트 조회수 칸 사용
    aspect: oi?.width && oi?.height ? Math.round((oi.width / oi.height) * 1000) / 1000 : null,
    date: d.created_at,
  };
}

// ---------- Google Sheet ----------
function parseCSV(text) {
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}
async function readSheet() {
  const url = process.env[cfg.sheetCsvEnv];
  if (!url) { log('시트 주소 없음 → 시트 항목 건너뜀'); return []; }
  let text;
  if (/^https?:/i.test(url)) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`시트 ${r.status}`);
    text = await r.text();
  } else text = await fs.readFile(url, 'utf8'); // 로컬 테스트용 CSV 파일
  const [head, ...rows] = parseCSV(text.replace(/^﻿/, ''));
  const col = (...names) => head.findIndex((h) => names.some((n) => norm(h) === norm(n)));
  const ix = { link: col('링크', 'link', 'url'), channel: col('채널', '계정', 'channel'), series: col('시리즈', 'series'), ad: col('광고', 'ad'), brand: col('브랜드', 'brand'),
    title: col('제목', 'title'), views: col('조회수', 'views'), hide: col('숨김', 'hide'), prompt: col('프롬프트', 'prompt') };
  const get = (r, k) => (ix[k] >= 0 ? String(r[ix[k]] ?? '').trim() : '');
  return rows.map((r) => ({
    link: get(r, 'link'), channel: get(r, 'channel'), series: get(r, 'series'), ad: truthy(get(r, 'ad')), brand: get(r, 'brand'),
    title: get(r, 'title'), views: get(r, 'views') ? Number(get(r, 'views').replace(/[^\d]/g, '')) : null, hide: truthy(get(r, 'hide')),
    prompt: get(r, 'prompt'),
  })).filter((r) => r.link);
}

// ---------- thumbnails ----------
let sharp = null;
try { sharp = (await import('sharp')).default; } catch { log('sharp 없음 → 원본 썸네일 주소 사용'); }
async function localThumb(it) {
  if (!it.thumbSrc) return null;
  const file = path.join(THUMBS, `${it.id}.webp`);
  const rel = `thumbs/${it.id}.webp`;
  try { await fs.access(file); return rel; } catch {}
  if (!sharp) return it.thumbSrc;
  try {
    const r = await fetch(it.thumbSrc);
    if (!r.ok) throw new Error(r.status);
    await sharp(Buffer.from(await r.arrayBuffer())).resize({ width: 360, withoutEnlargement: true }).webp({ quality: 70 }).toFile(file);
    return rel;
  } catch (e) { log('썸네일 실패', it.id, e.message); return it.thumbSrc; }
}


// ---------- main ----------
await fs.mkdir(THUMBS, { recursive: true });
const items = new Map();
const chOut = [];
const findChannel = (v) => channels.find((c) => [c.key, c.name, ...(c.aliases || [])].some((n) => norm(n) === norm(v)));
const channelOfX = (handle) => channels.find((c) => c.x?.handle && norm(c.x.handle) === norm(handle));

for (const ch of channels) {
  const followers = [];
  const prevCh = (prev.channels || []).find((c) => c.key === ch.key) || {};
  let avatar = ch.avatar || prevCh.avatar || '';
  let stats = prevCh.stats || null;

  if (ch.instagram?.handle) {
    let res = null;
    try { res = await fetchInstagram(ch); } catch (e) { log(`${ch.key} 인스타 실패: ${e.message} → 이전 데이터 유지`); }
    const old = prevItems.filter((i) => i.platform === 'instagram' && i.channel === ch.key && !i.id.startsWith('ig-link-'));
    for (const it of res ? res.items : old) items.set(it.id, it);
    if (res?.stats) stats = res.stats;
    if (!ch.avatar && res?.avatarSrc && await saveImage(res.avatarSrc, path.join(THUMBS, `avatar-${ch.key}.webp`), { width: 160, height: 160, fit: 'cover' })) avatar = `thumbs/avatar-${ch.key}.webp`;
    followers.push({ key: 'instagram', label: 'Instagram', url: `https://www.instagram.com/${res?.username || ch.instagram.handle}/`, count: res ? res.followers : prevCount(ch.key, 'instagram') });
  }

  if (ch.youtube?.channelId) {
    const res = await fetchYouTube(ch);
    // RSS는 최근 15개만 준다 → 그보다 오래된 영상은 지난 기록을 이어 쓴다 (15개 미만이면 RSS가 전부라 지운 영상은 빠진다)
    if (!res.complete) for (const p of prevItems) if (p.platform === 'youtube' && p.channel === ch.key) items.set(p.id, p);
    for (const it of res.items || []) items.set(it.id, it);
    if (!avatar && res.avatarSrc && await saveImage(res.avatarSrc, path.join(THUMBS, `avatar-${ch.key}.webp`), { width: 160, height: 160, fit: 'cover' })) avatar = `thumbs/avatar-${ch.key}.webp`;
    followers.push({ key: 'youtube', label: 'YouTube', url: `https://www.youtube.com/@${ch.youtube.handle}`, count: res.followers ?? prevCount(ch.key, 'youtube') });
  }

  const fb = ch.facebook;
  if (fb?.pageId) {
    let count = fb.followersManual ?? prevCount(ch.key, 'facebook');
    const token = process.env[fb.tokenEnv];
    if (token) {
      const tk = encodeURIComponent(token);
      try {
        const p = await getJSON(`${FB}/${fb.pageId}?fields=followers_count,fan_count&access_token=${tk}`);
        count = p.followers_count ?? p.fan_count ?? count;
      } catch (e) {
        // 프로필 주소의 숫자와 Graph 페이지 ID가 다를 수 있어, 토큰이 관리하는 페이지 목록에서 이름으로 찾는다
        try {
          const list = await getJSON(`${FB}/me/accounts?fields=id,name,followers_count,fan_count&limit=100&access_token=${tk}`);
          const pg = (list.data || []).find((x) => x.id === fb.pageId || (fb.pageName && x.name?.toLowerCase() === fb.pageName.toLowerCase()));
          if (!pg) throw new Error(`페이지 목록에 없음 (${(list.data || []).map((x) => `${x.name}:${x.id}`).join(', ')})`);
          count = pg.followers_count ?? pg.fan_count ?? count;
        } catch (e2) { log(`${ch.key} 페이스북 실패`, e2.message); }
      }
    }
    followers.push({ key: 'facebook', label: 'Facebook', url: fb.url, count });
  }

  if (ch.x?.handle) {
    let count = ch.x.followersManual ?? null;
    const bearer = process.env[ch.x.bearerEnv];
    if (bearer) {
      try {
        const u = await getJSON(`https://api.x.com/2/users/by/username/${ch.x.handle}?user.fields=public_metrics`, { Authorization: `Bearer ${bearer}` });
        count = u.data?.public_metrics?.followers_count ?? count;
      } catch (e) { log(`${ch.key} X 팔로워 실패(수동 값 사용)`, e.message); }
    }
    if (count == null) count = prevCount(ch.key, 'x');
    followers.push({ key: 'x', label: 'X', url: `https://x.com/${ch.x.handle}`, count });
  }

  chOut.push({ key: ch.key, name: ch.name, tagline: ch.tagline || '', taglineJa: ch.taglineJa || undefined, avatar, followers, seriesOrder: ch.seriesOrder || [], stats, kit: ch.mediaKit || null, theme: ch.theme || "dark", mode: ch.mode || undefined, langs: ch.langs || undefined });
}

let sheet = null;
try { sheet = await readSheet(); log(`시트 ${sheet.length}줄`); } catch (e) { log('시트 실패', e.message); }
if (!sheet || !process.env[cfg.sheetCsvEnv]) {
  // 시트를 못 읽으면 지난번에 시트로 들어온 영상(X·링크)을 그대로 유지한다
  for (const p of prevItems) if (p.platform === 'x' || p.id.startsWith('ig-link-') || p.id.startsWith('pr-')) items.set(p.id, { ...p, sheet: p._sheet });
  sheet = [];
}
const byCode = new Map([...items.values()].filter((i) => i.code).map((i) => [i.code, i]));
await pool(sheet, 4, async (row) => {
  let it = null;
  const tid = xId(row.link);
  const code = igCode(row.link);
  // 채널 칸이 "프롬프트"인 줄: 원래 채널의 영상은 그대로 두고, 프롬프트 메뉴에 따로 한 장을 만든다
  const pch = findChannel(row.channel);
  if (pch?.mode === 'prompts') {
    let base = null;
    if (tid) {
      try { base = await fetchTweet(tid, row.link); }
      catch (e) { log('X 글 실패', tid, e.message); base = prevItems.find((p) => p.id === `pr-x-${tid}`) || { id: `x-${tid}`, platform: 'x', url: row.link, title: '', date: null }; }
    } else if (code) {
      base = byCode.get(code);
      if (!base) {
        try { base = await fetchIgEmbed(code, row.link); }
        catch (e) { log('인스타 임베드 실패', code, e.message); base = prevItems.find((p) => p.id === `pr-ig-${code}`) || { id: `ig-link-${code}`, platform: 'instagram', url: row.link, title: '', date: null, code }; }
      }
    }
    else return;
    const id = 'pr-' + (tid ? `x-${tid}` : `ig-${code}`);
    items.set(id, { ...base, id: id, channel: pch.key, sheet: row, prompt: true });
    return;
  }
  if (tid) {
    try { it = await fetchTweet(tid, row.link); }
    catch (e) { log('X 글 실패', tid, e.message); it = prevItems.find((p) => p.id === `x-${tid}`) || { id: `x-${tid}`, platform: 'x', url: row.link, title: '', date: null }; }
    // 채널: 시트 채널 칸 → X 계정 이름으로 자동 매칭 → 첫 번째 채널
    it.channel = findChannel(row.channel)?.key || channelOfX(it.author || (row.link.match(/(?:x|twitter)\.com\/([^/]+)/) || [])[1])?.key || it.channel || channels[0]?.key;
    items.set(it.id, it);
  } else if (code) {
    it = byCode.get(code);
    if (!it) {
      it = { id: `ig-link-${code}`, platform: 'instagram', url: row.link, title: '', date: null };
      it.channel = findChannel(row.channel)?.key || channels[0]?.key;
      items.set(it.id, it);
    }
  } else return;
  it.sheet = row;
});

// 다른 계정 영상(프롬프트 메뉴): 임베드 조회수는 인스타 단독이라, 공개 정보(business_discovery)로
// 인스타 앱에 보이는 숫자(페이스북 공유 재생 포함)로 바꾼다. 우리 계정 영상과 같은 기준.
{
  const others = [...items.values()].filter((i) => i.prompt && i.author && i.code);
  const token = process.env[(channels.find((c) => c.instagram?.tokenEnv) || {}).instagram?.tokenEnv];
  const via = channels.map((c) => c.instagram?.igUserId).find(Boolean);
  if (others.length && token && via) {
    for (const author of new Set(others.map((i) => i.author))) {
      try {
        const res = await fetchByDiscovery({ key: 'prompts', instagram: { handle: author } }, encodeURIComponent(token), via);
        const views = new Map(res.items.map((m) => [m.code, m.views]));
        for (const i of others) if (i.author === author && views.get(i.code) != null) i.views = views.get(i.code);
      } catch (e) { log(`프롬프트: @${author} 공개 조회수 실패 → 임베드 조회수 사용`, e.message); }
    }
  }
}

const out = [];
for (const it of items.values()) {
  const s = it.sheet || {};
  const ch = channels.find((c) => c.key === it.channel) || channels[0];
  const title = s.title || it.title || '';
  const item = {
    id: it.id,
    channel: ch?.key,
    platform: it.platform,
    url: it.url,
    title,
    thumb: await localThumb(it),
    video: it.video || null,
    // X 조회수는 인스타보다 훨씬 낮아 보여 주지 않는다 (2026-11-09 사용자 결정) — 시트 조회수 칸을 채워도 무시
    views: it.platform === 'x' ? null : (s.views ?? it.views ?? null),
    aspect: it.aspect ?? (it.platform === 'instagram' ? 0.5625 : null),
    date: it.date || null,
    series: s.series || seriesFromTitle(title, ch) || seriesFromTags(it.caption, ch) || null,
    season: seasonOf(title),
    episode: episodeOf(title),
    ad: false,
    brand: null,
    // 다음 실행 때 계정 연결이 실패하면 이 값으로 이어 쓴다 (캡션 전체는 무거워서 저장하지 않음)
    _ad: it.caption != null ? isAd(it.caption) : Boolean(it._ad),
    _mention: it.caption != null ? firstMention(it.caption) : it._mention || null,
    tools: it.caption != null ? toolsOf(it.caption) : (it.tools || []).filter((n) => TOOL_NAMES.has(n)),
    code: it.code || undefined,
    thumbSrc: it.thumbSrc || undefined,
    _sheet: it.sheet || undefined,
  };
  item.ad = Boolean(s.ad) || item._ad;
  // 브랜드: 시트 > 캡션 첫 @멘션 > 캡션에 나온 제작 플랫폼 이름 ("[광고] Dreamina에서..."처럼 멘션 없는 광고)
  if (item.ad) item.brand = s.brand || (item._mention ? cfg.brandNames?.[item._mention.toLowerCase()] || '@' + item._mention : null) || item.tools[0] || null;
  if (it.prompt || ch?.mode === 'prompts') { item.ad = false; item.brand = null; item.prompt = s.prompt || ''; item.author = it.author || undefined; }
  if (s.hide) item.hidden = true;
  out.push(item);
}
out.sort((a, b) => +new Date(b.date || 0) - +new Date(a.date || 0));

// 이번 주 조회수 증가: 날짜별 조회수 기록(최근 9일)을 남겨, 7일 전(없으면 가장 오래된 기록)과 비교한다
const HIST = path.join(SITE, 'data', 'history.json');
const hist = await fs.readFile(HIST, 'utf8').then(JSON.parse).catch(() => ({}));
const today = new Date().toISOString().slice(0, 10);
hist[today] = Object.fromEntries(out.filter((i) => i.views != null).map((i) => [i.id, i.views]));
for (const d of Object.keys(hist)) if ((Date.parse(today) - Date.parse(d)) / 864e5 > 9) delete hist[d];
const days = Object.keys(hist).sort();
const base = days.filter((d) => (Date.parse(today) - Date.parse(d)) / 864e5 >= 7).pop() || (days[0] !== today ? days[0] : null);
for (const i of out) {
  if (i.views == null) continue;
  const was = base ? hist[base][i.id] : undefined;
  if (was != null) i.weekGain = Math.max(0, i.views - was);
  else if (i.date && Date.parse(today) - Date.parse(i.date) < 7 * 864e5) i.weekGain = i.views; // 이번 주에 올린 영상은 전부 이번 주 조회
}
await fs.writeFile(HIST, JSON.stringify(hist));
const weekBase = base;

const feed = {
  updatedAt: new Date().toISOString(),
  weekBase,
  contact: cfg.contact,
  channels: chOut,
  items: out,
};
await fs.mkdir(path.dirname(FEED), { recursive: true });
await fs.writeFile(FEED, JSON.stringify(feed, null, 1));

// 링크 미리보기(카톡·DM) 이미지: 첫 채널 조회수 상위 3편 썸네일을 이어 붙인 1200x630
if (sharp) {
  try {
    const top = out.filter((i) => i.channel === chOut[0]?.key && !i.ad && !i.hidden && i.thumb && !/^https?:/.test(i.thumb))
      .sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 3);
    if (top.length === 3) {
      const tiles = await Promise.all(top.map((i) => sharp(path.join(SITE, i.thumb)).resize(400, 630, { fit: 'cover' }).toBuffer()));
      const ogFile = path.join(THUMBS, 'og.jpg');
      const buf = await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#0b0b0d' } })
        .composite(tiles.map((input, k) => ({ input, left: k * 400, top: 0 }))).jpeg({ quality: 82 }).toBuffer();
      const old = await fs.readFile(ogFile).catch(() => null);
      if (!old || !old.equals(buf)) await fs.writeFile(ogFile, buf);
    }
  } catch (e) { log('미리보기 이미지 실패', e.message); }
}
for (const c of chOut) {
  const mine = out.filter((i) => i.channel === c.key);
  log(`${c.key}: 영상 ${mine.length}개, 시리즈 ${new Set(mine.map((i) => i.series).filter(Boolean)).size}개, 광고 ${mine.filter((i) => i.ad).length}개`);
}

