#!/usr/bin/env node

/**
 * Twitter / X 视频命令行下载工具 (x-dl)
 * 支持免登录快速下载、多视频推文、画质选择、m3u8 流下载与 agent-browser 浏览器抓取模式。
 */

import fs from 'fs';
import path from 'path';
import { spawn, spawnSync } from 'child_process';
import https from 'https';
import http from 'http';

const REQUEST_TIMEOUT_MS = 15000;
const DOWNLOAD_TIMEOUT_MS = 30000;
const MAX_REDIRECTS = 5;

// 解析命令行参数
function parseArgs(argv = process.argv.slice(2)) {
  const options = {
    url: null,
    quality: 'best', // 'best', 'worst', '1080p', '720p', '480p', '360p'
    output: null,
    index: null,     // 多视频推文指定第几个视频（从 1 开始）
    all: false,      // 下载推文中的全部视频
    listOnly: false,
    useBrowser: false,
    help: false
  };

  function requireValue(flag, nextVal) {
    if (!nextVal || nextVal.startsWith('-')) {
      throw new Error(`参数 ${flag} 缺少必需的值`);
    }
    return nextVal;
  }

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      options.help = true;
    } else if (arg === '-l' || arg === '--list') {
      options.listOnly = true;
    } else if (arg === '-b' || arg === '--browser') {
      options.useBrowser = true;
    } else if (arg === '-a' || arg === '--all') {
      options.all = true;
    } else if (arg === '-q' || arg === '--quality') {
      options.quality = requireValue(arg, argv[++i]);
    } else if (arg.startsWith('--quality=')) {
      options.quality = requireValue('--quality', arg.slice('--quality='.length));
    } else if (arg === '-o' || arg === '--output') {
      options.output = requireValue(arg, argv[++i]);
    } else if (arg.startsWith('--output=')) {
      options.output = requireValue('--output', arg.slice('--output='.length));
    } else if (arg === '-i' || arg === '--index') {
      const raw = requireValue(arg, argv[++i]);
      const parsed = parseInt(raw, 10);
      if (!Number.isInteger(parsed) || parsed < 1) {
        throw new Error(`参数 ${arg} 必须是大于等于 1 的整数，收到: ${raw}`);
      }
      options.index = parsed;
    } else if (arg.startsWith('--index=')) {
      const raw = requireValue('--index', arg.slice('--index='.length));
      const parsed = parseInt(raw, 10);
      if (!Number.isInteger(parsed) || parsed < 1) {
        throw new Error(`参数 --index 必须是大于等于 1 的整数，收到: ${raw}`);
      }
      options.index = parsed;
    } else if (arg.startsWith('-')) {
      throw new Error(`未知参数: ${arg}（使用 --help 查看帮助）`);
    } else if (!options.url) {
      options.url = arg;
    }
  }

  return options;
}

function printHelp() {
  console.log(`
Twitter / X 视频下载工具 (x-dl)

用法:
  node x-dl.mjs <推文链接> [选项]

选项:
  -q, --quality <画质>    选择下载画质 (best, worst, 1080p, 720p, 480p, 360p，默认: best)
  -o, --output <路径>     指定保存的文件名或输出目录 (默认: 保存到当前目录)
  -i, --index <序号>      多视频推文中指定下载第 N 个视频（从 1 开始，默认: 1）
  -a, --all              下载推文中的全部视频
  -l, --list             仅列出推文可用的所有视频与画质，不进行下载
  -b, --browser          强制使用本机 agent-browser 浏览器模式进行抓取与解析
  -h, --help             显示帮助信息

示例:
  # 一键下载最高画质视频
  node x-dl.mjs https://x.com/OpenAI/status/2107894997538525580

  # 查看该推文包含的全部视频画质与分辨率
  node x-dl.mjs https://x.com/OpenAI/status/2107894997538525580 --list

  # 下载指定 720p 分辨率
  node x-dl.mjs https://x.com/OpenAI/status/2107894997538525580 -q 720p

  # 下载多视频推文中的全部视频到指定目录
  node x-dl.mjs https://x.com/OpenAI/status/2107894997538525580 --all -o ./downloads

  # 使用 agent-browser 浏览器环境进行抓取
  node x-dl.mjs https://x.com/SpaceX/status/2104354931595423762 --browser
`);
}

// 从推文 URL 提取纯数字 ID
function extractTweetId(url) {
  if (!url) return null;
  const match = url.match(/\/status\/(\d+)/);
  return match ? match[1] : null;
}

function sanitizeFilename(name) {
  return String(name || 'video')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 120);
}

function formatBitrate(bitrate) {
  if (!bitrate || bitrate <= 0) return '';
  if (bitrate >= 1000000) return `${(bitrate / 1000000).toFixed(1)} Mbps`;
  return `${Math.round(bitrate / 1000)} kbps`;
}

function buildVariant(url, { bitrate = 0, width = 0, height = 0, isM3u8 = false, isGif = false } = {}) {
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
  let label = isGif ? 'GIF' : (isM3u8 ? 'HLS' : 'MP4');
  if (shortEdge > 0) {
    label = `${shortEdge}p`;
  } else if (bitrate > 0) {
    label = formatBitrate(bitrate);
  }

  return {
    url,
    width: w || 0,
    height: h || 0,
    shortEdge,
    bitrate: bitrate || 0,
    label,
    isM3u8,
    isGif
  };
}

function sortVariants(variants) {
  return variants.sort((a, b) =>
    (b.bitrate - a.bitrate) ||
    (b.shortEdge - a.shortEdge) ||
    ((b.width * b.height) - (a.width * a.height))
  );
}

// 快速免登录 API 提取（优先 FxTwitter 完整多画质，VxTwitter 备用）
async function fetchViaApi(tweetId) {
  // 1. FxTwitter
  try {
    const res = await fetch(`https://api.fxtwitter.com/status/${tweetId}`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', Accept: 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    if (res.ok) {
      const data = await res.json();
      const tweet = data?.tweet;
      if (Array.isArray(tweet?.media?.videos) && tweet.media.videos.length > 0) {
        const author = tweet.author?.screen_name || 'x_user';
        const text = tweet.text || '';
        const items = [];

        for (const vid of tweet.media.videos) {
          const isGif = vid.type === 'gif';
          const seen = new Set();
          const variants = [];
          let m3u8Url = null;

          if (Array.isArray(vid.variants)) {
            for (const v of vid.variants) {
              if (!v?.url || seen.has(v.url)) continue;
              seen.add(v.url);
              if (v.content_type === 'video/mp4') {
                variants.push(buildVariant(v.url, { bitrate: v.bitrate || 0, isGif }));
              } else if (v.content_type === 'application/x-mpegURL') {
                m3u8Url = v.url;
              }
            }
          }

          if (variants.length === 0 && vid.url) {
            variants.push(buildVariant(vid.url, {
              width: vid.width || 0,
              height: vid.height || 0,
              isGif
            }));
          }

          sortVariants(variants);
          if (variants.length > 0 || m3u8Url) {
            items.push({ variants, m3u8Url, isGif });
          }
        }

        if (items.length > 0) {
          return { author, text, items };
        }
      }
    }
  } catch (e) {}

  // 2. VxTwitter 备用
  try {
    const res = await fetch(`https://api.vxtwitter.com/status/${tweetId}`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', Accept: 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.media_extended)) {
        const author = data.user_screen_name || 'x_user';
        const text = data.text || '';
        const items = [];

        for (const m of data.media_extended) {
          if ((m.type === 'video' || m.type === 'gif') && m.url) {
            const isGif = m.type === 'gif';
            items.push({
              variants: [buildVariant(m.url, {
                width: m.size?.width || 0,
                height: m.size?.height || 0,
                isGif
              })],
              m3u8Url: null,
              isGif
            });
          }
        }

        if (items.length > 0) {
          return { author, text, items };
        }
      }
    }
  } catch (e) {}

  return null;
}

// 跨平台安全调用 agent-browser（绝不拼接原始用户输入到 shell 命令）
function runAgentBrowser(args) {
  const isWin = process.platform === 'win32';
  const result = spawnSync('agent-browser', args, {
    encoding: 'utf8',
    timeout: 30000,
    shell: isWin
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || '').trim();
    throw new Error(`agent-browser 退出码 ${result.status}${detail ? `: ${detail}` : ''}`);
  }
  return result.stdout || '';
}

// 使用 agent-browser 浏览器环境抓取 (适合 Amplify HLS / 复杂推文)
async function fetchViaBrowser(tweetId) {
  console.log('🌐 正在启动 agent-browser 浏览器进行页面解析...');
  // 使用仅含纯数字 tweetId 的规范化 URL，彻底杜绝命令注入与 & 参数截断
  const safeUrl = `https://x.com/i/status/${tweetId}`;
  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36';

  try {
    runAgentBrowser(['--user-agent', ua, 'open', safeUrl]);
    runAgentBrowser(['wait', '3500']);

    const netRaw = runAgentBrowser(['network', 'requests']);
    const lines = netRaw.split(/\r?\n/);
    const m3u8Urls = [];
    const mp4Urls = [];

    for (const line of lines) {
      const match = line.match(/GET\s+(https?:\/\/[^\s]+)/);
      if (match) {
        const reqUrl = match[1];
        if (reqUrl.includes('.m3u8')) {
          m3u8Urls.push(reqUrl);
        } else if (reqUrl.includes('.mp4') && reqUrl.includes('twimg.com')) {
          mp4Urls.push(reqUrl);
        }
      }
    }

    let masterM3u8 = m3u8Urls.find(u => !u.includes('chunk_') && !u.includes('/avc1/')) || m3u8Urls[0] || null;
    const seen = new Set();
    const variants = [];

    if (masterM3u8) {
      console.log('📡 发现 HLS 视频流地址:', masterM3u8);
      try {
        const m3u8Res = await fetch(masterM3u8, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
        if (m3u8Res.ok) {
          const m3u8Content = await m3u8Res.text();
          const streamMatches = [...m3u8Content.matchAll(/RESOLUTION=(\d+)x(\d+).*?\r?\n([^\r\n#]+)/g)];
          for (const sm of streamMatches) {
            const width = parseInt(sm[1], 10);
            const height = parseInt(sm[2], 10);
            const subUrl = new URL(sm[3].trim(), masterM3u8).href;
            if (seen.has(subUrl)) continue;
            seen.add(subUrl);
            variants.push(buildVariant(subUrl, { width, height, isM3u8: true }));
          }
        }
      } catch (e) {}
    }

    for (const u of mp4Urls) {
      if (seen.has(u)) continue;
      seen.add(u);
      variants.push(buildVariant(u, { isM3u8: false }));
    }

    sortVariants(variants);

    if (variants.length === 0 && !masterM3u8) {
      return null;
    }

    return {
      author: 'x_user',
      text: '',
      items: [{ variants, m3u8Url: masterM3u8, isGif: false }]
    };
  } catch (err) {
    console.error('❌ agent-browser 抓取失败:', err.message);
    return null;
  }
}

// 格式化字节大小
function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// 先追踪重定向，确认 HTTP 200 后再打开文件流并正确处理背压与 finish 刷盘
function downloadDirectMp4(url, outputPath, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    if (redirectCount > MAX_REDIRECTS) {
      return reject(new Error(`重定向次数超过上限 (${MAX_REDIRECTS})`));
    }

    const client = url.startsWith('https') ? https : http;
    const req = client.get(url, { timeout: DOWNLOAD_TIMEOUT_MS }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        const nextUrl = new URL(res.headers.location, url).href;
        return downloadDirectMp4(nextUrl, outputPath, redirectCount + 1).then(resolve).catch(reject);
      }

      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP 响应码异常: ${res.statusCode}`));
      }

      fs.mkdirSync(path.dirname(outputPath), { recursive: true });
      const file = fs.createWriteStream(outputPath);
      const totalBytes = parseInt(res.headers['content-length'] || '0', 10);
      let downloadedBytes = 0;
      const startTime = Date.now();
      let lastRenderTime = 0;
      let settled = false;

      console.log(`📥 正在下载视频到: ${outputPath}`);

      function fail(err) {
        if (settled) return;
        settled = true;
        res.destroy();
        file.destroy();
        fs.unlink(outputPath, () => {});
        reject(err);
      }

      function renderProgress(force = false) {
        const now = Date.now();
        if (!force && now - lastRenderTime < 80) return;
        lastRenderTime = now;

        if (totalBytes > 0) {
          const ratio = Math.min(1, downloadedBytes / totalBytes);
          const percent = (ratio * 100).toFixed(1);
          const elapsedSec = (now - startTime) / 1000;
          const speed = elapsedSec > 0 ? downloadedBytes / elapsedSec : 0;
          const barLen = 28;
          const filled = Math.round(ratio * barLen);
          const bar = '█'.repeat(filled) + '░'.repeat(barLen - filled);
          process.stdout.write(`\r[${bar}] ${percent}% | ${formatBytes(downloadedBytes)} / ${formatBytes(totalBytes)} | ${formatBytes(speed)}/s   `);
        } else {
          process.stdout.write(`\r已下载: ${formatBytes(downloadedBytes)}...   `);
        }
      }

      res.on('data', (chunk) => {
        downloadedBytes += chunk.length;
        const canContinue = file.write(chunk);
        if (!canContinue) {
          res.pause();
          file.once('drain', () => res.resume());
        }
        renderProgress(false);
      });

      res.on('end', () => {
        renderProgress(true);
        file.end();
      });

      file.on('finish', () => {
        if (settled) return;
        settled = true;
        console.log(`\n✅ 下载完成: ${outputPath}`);
        resolve();
      });

      res.on('error', fail);
      file.on('error', fail);
    });

    req.on('timeout', () => {
      req.destroy(new Error('下载超时，请检查网络连接'));
    });

    req.on('error', reject);
  });
}

// 使用 ffmpeg 下载/混流 m3u8 视频
function downloadViaFfmpeg(m3u8Url, outputPath) {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    console.log(`🎬 正在使用 ffmpeg 无损转存 HLS 流到: ${outputPath}`);
    const args = [
      '-y',
      '-i', m3u8Url,
      '-c', 'copy',
      '-bsf:a', 'aac_adtstoasc',
      outputPath
    ];

    const proc = spawn('ffmpeg', args, { stdio: 'inherit' });
    proc.on('close', (code) => {
      if (code === 0) {
        console.log(`\n✅ ffmpeg 下载完成: ${outputPath}`);
        resolve();
      } else {
        reject(new Error(`ffmpeg 退出，返回码: ${code}`));
      }
    });
    proc.on('error', (err) => {
      if (err.code === 'ENOENT') {
        reject(new Error('未找到 ffmpeg，请先安装 ffmpeg 并加入系统 PATH'));
      } else {
        reject(err);
      }
    });
  });
}

function selectVariant(variants, requestedQuality) {
  if (!variants || variants.length === 0) return null;
  const q = requestedQuality.toLowerCase();

  if (q === 'best') return variants[0];
  if (q === 'worst') return variants[variants.length - 1];

  const exact = variants.find(v => v.label.toLowerCase() === q);
  if (exact) return exact;

  // 若未精确匹配，尝试找最接近目标数值的分辨率
  const targetNum = parseInt(q, 10);
  if (Number.isFinite(targetNum) && targetNum > 0) {
    const withEdge = variants.filter(v => v.shortEdge > 0);
    if (withEdge.length > 0) {
      const closest = withEdge.reduce((best, cur) =>
        Math.abs(cur.shortEdge - targetNum) < Math.abs(best.shortEdge - targetNum) ? cur : best
      );
      console.log(`⚠️ 未找到指定画质 "${requestedQuality}"，已自动匹配最接近画质: ${closest.label}`);
      return closest;
    }
  }

  console.log(`⚠️ 未找到指定画质 "${requestedQuality}"，已自动回退到最高画质: ${variants[0].label}`);
  return variants[0];
}

function resolveOutputPath(outputOption, defaultFilename, isMultiDownload) {
  if (!outputOption) {
    return path.join(process.cwd(), defaultFilename);
  }
  const resolved = path.resolve(outputOption);
  if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
    return path.join(resolved, defaultFilename);
  }
  if (isMultiDownload) {
    // 批量下载时若指定的路径不存在且无扩展名，视为目录
    if (!path.extname(resolved)) {
      return path.join(resolved, defaultFilename);
    }
    const ext = path.extname(resolved);
    const base = resolved.slice(0, -ext.length);
    return `${base}_${defaultFilename}`;
  }
  return resolved;
}

// 主流程
async function main() {
  let options;
  try {
    options = parseArgs();
  } catch (err) {
    console.error(`❌ 参数错误: ${err.message}`);
    process.exit(1);
  }

  if (options.help || !options.url) {
    printHelp();
    process.exit(options.help ? 0 : 1);
  }

  const tweetId = extractTweetId(options.url);
  if (!tweetId) {
    console.error('❌ 无法从输入的 URL 中提取有效的推文 ID:', options.url);
    process.exit(1);
  }

  console.log(`🔍 正在解析推文: ${tweetId}...`);

  let data = null;
  if (!options.useBrowser) {
    data = await fetchViaApi(tweetId);
  }

  if (!data || !data.items?.length) {
    data = await fetchViaBrowser(tweetId);
  }

  if (!data || !data.items?.length) {
    console.error('❌ 未在该推文中找到任何可下载的视频或动图。');
    process.exit(1);
  }

  console.log(`✨ 成功获取推文视频信息 (作者: @${data.author}，共 ${data.items.length} 个视频):`);
  data.items.forEach((item, vidIdx) => {
    if (data.items.length > 1) {
      console.log(`\n  --- 视频 #${vidIdx + 1} ${item.isGif ? '(GIF)' : ''} ---`);
    }
    item.variants.forEach((v, idx) => {
      const resInfo = v.width && v.height ? `${v.width}×${v.height}`.padEnd(10) : '-'.padEnd(10);
      const brInfo = formatBitrate(v.bitrate) || '-';
      console.log(`  [${idx + 1}] 画质: ${v.label.padEnd(7)} | 分辨率: ${resInfo} | 码率: ${brInfo.padEnd(10)} | 类型: ${v.isM3u8 ? 'HLS' : 'MP4'}`);
    });
    if (item.m3u8Url) {
      console.log(`  [M] HLS Master M3U8: ${item.m3u8Url}`);
    }
  });

  if (options.listOnly) {
    process.exit(0);
  }

  // 确定要下载的视频集合
  let targets = [];
  if (options.all) {
    targets = data.items.map((item, idx) => ({ item, num: idx + 1 }));
  } else {
    const idx = (options.index || 1) - 1;
    if (idx >= data.items.length) {
      console.error(`❌ 指定的视频序号 #${options.index} 超出范围（该推文仅包含 ${data.items.length} 个视频）。`);
      process.exit(1);
    }
    targets = [{ item: data.items[idx], num: idx + 1 }];
  }

  const safeAuthor = sanitizeFilename(data.author || 'x_user');
  const isMulti = targets.length > 1;

  for (const { item, num } of targets) {
    const selected = selectVariant(item.variants, options.quality);
    const suffix = data.items.length > 1 ? `_v${num}` : '';
    const qualityTag = sanitizeFilename(selected ? selected.label : 'video');
    const defaultFilename = `${safeAuthor}_${tweetId}${suffix}_${qualityTag}.mp4`;
    const outPath = resolveOutputPath(options.output, defaultFilename, isMulti);

    if (selected && !selected.isM3u8) {
      await downloadDirectMp4(selected.url, outPath);
    } else if (selected && selected.isM3u8) {
      await downloadViaFfmpeg(selected.url, outPath);
    } else if (item.m3u8Url) {
      await downloadViaFfmpeg(item.m3u8Url, outPath);
    }
  }
}

main().catch(err => {
  console.error('\n❌ 发生错误:', err.message);
  process.exit(1);
});
