import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useThemeMode } from '../../hooks/useThemeMode'
import '../../styles/home-premium.css'
import homeBg from '../../assets/home-bg.png'

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] as const }
})

export function HomePage() {
  const navigate = useNavigate()
  const { mode, toggle, isDark } = useThemeMode()

  return (
    <div className="home-layout" data-color-mode={mode}>
      {/* ─── 左侧边栏 ─── */}
      <aside className="home-sidebar">
        <div className="sidebar-brand">
          <div className="brand-logo-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 2v20M2 12h20M12 4a8 8 0 0 0 0 16" />
            </svg>
          </div>
          <div className="brand-text">
            <span className="brand-title">排版助手</span>
            <span className="brand-subtitle">公众号创作工具</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <a href="#" className="nav-item active">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>
            首页
          </a>
          <a href="#" className="nav-item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
            新建排版
          </a>
          <a href="#" className="nav-item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
            我的文档
          </a>
          <a href="#" className="nav-item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="9" y1="21" x2="9" y2="9" /></svg>
            模板中心
          </a>
          <a href="#" className="nav-item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 11 12 14 22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>
            样式库
          </a>
          <a href="#" className="nav-item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>
            图片素材
          </a>
          <a href="#" className="nav-item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>
            我的收藏
          </a>

          <div className="nav-divider" />

          <a href="#" className="nav-item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>
            设置
          </a>
          <a href="#" className="nav-item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
            帮助与反馈
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="vip-card">
            <svg className="vip-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M2 11.5l3-3.5 3 3.5 4-5 4 5 3-3.5 3 3.5V20H2z" /></svg>
            <div className="vip-text">
              <div className="vip-title">开通会员</div>
              <div className="vip-desc">解锁更多高级功能</div>
            </div>
            <button className="vip-btn">立即开通</button>
          </div>

          <div className="user-profile">
            <div className="user-avatar">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
            </div>
            <div className="user-info">
              <div className="user-name">未登录</div>
              <div className="user-action">点击登录</div>
            </div>
            <svg className="user-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6"/></svg>
          </div>
        </div>
      </aside>

      {/* ─── 右侧主体 ─── */}
      <main className="home-main">
        <div className="main-bg-layer" style={{ backgroundImage: `url(${homeBg})` }}>
          <div className="main-bg-mask" />
        </div>

        <header className="main-topbar">
          <div className="topbar-spacer" />
          <div className="topbar-actions">
            <button className="theme-toggle-btn" onClick={toggle} title={isDark ? '切换亮色模式' : '切换暗色模式'}>
              {isDark ? (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
              ) : (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
              )}
              <span>{isDark ? '亮色模式' : '暗色模式'}</span>
            </button>
            <button className="enter-workspace-btn" onClick={() => navigate('/workspace')}>
              进入工作台
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
            </button>
          </div>
        </header>

        <div className="main-scroll-content">
          <section className="hero-section">
            <motion.div {...fadeUp(0)} className="eyebrow-text">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>
              专为旅行者打造
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>
            </motion.div>
            
            <motion.h1 {...fadeUp(0.1)} className="hero-title">
              排版从来不该如此麻烦
            </motion.h1>
            
            <motion.p {...fadeUp(0.2)} className="hero-desc">
              从任意网页一键抓取文章，套用精美主题，格式完整还原至公众号编辑器。全流程本地完成，无需切换任何工具。
            </motion.p>
            
            <motion.div {...fadeUp(0.3)} className="hero-actions">
              <button className="primary-btn" onClick={() => navigate('/workspace')}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z"/></svg>
                立即开始
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
              </button>
              <button className="ghost-btn" onClick={() => void (window as any).appApi?.system.openExternal('https://mp.weixin.qq.com')}>
                打开公众号后台
              </button>
            </motion.div>
          </section>

          <motion.section {...fadeUp(0.4)} className="feature-cards">
            <div className="card">
              <div className="card-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg></div>
              <div className="card-text">
                <h3>一键抓取</h3>
                <p>从任意网页快速抓取内容，<br/>智能提取正文与图片。</p>
              </div>
            </div>
            <div className="card">
              <div className="card-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg></div>
              <div className="card-text">
                <h3>精美主题</h3>
                <p>海量精美主题，随心切换，<br/>打造专属风格。</p>
              </div>
            </div>
            <div className="card">
              <div className="card-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg></div>
              <div className="card-text">
                <h3>格式还原</h3>
                <p>保留原文档式与排版，完美<br/>还原内容结构。</p>
              </div>
            </div>
            <div className="card">
              <div className="card-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></div>
              <div className="card-text">
                <h3>本地安全</h3>
                <p>全流程本地处理，保护隐<br/>私，数据更安全。</p>
              </div>
            </div>
          </motion.section>

          <motion.section {...fadeUp(0.5)} className="quick-start">
            <h2 className="section-title">快速开始</h2>
            <div className="steps-container">
              <div className="step-card">
                <div className="step-num">1</div>
                <div className="step-content">
                  <h4>复制文章链接</h4>
                  <p>复制任意网页文章链接</p>
                </div>
              </div>
              <div className="step-arrow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14M12 5l7 7-7 7" /></svg></div>
              
              <div className="step-card">
                <div className="step-num">2</div>
                <div className="step-content">
                  <h4>粘贴到排版器</h4>
                  <p>粘贴链接并开始抓取</p>
                </div>
              </div>
              <div className="step-arrow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14M12 5l7 7-7 7" /></svg></div>
              
              <div className="step-card">
                <div className="step-num">3</div>
                <div className="step-content">
                  <h4>选择精美主题</h4>
                  <p>挑选喜欢的排版主题</p>
                </div>
              </div>
              <div className="step-arrow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14M12 5l7 7-7 7" /></svg></div>
              
              <div className="step-card">
                <div className="step-num">4</div>
                <div className="step-content">
                  <h4>一键复制到公众号</h4>
                  <p>复制到公众号编辑器发布</p>
                </div>
              </div>
            </div>

            <div className="stats-row">
              <div className="stat">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                <div className="stat-info">
                  <strong>10万+</strong>
                  <span>用户信赖</span>
                </div>
              </div>
              <div className="stat-div"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg></div>
              
              <div className="stat">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>
                <div className="stat-info">
                  <strong>5000+</strong>
                  <span>精美模板</span>
                </div>
              </div>
              <div className="stat-div"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg></div>

              <div className="stat">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
                <div className="stat-info">
                  <strong>1秒</strong>
                  <span>快速抓取</span>
                </div>
              </div>
              <div className="stat-div"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg></div>

              <div className="stat">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                <div className="stat-info">
                  <strong>100%</strong>
                  <span>本地安全</span>
                </div>
              </div>
            </div>
          </motion.section>
        </div>
      </main>
    </div>
  )
}
