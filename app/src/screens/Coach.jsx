import { useEffect, useRef, useState } from 'react'
import Mascot from '../components/Mascot.jsx'
import RichText from '../components/RichText.jsx'
import { coach } from '../lib/content.js'
import { askCoach } from '../lib/coach.js'
import { prepareImage } from '../lib/coachImage.js'
import { createLimiter } from '../lib/coachSafety.js'

function makeLimiter() {
  try { return createLimiter({ storage: window.localStorage }) } catch { return null }
}

export default function Coach({ context, onClose }) {
  const [msgs, setMsgs] = useState([]) // { role, content, crisis?, local? }
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [live, setLive] = useState('') // partial assistant text while streaming
  const [img, setImg] = useState(null) // data URL, memory only
  const [imgErr, setImgErr] = useState(false)
  const fileRef = useRef(null)
  const limiter = useRef(null)
  if (limiter.current === null) limiter.current = makeLimiter() ?? false
  const [left, setLeft] = useState(() => (limiter.current ? limiter.current.remaining() : 20))
  const bodyRef = useRef(null)
  const started = useRef(false)
  const alive = useRef(true)

  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])

  useEffect(() => {
    const el = bodyRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [msgs, busy, live])

  const onLive = (t) => { if (alive.current) setLive(t) }
  const push = (m) => setMsgs((a) => [...a, m])

  useEffect(() => {
    if (started.current) return
    started.current = true
    setBusy(true)
    askCoach({ messages: [{ role: 'user', content: coach.openingPrompt }], context, onDelta: onLive }).then((r) => {
      if (!alive.current) return
      setLive('')
      if (r.reply) setMsgs([{ role: 'assistant', content: r.reply }])
      else if (r.offline) setMsgs([{ role: 'assistant', content: coach.offline, local: true }])
      else setMsgs(coach.fallback.opening(context).map((content) => ({ role: 'assistant', content, local: true })))
      setBusy(false)
    })
  }, [context])

  async function pick(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setImgErr(false)
    const url = await prepareImage(f)
    if (!alive.current) return
    if (url) setImg(url)
    else { setImg(null); setImgErr(true) }
  }

  async function send(raw) {
    const typed = raw.trim().slice(0, 500)
    const image = img
    const content = typed || (image ? coach.imageOnlyText : '')
    if (!content || busy || left <= 0) return
    setText('')
    setImg(null)
    setImgErr(false)
    const next = [...msgs, { role: 'user', content, image }]
    setMsgs(next)
    if (limiter.current) { limiter.current.consume(); setLeft(limiter.current.remaining()) }
    else setLeft((n) => n - 1)
    setBusy(true)
    const history = next.filter((m) => !m.local && !m.crisis).map(({ role, content: c }) => ({ role, content: c }))
    const r = await askCoach({ messages: history, context, image, onDelta: onLive })
    if (!alive.current) return
    setLive('')
    if (r.crisis) push({ role: 'assistant', crisis: true, local: true })
    else if (r.reply) push({ role: 'assistant', content: r.reply })
    else push({ role: 'assistant', content: r.offline ? coach.offline : r.rateLimited ? coach.rateLimited : (coach.fallback.replies[content] ?? coach.fallback.generic), local: true })
    setBusy(false)
  }

  const out = left <= 0
  return (
    <div className="screen">
      <div className="topbar coach__head">
        <button type="button" className="topbar__close" aria-label={coach.close} onClick={onClose}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <div className="coach__av"><Mascot mood="talk" size={40} /></div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <b className="coach__name">{coach.name}</b>
          <span className="small coach__sub">{coach.subtitle}</span>
        </div>
      </div>
      <div className="screen__body" ref={bodyRef} style={{ padding: '8px 20px 16px' }}>
        <div className="chat" aria-live="polite">
          {msgs.map((m, i) => (
            <div key={i} className={`bub ${m.role === 'user' ? 'bub--u' : 'bub--m'}`} data-crisis={m.crisis ? 'true' : undefined}>
              {m.crisis ? (
                <>
                  {coach.crisis.map((p) => <p key={p}>{p}</p>)}
                  <a className="coach__call" href={coach.hotline.href}>{coach.hotline.label}</a>
                </>
              ) : m.role === 'assistant' ? <RichText text={m.content} /> : (
                <>
                  {m.image && <img className="bub__img" src={m.image} alt={coach.imageSentAlt} />}
                  {!(m.image && m.content === coach.imageOnlyText) && m.content}
                </>
              )}
            </div>
          ))}
          {live && <div className="bub bub--m"><RichText text={live} /></div>}
          {busy && !live && <div className="bub bub--m typing" role="status" aria-label={coach.typing}><i /><i /><i /></div>}
        </div>
      </div>
      <div className="screen__foot screen__foot--line" style={{ gap: 12, paddingTop: 12 }}>
        <div className="coach__inner">
          {!out && (
            <div className="chips">
              {coach.chips.map((c) => (
                <button key={c} type="button" className="chip" disabled={busy} onClick={() => send(c)}>{c}</button>
              ))}
            </div>
          )}
          {out ? (
            <p className="callout" role="status">{coach.limitReached}</p>
          ) : (
            <>
              {img && (
                <div className="imgprev">
                  <img src={img} alt={coach.imagePreviewAlt} />
                  <button type="button" className="imgprev__x" aria-label={coach.removeImage} onClick={() => setImg(null)}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                  </button>
                </div>
              )}
              <form className="inp" onSubmit={(e) => { e.preventDefault(); send(text) }}>
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={pick} />
                <button type="button" className="attach" aria-label={coach.attach} disabled={busy} onClick={() => fileRef.current?.click()}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="M21 16l-5-5-8 8" /></svg>
                </button>
                <input className="field" value={text} maxLength={500} placeholder={coach.placeholder} aria-label={coach.placeholder} onChange={(e) => setText(e.target.value)} />
                <button type="submit" className="send" aria-label={coach.send} disabled={busy || (!text.trim() && !img)}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2.5 20.5L22 12 2.5 3.5v6.3L14 12 2.5 14.2z" /></svg>
                </button>
              </form>
              {img && <p className="small" style={{ marginTop: 8 }}>{coach.imageNote}</p>}
              {imgErr && <p className="small" role="status" style={{ marginTop: 8, color: 'var(--danger-dark)' }}>{coach.imageError}</p>}
              {left <= 5 && <p className="small" role="status" style={{ marginTop: 8 }}>{coach.remaining(left)}</p>}
            </>
          )}
          <p className="small" style={{ marginTop: 8 }}>{coach.note}</p>
        </div>
      </div>
    </div>
  )
}
