import type {
  AppApi,
  ConfigSnapshot,
  OperationResult,
  WatchArticleDetail,
  WatchArticleListItem,
  WatchSubscription,
  WorkspaceState,
  WorkspaceTab,
} from '../types/contracts'

const TRANSPARENT_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7ZpN8AAAAASUVORK5CYII='

const MOCK_MARKDOWN = `# 智能时代，我们到底要培养什么样的人？

凌晨四点关掉招聘软件，我突然意识到，我们不是招不到人，而是在找一个旧体系里很难批量出现的新能力组合。

## 1. 三根支柱正在松动

过去我们相信：好成绩 = 好学校 = 好工作。  
今天这条路径仍然有价值，但不再是唯一优势来源。

## 2. 时代公式重写

**个人价值 = 问题定义能力 × AI 工具链驾驭力 × 审美与判断力**

- 问题定义错了，工具越强偏差越大
- 工具不会用，判断再好也落不了地
- 没有审美，产出会快速滑向信息噪声

## 3. 给行动者的建议

别只在岸上研究海浪，尽快下水，建立自己的反馈闭环。`

function asOk<T>(data: T, message = 'ok'): OperationResult<T> {
  return {
    success: true,
    message,
    data,
  }
}

function asFail<T = unknown>(message: string): OperationResult<T> {
  return {
    success: false,
    message,
  }
}

function resolveTabFromQuery(): WorkspaceTab {
  const tab = new URLSearchParams(window.location.search).get('tab')
  if (tab === 'publisher' || tab === 'fetcher' || tab === 'watch') {
    return tab
  }
  return 'publisher'
}

function buildMockWorkspaceState(): WorkspaceState {
  return {
    markdown: MOCK_MARKDOWN,
    title: '智能时代，我们到底要培养什么样的人？',
    author: '排版助手示例账号',
    cover: 'https://picsum.photos/seed/cover/1200/675',
    sourceUrl: 'https://mp.weixin.qq.com/s/mock-article',
    themeId: '',
    previewThemeTab: 'system',
    previewThemeKey: 'tech-blue',
    previewCustomization: {
      headingFontSize: 32,
      headingColor: '',
      subheadingFontSize: 22,
      subheadingRadius: 14,
      subheadingBackground: '',
      subheadingTextColor: '',
      textColor: '',
      fontSize: 16,
      paragraphSpacing: 1,
      contentBackground: '#ffffff',
      contentRadius: 0,
      outerBackground: '#ffffff',
      outerPadding: 0,
      outerRadius: 0,
    },
    lastPreviewHtml: '',
    activeTab: resolveTabFromQuery(),
  }
}

function buildConfigSnapshot(): ConfigSnapshot {
  const field = (key: string, value: string, configured = true) => ({
    key,
    value,
    configured,
  })

  return {
    publisher: {
      ACCOUNT: field('ACCOUNT', 'mock-account'),
      THEME_ID: field('THEME_ID', ''),
      API_URL: field('API_URL', 'http://127.0.0.1:8000'),
      AUTHOR_NAME: field('AUTHOR_NAME', '排版助手'),
      WECHAT_APP_ID: field('WECHAT_APP_ID', 'wx_mock_appid'),
      WECHAT_APP_SECRET: field('WECHAT_APP_SECRET', 'mock_secret'),
      WECHAT_DEFAULT_COVER: field('WECHAT_DEFAULT_COVER', 'https://picsum.photos/seed/default-cover/1200/675'),
    },
    watch: {
      WECHAT_TOKEN: field('WECHAT_TOKEN', 'mock_token'),
      WECHAT_COOKIE: field('WECHAT_COOKIE', 'mock_cookie'),
      WECHAT_FAKEID: field('WECHAT_FAKEID', 'mock_fakeid'),
      WECHAT_NICKNAME: field('WECHAT_NICKNAME', 'mock_nickname'),
      WECHAT_EXPIRE_TIME: field('WECHAT_EXPIRE_TIME', `${Date.now() + 7 * 24 * 3600 * 1000}`),
      RATE_LIMIT_GLOBAL: field('RATE_LIMIT_GLOBAL', '2'),
      RATE_LIMIT_PER_IP: field('RATE_LIMIT_PER_IP', '1'),
      RATE_LIMIT_ARTICLE_INTERVAL: field('RATE_LIMIT_ARTICLE_INTERVAL', '1.5'),
      WEBHOOK_URL: field('WEBHOOK_URL', '', false),
      WEBHOOK_NOTIFICATION_INTERVAL: field('WEBHOOK_NOTIFICATION_INTERVAL', '1800'),
      RSS_POLL_INTERVAL: field('RSS_POLL_INTERVAL', '900'),
      ARTICLES_PER_POLL: field('ARTICLES_PER_POLL', '8'),
      RSS_FETCH_FULL_CONTENT: field('RSS_FETCH_FULL_CONTENT', '1'),
      PROXY_URLS: field('PROXY_URLS', '', false),
      SITE_URL: field('SITE_URL', 'https://example.com'),
      PORT: field('PORT', '8010'),
      HOST: field('HOST', '127.0.0.1'),
      DEBUG: field('DEBUG', '0'),
    },
    image: {
      GRSAI_API_KEY: field('GRSAI_API_KEY', 'mock', false),
      GRSAI_BASE_URL: field('GRSAI_BASE_URL', 'https://api.example.com', false),
      GRSAI_IMAGE_MODEL: field('GRSAI_IMAGE_MODEL', 'mock-model', false),
      GOOGLE_API_KEY: field('GOOGLE_API_KEY', 'mock_google'),
      GEMINI_API_KEY: field('GEMINI_API_KEY', 'mock_gemini'),
      GOOGLE_IMAGE_MODEL: field('GOOGLE_IMAGE_MODEL', 'gemini-2.5-flash-image-preview'),
      OPENAI_API_KEY: field('OPENAI_API_KEY', 'mock_openai'),
      OPENAI_IMAGE_MODEL: field('OPENAI_IMAGE_MODEL', 'gpt-image-1'),
      DASHSCOPE_API_KEY: field('DASHSCOPE_API_KEY', 'mock_dashscope'),
      DASHSCOPE_IMAGE_MODEL: field('DASHSCOPE_IMAGE_MODEL', 'wanx-v1'),
      COMIC_UPLOAD_ENDPOINT: field('COMIC_UPLOAD_ENDPOINT', '', false),
      COMIC_UPLOAD_BEARER_TOKEN: field('COMIC_UPLOAD_BEARER_TOKEN', '', false),
    },
    runtime: {
      publisherEnvPath: 'skills/agent-skills/md-to-wechat/.env',
      watchEnvPath: 'skills/agent-skills/wechat-watch/services/wechat-download-api/.env',
      imageEnvPath: '.baoyu-skills/.env',
      comicPreferencesPath: '.baoyu-skills/baoyu-comic/EXTEND.md',
      comicOutputRoot: 'comic',
      pythonFound: true,
      pythonCommand: 'python',
      pythonVersion: '3.11.9',
      pythonOk: true,
      uvFound: true,
      venvAvailable: true,
      installHint: 'mock runtime',
      rootDir: window.location.origin,
    },
  }
}

const mockSubscriptions: WatchSubscription[] = [
  {
    fakeid: 'gh_mock_001',
    nickname: 'AI 产品观察',
    alias: 'ai-observer',
    head_img: TRANSPARENT_PNG,
    created_at: Math.floor(Date.now() / 1000) - 86400 * 20,
    last_poll: Math.floor(Date.now() / 1000) - 600,
    article_count: 12,
    rss_url: 'https://example.com/rss/ai-observer.xml',
  },
  {
    fakeid: 'gh_mock_002',
    nickname: '增长实验室',
    alias: 'growth-lab',
    head_img: TRANSPARENT_PNG,
    created_at: Math.floor(Date.now() / 1000) - 86400 * 30,
    last_poll: Math.floor(Date.now() / 1000) - 1200,
    article_count: 8,
    rss_url: 'https://example.com/rss/growth-lab.xml',
  },
]

const mockArticlesByFakeid: Record<string, WatchArticleListItem[]> = {
  gh_mock_001: [
    {
      aid: 'aid_1001',
      title: 'AI 时代的内容团队，为什么要重做协作链路',
      link: 'https://example.com/article/1001',
      update_time: Math.floor(Date.now() / 1000) - 3600 * 6,
      create_time: Math.floor(Date.now() / 1000) - 3600 * 30,
      digest: '从写作到发布的协作流程正在被重构。',
      cover: 'https://picsum.photos/seed/ai-team/960/540',
      author: '编辑部',
    },
    {
      aid: 'aid_1002',
      title: '从 Markdown 到公众号：发布一致性怎么做',
      link: 'https://example.com/article/1002',
      update_time: Math.floor(Date.now() / 1000) - 3600 * 18,
      create_time: Math.floor(Date.now() / 1000) - 3600 * 42,
      digest: '解决预览与发布差异的实践记录。',
      cover: 'https://picsum.photos/seed/md-wechat/960/540',
      author: '产品组',
    },
  ],
  gh_mock_002: [
    {
      aid: 'aid_2001',
      title: '内容增长中的三类反馈回路',
      link: 'https://example.com/article/2001',
      update_time: Math.floor(Date.now() / 1000) - 3600 * 12,
      create_time: Math.floor(Date.now() / 1000) - 3600 * 36,
      digest: '把流量指标变成可执行动作。',
      cover: 'https://picsum.photos/seed/growth-loop/960/540',
      author: '运营组',
    },
  ],
}

function buildArticleDetail(url: string): WatchArticleDetail {
  return {
    title: '示例文章详情',
    author: '排版助手 Mock',
    publish_time: Math.floor(Date.now() / 1000) - 3600,
    publish_time_str: '刚刚',
    images: [],
    plain_content: '这是浏览器模式下的示例正文详情。',
    content: `<article><h2>示例正文详情</h2><p>当前页面由浏览器 Mock API 提供，仅用于文档截图和联调预览。</p><p>来源链接：${url}</p></article>`,
  }
}

const mockAppApi: AppApi = {
  system: {
    async getWorkspaceState() {
      return buildMockWorkspaceState()
    },
    async saveWorkspaceState() {
      return
    },
    async chooseMarkdownFile() {
      return asFail('浏览器调试模式不支持本地文件选择')
    },
    async chooseImageFile() {
      return asFail('浏览器调试模式不支持本地图片选择')
    },
    async saveMarkdownFile() {
      return asFail('浏览器调试模式不支持本地文件保存')
    },
    async copyRichContent() {
      return asOk({}, '已复制到剪贴板（Mock）')
    },
    async openExternal(url: string) {
      window.open(url, '_blank', 'noopener,noreferrer')
    },
    async getRecentLogs() {
      return ['[mock] system ready', '[mock] browser preview mode enabled']
    },
  },
  config: {
    async getSnapshot() {
      return buildConfigSnapshot()
    },
    async saveSection() {
      return asOk(buildConfigSnapshot(), '配置已保存（Mock）')
    },
  },
  fetcher: {
    async getEnvironmentStatus() {
      return {
        python_found: true,
        python_cmd: 'python',
        python_version: '3.11.9',
        python_ok: true,
        uv_found: true,
        venv_available: true,
        install_hint: 'mock runtime',
      }
    },
    async fetchArticle(payload) {
      return asOk(
        {
          title: '示例抓取文章：如何构建稳定的公众号发布链路',
          coverUrl: 'https://picsum.photos/seed/fetch-cover/1200/675',
          markdown: `# 示例抓取文章：如何构建稳定的公众号发布链路\n\n来源：${payload.url}\n\n## 背景\n我们把抓取、排版、发布合并在同一个工作台中。`,
          sourceUrl: payload.url,
        },
        '抓取成功（Mock）'
      )
    },
  },
  illustration: {
    async startTask(payload) {
      return asOk(
        {
          running: false,
          provider: payload.provider === 'gemini' ? 'gemini' : 'grsai',
          mode: payload.mode ?? 'advanced',
          style: payload.style ?? 'blueprint',
          type: payload.advanced?.type ?? 'auto',
          density: payload.advanced?.density ?? 'balanced',
          concurrency: 2,
          sectionMode: payload.sectionMode ?? 'h2-h3',
          aspectRatio: payload.aspectRatio ?? '16:9',
          maxImages: payload.maxImages ?? 4,
          total: payload.target === 'cover' ? 1 : 4,
          completed: payload.target === 'cover' ? 1 : 4,
          successCount: payload.target === 'cover' ? 1 : 4,
          failureCount: 0,
          currentTitle: '',
          failedTitles: [],
          message: payload.target === 'cover' ? '封面配图已完成（Mock）' : '正文配图已完成（Mock）',
          outputDir: 'skills/article-batch-illustration/output/mock',
          updatedMarkdown: payload.markdown,
        },
        '任务已完成（Mock）'
      )
    },
    async getStatus() {
      return {
        running: false,
        provider: 'grsai',
        mode: 'advanced',
        style: 'blueprint',
        type: 'mixed',
        density: 'balanced',
        concurrency: 2,
        sectionMode: 'h2-h3',
        aspectRatio: '16:9',
        maxImages: 4,
        total: 4,
        completed: 4,
        successCount: 4,
        failureCount: 0,
        currentTitle: '',
        failedTitles: [],
        message: '最近一次任务：成功 4 张（Mock）',
      }
    },
    async retryFailed() {
      return asOk(await this.getStatus(), '无需重试，当前无失败项（Mock）')
    },
    async listGallery() {
      return asOk([], '暂无图库（Mock）')
    },
    async syncGalleryToMarkdown(payload) {
      return asOk({ updatedMarkdown: payload.markdown }, '已同步图库到 Markdown（Mock）')
    },
  },
  publisher: {
    async renderPreview(payload) {
      return {
        success: true,
        html: `<article><h1>${payload.themeId || 'mock-theme'}</h1><p>Mock preview</p></article>`,
      }
    },
    async syncThemes() {
      return asOk(
        [
          { id: 'theme_001', name: '简约蓝' },
          { id: 'theme_002', name: '深色信息流' },
        ],
        '主题同步成功（Mock）'
      )
    },
    async checkIpAndMeta(payload) {
      return {
        success: true,
        ip: '127.0.0.1',
        message: '检测通过（Mock）',
        title: payload.title || '未命名文章',
        author: payload.author || '排版助手',
        cover: payload.cover || 'https://picsum.photos/seed/mock-cover/1200/675',
      }
    },
    async publishDraft(payload) {
      return {
        success: true,
        message: `草稿推送成功（Mock）：${payload.title || '未命名文章'}`,
        mediaId: 'mock_media_id_001',
        title: payload.title || '未命名文章',
      }
    },
  },
  watch: {
    async startService() {
      return {
        success: true,
        running: true,
        managedByApp: true,
        healthy: true,
        baseUrl: 'http://127.0.0.1:8010',
        message: '监控服务已启动（Mock）',
        logs: ['service started'],
      }
    },
    async stopService() {
      return {
        success: true,
        running: false,
        managedByApp: true,
        healthy: false,
        baseUrl: 'http://127.0.0.1:8010',
        message: '监控服务已停止（Mock）',
        logs: ['service stopped'],
      }
    },
    async getServiceStatus() {
      return {
        success: true,
        running: true,
        managedByApp: true,
        healthy: true,
        baseUrl: 'http://127.0.0.1:8010',
        message: '监控服务在线（Mock）',
        logs: [],
      }
    },
    async getLoginStatus() {
      return asOk(
        {
          authenticated: true,
          loggedIn: true,
          account: 'mock_account',
          nickname: 'Mock 运营助手',
          fakeid: 'gh_mock_owner',
          expireTime: Date.now() + 86400 * 1000,
          isExpired: false,
          status: 'online',
        },
        '登录状态正常（Mock）'
      )
    },
    async startLoginSession() {
      return asOk({ sessionId: 'mock-session-id' }, '登录会话已创建（Mock）')
    },
    async getLoginQrCode() {
      return asOk({ dataUrl: TRANSPARENT_PNG }, '二维码已生成（Mock）')
    },
    async checkLoginScan() {
      return {
        success: true,
        statusCode: 1,
        nickname: 'Mock 运营助手',
        message: '扫码成功（Mock）',
      }
    },
    async completeLogin() {
      return asOk({ nickname: 'Mock 运营助手', fakeid: 'gh_mock_owner' }, '登录完成（Mock）')
    },
    async searchAccounts(query: string) {
      return asOk(
        [
          {
            fakeid: 'gh_search_001',
            nickname: `${query} 官方号`,
            alias: 'official',
            round_head_img: TRANSPARENT_PNG,
            service_type: 2,
          },
        ],
        '搜索完成（Mock）'
      )
    },
    async listSubscriptions() {
      return asOk(mockSubscriptions, '订阅列表已加载（Mock）')
    },
    async addSubscription() {
      return asOk({}, '已添加订阅（Mock）')
    },
    async removeSubscription() {
      return asOk({}, '已移除订阅（Mock）')
    },
    async listArticles(payload) {
      const items = mockArticlesByFakeid[payload.fakeid] || []
      return asOk({ items, total: items.length }, '文章列表加载完成（Mock）')
    },
    async getArticleDetail(url: string) {
      return asOk(buildArticleDetail(url), '文章详情加载完成（Mock）')
    },
    async triggerPoll() {
      return asOk(
        {
          summary:
            '手动轮询完成（Mock）\n- 新增文章：2\n- 更新订阅：2\n- 失败：0',
        },
        '轮询成功（Mock）'
      )
    },
    async getPollerStatus() {
      return asOk(
        {
          running: true,
          poll_interval: 900,
          subscription_count: mockSubscriptions.length,
        },
        '轮询状态正常（Mock）'
      )
    },
    async exportSubscriptions() {
      return asOk({ path: 'mock-export-path' }, '导出成功（Mock）')
    },
  },
  comic: {
    async getEnvironmentStatus() {
      return {
        skillReady: false,
        bunAvailable: false,
        imageGenAvailable: false,
        preferencesInitialized: false,
        comicSkillPath: 'skills/baoyu-comic',
        imageGenSkillPath: 'skills/baoyu-image-gen',
        imageEnvPath: '.baoyu-skills/.env',
        preferencesPath: '.baoyu-skills/baoyu-comic/EXTEND.md',
        comicOutputRoot: 'comic',
        uploadConfigured: false,
        availableProviders: ['grsai', 'google', 'openai', 'dashscope'],
        message: 'comic mock mode',
      }
    },
    async getPreferences() {
      return asFail('浏览器调试模式未启用漫画模块')
    },
    async savePreferences() {
      return asFail('浏览器调试模式未启用漫画模块')
    },
    async createProject() {
      return asFail('浏览器调试模式未启用漫画模块')
    },
    async runStage() {
      return asFail('浏览器调试模式未启用漫画模块')
    },
    async getStatus() {
      return {
        running: false,
        stage: null,
        provider: 'auto',
        concurrency: 1,
        totalPages: 0,
        completedPages: 0,
        successCount: 0,
        failureCount: 0,
        currentPage: null,
        currentTitle: '',
        failedPages: [],
        message: 'comic mock mode',
      }
    },
    async listProjects() {
      return asOk([], '浏览器调试模式无漫画项目')
    },
    async getProjectDetail() {
      return asFail('浏览器调试模式未启用漫画模块')
    },
    async importCharacterReference() {
      return asFail('浏览器调试模式未启用漫画模块')
    },
    async regeneratePages() {
      return asFail('浏览器调试模式未启用漫画模块')
    },
    async mergePdf() {
      return asFail('浏览器调试模式未启用漫画模块')
    },
  },
}

export function installMockAppApiIfNeeded() {
  if (typeof window === 'undefined') return
  if (window.appApi) return

  Object.defineProperty(window, 'appApi', {
    value: mockAppApi,
    writable: false,
    configurable: false,
  })
}
