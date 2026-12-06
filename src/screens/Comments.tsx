import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Icon } from '../app/icons'
import { navigate, paths } from '../app/router'
import { Avatar, ConfirmDialog, Dialog, labels, LoadContent, MeterBar, PageHeader, SiteLink, StarsDisplay, toast, useLoad } from '../app/ui'
import { t, tp } from '../i18n'
import * as api from '../lib/api'
import { errorMessage } from '../lib/errors'
import { formatDateTime, formatNumber, formatPercent } from '../lib/format'

/** One top-level comment with its replies (oldest reply first). */
interface Thread {
  comment: api.Comment
  replies: api.Comment[]
}

/** Mine first, then newest; replies oldest first (CommentsViewModel.threads). */
export function threads(all: api.Comment[]): Thread[] {
  const replies = new Map<string, api.Comment[]>()
  for (const c of all) {
    if (c.parent_id) replies.set(c.parent_id, [...(replies.get(c.parent_id) ?? []), c])
  }
  return all
    .filter((c) => !c.parent_id)
    .sort((a, b) => Number(b.is_mine) - Number(a.is_mine) || b.created_at.localeCompare(a.created_at))
    .map((comment) => ({ comment, replies: (replies.get(comment.id) ?? []).sort((a, b) => a.created_at.localeCompare(b.created_at)) }))
}

/** The ad's summary and discussion; after a rating also "Next ad" (CommentsScreen.kt). */
export function Comments({ adId, justRatedPoints }: { adId: string; justRatedPoints: number | null }) {
  const [justRated] = useState(justRatedPoints)
  const { value, reload, update } = useLoad(async () => {
    const [summary, list] = await Promise.all([api.adSummary(adId).catch(() => null), api.comments(adId)])
    return { summary, threads: threads(list) }
  }, [adId])
  const { value: ad } = useLoad(() => api.ad(adId), [adId])
  const [text, setText] = useState('')
  const [replyTo, setReplyTo] = useState<api.Comment | null>(null)
  const [posting, setPosting] = useState(false)
  const [reportTarget, setReportTarget] = useState<api.Comment | null>(null)
  const [blockTarget, setBlockTarget] = useState<api.Comment | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<api.Comment | null>(null)
  const [loadingNext, setLoadingNext] = useState(false)
  const input = useRef<HTMLTextAreaElement>(null)

  // Thank once, then drop ?points= so a reload does not thank again.
  useEffect(() => {
    if (justRated === null) return
    toast(justRated > 0 ? tp('rate_thanks_points', justRated) : t('rate_thanks'))
    navigate(paths.comments(adId), { replace: true })
  }, [adId, justRated])

  const changeComment = (id: string, change: (c: api.Comment) => api.Comment) =>
    update((d) => ({
      ...d,
      threads: d.threads.map((th) => ({
        comment: th.comment.id === id ? change(th.comment) : th.comment,
        replies: th.replies.map((r) => (r.id === id ? change(r) : r)),
      })),
    }))

  const run = async (action: () => Promise<unknown>, after?: () => void) => {
    try {
      await action()
      after?.()
    } catch (error) {
      toast(errorMessage(error))
    }
  }

  const post = async (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim() || posting) return
    setPosting(true)
    await run(
      () => api.postComment(adId, text, replyTo?.id),
      () => {
        setText('')
        setReplyTo(null)
        void reload(true).catch(() => undefined)
      },
    )
    setPosting(false)
  }

  const toggleLike = (c: api.Comment) =>
    run(async () => {
      const count = await api.setCommentLiked(c.id, !c.liked_by_me)
      changeComment(c.id, (old) => ({ ...old, liked_by_me: !c.liked_by_me, like_count: count }))
    })

  const nextAd = async () => {
    setLoadingNext(true)
    const next = await api.feed(1).then((list) => list[0]?.id ?? null, () => null)
    setLoadingNext(false)
    navigate(next ? paths.watch(next) : paths.feed(), { replace: true })
  }

  const reply = (c: api.Comment) => {
    setReplyTo(c)
    input.current?.focus()
  }

  const title = ad.state === 'ready' ? ad.data.title : t('summary_title')

  return (
    <>
      <PageHeader
        title={title}
        back={paths.feed()}
        actions={
          justRated !== null && (
            <button type="button" className="btn tonal" disabled={loadingNext} onClick={() => void nextAd()}>
              <span>{t('comments_next_ad')}</span>
              <Icon name="chevron" size={20} />
            </button>
          )
        }
      />
      <LoadContent load={value} onRetry={() => void reload()}>
        {(d) => (
          <>
            {d.summary?.website_url && (
              <div style={{ marginBottom: 12 }}>
                <SiteLink adId={adId} url={d.summary.website_url} />
              </div>
            )}
            {d.summary && d.summary.ratings > 0 && <SummaryCard summary={d.summary} />}
            {d.threads.length === 0 && <p className="muted" style={{ padding: '24px 0' }}>{t('comments_empty')}</p>}
            <div>
              {d.threads.map((th) => (
                <div key={th.comment.id} style={{ borderBottom: '1px solid var(--outline-variant)' }}>
                  <CommentItem
                    c={th.comment}
                    onLike={() => void toggleLike(th.comment)}
                    onReply={() => reply(th.comment)}
                    onReport={() => setReportTarget(th.comment)}
                    onBlock={() => setBlockTarget(th.comment)}
                    onDelete={() => setDeleteTarget(th.comment)}
                  />
                  {th.replies.length > 0 && (
                    <div className="replies">
                      {th.replies.map((r) => (
                        <CommentItem
                          key={r.id}
                          c={r}
                          small
                          onLike={() => void toggleLike(r)}
                          onReply={() => reply(th.comment)}
                          onReport={() => setReportTarget(r)}
                          onBlock={() => setBlockTarget(r)}
                          onDelete={() => setDeleteTarget(r)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </LoadContent>

      <div className="composer">
        {replyTo && (
          <div className="replying">
            <span>{t('comments_replying_to', replyTo.display_name)}</span>
            <button type="button" className="icon-btn" onClick={() => setReplyTo(null)} aria-label={t('action_cancel')}>
              <Icon name="close" size={20} />
            </button>
          </div>
        )}
        <form onSubmit={post}>
          <textarea
            ref={input}
            rows={1}
            maxLength={api.MAX_TEXT}
            placeholder={t('comments_write')}
            aria-label={t('comments_write')}
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, api.MAX_TEXT))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                e.currentTarget.form?.requestSubmit()
              }
            }}
          />
          <button type="submit" className="icon-btn" disabled={!text.trim() || posting} aria-label={t('comments_send')} title={t('comments_send')}>
            <Icon name="send" />
          </button>
        </form>
      </div>

      <ReportDialog
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onReport={(c, reason) => {
          setReportTarget(null)
          void run(() => api.reportComment(c.id, reason), () => toast(t('comments_reported')))
        }}
      />
      <ConfirmDialog
        open={blockTarget !== null}
        title={t('comments_block_title', blockTarget?.display_name ?? '')}
        text={t('comments_block_text')}
        confirm={t('comments_block')}
        danger
        onClose={() => setBlockTarget(null)}
        onConfirm={() => {
          const c = blockTarget!
          setBlockTarget(null)
          void run(
            () => api.setUserBlocked(c.user_id, true),
            () => {
              toast(t('comments_blocked'))
              void reload(true).catch(() => undefined)
            },
          )
        }}
      />
      <ConfirmDialog
        open={deleteTarget !== null}
        title={t('comments_delete_title')}
        text={t('comments_delete_text')}
        confirm={t('action_delete')}
        danger
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          const c = deleteTarget!
          setDeleteTarget(null)
          void run(() => api.deleteMyComment(c.id), () => void reload(true).catch(() => undefined))
        }}
      />
    </>
  )
}

function SummaryCard({ summary: s }: { summary: api.AdSummary }) {
  const max = Math.max(1, ...s.histogram)
  return (
    <section className="card card-pad" style={{ marginBottom: 16 }}>
      <h2 className="section-title" style={{ marginTop: 0 }}>{t('summary_title')}</h2>
      <div className="summary">
        <div>
          <div className="big">{formatNumber(s.avg_stars, 1)}</div>
          <StarsDisplay value={s.avg_stars} size={20} />
          <div className="small muted">{tp('ratings', s.ratings)}</div>
        </div>
        <div className="histogram">
          {[5, 4, 3, 2, 1].map((star) => {
            const n = s.histogram[star - 1] ?? 0
            return (
              <div key={star} className="row">
                <span>{star}</span>
                <MeterBar value={n / max} label={tp('stars', star)} />
                <span className="muted">{n}</span>
              </div>
            )
          })}
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--like)' }}>{formatPercent(s.like_ratio)}</div>
          <div className="small muted">{t('summary_like_ratio')}</div>
        </div>
      </div>
    </section>
  )
}

function CommentItem({
  c, small, onLike, onReply, onReport, onBlock, onDelete,
}: { c: api.Comment; small?: boolean; onLike: () => void; onReply: () => void; onReport: () => void; onBlock: () => void; onDelete: () => void }) {
  const [menu, setMenu] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menu) return
    const close = (e: Event) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false)
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [menu])

  const choose = (action: () => void) => () => {
    setMenu(false)
    action()
  }

  return (
    <article className="comment">
      <Avatar name={c.display_name} url={c.avatar_url} size={small ? 28 : 36} />
      <div className="grow">
        <div className="head">
          <span className="name">{c.display_name}</span>
          {c.stars !== null && <StarsDisplay value={c.stars} size={14} />}
          {c.liked !== null && (
            <span style={{ color: c.liked ? 'var(--like)' : 'var(--dislike)' }} title={c.liked ? t('rate_like') : t('rate_dislike')}>
              <Icon name={c.liked ? 'thumbUp' : 'thumbDown'} size={14} />
              <span className="visually-hidden">{c.liked ? t('rate_like') : t('rate_dislike')}</span>
            </span>
          )}
          <span className="when">{formatDateTime(c.created_at)}</span>
        </div>
        <p className="body">{c.body}</p>
        <div className="actions">
          <button type="button" className={`btn text${c.liked_by_me ? ' liked' : ''}`} aria-pressed={c.liked_by_me} onClick={onLike} aria-label={`${t('comments_like')} (${c.like_count})`}>
            <Icon name={c.liked_by_me ? 'heart' : 'heartOutline'} size={16} />
            {c.like_count}
          </button>
          <button type="button" className="btn text" onClick={onReply}>
            <Icon name="reply" size={16} />
            {t('comments_reply')}
          </button>
          <div className="menu" ref={menuRef}>
            <button type="button" className="icon-btn" aria-label={t('action_more')} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
              <Icon name="more" size={18} />
            </button>
            {menu && (
              <div className="menu-popup" role="menu">
                {c.is_mine ? (
                  <button type="button" role="menuitem" onClick={choose(onDelete)}>
                    <Icon name="delete" size={20} />
                    {t('action_delete')}
                  </button>
                ) : (
                  <>
                    <button type="button" role="menuitem" onClick={choose(onReport)}>
                      <Icon name="flag" size={20} />
                      {t('comments_report')}
                    </button>
                    <button type="button" role="menuitem" onClick={choose(onBlock)}>
                      <Icon name="block" size={20} />
                      {t('comments_block')}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}

function ReportDialog({ target, onClose, onReport }: { target: api.Comment | null; onClose: () => void; onReport: (c: api.Comment, reason: string) => void }) {
  const [reason, setReason] = useState<string>(api.REPORT_REASONS[0])
  return (
    <Dialog
      open={target !== null}
      onClose={onClose}
      title={t('comments_report_title')}
      actions={
        <>
          <button type="button" className="btn text" onClick={onClose}>
            {t('action_cancel')}
          </button>
          <button type="button" className="btn filled" onClick={() => target && onReport(target, reason)}>
            {t('comments_report')}
          </button>
        </>
      }
    >
      <div className="radio-list" role="radiogroup">
        {api.REPORT_REASONS.map((r) => (
          <label key={r}>
            <input type="radio" name="report-reason" checked={reason === r} onChange={() => setReason(r)} />
            {labels.reportReason(r)}
          </label>
        ))}
      </div>
    </Dialog>
  )
}
