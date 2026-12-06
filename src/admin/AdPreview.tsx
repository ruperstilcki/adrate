import { paths } from '../app/router'
import { LoadContent, PageHeader, useLoad } from '../app/ui'
import { t } from '../i18n'
import * as api from '../lib/api'
import { videoUrl } from '../lib/supabase'

/** The admin watches an ad (also an inactive one) with normal controls before switching it on (AdPreviewScreen.kt). */
export function AdPreview({ adId }: { adId: string }) {
  const { value, reload } = useLoad(() => api.ad(adId), [adId])
  return (
    <LoadContent load={value} onRetry={() => void reload()}>
      {(ad) => (
        <>
          <PageHeader title={ad.title || t('admin_preview')} back={paths.adStats(adId)} />
          <video className="preview-video" src={videoUrl(ad.video_path)} controls autoPlay playsInline />
          <p className="muted" style={{ marginTop: 8 }}>{ad.brand}</p>
        </>
      )}
    </LoadContent>
  )
}
