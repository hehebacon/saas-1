import { useEffect, useState, type FormEvent } from 'react'
import { Bot, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, UserRound } from 'lucide-react'
import App from './App'

type User = { id: string; email: string; name: string }
type AuthMode = 'login' | 'signup'

async function readApiResponse(response: Response): Promise<{ user?: User; error?: string; diagnostic?: string }> {
  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.includes('application/json')) {
    const hint = response.status === 404
      ? 'API đăng nhập chưa được triển khai (404). Kiểm tra thư mục functions/api/auth trên Cloudflare Pages.'
      : `Máy chủ trả về HTML thay vì JSON (HTTP ${response.status}). Kiểm tra Pages Functions và URL triển khai.`
    throw new Error(hint)
  }
  return await response.json() as { user?: User; error?: string; diagnostic?: string }
}

export default function AuthGate() {
  const [user, setUser] = useState<User | null>(null)
  const [checking, setChecking] = useState(true)
  const [mode, setMode] = useState<AuthMode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    fetch('/api/auth/me', { credentials: 'include' })
      .then(async response => response.ok ? response.json() : null)
      .then(data => { if (active && data?.user) setUser(data.user as User) })
      .catch(() => undefined)
      .finally(() => { if (active) setChecking(false) })
    return () => { active = false }
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const response = await fetch(`/api/auth/${mode === 'signup' ? 'signup' : 'login'}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ name, email, password }),
      })
      const data = await readApiResponse(response)
      if (response.status === 409 && mode === 'signup') {
        setMode('login')
        setPassword('')
        setError('Email này đã được đăng ký. Đã chuyển sang đăng nhập; hãy nhập mật khẩu của tài khoản.')
        return
      }
      if (!response.ok || !data.user) {
        const detail = data.diagnostic ? ` Chi tiết kỹ thuật: ${data.diagnostic}` : ''
        throw new Error((data.error || 'Không thể xác thực tài khoản.') + detail)
      }
      setUser(data.user)
      setPassword('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể kết nối máy chủ.')
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    try { await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }) } finally { setUser(null); setMode('login') }
  }

  if (checking) return <div className="auth-loading"><LoaderCircle className="spin" size={25}/> Đang kiểm tra phiên đăng nhập…</div>
  if (user) return <App user={user} onLogout={logout}/>

  return <main className="auth-screen">
    <div className="auth-glow auth-glow-one"/><div className="auth-glow auth-glow-two"/>
    <section className="auth-card">
      <div className="auth-brand"><div className="brand-mark"><Bot size={23}/></div><div><b>robotics<span>hub</span></b><small>BUILD · TEST · SHARE</small></div></div>
      <div className="auth-heading"><div className="eyebrow">YOUR ROBOTICS WORKSPACE</div><h1>{mode === 'login' ? 'Chào mừng trở lại.' : 'Bắt đầu chế tạo.'}</h1><p>{mode === 'login' ? 'Đăng nhập để tiếp tục dự án robot của bạn.' : 'Tạo tài khoản để lưu workspace của bạn.'}</p></div>
      <div className="auth-tabs"><button className={mode === 'login' ? 'selected' : ''} onClick={() => {setMode('login');setError('')}}>Đăng nhập</button><button className={mode === 'signup' ? 'selected' : ''} onClick={() => {setMode('signup');setError('')}}>Tạo tài khoản</button></div>
      <form className="auth-form" onSubmit={submit}>
        {mode === 'signup' && <label>Tên hiển thị<span className="auth-input"><UserRound size={16}/><input autoComplete="name" value={name} onChange={e=>setName(e.target.value)} placeholder="Tên của bạn" minLength={2} maxLength={50} required/></span></label>}
        <label>Email<span className="auth-input"><Mail size={16}/><input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" maxLength={254} required/></span></label>
        <label>Mật khẩu<span className="auth-input"><LockKeyhole size={16}/><input type={showPassword ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode === 'signup' ? 'Ít nhất 10 ký tự' : 'Nhập mật khẩu'} minLength={mode === 'signup' ? 10 : undefined} maxLength={128} required/><button type="button" className="password-toggle" aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={()=>setShowPassword(v=>!v)}>{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button></span></label>
        {error && <div className="auth-error" role="alert">{error}</div>}
        <button className="auth-submit" disabled={busy}>{busy?<LoaderCircle className="spin" size={17}/>:null}{mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}</button>
      </form>
      <p className="auth-footnote"><LockKeyhole size={13}/> Mật khẩu được băm ở máy chủ; phiên đăng nhập dùng cookie HttpOnly.</p>
    </section>
    <p className="auth-caption">DESIGN · ENGINEER · BUILD SOMETHING REAL</p>
  </main>
}
