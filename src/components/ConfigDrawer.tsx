import { useEffect, useMemo, useState } from 'react'

import type { ConfigSnapshot } from '../types/contracts'

// ==============================
// Props 接口定义
// ==============================
interface ConfigDrawerProps {
  open: boolean
  onClose: () => void
  snapshot: ConfigSnapshot | null
  onRefresh: () => Promise<void>
}

// Tab 类型：配置中心分为四个分区
type ConfigTab = 'publisher' | 'watch' | 'image' | 'runtime'
type ConfigSection = 'publisher' | 'watch' | 'image'

// 字段定义类型
type FieldDef = {
  key: string
  label: string
  hint: string
  placeholder?: string
  readOnly?: boolean
}

// ==============================
// 各配置区字段定义
// ==============================

// 排版发布 — 核心必填
const publisherCoreFields: FieldDef[] = [
  {
    key: 'WECHAT_APP_ID',
    label: '公众号 AppID',
    hint: '用于获取 access_token 并推送草稿。',
    placeholder: '例如：wx1234567890',
  },
  {
    key: 'WECHAT_APP_SECRET',
    label: '公众号 AppSecret',
    hint: '和 AppID 配套使用。',
    placeholder: '例如：abcdef123456',
  },
]

// 排版发布 — 可选项
const publisherOptionalFields: FieldDef[] = [
  {
    key: 'AUTHOR_NAME',
    label: '默认作者',
    hint: '未手填作者时作为默认值。',
    placeholder: '例如：公众号运营团队',
  },
  {
    key: 'WECHAT_DEFAULT_COVER',
    label: '默认封面',
    hint: '文章无图片时使用的封面 URL。',
    placeholder: 'https://example.com/cover.jpg',
  },
]

// 旧链路字段（ACCOUNT、THEME_ID、API_URL）已移除，本地渲染无需这些配置

// 订阅监控 — 自动字段（只读）
const watchAutoFields: FieldDef[] = [
  { key: 'WECHAT_TOKEN', label: '微信 Token', hint: '扫码登录后自动写入。', readOnly: true },
  { key: 'WECHAT_COOKIE', label: '微信 Cookie', hint: '扫码登录后自动写入。', readOnly: true },
  { key: 'WECHAT_FAKEID', label: '当前账号 FakeID', hint: '扫码登录后自动写入。', readOnly: true },
  { key: 'WECHAT_NICKNAME', label: '当前账号昵称', hint: '扫码登录后自动写入。', readOnly: true },
  { key: 'WECHAT_EXPIRE_TIME', label: '登录过期时间', hint: '扫码登录后自动写入。', readOnly: true },
]

// 订阅监控 — 高级设置
const watchAdvancedFields: FieldDef[] = [
  { key: 'RATE_LIMIT_GLOBAL', label: '全局限流', hint: '一般无需修改。' },
  { key: 'RATE_LIMIT_PER_IP', label: '单 IP 限流', hint: '一般无需修改。' },
  { key: 'RATE_LIMIT_ARTICLE_INTERVAL', label: '文章抓取间隔', hint: '一般无需修改。' },
  { key: 'WEBHOOK_URL', label: 'Webhook 地址', hint: '仅有回调需求时填写。' },
  { key: 'WEBHOOK_NOTIFICATION_INTERVAL', label: 'Webhook 间隔', hint: '仅配置 Webhook 时生效。' },
  { key: 'RSS_POLL_INTERVAL', label: '轮询间隔', hint: '一般无需修改。' },
  { key: 'ARTICLES_PER_POLL', label: '每轮文章数', hint: '一般无需修改。' },
  { key: 'RSS_FETCH_FULL_CONTENT', label: '抓取全文', hint: '一般无需修改。' },
  { key: 'PROXY_URLS', label: '代理地址', hint: '仅有代理需求时填写。' },
  { key: 'SITE_URL', label: '站点地址', hint: '调试项。' },
  { key: 'PORT', label: '端口', hint: '一般无需修改。' },
  { key: 'HOST', label: '主机地址', hint: '一般无需修改。' },
  { key: 'DEBUG', label: '调试模式', hint: '排障时再开启。' },
]

// 图像能力 — 核心配置
const imageCoreFields: FieldDef[] = [
  { key: 'GRSAI_API_KEY', label: 'GRSAI Key', hint: '用于 GRSAI 出图。' },
  { key: 'GOOGLE_API_KEY', label: 'Google/Gemini Key', hint: '用于 Gemini 出图。' },
  { key: 'GEMINI_API_KEY', label: 'Gemini Key（兼容）', hint: '和 Google Key 二选一即可。' },
]

// 图像能力 — 高级设置
const imageAdvancedFields: FieldDef[] = [
  { key: 'GRSAI_BASE_URL', label: 'GRSAI Base URL', hint: '一般无需修改。' },
  { key: 'GRSAI_IMAGE_MODEL', label: 'GRSAI 模型', hint: '一般无需修改。' },
  { key: 'GOOGLE_IMAGE_MODEL', label: 'Google 模型', hint: '一般无需修改。' },
  { key: 'OPENAI_API_KEY', label: 'OpenAI Key', hint: '可选。' },
  { key: 'OPENAI_IMAGE_MODEL', label: 'OpenAI 模型', hint: '可选。' },
  { key: 'DASHSCOPE_API_KEY', label: 'DashScope Key', hint: '可选。' },
  { key: 'DASHSCOPE_IMAGE_MODEL', label: 'DashScope 模型', hint: '可选。' },
  { key: 'COMIC_UPLOAD_ENDPOINT', label: '漫画上传地址', hint: '仅漫画上传链路使用。' },
  { key: 'COMIC_UPLOAD_BEARER_TOKEN', label: '漫画上传 Token', hint: '仅漫画上传链路使用。' },
]

// ==============================
// 工具函数
// ==============================

/** 从 snapshot 取字段值 */
function fieldValue(snapshot: ConfigSnapshot | null, section: ConfigSection, key: string) {
  return snapshot?.[section]?.[key]?.value || ''
}

/** 判断字段是否已配置 */
function fieldConfigured(snapshot: ConfigSnapshot | null, section: ConfigSection, key: string) {
  return Boolean(snapshot?.[section]?.[key]?.configured)
}

// ==============================
// 单个字段卡片
// ==============================
function renderFieldCard(
  section: ConfigSection,
  field: FieldDef,
  values: Record<string, string>,
  setValues: (updater: (prev: Record<string, string>) => Record<string, string>) => void,
  snapshot: ConfigSnapshot | null
) {
  const value = values[field.key] || ''
  const configured = fieldConfigured(snapshot, section, field.key)
  const masked = /(SECRET|TOKEN|COOKIE|KEY)/i.test(field.key) // 敏感字段用密码框显示

  return (
    <label className="config-field-card" key={`${section}-${field.key}`}>
      <div className="config-field-top">
        <strong>
          {field.label}
          {/* 配置状态指示点：绿色=已配置，灰色=未配置 */}
          {configured ? <span className="status-dot ok" /> : <span className="status-dot" />}
        </strong>
        <span className="config-env-key">{field.key}</span>
      </div>
      <span>{field.hint}</span>
      <input
        type={masked ? 'password' : 'text'}
        value={value}
        disabled={field.readOnly}
        placeholder={field.placeholder || ''}
        onChange={(event) =>
          setValues((prev) => ({
            ...prev,
            [field.key]: event.target.value,
          }))
        }
      />
    </label>
  )
}

// ==============================
// 配置分组组件（支持折叠）
// ==============================
function ConfigGroup({
  title,
  hint,
  children,
  collapsible = false,
  open = true,
  onToggle,
}: {
  title: string
  hint: string
  children: React.ReactNode
  collapsible?: boolean
  open?: boolean
  onToggle?: () => void
}) {
  return (
    <div className="config-group">
      <div className="config-group-header">
        <div>
          <strong>{title}</strong>
          <p>{hint}</p>
        </div>
        {collapsible ? (
          <button className="ghost-button tiny" onClick={onToggle}>
            {open ? '收起' : '展开'}
          </button>
        ) : null}
      </div>
      {!collapsible || open ? <div className="config-grid">{children}</div> : null}
    </div>
  )
}

// ==============================
// Tab 配置定义
// ==============================
const TABS: { key: ConfigTab; label: string; icon: string }[] = [
  { key: 'publisher', label: '排版发布', icon: '✦' },
  { key: 'watch',     label: '订阅监控', icon: '◎' },
  { key: 'image',     label: '图像能力', icon: '⬡' },
  { key: 'runtime',   label: '运行环境', icon: '⊙' },
]

// ==============================
// 主组件：配置中心模态框
// ==============================
export function ConfigDrawer({ open, onClose, snapshot, onRefresh }: ConfigDrawerProps) {
  // 各分区的表单值
  const [publisherValues, setPublisherValues] = useState<Record<string, string>>({})
  const [watchValues, setWatchValues] = useState<Record<string, string>>({})
  const [imageValues, setImageValues] = useState<Record<string, string>>({})

  // 保存状态
  const [savingSection, setSavingSection] = useState<string | null>(null)

  // 高级设置折叠状态（watch 和 image 仍保留高级项）
  const [advancedOpen, setAdvancedOpen] = useState({
    watch: false,
    image: false,
  })

  // 当前激活的 Tab
  const [activeTab, setActiveTab] = useState<ConfigTab>('publisher')

  // snapshot 变化时重置表单值
  useEffect(() => {
    if (!snapshot) return

    const publisherKeys = [...publisherCoreFields, ...publisherOptionalFields].map((item) => item.key)
    const watchKeys = [...watchAutoFields, ...watchAdvancedFields].map((item) => item.key)
    const imageKeys = [...imageCoreFields, ...imageAdvancedFields].map((item) => item.key)

    setPublisherValues(Object.fromEntries(publisherKeys.map((key) => [key, fieldValue(snapshot, 'publisher', key)])))
    setWatchValues(Object.fromEntries(watchKeys.map((key) => [key, fieldValue(snapshot, 'watch', key)])))
    setImageValues(Object.fromEntries(imageKeys.map((key) => [key, fieldValue(snapshot, 'image', key)])))
  }, [snapshot])

  // 订阅监控自动字段就绪数量
  const watchAutoReadyCount = useMemo(
    () => watchAutoFields.filter((field) => fieldConfigured(snapshot, 'watch', field.key)).length,
    [snapshot]
  )

  if (!open) return null

  // 保存指定分区配置
  const saveSection = async (section: ConfigSection) => {
    setSavingSection(section)

    const values =
      section === 'publisher'
        ? publisherValues
        : section === 'watch'
          ? Object.fromEntries(watchAdvancedFields.map((field) => [field.key, watchValues[field.key] || '']))
          : imageValues

    await window.appApi.config.saveSection(section, values)
    await onRefresh()
    setSavingSection(null)
  }

  return (
    // 背景遮罩：点击关闭模态框
    <div className="config-modal-backdrop" onClick={onClose}>
      {/* 模态框主体：阻止事件冒泡 */}
      <div className="config-modal" onClick={(event) => event.stopPropagation()}>

        {/* ── 模态框顶部标题区 ── */}
        <div className="config-modal-header">
          <div className="config-modal-title">
            {/* 装饰性渐变图标 */}
            <div className="config-modal-icon">⚙</div>
            <div>
              <h2>配置中心</h2>
              <p>聚合常用配置。自动生成的字段会只读显示，避免重复手填。</p>
            </div>
          </div>
          {/* 关闭按钮 */}
          <button className="config-modal-close" onClick={onClose} aria-label="关闭">
            ✕
          </button>
        </div>

        {/* ── Tab 导航栏 ── */}
        <div className="config-modal-tabs">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              className={`config-tab-btn${activeTab === tab.key ? ' active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              <span className="config-tab-icon">{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>

        {/* ── Tab 内容区（可滚动） ── */}
        <div className="config-modal-body">

          {/* ── Tab: 排版发布 ── */}
          {activeTab === 'publisher' && (
            <div className="config-tab-pane">
              <div className="config-section-bar">
                <div className="config-section-meta">
                  <span className="config-section-label">排版发布</span>
                  <span className="config-section-path">{snapshot?.runtime.publisherEnvPath}</span>
                </div>
                <button
                  className="primary-button"
                  disabled={savingSection === 'publisher'}
                  onClick={() => void saveSection('publisher')}
                >
                  {savingSection === 'publisher' ? '保存中…' : '保存排版配置'}
                </button>
              </div>

              <div className="section-tip">
                真正会影响自动推草稿的核心必填只有 2 项：<code>WECHAT_APP_ID</code>、<code>WECHAT_APP_SECRET</code>。
              </div>

              <ConfigGroup title="核心必填" hint="这 2 项没配齐，检查 IP 与推送草稿会被禁用。">
                {publisherCoreFields.map((field) => renderFieldCard('publisher', field, publisherValues, setPublisherValues, snapshot))}
              </ConfigGroup>

              <ConfigGroup title="可选项" hint="可不填，系统有回退逻辑。">
                {publisherOptionalFields.map((field) => renderFieldCard('publisher', field, publisherValues, setPublisherValues, snapshot))}
              </ConfigGroup>


            </div>
          )}

          {/* ── Tab: 订阅监控 ── */}
          {activeTab === 'watch' && (
            <div className="config-tab-pane">
              <div className="config-section-bar">
                <div className="config-section-meta">
                  <span className="config-section-label">订阅监控</span>
                  <span className="config-section-path">{snapshot?.runtime.watchEnvPath}</span>
                </div>
                <button className="primary-button" disabled={savingSection === 'watch'} onClick={() => void saveSection('watch')}>
                  {savingSection === 'watch' ? '保存中…' : '保存订阅配置'}
                </button>
              </div>

              <div className="section-tip">
                扫码登录后，微信凭据会自动回写。自动字段就绪：
                <strong> {watchAutoReadyCount}/{watchAutoFields.length}</strong>
              </div>

              <ConfigGroup title="自动字段（只读）" hint="由扫码登录流程自动维护。">
                {watchAutoFields.map((field) => renderFieldCard('watch', field, watchValues, setWatchValues, snapshot))}
              </ConfigGroup>

              <ConfigGroup
                title="高级设置"
                hint="仅在抓取调优或网络调试时修改。"
                collapsible
                open={advancedOpen.watch}
                onToggle={() => setAdvancedOpen((current) => ({ ...current, watch: !current.watch }))}
              >
                {watchAdvancedFields.map((field) => renderFieldCard('watch', field, watchValues, setWatchValues, snapshot))}
              </ConfigGroup>
            </div>
          )}

          {/* ── Tab: 图像能力 ── */}
          {activeTab === 'image' && (
            <div className="config-tab-pane">
              <div className="config-section-bar">
                <div className="config-section-meta">
                  <span className="config-section-label">图像能力</span>
                  <span className="config-section-path">{snapshot?.runtime.imageEnvPath}</span>
                </div>
                <button className="primary-button" disabled={savingSection === 'image'} onClick={() => void saveSection('image')}>
                  {savingSection === 'image' ? '保存中…' : '保存图像配置'}
                </button>
              </div>

              <ConfigGroup title="核心配置" hint="至少配置一个可用图像 provider 的 API Key。">
                {imageCoreFields.map((field) => renderFieldCard('image', field, imageValues, setImageValues, snapshot))}
              </ConfigGroup>

              <ConfigGroup
                title="高级设置"
                hint="provider 模型与上传相关设置。"
                collapsible
                open={advancedOpen.image}
                onToggle={() => setAdvancedOpen((current) => ({ ...current, image: !current.image }))}
              >
                {imageAdvancedFields.map((field) => renderFieldCard('image', field, imageValues, setImageValues, snapshot))}
              </ConfigGroup>
            </div>
          )}

          {/* ── Tab: 运行环境 ── */}
          {activeTab === 'runtime' && (
            <div className="config-tab-pane">
              <div className="config-section-bar">
                <div className="config-section-meta">
                  <span className="config-section-label">运行环境</span>
                  <span className="config-section-path">只读</span>
                </div>
              </div>

              <div className="runtime-grid">
                {/* 运行环境信息卡片列表 */}
                <div className="runtime-card">
                  <span>项目目录</span>
                  <strong>{snapshot?.runtime.rootDir}</strong>
                </div>
                <div className="runtime-card">
                  <span>排版配置文件</span>
                  <strong>{snapshot?.runtime.publisherEnvPath}</strong>
                </div>
                <div className="runtime-card">
                  <span>订阅配置文件</span>
                  <strong>{snapshot?.runtime.watchEnvPath}</strong>
                </div>
                <div className="runtime-card">
                  <span>图像配置文件</span>
                  <strong>{snapshot?.runtime.imageEnvPath}</strong>
                </div>
                <div className="runtime-card">
                  <span>Python</span>
                  <strong>
                    {snapshot?.runtime.pythonFound
                      ? `${snapshot.runtime.pythonCommand || 'python'} · ${snapshot.runtime.pythonVersion || 'unknown'}`
                      : '未检测到'}
                  </strong>
                </div>
                <div className="runtime-card">
                  <span>uv</span>
                  <strong>{snapshot?.runtime.uvFound ? '可用' : '不可用'}</strong>
                </div>
                <div className="runtime-card">
                  <span>说明</span>
                  <strong>{snapshot?.runtime.installHint}</strong>
                </div>
              </div>
            </div>
          )}

        </div>
        {/* END config-modal-body */}
      </div>
      {/* END config-modal */}
    </div>
  )
}
