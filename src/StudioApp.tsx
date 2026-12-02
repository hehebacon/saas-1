import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, Bot, LoaderCircle, LockKeyhole, Mail } from 'lucide-react'
import ProjectWorkspace from './ProjectWorkspace'

type StudioMode = 'program' | 'advanced'
type User = { id: string; email: string; name: string }

export default function StudioApp({ mode }: { mode: StudioMode }) {
  const [user, setUser] = useState<User | null>(null)
  const [checking, setChecking] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const projectPath = window.location.pathname.split('/').filter(Boolean)
  const projectId = projectPath[0] === 'project' ? decodeURIComponent(projectPath[1] || '') : ''

  useEffect(() => {
    let active = true
    fetch('/api/auth/me', { credentials: 'include' })
      .then(async response => response.ok ? response.json() : null)
      .then(data => { if (active && data?.user) setUser(data.user as User) })
      .catch(() => undefined)
      .finally(() => { if (active) setChecking(false) })
    return () => { active = false }
  }, [])

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const data = await response.json() as { user?: User; error?: string }
      if (!response.ok || !data.user) throw new Error(data.error || 'Không thể đăng nhập.')
      setUser(data.user)
      setPassword('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể kết nối máy chủ.')
    } finally {
      setBusy(false)
    }
  }

  const title = mode === 'program' ? 'Robotics Hub Program' : 'Robotics Hub Advanced'
  const description = mode === 'program'
    ? 'Thiết kế robot bằng thao tác kéo thả trực quan.'
    : 'Không gian chỉnh sửa CAD và firmware dành cho workflow nâng cao.'

  if (checking) return <main className="studio-auth-screen"><LoaderCircle className="spin" size={24}/> Đang kiểm tra phiên đăng nhập…</main>
  if (!projectId) return <main className="studio-auth-screen"><section className="studio-auth-card"><Bot size={30}/><h1>Thiếu mã dự án</h1><p>Mở ứng dụng từ menu dự án trong Robotics Hub.</p><a href="https://robotichub.pages.dev/dashboard/projects">Quay lại dự án <ArrowRight size={15}/></a></section></main>
  if (!user) return <main className="studio-auth-screen">
    <section className="studio-auth-card">
      <div className="studio-auth-brand"><Bot size={22}/><b>robotics<span>hub</span></b></div>
      <div className="studio-auth-eyebrow">{mode === 'program' ? 'VISUAL ROBOT BUILDER' : 'ADVANCED ENGINEERING STUDIO'}</div>
      <h1>{title}</h1><p>{description}</p>
      <form onSubmit={login}>
        <label>Email<span><Mail size={16}/><input type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required placeholder="you@example.com"/></span></label>
        <label>Mật khẩu<span><LockKeyhole size={16}/><input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required placeholder="Mật khẩu Robotics Hub"/></span></label>
        {error && <div className="studio-auth-error" role="alert">{error}</div>}
        <button type="submit" disabled={busy}>{busy ? <LoaderCircle className="spin" size={16}/> : null} Đăng nhập vào ứng dụng <ArrowRight size={16}/></button>
      </form>
      <small>Đăng nhập bằng tài khoản Robotics Hub hiện có. <a href="https://robotichub.pages.dev/">Tạo tài khoản</a></small>
    </section>
  </main>
  return <div className={`studio-app studio-${mode}`}><ProjectWorkspace projectId={projectId} editorMode={mode}/></div>
}
