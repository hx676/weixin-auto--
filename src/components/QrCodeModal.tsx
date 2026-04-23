interface QrCodeModalProps {
  open: boolean
  dataUrl: string
  statusText: string
  onClose: () => void
}

export function QrCodeModal({ open, dataUrl, statusText, onClose }: QrCodeModalProps) {
  if (!open) return null

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="qr-modal" onClick={(event) => event.stopPropagation()}>
        <div className="config-drawer-header">
          <div>
            <h2>微信扫码登录</h2>
            <p>请用公众号管理员微信扫码，并在手机上确认授权。</p>
          </div>
          <button className="ghost-button" onClick={onClose}>
            关闭
          </button>
        </div>
        <div className="qr-image-wrap">
          {dataUrl ? <img src={dataUrl} alt="微信登录二维码" /> : <div className="muted">二维码加载中...</div>}
        </div>
        <div className="status-inline">{statusText}</div>
      </div>
    </div>
  )
}
