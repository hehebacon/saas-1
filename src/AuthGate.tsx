import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, Bot, Boxes, Check, Code2, Cuboid, Cpu, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, ShieldCheck, UserRound, Wrench } from 'lucide-react'
import App from './App'
import ProjectWorkspace, { ProjectTemplateRoute } from './ProjectWorkspace'

type User = { id: string; email: string; name: string }
type AuthMode = 'login' | 'signup'
type Screen = 'landing' | 'auth'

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

function Brand() {
  return <div className="landing-brand"><div className="brand-mark"><Bot size={23}/></div><div><b>robotics<span>hub</span></b><small>BUILD · TEST · SHARE</small></div></div>
}

function Landing({ user, onEnter, onSignup, onLogout }: { user: User | null; onEnter: () => void; onSignup: () => void; onLogout: () => void }) {
  return <main className="landing-page">
    <div className="landing-noise"/>
    <header className="landing-nav">
      <Brand/>
      <nav><a href="#platform">Nền tảng</a><a href="#workflow">Quy trình</a><a href="#about">Giới thiệu</a></nav>
      <div className="landing-nav-actions">{user ? <><span className="landing-login">Xin chào, <b>{user.name || user.email}</b></span><button className="landing-nav-cta" onClick={onEnter}>Tài khoản / Dashboard <ArrowRight size={15}/></button><button className="landing-login" onClick={onLogout}>Đăng xuất</button></> : <><button className="landing-login" onClick={onEnter}>Đăng nhập</button><button className="landing-nav-cta" onClick={onSignup}>Đăng ký <ArrowRight size={15}/></button></>}</div>
    </header>

    <section className="landing-hero">
      <div className="landing-hero-copy">
        <div className="landing-kicker"><span className="live-dot"/> WE ARE ROBOTICS HUB</div>
        <h1>We are<br/><span>Robotics Hub.</span></h1>
        <p className="landing-lead">Chúng tôi xây dựng một nền tảng dành cho những người yêu robotics — nơi ý tưởng, thiết kế, linh kiện và firmware có thể kết nối trong cùng một hành trình tạo ra robot.</p>
        <div className="landing-hero-actions"><button className="landing-primary" onClick={onEnter}>{user ? "Mở Dashboard" : "Vào Dashboard"} <ArrowRight size={17}/></button>{!user && <button className="landing-secondary" onClick={onSignup}>Đăng ký tài khoản</button>}</div>
        <div className="landing-proof"><span><Check size={14}/> Workspace tập trung</span><span><Check size={14}/> Công cụ cho maker</span><span><Check size={14}/> Đang phát triển</span></div>
      </div>
      <div className="landing-visual" aria-label="Minh họa không gian thiết kế robot">
        <div className="visual-glow"/>
        <div className="visual-grid"/>
        <div className="visual-ring ring-a"/><div className="visual-ring ring-b"/>
        <div className="visual-core"><div className="core-top"><span/><span/></div><div className="core-body"><i/><i/><i/></div><div className="core-base"/></div>
        <div className="visual-label label-mcu"><Cpu size={15}/> CONTROL / MCU</div>
        <div className="visual-label label-cad"><Cuboid size={15}/> 3D DESIGN</div>
        <div className="visual-label label-code"><Code2 size={15}/> FIRMWARE</div>
        <div className="visual-coordinates">X <b>Y</b> Z <span>· 3D PREVIEW</span></div>
      </div>
    </section>

    <section className="landing-platform" id="platform">
      <div className="landing-section-head"><div><div className="landing-kicker">WHAT WE ARE BUILDING</div><h2>Một hệ sinh thái cho robotics.</h2></div><p>Từ việc tổ chức dự án đến chuẩn bị thiết kế và firmware, Robotics Hub hướng tới việc giúp quá trình xây dựng robot trở nên liền mạch hơn.</p></div>
      <div className="landing-feature-grid">
        <article className="landing-feature feature-large"><div className="feature-icon"><Cuboid size={21}/></div><span className="feature-index">01 / DESIGN</span><h3>Thiết kế & tổ chức dự án</h3><p>Quản lý dự án robot và chuẩn bị bố cục thiết kế trong cùng một không gian làm việc.</p><div className="feature-visual feature-cad"><div className="mini-cube"><span/><i/><b/></div><div className="mini-axis">X — Y — Z</div></div></article>
        <article className="landing-feature"><div className="feature-icon blue"><Boxes size={21}/></div><span className="feature-index">02 / COMPONENTS</span><h3>Thư viện linh kiện</h3><p>Tập hợp linh kiện, thông số và cấu hình BOM để tiện đối chiếu.</p><div className="feature-visual component-visual"><div/><div/><div/><div/></div></article>
        <article className="landing-feature"><div className="feature-icon purple"><Code2 size={21}/></div><span className="feature-index">03 / FIRMWARE</span><h3>Code Studio</h3><p>Chỉnh sửa và lưu firmware mẫu ngay trong trình duyệt.</p><div className="feature-visual code-visual"><span>void setup() {'{'}</span><i>  pinMode(2, OUTPUT);</i><span>{'}'}</span><span>void loop() {'{'}</span><b>  // build something</b><span>{'}'}</span></div></article>
        <article className="landing-feature"><div className="feature-icon orange"><ShieldCheck size={21}/></div><span className="feature-index">04 / VALIDATION</span><h3>Kiểm tra cấu hình</h3><p>Rà soát sơ bộ linh kiện đã chọn và các thông tin còn thiếu.</p><div className="feature-visual check-visual"><span><Check size={13}/> Bộ điều khiển</span><span><Check size={13}/> Driver động cơ</span><span><Wrench size={13}/> Nguồn điện cần kiểm tra</span></div></article>
      </div>
    </section>

    <section className="landing-workflow" id="workflow">
      <div className="workflow-copy"><div className="landing-kicker">OUR VISION</div><h2>Giúp nhiều ý tưởng robot tiến xa hơn.</h2><p>Chúng tôi hướng tới một nơi mà maker, kỹ sư và người học có thể lên ý tưởng, phát triển và chia sẻ các dự án robotics — từng bước một.</p><button className="landing-text-link" onClick={onEnter}>Khám phá workspace <ArrowRight size={15}/></button></div>
      <div className="workflow-steps"><div><span>01</span><section><b>Tạo workspace</b><small>Bắt đầu một dự án và lưu các ý tưởng.</small></section></div><div><span>02</span><section><b>Chọn linh kiện</b><small>Tổ chức cấu hình và xem thông số mẫu.</small></section></div><div><span>03</span><section><b>Phát triển firmware</b><small>Chỉnh sửa code và tiếp tục thử nghiệm.</small></section></div><div><span>04</span><section><b>Mở rộng dự án</b><small>Chuẩn bị cho CAD, mô phỏng và chia sẻ.</small></section></div></div>
    </section>

    <section className="landing-bottom" id="about"><div className="bottom-orb"><Bot size={28}/></div><div><div className="landing-kicker">BUILD · TEST · SHARE</div><h2>Robotics starts with an idea.</h2><p>{user ? `Đang đăng nhập với tài khoản ${user.email}.` : "Khám phá workspace và bắt đầu dự án robotics của bạn."}</p></div><button className="landing-primary" onClick={onEnter}>{user ? "Mở Dashboard" : "Đăng nhập"} <ArrowRight size={17}/></button></section>
    <footer className="landing-footer"><Brand/><span>© 2026 Robotics Hub · BUILD · TEST · SHARE</span><button onClick={onEnter}>{user ? "Mở Dashboard" : "Đăng nhập"} <ArrowRight size={13}/></button></footer>
  </main>
}

export default function AuthGate() {
  const [user, setUser] = useState<User | null>(null)
  const [checking, setChecking] = useState(true)
  const [screen, setScreen] = useState<Screen>('landing')
  const [route, setRoute] = useState(() => window.location.pathname)
  function navigate(path: string) {
    if (window.location.pathname !== path) window.history.pushState({}, '', path)
    setRoute(path)
  }
  useEffect(() => {
    const onPopState = () => setRoute(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])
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

  function openAuth(nextMode: AuthMode) {
    setMode(nextMode)
    setError('')
    setScreen('auth')
    navigate('/dashboard/')
  }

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
      navigate('/dashboard/')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể kết nối máy chủ.')
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    try { await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }) } finally { setUser(null); setMode('login'); setScreen('landing'); navigate('/') }
  }

  if (checking) return <div className="auth-loading"><LoaderCircle className="spin" size={25}/> Đang tải Robotics Hub…</div>
  const onDashboardRoute = route === '/dashboard' || route.startsWith('/dashboard/')
  const projectEditorRoute = route.match(/^\/(program|advanced)\/project\/([^/]+)\/?$/)
  const projectRoute = route.match(/^\/dashboard\/project\/([^/]+)\/?$/)
  const templateRoute = route.match(/^\/template\/([^/]+)\/?$/)
  if (templateRoute) return <ProjectTemplateRoute projectId={decodeURIComponent(templateRoute[1])}/>
  if (user && projectEditorRoute) return <ProjectWorkspace projectId={decodeURIComponent(projectEditorRoute[2])} editorMode={projectEditorRoute[1] as 'program' | 'advanced'}/>
  if (user && projectRoute) return <ProjectWorkspace projectId={decodeURIComponent(projectRoute[1])}/>
  if (user && onDashboardRoute) return <App user={user} onLogout={logout}/>
  if (!onDashboardRoute && screen === 'landing') return <Landing user={user} onEnter={() => user ? navigate('/dashboard/') : openAuth('login')} onSignup={() => openAuth('signup')} onLogout={logout}/>

  return <main className="auth-screen">
    <div className="auth-glow auth-glow-one"/><div className="auth-glow auth-glow-two"/>
    <section className="auth-card">
      <button className="auth-back" type="button" onClick={() => {setScreen('landing');setError('');navigate('/')}}>← Trang giới thiệu</button>
      <div className="auth-brand"><div className="brand-mark"><Bot size={23}/></div><div><b>robotics<span>hub</span></b><small>BUILD · TEST · SHARE</small></div></div>
      <div className="auth-heading"><div className="eyebrow">YOUR ROBOTICS WORKSPACE</div><h1>{mode === 'login' ? 'Chào mừng trở lại.' : 'Bắt đầu chế tạo.'}</h1><p>{mode === 'login' ? 'Đăng nhập để mở Dashboard và tiếp tục dự án robot.' : 'Tạo tài khoản để bắt đầu workspace của bạn.'}</p></div>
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
