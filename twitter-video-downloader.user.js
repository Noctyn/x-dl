// ==UserScript==
// @name         Twitter / X 视频下载器 (彻底移除 Plus / Premium 会员下载限制)
// @name:zh-CN   Twitter / X 视频下载器 (彻底移除 Plus / Premium 会员下载限制)
// @name:zh-TW   Twitter / X 影片下載器 (移除 Plus / Premium 會員下載限制)
// @name:en      Twitter / X Video Downloader (Unlock Plus & Premium Restrictions)
// @namespace    https://github.com/omp/twitter-video-downloader
// @version      4.0.0
// @description  彻底移除推特播放器「下载视频」的 Plus/Premium 会员拦截弹窗！在原生齿轮设置菜单内无损展开多画质（1080p/720p/360p、码率与分辨率）、直链复制与实时下载进度提示，推文操作栏 0 污染。
// @description:en Completely eliminates Twitter/X "Subscribe to Plus/Premium to download videos" paywalls! Seamlessly renders resolution choices, bitrate info, direct link copy, and live download progress inside the native player settings menu.
// @author       omp
// @match        https://twitter.com/*
// @match        https://x.com/*
// @match        https://mobile.twitter.com/*
// @match        https://mobile.x.com/*
// @icon         https://abs.twimg.com/favicons/twitter.3.ico
// @connect      api.vxtwitter.com
// @connect      api.fxtwitter.com
// @connect      video.twimg.com
// @connect      pbs.twimg.com
// @grant        GM_download
// @grant        GM_setClipboard
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @run-at       document-start
// ==/UserScript==

(function () {
  'use strict';

  const targetWin = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

  // ==========================================
  // 1. 配置项与国际化文案
  // ==========================================
  const STORAGE_KEY_QUICK_DL = 'x_dl_quick_download';
  let quickDownloadEnabled = false;
  try {
    if (typeof GM_getValue === 'function') {
      quickDownloadEnabled = Boolean(GM_getValue(STORAGE_KEY_QUICK_DL, false));
    }
  } catch (e) {}

  function getLocale() {
    const lang = (document.documentElement?.lang || navigator.language || 'en').toLowerCase();
    if (lang.startsWith('zh-tw') || lang.startsWith('zh-hk') || lang.startsWith('zh-hant')) return 'zh-TW';
    if (lang.startsWith('zh')) return 'zh-CN';
    return 'en';
  }

  const I18N = {
    'zh-CN': {
      downloadVideo: '下载视频',
      backToSettings: '返回设置',
      selectQuality: '选择画质 (已解锁)',
      parsing: '正在解析可用画质…',
      parsingSub: '已绕过会员限制，请稍候',
      notFound: '未能获取到视频地址',
      retry: '重试',
      back: '返回',
      bestBadge: '最高',
      copyDirect: '复制原画直链',
      copyM3u8: '复制 M3U8 流地址',
      copiedDirect: '原画视频直链已复制到剪贴板',
      copiedM3u8: 'M3U8 流媒体地址已复制',
      copiedGeneric: '已复制到剪贴板',
      downloading: (label, pct) => (pct != null ? `正在下载 (${label}) · ${pct}%` : `正在下载 (${label})…`),
      downloadDone: (name) => `下载完成：${name}`,
      downloadFallback: '正在使用浏览器备用方式下载…',
      downloadFailed: '下载失败，请尝试复制直链',
      upsellBlocked: '已拦截会员弹窗，正在下载最高画质…',
      quickModeOn: '已开启：点击「下载视频」直接下载最高画质',
      quickModeOff: '已关闭：点击「下载视频」展开画质与直链菜单',
      menuQuickToggle: (on) => `${on ? '✅' : '⬜'} 一键直下最高画质（跳过画质菜单）`
    },
    'zh-TW': {
      downloadVideo: '下載影片',
      backToSettings: '返回設定',
      selectQuality: '選擇畫質 (已解鎖)',
      parsing: '正在解析可用畫質…',
      parsingSub: '已繞過會員限制，請稍候',
      notFound: '未能取得影片位址',
      retry: '重試',
      back: '返回',
      bestBadge: '最高',
      copyDirect: '複製原畫直鏈',
      copyM3u8: '複製 M3U8 串流位址',
      copiedDirect: '原畫影片直鏈已複製到剪貼簿',
      copiedM3u8: 'M3U8 串流位址已複製',
      copiedGeneric: '已複製到剪貼簿',
      downloading: (label, pct) => (pct != null ? `正在下載 (${label}) · ${pct}%` : `正在下載 (${label})…`),
      downloadDone: (name) => `下載完成：${name}`,
      downloadFallback: '正在使用瀏覽器備用方式下載…',
      downloadFailed: '下載失敗，請嘗試複製直鏈',
      upsellBlocked: '已攔截會員彈窗，正在下載最高畫質…',
      quickModeOn: '已開啟：點擊「下載影片」直接下載最高畫質',
      quickModeOff: '已關閉：點擊「下載影片」展開畫質與直鏈選單',
      menuQuickToggle: (on) => `${on ? '✅' : '⬜'} 一鍵直下最高畫質（跳過畫質選單）`
    },
    en: {
      downloadVideo: 'Download video',
      backToSettings: 'Back to settings',
      selectQuality: 'Select quality (Unlocked)',
      parsing: 'Fetching available qualities…',
      parsingSub: 'Premium paywall bypassed',
      notFound: 'Could not extract video URL',
      retry: 'Retry',
      back: 'Back',
      bestBadge: 'Best',
      copyDirect: 'Copy direct MP4 link',
      copyM3u8: 'Copy M3U8 stream URL',
      copiedDirect: 'Direct video URL copied',
      copiedM3u8: 'M3U8 stream URL copied',
      copiedGeneric: 'Copied to clipboard',
      downloading: (label, pct) => (pct != null ? `Downloading (${label}) · ${pct}%` : `Downloading (${label})…`),
      downloadDone: (name) => `Downloaded: ${name}`,
      downloadFallback: 'Falling back to browser download…',
      downloadFailed: 'Download failed. Try copying the direct link.',
      upsellBlocked: 'Upsell blocked — downloading best quality…',
      quickModeOn: 'Enabled: Direct-download best quality on click',
      quickModeOff: 'Disabled: Show quality & link picker menu',
      menuQuickToggle: (on) => `${on ? '✅' : '⬜'} Quick-download best quality (skip menu)`
    }
  };

  function t(key, ...args) {
    const dict = I18N[getLocale()] || I18N.en;
    const val = dict[key];
    return typeof val === 'function' ? val(...args) : val;
  }

  // 注册油猴菜单开关
  if (typeof GM_registerMenuCommand === 'function') {
    try {
      GM_registerMenuCommand(t('menuQuickToggle', quickDownloadEnabled), () => {
        quickDownloadEnabled = !quickDownloadEnabled;
        if (typeof GM_setValue === 'function') {
          GM_setValue(STORAGE_KEY_QUICK_DL, quickDownloadEnabled);
        }
        showToast(quickDownloadEnabled ? t('quickModeOn') : t('quickModeOff'), 'info', 3500);
      });
    } catch (e) {}
  }

  // 多语言匹配词表
  const DOWNLOAD_TEXT_PATTERNS = [
    '下载视频', '下載影片', 'download video', '動画をダウンロード',
    '동영상 다운로드', 'descargar video', 'télécharger la vidéo',
    'video herunterladen', 'scarica video', 'baixar vídeo', 'скачать видео'
  ];

  const VIDEO_SETTINGS_PATTERNS = [
    '播放速度', '播放速率', 'playback speed', '再生速度', '재생 속도',
    'velocidad de reproducción', 'vitesse de lecture', 'wiedergabegeschwindigkeit',
    '视频质量', '影片畫質', 'video quality',
    '质量', '畫質', 'quality', '画質', '화질', 'calidad', 'qualité', 'qualität'
  ];

  const GEAR_ARIA_PATTERNS = [
    '设置', '設定', 'settings', 'video settings', '视频设置', '影片設定', '動画の設定', '동영상 설정'
  ];

  const UPSELL_MODAL_PATTERNS = [
    '订阅 plus 以下载视频',
    '订阅 premium 以下载视频',
    '訂閱 plus 以下載影片',
    '訂閱 premium 以下載影片',
    '包含视频下载',
    '包含影片下載',
    'include video downloads',
    'download videos with',
    'subscribe to premium to download'
  ];

  // ==========================================
  // 2. 有界缓存与状态跟踪（防止内存泄漏 & 支持多视频推文）
  // ==========================================
  const MAX_CACHE_SIZE = 300;
  // tweetId -> { id, author, text, videos: [ { mediaId, poster, variants, m3u8Url, isGif } ] }
  const tweetMediaMap = new Map();
  // mediaId 或 posterUrl/thumbKey -> { tweetId, mediaId }
  const mediaIndexMap = new Map();

  function setBoundedMap(map, key, value) {
    if (!key) return;
    if (map.has(key)) {
      map.delete(key);
    } else if (map.size >= MAX_CACHE_SIZE) {
      const oldestKey = map.keys().next().value;
      if (oldestKey !== undefined) map.delete(oldestKey);
    }
    map.set(key, value);
  }

  function extractThumbKey(url) {
    if (!url || typeof url !== 'string') return null;
    const m = url.match(/\/(ext_tw_video_thumb|amplify_video_thumb|tweet_video_thumb|ext_tw_video|amplify_video)\/([^/?#]+)/);
    return m ? m[2] : null;
  }

  let currentActiveVideo = null;
  let currentActiveTweetId = null;
  let currentActiveAuthor = null;

  // 仅在点击视频设置/下载后的短时间窗口内启用兜底路由与弹窗拦截，避免误杀其他页面
  let suppressUpsellUntil = 0;
  function armUpsellSuppression(ms = 3000) {
    suppressUpsellUntil = Math.max(suppressUpsellUntil, Date.now() + ms);
  }
  function isUpsellSuppressionArmed() {
    return Date.now() < suppressUpsellUntil;
  }

  // ==========================================
  // 3. 路由兜底拦截 + GraphQL / XHR 数据捕获
  // ==========================================
  try {
    const rawPushState = targetWin.history.pushState;
    targetWin.history.pushState = function (state, title, url) {
      if (isUpsellSuppressionArmed() && typeof url === 'string') {
        if (url.includes('/i/premium_sign_up') || url.includes('/settings/subscription')) {
          console.log('[x-dl] 已拦截视频下载触发的会员跳转:', url);
          return;
        }
      }
      return rawPushState.apply(this, arguments);
    };
  } catch (e) {}

  try {
    const rawFetch = targetWin.fetch;
    targetWin.fetch = async function (...args) {
      const response = await rawFetch.apply(this, args);
      try {
        const url = typeof args[0] === 'string' ? args[0] : (args[0]?.url || '');
        if (url.includes('/graphql/') || url.includes('/i/api/') || url.includes('api.x.com') || url.includes('api.twitter.com')) {
          const ct = response.headers?.get?.('content-type') || '';
          if (!ct || ct.includes('json')) {
            response.clone().json().then(parseTwitterApiResponse).catch(() => {});
          }
        } else if (url.includes('.m3u8')) {
          cacheM3u8Url(url);
        }
      } catch (e) {}
      return response;
    };

    const rawOpen = targetWin.XMLHttpRequest.prototype.open;
    const rawSend = targetWin.XMLHttpRequest.prototype.send;
    targetWin.XMLHttpRequest.prototype.open = function (method, url) {
      this.__x_dl_req_url = typeof url === 'string' ? url : '';
      return rawOpen.apply(this, arguments);
    };
    targetWin.XMLHttpRequest.prototype.send = function () {
      this.addEventListener('load', function () {
        try {
          const url = this.__x_dl_req_url || '';
          if (url.includes('/graphql/') || url.includes('/i/api/')) {
            if (this.responseText) {
              parseTwitterApiResponse(JSON.parse(this.responseText));
            }
          } else if (url.includes('.m3u8')) {
            cacheM3u8Url(url);
          }
        } catch (e) {}
      });
      return rawSend.apply(this, arguments);
    };
  } catch (e) {}

  // ==========================================
  // 4. API 数据解析与清晰度格式化
  // ==========================================
  function formatBitrate(bitrate) {
    if (!bitrate || bitrate <= 0) return '';
    if (bitrate >= 1000000) return `${(bitrate / 1000000).toFixed(1)} Mbps`;
    return `${Math.round(bitrate / 1000)} kbps`;
  }

  function buildVariant(url, bitrate = 0, width = 0, height = 0, isGif = false) {
    let w = width;
    let h = height;
    if (!w || !h) {
      const resMatch = url.match(/\/(\d+)x(\d+)\//);
      if (resMatch) {
        w = parseInt(resMatch[1], 10);
        h = parseInt(resMatch[2], 10);
      }
    }

    const shortEdge = w && h ? Math.min(w, h) : (h || w || 0);
    let label = isGif ? 'GIF (MP4)' : 'MP4';
    if (shortEdge > 0) {
      label = isGif ? `GIF · ${shortEdge}p` : `${shortEdge}p`;
    } else if (bitrate > 0) {
      label = formatBitrate(bitrate);
    }

    const metaParts = [];
    if (w && h) metaParts.push(`${w}×${h}`);
    const brText = formatBitrate(bitrate);
    if (brText) metaParts.push(brText);

    return {
      url,
      bitrate: bitrate || 0,
      width: w || 0,
      height: h || 0,
      shortEdge,
      label,
      meta: metaParts.join(' · ')
    };
  }

  function upsertTweetVideo(tweetId, author, text, videoEntry) {
    const id = String(tweetId);
    let record = tweetMediaMap.get(id);
    if (!record) {
      record = {
        id,
        author: author || 'twitter_user',
        text: text || '',
        videos: []
      };
    } else {
      if (author && author !== 'twitter_user') record.author = author;
      if (text && !record.text) record.text = text;
    }

    const existingIdx = record.videos.findIndex(v =>
      (videoEntry.mediaId && v.mediaId === videoEntry.mediaId) ||
      (videoEntry.poster && v.poster === videoEntry.poster)
    );

    if (existingIdx >= 0) {
      const prev = record.videos[existingIdx];
      record.videos[existingIdx] = {
        ...prev,
        ...videoEntry,
        variants: videoEntry.variants.length >= prev.variants.length ? videoEntry.variants : prev.variants,
        m3u8Url: videoEntry.m3u8Url || prev.m3u8Url
      };
    } else {
      record.videos.push(videoEntry);
    }

    setBoundedMap(tweetMediaMap, id, record);

    const indexRef = { tweetId: id, mediaId: videoEntry.mediaId || null };
    if (videoEntry.mediaId) setBoundedMap(mediaIndexMap, String(videoEntry.mediaId), indexRef);
    if (videoEntry.poster) {
      setBoundedMap(mediaIndexMap, videoEntry.poster, indexRef);
      const thumbKey = extractThumbKey(videoEntry.poster);
      if (thumbKey) setBoundedMap(mediaIndexMap, thumbKey, indexRef);
    }
  }

  function parseTwitterApiResponse(root) {
    if (!root || typeof root !== 'object') return;

    function walk(obj, parentTweet) {
      if (!obj || typeof obj !== 'object') return;

      let currentTweet = parentTweet;
      const tweetId = obj.rest_id || obj.id_str || obj.id;
      if (tweetId && (obj.legacy || obj.core || obj.tweet)) {
        const userCore = obj.core?.user_results?.result;
        currentTweet = {
          id: String(tweetId),
          author: userCore?.core?.screen_name ||
                  userCore?.legacy?.screen_name ||
                  userCore?.screen_name ||
                  obj.legacy?.user_id_str || 'twitter_user',
          text: obj.legacy?.full_text || ''
        };
      }

      const mediaList = obj.extended_entities?.media ||
                        obj.legacy?.extended_entities?.media ||
                        obj.media;

      if (Array.isArray(mediaList)) {
        for (const media of mediaList) {
          if (media?.video_info && Array.isArray(media.video_info.variants)) {
            const isGif = media.type === 'animated_gif';
            const seenUrls = new Set();
            const validVariants = [];
            let m3u8VariantUrl = null;

            for (const v of media.video_info.variants) {
              if (!v?.url || seenUrls.has(v.url)) continue;
              seenUrls.add(v.url);

              if (v.content_type === 'video/mp4') {
                validVariants.push(buildVariant(v.url, v.bitrate || 0, 0, 0, isGif));
              } else if (v.content_type === 'application/x-mpegURL') {
                m3u8VariantUrl = v.url;
              }
            }

            validVariants.sort((a, b) => (b.bitrate - a.bitrate) || ((b.width * b.height) - (a.width * a.height)));

            const targetId = currentTweet?.id || media.id_str || (tweetId ? String(tweetId) : null);
            if (targetId && (validVariants.length > 0 || m3u8VariantUrl)) {
              upsertTweetVideo(targetId, currentTweet?.author, currentTweet?.text, {
                mediaId: media.id_str ? String(media.id_str) : null,
                poster: media.media_url_https || null,
                variants: validVariants,
                m3u8Url: m3u8VariantUrl,
                isGif
              });
            }
          }
        }
      }

      for (const key of Object.keys(obj)) {
        if (key === 'retweeted_status_result' || key === 'quoted_status_result') {
          walk(obj[key], null);
        } else if (typeof obj[key] === 'object' && obj[key] !== null) {
          walk(obj[key], currentTweet);
        }
      }
    }

    walk(root, null);
  }

  function cacheM3u8Url(m3u8Url) {
    const thumbKey = extractThumbKey(m3u8Url);
    if (!thumbKey) return;
    const idx = mediaIndexMap.get(thumbKey);
    if (idx) {
      const rec = tweetMediaMap.get(idx.tweetId);
      const vid = rec?.videos?.find(v => v.mediaId === idx.mediaId) || rec?.videos?.[0];
      if (vid && !vid.m3u8Url) vid.m3u8Url = m3u8Url;
    } else {
      upsertTweetVideo(thumbKey, 'twitter_user', '', {
        mediaId: thumbKey,
        poster: null,
        variants: [],
        m3u8Url,
        isGif: false
      });
    }
  }

  // ==========================================
  // 5. 免登录跨域 API 兜底提取（优先 FxTwitter 完整多画质 + VxTwitter 备用）
  // ==========================================
  function fetchJsonGM(url, timeoutMs = 12000) {
    return new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest === 'function') {
        GM_xmlhttpRequest({
          method: 'GET',
          url,
          timeout: timeoutMs,
          headers: { Accept: 'application/json' },
          onload: (res) => {
            if (res.status < 200 || res.status >= 300) {
              return reject(new Error(`HTTP ${res.status}`));
            }
            try {
              resolve(JSON.parse(res.responseText));
            } catch (e) {
              reject(e);
            }
          },
          onerror: () => reject(new Error('Network error')),
          ontimeout: () => reject(new Error('Request timeout'))
        });
      } else {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
        fetch(url, { headers: { Accept: 'application/json' }, signal: controller?.signal })
          .then(r => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.json();
          })
          .then(resolve)
          .catch(reject)
          .finally(() => { if (timer) clearTimeout(timer); });
      }
    });
  }

  async function fetchVideoFallback(tweetId) {
    if (!tweetId) return null;

    // 1. FxTwitter（通常包含完整的 variants 多分辨率列表）
    try {
      const json = await fetchJsonGM(`https://api.fxtwitter.com/status/${tweetId}`);
      const tweet = json?.tweet;
      if (Array.isArray(tweet?.media?.videos) && tweet.media.videos.length > 0) {
        const author = tweet.author?.screen_name || 'twitter_user';
        const text = tweet.text || '';
        for (const vid of tweet.media.videos) {
          const isGif = vid.type === 'gif';
          const seenUrls = new Set();
          const variants = [];
          let m3u8Url = null;

          if (Array.isArray(vid.variants) && vid.variants.length > 0) {
            for (const v of vid.variants) {
              if (!v?.url || seenUrls.has(v.url)) continue;
              seenUrls.add(v.url);
              if (v.content_type === 'video/mp4') {
                variants.push(buildVariant(v.url, v.bitrate || 0, 0, 0, isGif));
              } else if (v.content_type === 'application/x-mpegURL') {
                m3u8Url = v.url;
              }
            }
          }

          if (variants.length === 0 && vid.url) {
            variants.push(buildVariant(vid.url, 0, vid.width || 0, vid.height || 0, isGif));
          }

          variants.sort((a, b) => (b.bitrate - a.bitrate) || ((b.width * b.height) - (a.width * a.height)));

          if (variants.length > 0 || m3u8Url) {
            upsertTweetVideo(tweetId, author, text, {
              mediaId: extractThumbKey(vid.thumbnail_url || vid.url) || null,
              poster: vid.thumbnail_url || null,
              variants,
              m3u8Url,
              isGif
            });
          }
        }

        const saved = tweetMediaMap.get(String(tweetId));
        if (saved?.videos?.length) return saved;
      }
    } catch (e) {}

    // 2. VxTwitter 备用
    try {
      const json = await fetchJsonGM(`https://api.vxtwitter.com/status/${tweetId}`);
      if (Array.isArray(json?.media_extended)) {
        const author = json.user_screen_name || 'twitter_user';
        const text = json.text || '';
        for (const item of json.media_extended) {
          if ((item.type === 'video' || item.type === 'gif') && item.url) {
            const isGif = item.type === 'gif';
            const variant = buildVariant(item.url, 0, item.size?.width || 0, item.size?.height || 0, isGif);
            upsertTweetVideo(tweetId, author, text, {
              mediaId: extractThumbKey(item.thumbnail_url || item.url) || null,
              poster: item.thumbnail_url || null,
              variants: [variant],
              m3u8Url: null,
              isGif
            });
          }
        }
        const saved = tweetMediaMap.get(String(tweetId));
        if (saved?.videos?.length) return saved;
      }
    } catch (e) {}

    return null;
  }

  // ==========================================
  // 6. 上下文定位（兼容多视频推文 & 引用推文）
  // ==========================================
  function extractTweetIdFromContainer(videoEl) {
    if (videoEl) {
      // 1) 优先通过 video.poster 命中精确的 mediaIndexMap（彻底解决引用推文与多视频）
      const poster = videoEl.poster || videoEl.getAttribute('poster') || '';
      if (poster) {
        const byFull = mediaIndexMap.get(poster);
        if (byFull) return { tweetId: byFull.tweetId, mediaId: byFull.mediaId, poster };
        const thumbKey = extractThumbKey(poster);
        if (thumbKey) {
          const byKey = mediaIndexMap.get(thumbKey);
          if (byKey) return { tweetId: byKey.tweetId, mediaId: byKey.mediaId, poster };
        }
      }

      // 2) 自底向上查找最近的引用推文卡片或主推文 article
      const article = videoEl.closest('article');
      if (article) {
        let node = videoEl.parentElement;
        while (node && node !== article) {
          // 引用推文容器常带有 role="link" 或独立时间戳链接
          const timeLink = node.querySelector('a[href*="/status/"] time')?.closest('a[href*="/status/"]');
          if (timeLink) {
            const m = timeLink.href.match(/\/status\/(\d+)/);
            if (m) return { tweetId: m[1], mediaId: null, poster };
          }
          node = node.parentElement;
        }

        // 优先取主推文的时间戳永久链接，避免误拿正文中嵌入的其他推文链接
        const mainTimeLink = article.querySelector('a[href*="/status/"] time')?.closest('a[href*="/status/"]');
        const fallbackLink = mainTimeLink || article.querySelector('a[href*="/status/"]');
        if (fallbackLink) {
          const m = fallbackLink.href.match(/\/status\/(\d+)/);
          if (m) return { tweetId: m[1], mediaId: null, poster };
        }
      }
    }

    const urlMatch = window.location.href.match(/\/status\/(\d+)/);
    if (urlMatch) return { tweetId: urlMatch[1], mediaId: null, poster: videoEl?.poster || '' };

    return { tweetId: currentActiveTweetId, mediaId: null, poster: videoEl?.poster || '' };
  }

  function pickMatchedVideo(record, mediaId, poster) {
    if (!record || !Array.isArray(record.videos) || record.videos.length === 0) return null;
    if (record.videos.length === 1) return record.videos[0];

    if (mediaId) {
      const hit = record.videos.find(v => v.mediaId === mediaId);
      if (hit) return hit;
    }
    if (poster) {
      const thumbKey = extractThumbKey(poster);
      const hit = record.videos.find(v =>
        v.poster === poster || (thumbKey && v.poster && extractThumbKey(v.poster) === thumbKey)
      );
      if (hit) return hit;
    }
    return record.videos[0];
  }

  function getActiveVideoElement() {
    if (currentActiveVideo && document.contains(currentActiveVideo)) {
      return currentActiveVideo;
    }
    const allVideos = Array.from(document.querySelectorAll('video'));
    return allVideos.find(v => !v.paused && v.readyState > 0) || allVideos[0] || null;
  }

  function getAuthorFromArticle(article) {
    if (!article) return null;
    const authorLink = article.querySelector('a[href^="/"][role="link"]');
    if (authorLink) {
      const match = (authorLink.getAttribute('href') || '').match(/^\/([^/]+)/);
      if (match && !['home', 'explore', 'notifications', 'messages', 'i', 'search'].includes(match[1])) {
        return match[1];
      }
    }
    return null;
  }

  // ==========================================
  // 7. React 安全菜单渲染与关闭辅助
  // ==========================================
  const SVG_ICONS = {
    back: '<svg viewBox="0 0 24 24" class="x-dl-icon" fill="currentColor" aria-hidden="true"><path d="M7.414 13l5.043 5.04-1.414 1.42L3.586 12l7.457-7.46 1.414 1.42L7.414 11H21v2H7.414z"/></svg>',
    download: '<svg viewBox="0 0 24 24" class="x-dl-icon" fill="currentColor" aria-hidden="true"><path d="M12 2.5a.75.75 0 0 1 .75.75v11.69l3.22-3.22a.75.75 0 1 1 1.06 1.06l-4.5 4.5a.75.75 0 0 1-1.06 0l-4.5-4.5a.75.75 0 1 1 1.06-1.06l3.22 3.22V3.25a.75.75 0 0 1 .75-.75Zm-7.5 14a.75.75 0 0 1 .75.75v3c0 .414.336.75.75.75h12a.75.75 0 0 0 .75-.75v-3a.75.75 0 0 1 1.5 0v3A2.25 2.25 0 0 1 18 22.5H6A2.25 2.25 0 0 1 3.75 20.25v-3a.75.75 0 0 1 .75-.75Z"/></svg>',
    link: '<svg viewBox="0 0 24 24" class="x-dl-icon" fill="currentColor" aria-hidden="true"><path d="M11.96 14.945c-.067 0-.136-.01-.203-.027-1.13-.318-2.097-.986-2.795-1.932-.697-.946-1.066-2.08-1.066-3.279 0-1.466.571-2.845 1.608-3.882l3.182-3.182c1.037-1.037 2.416-1.608 3.882-1.608s2.845.571 3.882 1.608c1.037 1.037 1.608 2.416 1.608 3.882s-.571 2.845-1.608 3.882l-1.91 1.91a.75.75 0 1 1-1.06-1.06l1.91-1.91c.754-.754 1.169-1.756 1.169-2.822s-.415-2.068-1.169-2.822-1.756-1.169-2.822-1.169-2.068.415-2.822 1.169L10.565 6.89c-.754.754-1.169 1.756-1.169 2.822 0 .87.269 1.696.777 2.384.508.688 1.213 1.174 2.036 1.406a.75.75 0 0 1-.249 1.443Zm-4.53 8.02c-1.466 0-2.845-.571-3.882-1.608-2.14-2.141-2.14-5.624 0-7.764l1.91-1.91a.75.75 0 1 1 1.06 1.06l-1.91 1.91c-1.556 1.556-1.556 4.088 0 5.644.754.754 1.756 1.169 2.822 1.169s2.068-.415 2.822-1.169l3.182-3.182c.754-.754 1.169-1.756 1.169-2.822 0-.87-.269-1.696-.777-2.384a3.963 3.963 0 0 0-2.036-1.406.75.75 0 1 1 .407-1.443c1.13.318 2.097.986 2.795 1.932.697.946 1.066 2.08 1.066 3.279 0 1.466-.571 2.845-1.608 3.882l-3.182 3.182c-1.037 1.037-2.416 1.608-3.882 1.608Z"/></svg>',
    stream: '<svg viewBox="0 0 24 24" class="x-dl-icon" fill="currentColor" aria-hidden="true"><path d="M4.93 4.93a.75.75 0 0 1 1.06 1.06 8.5 8.5 0 0 0 0 12.02.75.75 0 1 1-1.06 1.06 10 10 0 0 1 0-14.14Zm14.14 0a10 10 0 0 1 0 14.14.75.75 0 1 1-1.06-1.06 8.5 8.5 0 0 0 0-12.02.75.75 0 0 1 1.06-1.06ZM7.76 7.76a.75.75 0 0 1 1.06 1.06 4.5 4.5 0 0 0 0 6.36.75.75 0 1 1-1.06 1.06 6 6 0 0 1 0-8.48Zm8.48 0a6 6 0 0 1 0 8.48.75.75 0 1 1-1.06-1.06 4.5 4.5 0 0 0 0-6.36.75.75 0 0 1 1.06-1.06ZM12 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z"/></svg>',
    warn: '<svg viewBox="0 0 24 24" class="x-dl-icon" fill="currentColor" aria-hidden="true"><path d="M12 2.25c.78 0 1.48.43 1.85 1.12l8.1 15.13c.72 1.35-.25 3-1.78 3H3.83c-1.53 0-2.5-1.65-1.78-3l8.1-15.13A2.1 2.1 0 0 1 12 2.25Zm0 5.5a.75.75 0 0 0-.75.75v5a.75.75 0 0 0 1.5 0v-5a.75.75 0 0 0-.75-.75Zm0 8.75a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/></svg>'
  };

  function restoreOriginalMenu(menu) {
    if (!menu) return;
    const panel = menu.querySelector(':scope > .x-dl-panel');
    if (panel) panel.remove();
    menu.querySelectorAll(':scope > .x-dl-hidden-orig').forEach(el => {
      el.classList.remove('x-dl-hidden-orig');
    });
  }

  function closeMenuGracefully(menu) {
    restoreOriginalMenu(menu);
    // 通知 React/Radix/XDS 菜单优雅关闭，绝不直接调用 menu.remove()
    const escEvent = new KeyboardEvent('keydown', {
      key: 'Escape',
      code: 'Escape',
      keyCode: 27,
      which: 27,
      bubbles: true,
      cancelable: true
    });
    if (menu && document.contains(menu)) {
      menu.dispatchEvent(escEvent);
    }
    document.dispatchEvent(escEvent);
  }

  function mountSubPanel(menu) {
    restoreOriginalMenu(menu);
    for (const child of Array.from(menu.children)) {
      child.classList.add('x-dl-hidden-orig');
    }
    const panel = document.createElement('div');
    panel.className = 'x-dl-panel';
    panel.setAttribute('role', 'group');
    menu.appendChild(panel);
    return panel;
  }

  function attachKeyboardNavigation(panel, menu) {
    panel.addEventListener('keydown', (ev) => {
      const focusables = Array.from(panel.querySelectorAll('[data-x-dl-focusable="true"]'));
      const currentIdx = focusables.indexOf(document.activeElement);

      if (ev.key === 'ArrowDown') {
        ev.preventDefault();
        ev.stopPropagation();
        const next = focusables[(currentIdx + 1) % focusables.length];
        next?.focus();
      } else if (ev.key === 'ArrowUp') {
        ev.preventDefault();
        ev.stopPropagation();
        const prev = focusables[(currentIdx - 1 + focusables.length) % focusables.length];
        prev?.focus();
      } else if (ev.key === 'ArrowLeft' || ev.key === 'Backspace') {
        ev.preventDefault();
        ev.stopPropagation();
        restoreOriginalMenu(menu);
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        closeMenuGracefully(menu);
      } else if (ev.key === 'Enter' || ev.key === ' ') {
        const active = document.activeElement;
        if (active && panel.contains(active) && active.getAttribute('data-x-dl-focusable') === 'true') {
          ev.preventDefault();
          ev.stopPropagation();
          active.click();
        }
      }
    });
  }

  // ==========================================
  // 8. 捕获阶段拦截点击 + 原地画质选择面板
  // ==========================================
  function isDownloadMenuItem(menuItem) {
    const text = (menuItem.textContent || '').trim().toLowerCase();
    if (DOWNLOAD_TEXT_PATTERNS.some(p => text.includes(p))) return true;
    const hasDownloadSvg = Boolean(
      menuItem.querySelector('path[d*="M12 2.5"]') ||
      menuItem.querySelector('path[d*="11.69"]') ||
      menuItem.querySelector('path[d*="M19 9h-4V3H9v6H5l7 7 7-7"]')
    );
    return hasDownloadSvg && (text.includes('下载') || text.includes('下載') || text.includes('download'));
  }

  targetWin.addEventListener('click', (e) => {
    const target = e.target;
    if (!target || typeof target.closest !== 'function') return;

    // 忽略我们自己渲染的子面板内部点击
    if (target.closest('.x-dl-panel')) return;

    const menuItem = target.closest('[role="menuitem"], [data-slot="xds-menu-item"], [role="menu"] [tabindex]');
    if (!menuItem) return;

    const menu = menuItem.closest('[role="menu"], [data-slot="xds-menu-content"], [data-testid="Dropdown"], [data-x-dl-menu="true"]');
    if (menu && isDownloadMenuItem(menuItem)) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      armUpsellSuppression(3000);
      handleSettingsMenuDownload(menu);
    }
  }, true);

  async function handleSettingsMenuDownload(menu) {
    const videoEl = getActiveVideoElement();
    const ctx = extractTweetIdFromContainer(videoEl);
    const tweetId = ctx.tweetId;
    const article = videoEl?.closest?.('article') || null;
    const fallbackAuthor = currentActiveAuthor || getAuthorFromArticle(article);

    const panel = mountSubPanel(menu);
    panel.innerHTML = `
      <div class="x-dl-state">
        <div class="x-dl-spinner" aria-hidden="true"></div>
        <div class="x-dl-state-title">${t('parsing')}</div>
        <div class="x-dl-state-sub">${t('parsingSub')}</div>
      </div>
    `;

    let record = tweetId ? tweetMediaMap.get(String(tweetId)) : null;
    let videoData = pickMatchedVideo(record, ctx.mediaId, ctx.poster);

    if (!videoData || (!videoData.variants?.length && !videoData.m3u8Url)) {
      if (tweetId) {
        record = await fetchVideoFallback(tweetId);
        videoData = pickMatchedVideo(record, ctx.mediaId, ctx.poster);
      }
    }

    // 异步返回时若菜单已关闭，直接退出
    if (!document.contains(menu) || !document.contains(panel)) return;

    if (!videoData || (!videoData.variants?.length && !videoData.m3u8Url)) {
      panel.innerHTML = `
        <div class="x-dl-state">
          <div class="x-dl-state-icon x-dl-danger">${SVG_ICONS.warn}</div>
          <div class="x-dl-state-title x-dl-danger">${t('notFound')}</div>
          <div class="x-dl-state-actions">
            <button type="button" class="x-dl-btn" data-x-dl-action="retry" data-x-dl-focusable="true">${t('retry')}</button>
            <button type="button" class="x-dl-btn x-dl-btn-ghost" data-x-dl-action="back" data-x-dl-focusable="true">${t('back')}</button>
          </div>
        </div>
      `;
      panel.querySelector('[data-x-dl-action="retry"]')?.addEventListener('click', (ev) => {
        ev.stopPropagation();
        handleSettingsMenuDownload(menu);
      });
      panel.querySelector('[data-x-dl-action="back"]')?.addEventListener('click', (ev) => {
        ev.stopPropagation();
        restoreOriginalMenu(menu);
      });
      attachKeyboardNavigation(panel, menu);
      return;
    }

    const finalAuthor = sanitizeFilename(record?.author || fallbackAuthor || 'twitter_user');
    const safeTweetId = sanitizeFilename(String(tweetId || videoData.mediaId || Date.now()));
    const baseFilename = `${finalAuthor}_${safeTweetId}`;
    const variants = videoData.variants || [];

    // 若用户开启了「一键直下最高画质」模式
    if (quickDownloadEnabled && variants.length > 0) {
      const best = variants[0];
      const safeLabel = sanitizeFilename(best.label.replace(/\s+/g, ''));
      triggerDownload(best.url, `${baseFilename}_${safeLabel}.mp4`, best.label);
      closeMenuGracefully(menu);
      return;
    }

    // 构建清晰度与直链子菜单
    panel.innerHTML = '';

    const backBtn = document.createElement('div');
    backBtn.className = 'x-dl-back';
    backBtn.setAttribute('role', 'menuitem');
    backBtn.setAttribute('tabindex', '0');
    backBtn.setAttribute('data-x-dl-focusable', 'true');
    backBtn.innerHTML = `${SVG_ICONS.back}<span>${t('backToSettings')}</span>`;
    backBtn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      restoreOriginalMenu(menu);
    });
    panel.appendChild(backBtn);

    const sectionTitle = document.createElement('div');
    sectionTitle.className = 'x-dl-section-title';
    sectionTitle.textContent = t('selectQuality');
    panel.appendChild(sectionTitle);

    variants.forEach((v, index) => {
      const isBest = index === 0;
      const item = document.createElement('div');
      item.className = 'x-dl-item';
      item.setAttribute('role', 'menuitem');
      item.setAttribute('tabindex', '0');
      item.setAttribute('data-x-dl-focusable', 'true');

      const left = document.createElement('div');
      left.className = 'x-dl-item-left';
      left.innerHTML = SVG_ICONS.download;

      const textWrap = document.createElement('div');
      textWrap.className = 'x-dl-item-text';

      const mainLabel = document.createElement('div');
      mainLabel.className = 'x-dl-item-label';
      mainLabel.textContent = v.label;
      textWrap.appendChild(mainLabel);

      if (v.meta) {
        const metaEl = document.createElement('div');
        metaEl.className = 'x-dl-item-meta';
        metaEl.textContent = v.meta;
        textWrap.appendChild(metaEl);
      }

      left.appendChild(textWrap);
      item.appendChild(left);

      const badge = document.createElement('span');
      badge.className = `x-dl-badge ${isBest ? 'x-dl-badge-best' : ''}`;
      badge.textContent = isBest ? t('bestBadge') : 'MP4';
      item.appendChild(badge);

      item.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const safeLabel = sanitizeFilename(v.label.replace(/\s+/g, ''));
        triggerDownload(v.url, `${baseFilename}_${safeLabel}.mp4`, v.label);
        closeMenuGracefully(menu);
      });

      panel.appendChild(item);
    });

    if (variants.length > 0 || videoData.m3u8Url) {
      const divider = document.createElement('div');
      divider.className = 'x-dl-divider';
      panel.appendChild(divider);
    }

    if (variants.length > 0) {
      const copyMp4 = document.createElement('div');
      copyMp4.className = 'x-dl-item x-dl-item-compact';
      copyMp4.setAttribute('role', 'menuitem');
      copyMp4.setAttribute('tabindex', '0');
      copyMp4.setAttribute('data-x-dl-focusable', 'true');
      copyMp4.innerHTML = `<div class="x-dl-item-left">${SVG_ICONS.link}<span>${t('copyDirect')}</span></div>`;
      copyMp4.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        copyToClipboard(variants[0].url, t('copiedDirect'));
        closeMenuGracefully(menu);
      });
      panel.appendChild(copyMp4);
    }

    if (videoData.m3u8Url) {
      const copyM3u8 = document.createElement('div');
      copyM3u8.className = 'x-dl-item x-dl-item-compact';
      copyM3u8.setAttribute('role', 'menuitem');
      copyM3u8.setAttribute('tabindex', '0');
      copyM3u8.setAttribute('data-x-dl-focusable', 'true');
      copyM3u8.innerHTML = `<div class="x-dl-item-left">${SVG_ICONS.stream}<span>${t('copyM3u8')}</span></div>`;
      copyM3u8.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        copyToClipboard(videoData.m3u8Url, t('copiedM3u8'));
        closeMenuGracefully(menu);
      });
      panel.appendChild(copyM3u8);
    }

    attachKeyboardNavigation(panel, menu);
    // 自动聚焦第一个画质选项，方便键盘直接回车下载
    const firstAction = panel.querySelector('.x-dl-item');
    if (firstAction) {
      requestAnimationFrame(() => firstAction.focus({ preventScroll: true }));
    }
  }

  // ==========================================
  // 9. 兜底弹窗清理（仅在触发视频下载后的短窗口内生效）
  // ==========================================
  function killJetfuelUpsellModal() {
    if (!isUpsellSuppressionArmed()) return;
    const dialogs = document.querySelectorAll('[role="dialog"], [aria-modal="true"], [data-slot="xds-dialog"]');
    for (const d of dialogs) {
      const text = (d.textContent || '').toLowerCase();
      if (UPSELL_MODAL_PATTERNS.some(p => text.includes(p))) {
        suppressUpsellUntil = 0; // 消耗本次窗口，防止重复触发
        const closeBtn = d.querySelector('button[aria-label="关闭"], button[aria-label="關閉"], button[aria-label="Close"]');
        if (closeBtn) {
          closeBtn.click();
        } else {
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
        }
        handleUnlockedDownloadDirect();
        break;
      }
    }
  }

  async function handleUnlockedDownloadDirect() {
    showToast(t('upsellBlocked'), 'info', 2500);
    const videoEl = getActiveVideoElement();
    const ctx = extractTweetIdFromContainer(videoEl);
    if (!ctx.tweetId) return;

    let record = tweetMediaMap.get(String(ctx.tweetId));
    let videoData = pickMatchedVideo(record, ctx.mediaId, ctx.poster);
    if (!videoData || !videoData.variants?.length) {
      record = await fetchVideoFallback(ctx.tweetId);
      videoData = pickMatchedVideo(record, ctx.mediaId, ctx.poster);
    }

    if (videoData?.variants?.length > 0) {
      const best = videoData.variants[0];
      const finalAuthor = sanitizeFilename(record?.author || currentActiveAuthor || 'twitter_user');
      const safeLabel = sanitizeFilename(best.label.replace(/\s+/g, ''));
      triggerDownload(best.url, `${finalAuthor}_${ctx.tweetId}_${safeLabel}.mp4`, best.label);
    }
  }

  // ==========================================
  // 10. 齿轮菜单脱钩与缺失入口自动补全（兼容 Base UI 与经典 RNW 播放器菜单）
  // ==========================================
  function findLowestCommonAncestor(elA, elB, stopAt) {
    if (!elA || !elB) return stopAt;
    const ancestors = new Set();
    let cur = elA;
    while (cur) {
      ancestors.add(cur);
      if (cur === stopAt) break;
      cur = cur.parentElement;
    }
    cur = elB;
    while (cur) {
      if (ancestors.has(cur)) return cur;
      if (cur === stopAt) break;
      cur = cur.parentElement;
    }
    return stopAt;
  }

  function findVideoSettingsMenus() {
    const candidates = new Set();

    // 1) 标准菜单容器（Base UI / ARIA / RNW Dropdown）
    document.querySelectorAll('[role="menu"], [data-slot="xds-menu-content"], [data-testid="Dropdown"]').forEach(el => {
      candidates.add(el);
    });

    // 2) 兜底：部分 X 版本播放器设置浮层无 role="menu"，从包含「播放速度 / 视频质量」的 menuitem 向上反推容器
    document.querySelectorAll('[role="menuitem"], [data-slot="xds-menu-item"]').forEach(item => {
      const txt = (item.textContent || '').toLowerCase();
      if (VIDEO_SETTINGS_PATTERNS.some(p => txt.includes(p))) {
        const container =
          item.closest('[role="menu"], [data-slot="xds-menu-content"], [data-testid="Dropdown"], [role="dialog"]') ||
          item.parentElement?.parentElement ||
          item.parentElement;
        if (container && container !== document.body && container !== document.documentElement) {
          candidates.add(container);
        }
      }
    });

    return Array.from(candidates);
  }

  function patchSettingsMenu() {
    const menus = findVideoSettingsMenus();
    for (const menu of menus) {
      if (menu.getAttribute('data-x-dl-patched') === 'true') continue;

      const menuText = (menu.textContent || '').toLowerCase();
      const isVideoSettings = VIDEO_SETTINGS_PATTERNS.some(p => menuText.includes(p));
      if (!isVideoSettings) continue;

      // 避免把过大的外层容器（例如整条推文或全页）误当成菜单
      if (menu.querySelector('article') || menu.querySelector('video')) continue;

      menu.setAttribute('data-x-dl-patched', 'true');
      menu.setAttribute('data-x-dl-menu', 'true');

      const items = Array.from(menu.querySelectorAll('[role="menuitem"], [data-slot="xds-menu-item"]'));
      const existingDl = items.find(isDownloadMenuItem);

      if (existingDl) {
        // 用干净的克隆节点替换官方项，彻底脱钩原生 React onClick
        const cleanItem = existingDl.cloneNode(true);
        existingDl.replaceWith(cleanItem);

        cleanItem.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          ev.stopImmediatePropagation();
          armUpsellSuppression(3000);
          handleSettingsMenuDownload(menu);
        });
      } else {
        // 精准寻找菜单项列表容器（兼容 Base UI 的包装 div 与 RNW 扁平结构）
        let listContainer = menu;
        if (items.length >= 2) {
          listContainer = findLowestCommonAncestor(items[0].parentElement, items[1].parentElement, menu);
        } else if (items.length === 1 && items[0].parentElement && items[0].parentElement !== menu) {
          listContainer = items[0].parentElement;
        } else {
          listContainer = menu.querySelector(':scope > div') || menu;
        }

        const dlItem = document.createElement('div');
        dlItem.setAttribute('role', 'menuitem');
        dlItem.setAttribute('tabindex', '0');
        dlItem.setAttribute('data-slot', 'xds-menu-item');
        dlItem.className = 'x-dl-injected-item';
        dlItem.innerHTML = `${SVG_ICONS.download}<span>${t('downloadVideo')}</span>`;
        listContainer.appendChild(dlItem);

        dlItem.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          ev.stopImmediatePropagation();
          armUpsellSuppression(3000);
          handleSettingsMenuDownload(menu);
        });
      }
    }
  }

  // 记录用户点击设置齿轮时的视频容器上下文
  targetWin.addEventListener('click', (e) => {
    const target = e.target;
    if (!target || typeof target.closest !== 'function') return;

    const btn = target.closest('button, [role="button"]');
    if (!btn) return;

    const label = (btn.getAttribute('aria-label') || '').toLowerCase();
    const isGear = GEAR_ARIA_PATTERNS.some(p => label.includes(p)) ||
                   Boolean(btn.querySelector('path[d*="M10.54 1.75"]')) ||
                   Boolean(btn.querySelector('path[d*="13.46 1.75"]'));

    if (isGear) {
      let container = btn.parentElement;
      while (container && !container.querySelector('video') && container !== document.body) {
        container = container.parentElement;
      }
      const v = container?.querySelector('video');
      if (v) {
        currentActiveVideo = v;
        const ctx = extractTweetIdFromContainer(v);
        if (ctx.tweetId) currentActiveTweetId = ctx.tweetId;
        currentActiveAuthor = getAuthorFromArticle(container.closest('article'));
      }
      // 点击齿轮后主动补扫几次，兼容通过样式显隐而非新建 DOM 的浮层
      setTimeout(patchSettingsMenu, 50);
      setTimeout(patchSettingsMenu, 200);
      setTimeout(patchSettingsMenu, 500);
    }
  }, true);

  // ==========================================
  // 11. 自包含主题自适应样式与进度 Toast
  // ==========================================
  const CSS_STYLES = `
  .x-dl-hidden-orig {
    display: none !important;
  }

  .x-dl-panel {
    min-width: 224px;
    max-width: 290px;
    padding: 4px;
    color: inherit;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    user-select: none;
  }

  .x-dl-icon {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
    opacity: 0.9;
  }

  .x-dl-back {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    margin-bottom: 4px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    border-bottom: 1px solid color-mix(in srgb, currentColor 12%, transparent);
    transition: background-color 0.12s ease;
    outline: none;
  }

  .x-dl-back:hover,
  .x-dl-back:focus-visible {
    background-color: color-mix(in srgb, currentColor 10%, transparent);
  }

  .x-dl-section-title {
    padding: 4px 10px 6px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.04em;
    opacity: 0.58;
    text-transform: uppercase;
  }

  .x-dl-item,
  .x-dl-injected-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 9px 10px;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: background-color 0.12s ease;
    outline: none;
    white-space: nowrap;
  }

  .x-dl-injected-item {
    justify-content: flex-start;
    gap: 12px;
    padding: 10px 12px;
  }

  .x-dl-item-compact {
    padding: 8px 10px;
    font-size: 13px;
  }

  .x-dl-item:hover,
  .x-dl-item:focus-visible,
  .x-dl-injected-item:hover,
  .x-dl-injected-item:focus-visible {
    background-color: color-mix(in srgb, currentColor 10%, transparent);
  }

  .x-dl-item-left {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .x-dl-item-text {
    display: flex;
    flex-direction: column;
    line-height: 1.25;
  }

  .x-dl-item-label {
    font-size: 14px;
    font-weight: 600;
  }

  .x-dl-item-meta {
    font-size: 11px;
    opacity: 0.6;
    margin-top: 2px;
    font-variant-numeric: tabular-nums;
  }

  .x-dl-badge {
    font-size: 11px;
    font-weight: 700;
    padding: 2px 7px;
    border-radius: 999px;
    background: rgba(29, 155, 240, 0.16);
    color: rgb(29, 155, 240);
    flex-shrink: 0;
  }

  .x-dl-badge-best {
    background: rgba(0, 186, 124, 0.18);
    color: rgb(0, 186, 124);
  }

  .x-dl-divider {
    height: 1px;
    margin: 5px 4px;
    background: color-mix(in srgb, currentColor 12%, transparent);
  }

  .x-dl-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 14px 12px;
    gap: 6px;
  }

  .x-dl-state-title {
    font-size: 13px;
    font-weight: 600;
  }

  .x-dl-state-sub {
    font-size: 12px;
    opacity: 0.62;
  }

  .x-dl-state-icon .x-dl-icon {
    width: 22px;
    height: 22px;
  }

  .x-dl-danger {
    color: rgb(244, 33, 46);
  }

  .x-dl-state-actions {
    display: flex;
    gap: 8px;
    margin-top: 6px;
  }

  .x-dl-btn {
    padding: 5px 12px;
    border-radius: 999px;
    border: none;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    background: rgb(29, 155, 240);
    color: #fff;
    transition: opacity 0.15s ease;
  }

  .x-dl-btn:hover {
    opacity: 0.88;
  }

  .x-dl-btn-ghost {
    background: color-mix(in srgb, currentColor 12%, transparent);
    color: inherit;
  }

  .x-dl-spinner {
    width: 20px;
    height: 20px;
    border-radius: 50%;
    border: 2px solid color-mix(in srgb, currentColor 20%, transparent);
    border-top-color: rgb(29, 155, 240);
    animation: x-dl-spin 0.75s linear infinite;
  }

  @keyframes x-dl-spin {
    to { transform: rotate(360deg); }
  }

  .x-dl-toast {
    position: fixed;
    bottom: 28px;
    left: 50%;
    transform: translateX(-50%) translateY(16px);
    background: rgba(15, 20, 25, 0.94);
    color: #ffffff;
    border: 1px solid rgba(255, 255, 255, 0.14);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    padding: 10px 18px;
    border-radius: 12px;
    font-size: 13px;
    font-weight: 600;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
    z-index: 10000000;
    opacity: 0;
    transition: opacity 0.2s cubic-bezier(0.16, 1, 0.3, 1), transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    pointer-events: none;
    overflow: hidden;
    max-width: min(420px, calc(100vw - 32px));
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .x-dl-toast.show {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }

  .x-dl-toast[data-type="success"] {
    border-color: rgba(0, 186, 124, 0.45);
  }

  .x-dl-toast[data-type="error"] {
    border-color: rgba(244, 33, 46, 0.5);
  }

  .x-dl-toast-bar {
    position: absolute;
    left: 0;
    bottom: 0;
    height: 3px;
    width: 0%;
    background: rgb(29, 155, 240);
    transition: width 0.15s linear;
  }

  .x-dl-toast[data-type="success"] .x-dl-toast-bar {
    background: rgb(0, 186, 124);
  }
  `;

  if (typeof GM_addStyle === 'function') {
    GM_addStyle(CSS_STYLES);
  } else {
    const styleEl = document.createElement('style');
    styleEl.textContent = CSS_STYLES;
    (document.head || document.documentElement).appendChild(styleEl);
  }

  let toastEl = null;
  let toastTextEl = null;
  let toastBarEl = null;
  let toastTimer = null;

  function ensureToast() {
    if (!toastEl || !document.contains(toastEl)) {
      toastEl = document.createElement('div');
      toastEl.className = 'x-dl-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');

      toastTextEl = document.createElement('span');
      toastBarEl = document.createElement('div');
      toastBarEl.className = 'x-dl-toast-bar';

      toastEl.appendChild(toastTextEl);
      toastEl.appendChild(toastBarEl);
      (document.body || document.documentElement).appendChild(toastEl);
    }
  }

  function showToast(message, type = 'info', duration = 3000, progressPct = null) {
    ensureToast();
    toastEl.setAttribute('data-type', type);
    toastTextEl.textContent = message;
    if (progressPct != null) {
      toastBarEl.style.width = `${Math.max(0, Math.min(100, progressPct))}%`;
    } else {
      toastBarEl.style.width = type === 'success' ? '100%' : '0%';
    }
    toastEl.classList.add('show');

    clearTimeout(toastTimer);
    if (duration > 0) {
      toastTimer = setTimeout(() => {
        toastEl?.classList.remove('show');
      }, duration);
    }
  }

  // ==========================================
  // 12. 文件下载（带实时进度回调）与剪贴板工具
  // ==========================================
  function sanitizeFilename(name) {
    return String(name || 'video')
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
      .replace(/\s+/g, '_')
      .slice(0, 120);
  }

  function triggerDownload(url, filename, label = 'MP4') {
    const safeName = sanitizeFilename(filename);
    showToast(t('downloading', label, null), 'info', 0, 5);

    if (typeof GM_download === 'function') {
      try {
        GM_download({
          url,
          name: safeName,
          saveAs: false,
          onprogress: (ev) => {
            if (ev && ev.lengthComputable && ev.total > 0) {
              const pct = Math.min(99, Math.round((ev.loaded / ev.total) * 100));
              showToast(t('downloading', label, pct), 'info', 0, pct);
            }
          },
          onload: () => {
            showToast(t('downloadDone', safeName), 'success', 3200, 100);
          },
          onerror: () => {
            showToast(t('downloadFallback'), 'info', 2500);
            fallbackBrowserDownload(url, safeName);
          },
          ontimeout: () => {
            showToast(t('downloadFallback'), 'info', 2500);
            fallbackBrowserDownload(url, safeName);
          }
        });
        return;
      } catch (e) {}
    }
    fallbackBrowserDownload(url, safeName);
  }

  function fallbackBrowserDownload(url, filename) {
    fetch(url)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.blob();
      })
      .then(blob => {
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 20000);
        showToast(t('downloadDone', filename), 'success', 3200, 100);
      })
      .catch(() => {
        const a = document.createElement('a');
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        showToast(t('downloadFailed'), 'error', 3500);
      });
  }

  function copyToClipboard(text, successMsg) {
    const msg = successMsg || t('copiedGeneric');
    if (typeof GM_setClipboard === 'function') {
      GM_setClipboard(text);
      showToast(msg, 'success', 2600);
    } else if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => showToast(msg, 'success', 2600))
        .catch(() => fallbackCopy(text, msg));
    } else {
      fallbackCopy(text, msg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const input = document.createElement('textarea');
    input.value = text;
    input.style.position = 'fixed';
    input.style.opacity = '0';
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    input.remove();
    showToast(successMsg || t('copiedGeneric'), 'success', 2600);
  }

  // ==========================================
  // 13. 高性能 DOM 观察器（过滤纯文本/属性抖动 + rAF 节流）
  // ==========================================
  let rafScheduled = false;
  const observer = new MutationObserver((mutations) => {
    let hasElementAdded = false;
    for (let i = 0; i < mutations.length; i++) {
      const added = mutations[i].addedNodes;
      for (let j = 0; j < added.length; j++) {
        if (added[j].nodeType === 1) {
          hasElementAdded = true;
          break;
        }
      }
      if (hasElementAdded) break;
    }
    if (!hasElementAdded) return;

    if (rafScheduled) return;
    rafScheduled = true;
    requestAnimationFrame(() => {
      rafScheduled = false;
      killJetfuelUpsellModal();
      patchSettingsMenu();
    });
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      patchSettingsMenu();
    });
  } else {
    patchSettingsMenu();
  }

  console.log('[Twitter Video Downloader] 4.0.0 已就绪');
})();
