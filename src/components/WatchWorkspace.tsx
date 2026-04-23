import type {
  WatchArticleDetail,
  WatchArticleListItem,
  WatchLoginStatus,
  WatchPollStatus,
  WatchSearchAccount,
  WatchServiceStatus,
  WatchSubscription,
} from '../types/contracts'
import { ThreePanelLayout } from './ThreePanelLayout'

interface WatchWorkspaceProps {
  watchHealthy: boolean
  loginReady: boolean
  watchBusy: string | null
  serviceStatus: WatchServiceStatus | null
  loginStatus: WatchLoginStatus | null
  searchQuery: string
  searchResults: WatchSearchAccount[]
  subscriptions: WatchSubscription[]
  selectedSubscription: WatchSubscription | null
  articles: WatchArticleListItem[]
  selectedArticle: WatchArticleListItem | null
  articleDetail: WatchArticleDetail | null
  pollerStatus: WatchPollStatus | null
  summaryText: string
  watchMessage: string
  onSearchQueryChange: (value: string) => void
  onStartWatchService: () => void
  onStopWatchService: () => void
  onBeginLogin: () => void
  onRunSearchAccounts: () => void
  onAddWatchSubscription: (payload: WatchSearchAccount) => void
  onRemoveWatchSubscription: (fakeid: string) => void
  onLoadSubscriptionArticles: (subscription: WatchSubscription) => void
  onLoadArticleDetail: (article: WatchArticleListItem) => void
  onOpenSelectedArticle: () => void
  onRunManualPoll: () => void
  onExportSubscriptions: (format: 'csv' | 'opml') => void
}

export function WatchWorkspace({
  watchHealthy,
  loginReady,
  watchBusy,
  serviceStatus,
  loginStatus,
  searchQuery,
  searchResults,
  subscriptions,
  selectedSubscription,
  articles,
  selectedArticle,
  articleDetail,
  pollerStatus,
  summaryText,
  watchMessage,
  onSearchQueryChange,
  onStartWatchService,
  onStopWatchService,
  onBeginLogin,
  onRunSearchAccounts,
  onAddWatchSubscription,
  onRemoveWatchSubscription,
  onLoadSubscriptionArticles,
  onLoadArticleDetail,
  onOpenSelectedArticle,
  onRunManualPoll,
  onExportSubscriptions,
}: WatchWorkspaceProps) {
  return (
    <ThreePanelLayout
      rightLabel="监控操作"
      left={
        <div className="panel-stack">
          <div className="panel-header">
            <div>
              <h3>订阅服务与登录</h3>
              <p>托管本地 wechat-download-api，并完成桌面内扫码登录。</p>
            </div>
          </div>

          <div className="service-card">
            <div className="card-row">
              <strong>服务状态</strong>
              <span className={watchHealthy ? 'status-chip ok' : 'status-chip'}>
                {watchHealthy ? '在线' : '离线'}
              </span>
            </div>
            <div className="muted">{serviceStatus?.message}</div>
            <div className="inline-actions">
              <button className="primary-button" disabled={watchBusy === 'service'} onClick={onStartWatchService}>
                启动服务
              </button>
              <button className="ghost-button" disabled={watchBusy === 'service'} onClick={onStopWatchService}>
                停止服务
              </button>
            </div>
          </div>

          <div className="service-card">
            <div className="card-row">
              <strong>微信登录状态</strong>
              <span className={loginReady ? 'status-chip ok' : 'status-chip'}>
                {loginReady ? '已登录' : '未登录'}
              </span>
            </div>
            <div className="muted">
              {loginStatus?.nickname ? `${loginStatus.nickname} · ${loginStatus.status}` : '登录后才能搜索公众号、读取文章并管理订阅。'}
            </div>
            <button className="primary-button accent" disabled={!watchHealthy || watchBusy === 'login'} onClick={onBeginLogin}>
              {watchBusy === 'login' ? '生成中...' : '获取二维码登录'}
            </button>
          </div>

          <div className="field-group">
            <label>
              <span>搜索公众号</span>
              <input
                value={searchQuery}
                onChange={(event) => onSearchQueryChange(event.target.value)}
                placeholder="输入公众号名称"
              />
            </label>
            <button className="ghost-button" disabled={!watchHealthy || !loginReady || watchBusy === 'search'} onClick={onRunSearchAccounts}>
              搜索公众号
            </button>
          </div>

          <div className="list-panel">
            <div className="list-heading">搜索结果</div>
            {searchResults.length ? (
              searchResults.map((item) => (
                <button className="list-item" key={item.fakeid} onClick={() => onAddWatchSubscription(item)}>
                  <div>
                    <strong>{item.nickname}</strong>
                    <span>{item.alias || item.fakeid}</span>
                  </div>
                  <em>订阅</em>
                </button>
              ))
            ) : (
              <div className="muted">搜索结果会显示在这里。</div>
            )}
          </div>

          <div className="list-panel">
            <div className="list-heading">已订阅公众号</div>
            {subscriptions.length ? (
              subscriptions.map((item) => (
                <div className="list-item static" key={item.fakeid}>
                  <button className="unstyled-button" onClick={() => onLoadSubscriptionArticles(item)}>
                    <div>
                      <strong>{item.nickname}</strong>
                      <span>{item.article_count} 篇缓存文章</span>
                    </div>
                  </button>
                  <button className="ghost-button tiny" onClick={() => onRemoveWatchSubscription(item.fakeid)}>
                    删除
                  </button>
                </div>
              ))
            ) : (
              <div className="muted">暂无订阅。</div>
            )}
          </div>
        </div>
      }
      center={
        <div className="panel-stack">
          <div className="panel-header">
            <div>
              <h3>文章列表与详情</h3>
              <p>点击左侧订阅后加载文章列表，再查看正文细节。</p>
            </div>
          </div>
          <div className="article-two-column">
            <div className="list-panel grow">
              <div className="list-heading">
                {selectedSubscription ? `${selectedSubscription.nickname} · 最新文章` : '请选择一个订阅'}
              </div>
              {articles.length ? (
                articles.map((article) => (
                  <button className="list-item article" key={article.aid || article.link} onClick={() => onLoadArticleDetail(article)}>
                    <div>
                      <strong>{article.title}</strong>
                      <span>{article.author || '未知作者'}</span>
                    </div>
                  </button>
                ))
              ) : (
                <div className="muted">暂无文章列表。</div>
              )}
            </div>

            <div className="detail-panel">
              {articleDetail ? (
                <>
                  <div className="detail-header">
                    <h4>{articleDetail.title}</h4>
                    <button className="ghost-button tiny" disabled={!selectedArticle} onClick={onOpenSelectedArticle}>
                      打开原文
                    </button>
                  </div>
                  <div className="detail-content" dangerouslySetInnerHTML={{ __html: articleDetail.content }} />
                </>
              ) : (
                <div className="muted">选择一篇文章后，这里会显示 HTML 正文。</div>
              )}
            </div>
          </div>
        </div>
      }
      right={
        <div className="panel-stack">
          <div className="panel-header">
            <div>
              <h3>监控操作</h3>
              <p>轮询状态、导出订阅和最近摘要。</p>
            </div>
          </div>

          <div className="service-card">
            <strong>轮询器状态</strong>
            <div className="muted">
              {pollerStatus
                ? `运行中：${pollerStatus.running ? '是' : '否'} · 订阅数：${pollerStatus.subscription_count} · 间隔：${pollerStatus.poll_interval}s`
                : '服务启动后会显示轮询状态。'}
            </div>
            <button className="primary-button" disabled={!watchHealthy || watchBusy === 'poll'} onClick={onRunManualPoll}>
              {watchBusy === 'poll' ? '轮询中...' : '手动轮询'}
            </button>
          </div>

          <div className="service-card">
            <strong>导出订阅</strong>
            <div className="inline-actions">
              <button className="ghost-button" disabled={!watchHealthy} onClick={() => onExportSubscriptions('csv')}>
                导出 CSV
              </button>
              <button className="ghost-button" disabled={!watchHealthy} onClick={() => onExportSubscriptions('opml')}>
                导出 OPML
              </button>
            </div>
          </div>

          <div className="service-card grow">
            <strong>最近摘要</strong>
            <pre className="summary-panel">{summaryText}</pre>
          </div>

          <div className="status-inline">{watchMessage || '服务日志会持续回写到配置中心日志面板。'}</div>
        </div>
      }
    />
  )
}
