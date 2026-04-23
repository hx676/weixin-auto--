import { useEffect, useState } from 'react'

import type {
  WatchArticleDetail,
  WatchArticleListItem,
  WatchLoginStatus,
  WatchPollStatus,
  WatchSearchAccount,
  WatchServiceStatus,
  WatchSubscription,
} from '../../types/contracts'

export function useWatchWorkspace() {
  const [serviceStatus, setServiceStatus] = useState<WatchServiceStatus | null>(null)
  const [loginStatus, setLoginStatus] = useState<WatchLoginStatus | null>(null)
  const [watchMessage, setWatchMessage] = useState('')
  const [watchBusy, setWatchBusy] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<WatchSearchAccount[]>([])
  const [subscriptions, setSubscriptions] = useState<WatchSubscription[]>([])
  const [selectedSubscription, setSelectedSubscription] = useState<WatchSubscription | null>(null)
  const [articles, setArticles] = useState<WatchArticleListItem[]>([])
  const [selectedArticle, setSelectedArticle] = useState<WatchArticleListItem | null>(null)
  const [articleDetail, setArticleDetail] = useState<WatchArticleDetail | null>(null)
  const [pollerStatus, setPollerStatus] = useState<WatchPollStatus | null>(null)
  const [summaryText, setSummaryText] = useState('暂无摘要，请先手动轮询。')
  const [qrCodeOpen, setQrCodeOpen] = useState(false)
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('')
  const [qrStatusText, setQrStatusText] = useState('等待生成二维码。')

  const refreshWatchCollections = async () => {
    const [login, subs, poll] = await Promise.all([
      window.appApi.watch.getLoginStatus(),
      window.appApi.watch.listSubscriptions(),
      window.appApi.watch.getPollerStatus(),
    ])
    setLoginStatus(login.data || null)
    setSubscriptions(subs.data || [])
    setPollerStatus(poll.data || null)
  }

  useEffect(() => {
    if (!qrCodeOpen) return
    let active = true
    let loginCompleted = false

    const poll = async () => {
      const scan = await window.appApi.watch.checkLoginScan()
      if (!active) return

      setQrStatusText(scan.message)
      if (scan.statusCode === 1 && !loginCompleted) {
        loginCompleted = true
        const result = await window.appApi.watch.completeLogin()
        setQrStatusText(result.message)
        const login = await window.appApi.watch.getLoginStatus()
        setLoginStatus(login.data || null)
        setQrCodeOpen(false)
      }
    }

    void poll()
    const timer = window.setInterval(() => void poll(), 2500)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [qrCodeOpen])

  useEffect(() => {
    let active = true
    const timer = window.setInterval(async () => {
      const status = await window.appApi.watch.getServiceStatus()
      if (active) setServiceStatus(status)
    }, 5000)

    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  const startWatchServiceFlow = async () => {
    setWatchBusy('service')
    const status = await window.appApi.watch.startService()
    setWatchBusy(null)
    setServiceStatus(status)
    setWatchMessage(status.message)
    if (status.healthy) {
      await refreshWatchCollections()
    }
  }

  const stopWatchServiceFlow = async () => {
    setWatchBusy('service')
    const status = await window.appApi.watch.stopService()
    setWatchBusy(null)
    setServiceStatus(status)
    setWatchMessage(status.message)
  }

  const beginLogin = async () => {
    setWatchBusy('login')
    const session = await window.appApi.watch.startLoginSession()
    if (!session.success) {
      setWatchBusy(null)
      setWatchMessage(session.message)
      return
    }

    const qrCode = await window.appApi.watch.getLoginQrCode()
    setWatchBusy(null)

    if (!qrCode.success || !qrCode.data) {
      setWatchMessage(qrCode.message)
      return
    }

    setQrCodeDataUrl(qrCode.data.dataUrl)
    setQrStatusText('二维码已生成，等待扫码。')
    setQrCodeOpen(true)
  }

  const runSearchAccounts = async () => {
    if (!searchQuery.trim()) return
    setWatchBusy('search')
    const result = await window.appApi.watch.searchAccounts(searchQuery.trim())
    setWatchBusy(null)
    setWatchMessage(result.message)
    setSearchResults(result.data || [])
  }

  const addWatchSubscription = async (account: WatchSearchAccount) => {
    const result = await window.appApi.watch.addSubscription(account)
    setWatchMessage(result.message)
    await refreshWatchCollections()
  }

  const removeWatchSubscription = async (fakeid: string) => {
    const result = await window.appApi.watch.removeSubscription(fakeid)
    setWatchMessage(result.message)
    await refreshWatchCollections()
    if (selectedSubscription?.fakeid === fakeid) {
      setSelectedSubscription(null)
      setArticles([])
      setSelectedArticle(null)
      setArticleDetail(null)
    }
  }

  const loadSubscriptionArticles = async (subscription: WatchSubscription) => {
    setSelectedSubscription(subscription)
    setSelectedArticle(null)
    setArticleDetail(null)
    const result = await window.appApi.watch.listArticles({
      fakeid: subscription.fakeid,
      count: 15,
    })
    setWatchMessage(result.message)
    setArticles(result.data?.items || [])
  }

  const loadArticleDetail = async (article: WatchArticleListItem) => {
    setSelectedArticle(article)
    const result = await window.appApi.watch.getArticleDetail(article.link)
    setWatchMessage(result.message)
    if (result.success && result.data) {
      setArticleDetail(result.data)
    }
  }

  const runManualPoll = async () => {
    setWatchBusy('poll')
    const result = await window.appApi.watch.triggerPoll()
    setWatchBusy(null)
    setWatchMessage(result.message)
    if (result.data?.summary) setSummaryText(result.data.summary)
    await refreshWatchCollections()
  }

  const exportSubscriptions = async (format: 'csv' | 'opml') => {
    const result = await window.appApi.watch.exportSubscriptions(format)
    setWatchMessage(result.message)
  }

  return {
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
  }
}
