import {
  startTransition,
  useEffect,
  useState,
} from 'react'
import { useNavigate } from 'react-router-dom'
import { Sun, Moon } from 'lucide-react' // 主题切换图标
import { useThemeMode } from '../../hooks/useThemeMode' // 主题切换 Hook

import { ConfigDrawer } from '../../components/ConfigDrawer'
import { FetcherWorkspace } from '../../components/FetcherWorkspace'
import { PublisherEditorPane } from '../../components/PublisherEditorPane'
import { PublisherPreviewPane } from '../../components/PublisherPreviewPane'
import { PublisherSidebar } from '../../components/PublisherSidebar'
import { QrCodeModal } from '../../components/QrCodeModal'
import { ThreePanelLayout } from '../../components/ThreePanelLayout'
import { WatchWorkspace } from '../../components/WatchWorkspace'
import {
  ADVANCED_STYLE_OPTIONS,
  ADVANCED_TYPE_OPTIONS,
  ACCENT_COLOR_OPTIONS,
  COVER_ASPECT_RATIO_OPTIONS,
  COVER_STYLE_PRESET_OPTIONS,
  CONTENT_BACKGROUND_OPTIONS,
  DEFAULT_PREVIEW_CUSTOMIZATION,
  DENSITY_OPTIONS,
  ILLUSTRATION_DENSITY_LABELS,
  ILLUSTRATION_MODE_LABELS,
  ILLUSTRATION_STYLE_LABELS,
  ILLUSTRATION_TYPE_LABELS,
  OUTER_BACKGROUND_OPTIONS,
  SYSTEM_THEME_PRESETS,
  LIGHT_TEXT_COLOR_OPTIONS,
  TEXT_COLOR_OPTIONS,
  buildWorkspaceThemeVars,
} from './publisherConfig'
import { toPreviewImageSrc } from './previewCopy'
import { useFetcherWorkspace } from './useFetcherWorkspace'
import { usePublisherWorkspace } from './usePublisherWorkspace'
import { useWatchWorkspace } from './useWatchWorkspace'
import '../../styles/workspace-premium.css'
import type {
  ConfigSnapshot,
  WorkspaceState,
  WorkspaceTab,
} from '../../types/contracts'

const REQUIRED_PUBLISHER_KEYS = ['WECHAT_APP_ID', 'WECHAT_APP_SECRET'] as const

export function WorkspacePage() {
  const navigate = useNavigate()
  const { mode, toggle, isDark } = useThemeMode() // 主题切换 Hook（必须在顶部调用）
  const [workspace, setWorkspace] = useState<WorkspaceState | null>(null)
  const [configSnapshot, setConfigSnapshot] = useState<ConfigSnapshot | null>(null)
  const [configOpen, setConfigOpen] = useState(false)

  const updateWorkspace = (patch: Partial<WorkspaceState>) => {
    setWorkspace((current) => (current ? { ...current, ...patch } : current))
  }

  const {
    fetcherStatus,
    fetchUrl,
    maxChars,
    fetching,
    fetchedArticle,
    setFetcherStatus,
    setFetchUrl,
    setMaxChars,
    runFetcher,
    importFetchedArticle,
    exportFetchedMarkdown,
  } = useFetcherWorkspace({
    updateWorkspace,
  })

  const {
    previewHtml,
    previewError,
    previewFallbackReason,
    previewBusy,
    copyBusy,
    copyBusyKind,
    markdownCopyStatus,
    previewCopyStatus,
    mobilePreview,
    publisherMessage,
    publisherBusy,
    checkResultMessage,
    illustrationBusy,
    illustrationMode,
    illustrationStyle,
    illustrationAdvancedType,
    illustrationAdvancedStyle,
    illustrationDensity,
    illustrationMessage,
    illustrationSectionMode,
    illustrationMaxImages,
    illustrationStatus,
    illustrationGallery,
    galleryBusy,
    coverIllustrationBusy,
    coverIllustrationMessage,
    coverIllustrationAspectRatio,
    coverStylePreset,
    previewCopyTargetRef,
    deferredMarkdown,
    previewVars,
    currentThemeName,
    setMobilePreview,
    setIllustrationMode,
    setIllustrationStyle,
    setIllustrationAdvancedType,
    setIllustrationAdvancedStyle,
    setIllustrationDensity,
    setIllustrationSectionMode,
    setIllustrationMaxImages,
    setCoverIllustrationAspectRatio,
    setCoverStylePreset,
    updateCustomization,
    applySystemTheme,
    chooseMarkdownFile,
    checkIpAndMeta,
    publishCurrentDraft,
    runIllustration,
    runCoverIllustration,
    retryFailedIllustrations,
    syncGallery,
    copyPreviewToClipboard,
    copyMarkdownToClipboard,
  } = usePublisherWorkspace({
    workspace,
    setWorkspace,
  })

  const {
    serviceStatus,
    loginStatus,
    watchMessage,
    watchBusy,
    searchQuery,
    searchResults,
    subscriptions,
    selectedSubscription,
    articles,
    selectedArticle,
    articleDetail,
    pollerStatus,
    summaryText,
    qrCodeOpen,
    qrCodeDataUrl,
    qrStatusText,
    setServiceStatus,
    setLoginStatus,
    setSubscriptions,
    setPollerStatus,
    setSearchQuery,
    setQrCodeOpen,
    refreshWatchCollections,
    startWatchServiceFlow,
    stopWatchServiceFlow,
    beginLogin,
    runSearchAccounts,
    addWatchSubscription,
    removeWatchSubscription,
    loadSubscriptionArticles,
    loadArticleDetail,
    runManualPoll,
    exportSubscriptions,
  } = useWatchWorkspace()

  const refreshConfig = async () => {
    const snapshot = await window.appApi.config.getSnapshot()
    setConfigSnapshot(snapshot)
    return snapshot
  }

  useEffect(() => {
    let active = true

    const bootstrap = async () => {
      const [workspaceState, snapshot, status, watchStatus] = await Promise.all([
        window.appApi.system.getWorkspaceState(),
        window.appApi.config.getSnapshot(),
        window.appApi.fetcher.getEnvironmentStatus(),
        window.appApi.watch.getServiceStatus(),
      ])

      if (!active) return

      startTransition(() => {
        const restoredActiveTab = workspaceState.activeTab === 'comic' ? 'publisher' : workspaceState.activeTab
        setWorkspace({
          ...workspaceState,
          themeId: workspaceState.themeId || snapshot.publisher.THEME_ID?.value || '',
          previewThemeTab: workspaceState.previewThemeTab || 'system',
          previewThemeKey: workspaceState.previewThemeKey || 'tech-blue',
          previewCustomization: {
            ...DEFAULT_PREVIEW_CUSTOMIZATION,
            ...workspaceState.previewCustomization,
          },
          activeTab: restoredActiveTab,
        })
      })
      setConfigSnapshot(snapshot)
      setFetcherStatus(
        status.python_found
          ? `${status.python_cmd || 'python'} · ${status.python_version || ''} · ${status.uv_found ? 'uv 可用' : '使用受管 venv'}`
          : status.install_hint
      )
      setServiceStatus(watchStatus)

      if (watchStatus.healthy) {
        const [login, subs, poll] = await Promise.all([
          window.appApi.watch.getLoginStatus(),
          window.appApi.watch.listSubscriptions(),
          window.appApi.watch.getPollerStatus(),
        ])

        if (!active) return
        setLoginStatus(login.data || null)
        setSubscriptions(subs.data || [])
        setPollerStatus(poll.data || null)
      }
    }

    void bootstrap()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!workspace) return
    const timer = window.setTimeout(() => {
      void window.appApi.system.saveWorkspaceState({
        ...workspace,
        lastPreviewHtml: previewHtml,
      })
    }, 300)

    return () => window.clearTimeout(timer)
  }, [previewHtml, workspace])

  useEffect(() => {
    if (!configOpen) return
    void refreshConfig()
  }, [configOpen])

  if (!workspace || !configSnapshot) {
    return (
      <div className="loading-shell">
        <div className="loading-panel" />
        <div className="loading-panel wide" />
      </div>
    )
  }

  const publisherReady = REQUIRED_PUBLISHER_KEYS.every((key) => configSnapshot.publisher[key]?.configured)
  const watchHealthy = Boolean(serviceStatus?.healthy)
  const loginReady = Boolean(loginStatus?.loggedIn)
  const workspaceThemeVars = buildWorkspaceThemeVars(workspace.previewThemeKey)

  const switchTab = (tab: WorkspaceTab) => {
    updateWorkspace({ activeTab: tab })
  }

  return (
    <div
      className="workspace-shell"
      data-color-mode={mode}
      style={workspace.activeTab === 'publisher' ? workspaceThemeVars : undefined}
    >
      <header className="workspace-topbar">
        <div className="workspace-brand">
          <button className="brand-link" onClick={() => navigate('/')}>
            公众号排版助手
          </button>
        </div>

        <nav className="workspace-tabs">
          {[
            ['fetcher', '文章抓取'],
            ['publisher', '排版发布'],
            ['watch', '订阅监控'],
          ].map(([value, label]) => (
            <button
              key={value}
              className={workspace.activeTab === value ? 'tab-button active' : 'tab-button'}
              onClick={() => switchTab(value as WorkspaceTab)}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="workspace-actions">
          <span className={publisherReady ? 'status-chip ok' : 'status-chip'}>
            排版配置 {publisherReady ? '就绪' : '待补全'}
          </span>
          <span className={watchHealthy ? 'status-chip ok' : 'status-chip'}>
            订阅服务 {watchHealthy ? '在线' : '离线'}
          </span>
          {/* 主题切换按钮 */}
          <button className="theme-toggle-btn" onClick={toggle} title={isDark ? '切换到亮色模式' : '切换到暗色模式'}>
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
            <span>{isDark ? '亮色' : '暗色'}</span>
          </button>
          <button className="ghost-button" onClick={() => setConfigOpen(true)}>
            配置中心
          </button>
          <button
            className="ghost-button"
            onClick={() => void window.appApi.system.openExternal('https://mp.weixin.qq.com')}
          >
            打开公众号后台
          </button>
        </div>
      </header>

      <div className="workspace-body">
        {workspace.activeTab === 'publisher' ? (
          <ThreePanelLayout
            rightLabel="主题与发布"
            leftScrollable={false}
            left={
              <PublisherEditorPane
                markdown={workspace.markdown}
                onMarkdownChange={(value) => updateWorkspace({ markdown: value })}
                onChooseMarkdownFile={() => void chooseMarkdownFile()}
                onClearMarkdown={() => updateWorkspace({ markdown: '' })}
              />
            }
            center={
              <PublisherPreviewPane
                previewFallbackReason={previewFallbackReason}
                previewBusy={previewBusy}
                previewError={previewError}
                currentThemeName={currentThemeName}
                markdownCopyStatus={markdownCopyStatus}
                previewCopyStatus={previewCopyStatus}
                mobilePreview={mobilePreview}
                copyBusy={copyBusy}
                copyBusyKind={copyBusyKind}
                previewVars={previewVars || {}}
                deferredMarkdown={deferredMarkdown}
                previewCopyTargetRef={previewCopyTargetRef}
                onTogglePreviewMode={() => setMobilePreview((value) => !value)}
                onCopyMarkdown={() => void copyMarkdownToClipboard()}
                onCopyPreview={() => void copyPreviewToClipboard()}
              />
            }
            right={
              <PublisherSidebar
                previewThemeKey={workspace.previewThemeKey}
                previewCustomization={workspace.previewCustomization}
                systemThemePresets={SYSTEM_THEME_PRESETS}
                publisherBusy={publisherBusy}
                publisherReady={publisherReady}
                contentBackgroundOptions={CONTENT_BACKGROUND_OPTIONS}
                outerBackgroundOptions={OUTER_BACKGROUND_OPTIONS}
                textColorOptions={TEXT_COLOR_OPTIONS}
                accentColorOptions={ACCENT_COLOR_OPTIONS}
                lightTextColorOptions={LIGHT_TEXT_COLOR_OPTIONS}
                title={workspace.title}
                author={workspace.author}
                cover={workspace.cover}
                illustrationMode={illustrationMode}
                illustrationStyle={illustrationStyle}
                illustrationAdvancedType={illustrationAdvancedType}
                illustrationAdvancedStyle={illustrationAdvancedStyle}
                illustrationDensity={illustrationDensity}
                illustrationSectionMode={illustrationSectionMode}
                illustrationMaxImages={illustrationMaxImages}
                illustrationBusy={illustrationBusy}
                illustrationStatus={illustrationStatus}
                illustrationMessage={illustrationMessage}
                coverIllustrationBusy={coverIllustrationBusy}
                coverIllustrationMessage={coverIllustrationMessage}
                coverIllustrationAspectRatio={coverIllustrationAspectRatio}
                coverStylePreset={coverStylePreset}
                illustrationGallery={illustrationGallery}
                galleryBusy={galleryBusy}
                checkResultMessage={checkResultMessage}
                publisherMessage={publisherMessage}
                advancedTypeOptions={ADVANCED_TYPE_OPTIONS}
                advancedStyleOptions={ADVANCED_STYLE_OPTIONS}
                densityOptions={DENSITY_OPTIONS}
                coverAspectRatioOptions={COVER_ASPECT_RATIO_OPTIONS}
                coverStylePresetOptions={COVER_STYLE_PRESET_OPTIONS}
                illustrationModeLabels={ILLUSTRATION_MODE_LABELS}
                illustrationTypeLabels={ILLUSTRATION_TYPE_LABELS}
                illustrationStyleLabels={ILLUSTRATION_STYLE_LABELS}
                illustrationDensityLabels={ILLUSTRATION_DENSITY_LABELS}
                toPreviewImageSrc={toPreviewImageSrc}
                onApplySystemTheme={applySystemTheme}
                onResetCustomization={() => updateWorkspace({ previewCustomization: { ...DEFAULT_PREVIEW_CUSTOMIZATION } })}
                onUpdateCustomization={updateCustomization}
                onUpdateTitle={(value) => updateWorkspace({ title: value })}
                onUpdateAuthor={(value) => updateWorkspace({ author: value })}
                onUpdateCover={(value) => updateWorkspace({ cover: value })}
                onSetIllustrationMode={setIllustrationMode}
                onSetIllustrationStyle={setIllustrationStyle}
                onSetIllustrationAdvancedType={setIllustrationAdvancedType}
                onSetIllustrationAdvancedStyle={setIllustrationAdvancedStyle}
                onSetIllustrationDensity={setIllustrationDensity}
                onSetIllustrationSectionMode={setIllustrationSectionMode}
                onSetIllustrationMaxImages={setIllustrationMaxImages}
                onSetCoverIllustrationAspectRatio={setCoverIllustrationAspectRatio}
                onSetCoverStylePreset={setCoverStylePreset}
                onRunIllustration={() => void runIllustration()}
                onRunCoverIllustration={() => void runCoverIllustration()}
                onRetryFailedIllustrations={() => void retryFailedIllustrations()}
                onSyncGallery={(folderPath) => void syncGallery(folderPath)}
                onCheckIpAndMeta={() => void checkIpAndMeta()}
                onPublishCurrentDraft={() => void publishCurrentDraft()}
              />
            }
          />
        ) : null}

        {workspace.activeTab === 'fetcher' ? (
          <FetcherWorkspace
            fetchUrl={fetchUrl}
            maxChars={maxChars}
            fetcherStatus={fetcherStatus}
            fetching={fetching}
            fetchedArticle={fetchedArticle}
            toPreviewImageSrc={toPreviewImageSrc}
            onFetchUrlChange={setFetchUrl}
            onMaxCharsChange={setMaxChars}
            onRunFetcher={() => void runFetcher()}
            onImportFetchedArticle={importFetchedArticle}
            onExportFetchedMarkdown={() => void exportFetchedMarkdown()}
          />
        ) : null}

        {workspace.activeTab === 'watch' ? (
          <WatchWorkspace
            watchHealthy={watchHealthy}
            loginReady={loginReady}
            watchBusy={watchBusy}
            serviceStatus={serviceStatus}
            loginStatus={loginStatus}
            searchQuery={searchQuery}
            searchResults={searchResults}
            subscriptions={subscriptions}
            selectedSubscription={selectedSubscription}
            articles={articles}
            selectedArticle={selectedArticle}
            articleDetail={articleDetail}
            pollerStatus={pollerStatus}
            summaryText={summaryText}
            watchMessage={watchMessage}
            onSearchQueryChange={setSearchQuery}
            onStartWatchService={() => void startWatchServiceFlow()}
            onStopWatchService={() => void stopWatchServiceFlow()}
            onBeginLogin={() => void beginLogin()}
            onRunSearchAccounts={() => void runSearchAccounts()}
            onAddWatchSubscription={(payload) => void addWatchSubscription(payload)}
            onRemoveWatchSubscription={(fakeid) => void removeWatchSubscription(fakeid)}
            onLoadSubscriptionArticles={(subscription) => void loadSubscriptionArticles(subscription)}
            onLoadArticleDetail={(article) => void loadArticleDetail(article)}
            onOpenSelectedArticle={() => {
              if (selectedArticle) {
                void window.appApi.system.openExternal(selectedArticle.link)
              }
            }}
            onRunManualPoll={() => void runManualPoll()}
            onExportSubscriptions={(format) => void exportSubscriptions(format)}
          />
        ) : null}
      </div>

      <ConfigDrawer
        open={configOpen}
        onClose={() => setConfigOpen(false)}
        snapshot={configSnapshot}
        onRefresh={async () => {
          await refreshConfig()
        }}
      />
      <QrCodeModal open={qrCodeOpen} dataUrl={qrCodeDataUrl} statusText={qrStatusText} onClose={() => setQrCodeOpen(false)} />
    </div>
  )
}
