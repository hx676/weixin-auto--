'use strict';

const fs = require('fs');
const path = require('path');
const { fileURLToPath } = require('url');

const FALLBACK_COVER = 'https://zaowu-pic.maolai.cc/uploads/1774501229309-Image_55.jpg';
const WECHAT_API = 'https://api.weixin.qq.com/cgi-bin';
const CACHE_PATH = path.join(__dirname, '..', '.cache.json');

const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf-8').split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*([^#=\s][^=]*?)\s*=\s*(.*?)\s*$/);
    if (m) process.env[m[1]] = m[2];
  });
}

function parseArgs(argv) {
  const args = { confirmed: false };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--file') args.file = argv[++i];
    else if (argv[i] === '--html-file') args.htmlFile = argv[++i];
    else if (argv[i] === '--title') args.title = argv[++i];
    else if (argv[i] === '--author') args.author = argv[++i];
    else if (argv[i] === '--cover') args.cover = argv[++i];
    else if (argv[i] === '--confirmed') args.confirmed = true;
  }
  return args;
}

function exitOk(data) {
  console.log(JSON.stringify(data, null, 2));
  process.exit(0);
}

function exitErr(error, message) {
  console.error(JSON.stringify({ success: false, error, message }, null, 2));
  process.exit(1);
}

function extractInvalidIp(text) {
  return ((text || '').match(/invalid ip\s+([\d.]+)/i) || [])[1] || '未知';
}

function loadCache() {
  try {
    return JSON.parse(fs.readFileSync(CACHE_PATH, 'utf-8'));
  } catch {
    return { covers: {}, bodyImages: {} };
  }
}

function saveCache(cache) {
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2), 'utf-8');
}

function extractTitle(md) {
  const m = md.match(/^#\s+(.+)$/m);
  return m ? m[1].trim() : null;
}

function extractFirstImage(md) {
  const stripped = md
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`\n]+`/g, '');
  const m = stripped.match(/!\[.*?\]\(((?:https?:\/\/|file:\/\/\/|\.{0,2}\/)[^)\s]+)\)/);
  return m ? m[1] : null;
}

function isHttpUrl(source) {
  return /^https?:\/\//i.test(source);
}

function isFileUrl(source) {
  return /^file:\/\//i.test(source);
}

function resolveLocalImagePath(source, mdDir) {
  if (isFileUrl(source)) return fileURLToPath(source);
  return path.isAbsolute(source) ? source : path.join(mdDir, source);
}

function guessMime(filename) {
  const ext = path.extname(filename).toLowerCase();
  const map = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
  };
  return map[ext] || 'image/jpeg';
}

async function renderMarkdownToHtml(markdown) {
  const ReactModule = await import('react');
  const React = ReactModule.default || ReactModule;
  const ReactMarkdownModule = await import('react-markdown');
  const ReactMarkdown = ReactMarkdownModule.default || ReactMarkdownModule;
  const remarkGfmModule = await import('remark-gfm');
  const remarkGfm = remarkGfmModule.default || remarkGfmModule;
  const { renderToStaticMarkup } = await import('react-dom/server');

  const body = renderToStaticMarkup(
    React.createElement(
      ReactMarkdown,
      {
        remarkPlugins: [remarkGfm],
        // 保留 file:/// 与相对路径，后续统一上传到微信 CDN。
        urlTransform: (url) => url,
      },
      markdown
    )
  );

  return `
<section style="max-width:100%;line-height:1.8;font-size:16px;color:#1f2937;">
  ${body}
</section>
  `.trim();
}

async function getAccessToken(appId, appSecret) {
  const res = await fetch(`${WECHAT_API}/token?grant_type=client_credential&appid=${appId}&secret=${appSecret}`);
  const data = await res.json();

  if (data.errcode && data.errcode !== 0) {
    if (data.errcode === 40164) {
      const ip = extractInvalidIp(data.errmsg);
      exitErr('40164', `IP 不在白名单。微信识别到的 IP：${ip}。请将其加入公众号后台 API IP 白名单。原始错误：${data.errmsg}`);
    }
    exitErr(`wechat_token_${data.errcode}`, `获取 access_token 失败：${data.errmsg}（错误码 ${data.errcode}）`);
  }

  if (!data.access_token) {
    exitErr('token_empty', `获取 access_token 返回异常：${JSON.stringify(data)}`);
  }

  return data.access_token;
}

async function uploadCoverImage(imageSource, mdDir, token) {
  const cache = loadCache();
  if (cache.covers[imageSource]) {
    console.error(`[封面] 缓存命中，跳过上传：${imageSource}`);
    return cache.covers[imageSource];
  }

  let buffer;
  let filename;

  if (isHttpUrl(imageSource)) {
    const res = await fetch(imageSource);
    if (!res.ok) exitErr('cover_download_failed', `封面下载失败（HTTP ${res.status}）：${imageSource}`);
    buffer = Buffer.from(await res.arrayBuffer());
    filename = path.basename(new URL(imageSource).pathname) || 'cover.jpg';
  } else {
    const localPath = resolveLocalImagePath(imageSource, mdDir);
    if (!fs.existsSync(localPath)) exitErr('cover_not_found', `封面文件不存在：${localPath}`);
    buffer = fs.readFileSync(localPath);
    filename = path.basename(localPath);
  }

  const form = new FormData();
  form.append('media', new Blob([buffer], { type: guessMime(filename) }), filename);

  const upRes = await fetch(`${WECHAT_API}/material/add_material?access_token=${token}&type=image`, {
    method: 'POST',
    body: form,
  });
  const upData = await upRes.json();

  if (upData.errcode && upData.errcode !== 0) {
    if (upData.errcode === 40164) {
      const ip = extractInvalidIp(upData.errmsg);
      exitErr('40164', `IP 不在白名单。微信识别到的 IP：${ip}。请将其加入公众号后台 API IP 白名单。原始错误：${upData.errmsg}`);
    }
    exitErr(`wechat_${upData.errcode}`, `封面上传失败：${upData.errmsg || JSON.stringify(upData)}`);
  }

  if (!upData.media_id) {
    exitErr('upload_no_media_id', `封面上传返回异常：${JSON.stringify(upData)}`);
  }

  cache.covers[imageSource] = upData.media_id;
  saveCache(cache);
  return upData.media_id;
}

async function uploadBodyImage(imageSource, mdDir, token) {
  const cache = loadCache();
  if (!cache.bodyImages) cache.bodyImages = {};

  if (cache.bodyImages[imageSource]) {
    return cache.bodyImages[imageSource];
  }

  try {
    let buffer;
    let contentType = 'image/jpeg';
    let filename = 'body_img.jpg';

    if (isHttpUrl(imageSource)) {
      const res = await fetch(imageSource);
      if (!res.ok) return null;
      buffer = Buffer.from(await res.arrayBuffer());
      contentType = res.headers.get('content-type') || 'image/jpeg';
      filename = path.basename(new URL(imageSource).pathname) || filename;
    } else {
      const localPath = resolveLocalImagePath(imageSource, mdDir);
      if (!fs.existsSync(localPath)) return null;
      buffer = fs.readFileSync(localPath);
      filename = path.basename(localPath);
      contentType = guessMime(filename);
    }

    const form = new FormData();
    form.append('media', new Blob([buffer], { type: contentType }), filename);

    const upRes = await fetch(`${WECHAT_API}/media/uploadimg?access_token=${token}`, {
      method: 'POST',
      body: form,
    });
    const upData = await upRes.json();

    if (!upData.url) {
      return null;
    }

    cache.bodyImages[imageSource] = upData.url;
    saveCache(cache);
    return upData.url;
  } catch {
    return null;
  }
}

async function uploadAndReplaceBodyImages(html, mdDir, token) {
  const weixinDomains = ['mmbiz.qpic.cn', 'mmbiz.qlogo.cn', 'res.wx.qq.com'];
  const srcRegex = /\bsrc="([^"]+)"/g;
  const externalUrls = new Set();

  let m;
  while ((m = srcRegex.exec(html)) !== null) {
    const source = m[1];
    if (/^data:/i.test(source)) continue;
    if (isHttpUrl(source) && weixinDomains.some((d) => source.includes(d))) continue;
    externalUrls.add(source);
  }

  if (externalUrls.size === 0) return html;

  const urlMap = {};
  for (const source of externalUrls) {
    const weixinUrl = await uploadBodyImage(source, mdDir, token);
    if (weixinUrl) urlMap[source] = weixinUrl;
  }

  let result = html;
  for (const [original, replacement] of Object.entries(urlMap)) {
    const escaped = original.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    result = result.replace(new RegExp(escaped, 'g'), replacement);
  }

  return result;
}

async function pushDraft(token, title, author, htmlContent, thumbMediaId) {
  const article = {
    title,
    content: htmlContent,
    thumb_media_id: thumbMediaId,
    show_cover_pic: 1,
    need_open_comment: 0,
  };
  if (author) article.author = author;

  const res = await fetch(`${WECHAT_API}/draft/add?access_token=${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ articles: [article] }),
  });
  const data = await res.json();

  if (data.errcode && data.errcode !== 0) {
    if (data.errcode === 40164) {
      const ip = extractInvalidIp(data.errmsg);
      exitErr('40164', `IP 不在白名单。微信识别到的 IP：${ip}。请将其加入公众号后台 API IP 白名单。原始错误：${data.errmsg}`);
    }
    exitErr(`wechat_draft_${data.errcode}`, `推送草稿失败：${data.errmsg || JSON.stringify(data)}（错误码 ${data.errcode}）`);
  }

  return data.media_id;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (!args.file) exitErr('missing_arg', '缺少 --file 参数（Markdown 文件路径）');
  if (!fs.existsSync(args.file)) exitErr('file_not_found', `Markdown 文件不存在：${args.file}`);

  const appId = process.env.WECHAT_APP_ID;
  const appSecret = process.env.WECHAT_APP_SECRET;
  const defaultCover = process.env.WECHAT_DEFAULT_COVER || FALLBACK_COVER;
  const defaultAuthor = process.env.AUTHOR_NAME || '';

  const missingEnv = [
    !appId && 'WECHAT_APP_ID',
    !appSecret && 'WECHAT_APP_SECRET',
  ].filter(Boolean);

  if (missingEnv.length) {
    exitErr('missing_env', '缺少必要环境变量，请检查 .env 文件：\n' + missingEnv.map((v) => `  - ${v}`).join('\n'));
  }

  if (!args.confirmed) {
    let publicIp = '查询失败，请手动检查';
    try {
      const r = await fetch('https://api4.ipify.org');
      if (r.ok) publicIp = (await r.text()).trim();
    } catch {}

    exitOk({
      success: false,
      error: 'need_confirm',
      ip: publicIp,
      message: `请先将 IP 加入公众号后台 API IP 白名单：${publicIp}。确认后加上 --confirmed 再执行。`,
    });
  }

  const mdContent = fs.readFileSync(args.file, 'utf-8');
  const mdDir = path.dirname(path.resolve(args.file));

  console.error('[渲染] 正在准备 HTML...');
  let html = '';
  if (args.htmlFile) {
    if (!fs.existsSync(args.htmlFile)) {
      exitErr('html_file_not_found', `指定的 --html-file 不存在：${args.htmlFile}`);
    }
    html = fs.readFileSync(args.htmlFile, 'utf-8').trim();
  } else {
    html = await renderMarkdownToHtml(mdContent);
  }
  if (!html) exitErr('empty_html', '本地渲染返回空内容');
  console.error('[渲染] 完成');

  const title = args.title || extractTitle(mdContent) || path.basename(args.file, path.extname(args.file));
  const author = args.author || defaultAuthor;

  let coverSource = defaultCover;
  if (args.cover) {
    coverSource = args.cover;
  } else {
    const firstMdImage = extractFirstImage(mdContent);
    if (firstMdImage) coverSource = firstMdImage;
  }

  console.error('[微信] 正在获取 access_token...');
  const token = await getAccessToken(appId, appSecret);

  console.error('[封面] 正在上传封面...');
  const thumbMediaId = await uploadCoverImage(coverSource, mdDir, token);

  console.error('[图片] 正在上传正文图片...');
  const processedHtml = await uploadAndReplaceBodyImages(html, mdDir, token);

  console.error('[草稿] 正在推送到草稿箱...');
  const draftMediaId = await pushDraft(token, title, author, processedHtml, thumbMediaId);

  exitOk({
    success: true,
    message: '草稿推送成功',
    media_id: draftMediaId,
    title,
    author,
    thumb_media_id: thumbMediaId,
  });
}

main().catch((e) => {
  exitErr('unexpected', e && e.message ? e.message : '未知错误');
});
