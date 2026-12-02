import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Activity, ArrowDownToLine, ArrowRight, Blocks, Bot, Check, ChevronDown, CircleHelp, Code2, Cpu, CreditCard, Cuboid, FileCode2, FolderKanban, GitFork, Grid2X2, Layers3, LifeBuoy, Menu, MoreHorizontal, Plus, Search, Settings2, ShieldCheck, ShoppingBag, SlidersHorizontal, Sparkles, Wallet, X, Zap } from 'lucide-react'
import { ADVANCED_APP_URL, PROGRAM_APP_URL } from './studioUrls'

type Part = { id: string; name: string; type: string; maker: string; price: number; voltage: string; interface: string; stock: string }
const parts: Part[] = [
  { id: 'm1', name: 'NEMA 17 Stepper Motor', type: 'Động cơ', maker: 'StepperOnline', price: 185000, voltage: '12–24V', interface: 'STEP/DIR', stock: 'Còn hàng' },
  { id: 'c1', name: 'Arduino Uno R3', type: 'Vi điều khiển', maker: 'Arduino', price: 245000, voltage: '5V', interface: 'USB / I²C / SPI', stock: 'Còn hàng' },
  { id: 'd1', name: 'A4988 Driver Module', type: 'Driver', maker: 'Pololu', price: 79000, voltage: '8–35V', interface: 'STEP/DIR', stock: 'Còn hàng' },
  { id: 's1', name: 'HC-SR04 Ultrasonic', type: 'Cảm biến', maker: 'Generic', price: 35000, voltage: '5V', interface: 'GPIO / Trigger-Echo', stock: 'Còn hàng' },
  { id: 'p1', name: 'LiPo Battery 3S 2200mAh', type: 'Nguồn', maker: 'Tattu', price: 390000, voltage: '11.1V', interface: 'XT60', stock: 'Ít hàng' },
  { id: 'm2', name: 'MG996R Servo', type: 'Động cơ', maker: 'TowerPro', price: 115000, voltage: '4.8–7.2V', interface: 'PWM', stock: 'Còn hàng' },
]
const money = (n: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(n)
const nav = [
  { group: 'WORKSPACE', items: [{ id: 'overview', label: 'Tổng quan', icon: Grid2X2 }, { id: 'projects', label: 'Dự án của tôi', icon: FolderKanban }, { id: 'cad', label: 'CAD Studio', icon: Cuboid }, { id: 'simulation', label: 'Mô phỏng', icon: Activity }] },
  { group: 'ECOSYSTEM', items: [{ id: 'components', label: 'Thư viện linh kiện', icon: Blocks }, { id: 'market', label: 'Marketplace', icon: ShoppingBag }, { id: 'funding', label: 'Gọi vốn & đấu giá', icon: Wallet }] },
]
const initialCode = `// Robotics Hub · Sample firmware
// Demo only — verify pinout and voltage before wiring.

#include <AccelStepper.h>

const int STEP_PIN = 2;
const int DIR_PIN = 3;
const int ENABLE_PIN = 8;

AccelStepper motor(AccelStepper::DRIVER, STEP_PIN, DIR_PIN);

void setup() {
  pinMode(ENABLE_PIN, OUTPUT);
  digitalWrite(ENABLE_PIN, LOW);
  motor.setMaxSpeed(800);
  motor.setAcceleration(300);
}

void loop() {
  motor.moveTo(1600);
  motor.runToPosition();
  motor.moveTo(0);
  motor.runToPosition();
}`

function App({ user, onLogout }: { user: { name: string; email: string }; onLogout: () => void }) {
  const pageFromPath = () => {
    const slug = window.location.pathname.replace(/^\/dashboard\/?/, '').split('/')[0]
    return slug === 'code' ? 'cad' : slug || 'overview'
  }
  const [page, setPageState] = useState(pageFromPath)
  function navigatePage(nextPage: string) {
    setPageState(nextPage)
    const path = nextPage === 'overview' ? '/dashboard/' : `/dashboard/${nextPage}`
    if (window.location.pathname !== path) window.history.pushState({}, '', path)
  }
  useEffect(() => {
    const onPopState = () => setPageState(pageFromPath())
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('Tất cả')
  const [selected, setSelected] = useState<string[]>(['m1', 'd1', 'c1'])
  const [code, setCode] = useState(() => localStorage.getItem('rh-code') || initialCode)
  const [saved, setSaved] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [projectName, setProjectName] = useState('')
  const [projectDescription, setProjectDescription] = useState('')
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null)
  const [projects, setProjects] = useState<Array<{ id: string; name: string; description: string }>>([])
  const [projectsLoading, setProjectsLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const [mobileNav, setMobileNav] = useState(false)
  const [openProjectMenuId, setOpenProjectMenuId] = useState<string | null>(null)
  const projectMenuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    function closeMenu(event: PointerEvent) {
      if (projectMenuRef.current && !projectMenuRef.current.contains(event.target as Node)) setOpenProjectMenuId(null)
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpenProjectMenuId(null)
    }
    document.addEventListener('pointerdown', closeMenu)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeMenu)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [])

  useEffect(() => {
    let active = true
    fetch('/api/projects', { credentials: 'same-origin' })
      .then(async response => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Không thể tải dự án.')
        return data as { projects: Array<{ id: string; name: string; description: string }> }
      })
      .then(data => { if (active) setProjects(data.projects) })
      .catch(error => { if (active) notify(error instanceof Error ? error.message : 'Không thể tải dự án từ máy chủ.') })
      .finally(() => { if (active) setProjectsLoading(false) })
    return () => { active = false }
  }, [])

  const filteredParts = useMemo(() => parts.filter(p => (filter === 'Tất cả' || p.type === filter) && (p.name + p.maker + p.type).toLowerCase().includes(search.toLowerCase())), [filter, search])
  const chosenParts = parts.filter(p => selected.includes(p.id))
  const total = chosenParts.reduce((sum, p) => sum + p.price, 0)
  const hasController = selected.includes('c1')
  const hasDriver = selected.includes('d1')
  const hasMotor = selected.includes('m1')
  const checks = [
    { title: 'Có bộ điều khiển', ok: hasController, detail: hasController ? 'Arduino Uno đã được thêm vào cấu hình.' : 'Chưa chọn vi điều khiển.' },
    { title: 'Có driver cho động cơ', ok: hasDriver || !hasMotor, detail: hasDriver ? 'A4988 có giao tiếp STEP/DIR phù hợp với motor demo.' : hasMotor ? 'Chưa có driver được khai báo cho motor.' : 'Không có động cơ stepper trong cấu hình.' },
    { title: 'Điện áp nguồn', ok: selected.includes('p1'), detail: selected.includes('p1') ? 'Đã có pin 3S 11.1V; cần kiểm tra dải điện áp từng module.' : 'Chưa khai báo nguồn điện — chưa thể xác nhận tương thích điện.' },
  ]

  function notify(message: string) { setNotice(message); window.setTimeout(() => setNotice(''), 2600) }
  function saveCode() { localStorage.setItem('rh-code', code); setSaved(true); notify('Đã lưu code trên trình duyệt này.') }

  function openCreateProject() {
    setEditingProjectId(null)
    setProjectName('')
    setProjectDescription('')
    setShowNew(true)
  }

  function openEditProject(project: { id: string; name: string; description: string }) {
    setEditingProjectId(project.id)
    setProjectName(project.name)
    setProjectDescription(project.description || '')
    setShowNew(true)
  }

  async function addProject() {
    const name = projectName.trim()
    const description = projectDescription.trim()
    if (!name) return
    try {
      const editing = Boolean(editingProjectId)
      const response = await fetch('/api/projects', {
        method: editing ? 'PATCH' : 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: editingProjectId, name, description }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || (editing ? 'Không thể cập nhật dự án.' : 'Không thể tạo dự án.'))
      if (editing) {
        setProjects(old => old.map(project => project.id === data.project.id ? data.project : project))
      } else {
        setProjects(old => [data.project, ...old])
      }
      setProjectName('')
      setProjectDescription('')
      setEditingProjectId(null)
      setShowNew(false)
      notify(editing ? 'Đã cập nhật dự án.' : 'Đã tạo và lưu dự án vào tài khoản.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Không thể lưu dự án. Kiểm tra kết nối.')
    }
  }

  async function deleteProject(project: { id: string; name: string }) {
    if (!window.confirm(`Xóa dự án “${project.name}”? Thao tác này không thể hoàn tác.`)) return
    try {
      const response = await fetch('/api/projects', {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: project.id }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Không thể xóa dự án.')
      setProjects(old => old.filter(item => item.id !== project.id))
      notify('Đã xóa dự án.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Không thể xóa dự án. Kiểm tra kết nối.')
    }
  }
  function togglePart(id: string) { setSelected(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id]) }

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'mobile-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><Bot size={22}/></div><div><b>robotics<span>hub</span></b><small>BUILD · TEST · SHARE</small></div><button className="mobile-close icon-btn" onClick={() => setMobileNav(false)}><X size={18}/></button></div>
      <button className="workspace-switch"><div className="workspace-avatar">H</div><span><b>Maker workspace</b><small>Free plan</small></span><ChevronDown size={15}/></button>
      {nav.map(section => <div className="nav-section" key={section.group}><div className="nav-label">{section.group}</div>{section.items.map(item => <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => {navigatePage(item.id);setMobileNav(false)}}><item.icon size={17}/><span>{item.label}</span>{item.id === 'funding' && <span className="soon">BETA</span>}</button>)}</div>)}
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><LifeBuoy size={17}/></div><b>Cần trợ giúp?</b><p>Khám phá hướng dẫn để bắt đầu dự án đầu tiên.</p><button onClick={() => notify('Tài liệu hướng dẫn sẽ được bổ sung trong bản tiếp theo.')}>Mở tài liệu <ArrowRight size={13}/></button></div><button className="nav-item" onClick={() => notify('Cài đặt workspace đang được phát triển.')}><Settings2 size={17}/> Cài đặt</button><div className="profile"><div className="profile-avatar">M</div><span><b>{user.name}</b><small>{user.email}</small></span><button className="logout-btn" onClick={onLogout} title="Đăng xuất">Đăng xuất</button></div></div>
    </aside>
    {mobileNav && <div className="scrim" onClick={() => setMobileNav(false)} />}
    <main className="main-area">
      <header className="topbar"><button className="mobile-menu icon-btn" onClick={() => setMobileNav(true)}><Menu size={19}/></button><div className="breadcrumbs">Workspace <span>/</span> <b>{nav.flatMap(s => s.items).find(i => i.id === page)?.label || 'Tổng quan'}</b></div><div className="top-actions"><div className="global-search"><Search size={15}/><input placeholder="Tìm dự án, linh kiện..." value={search} onChange={e => setSearch(e.target.value)}/><kbd>⌘ K</kbd></div><button className="icon-btn" onClick={() => notify('Không có thông báo mới.')}><CircleHelp size={18}/></button><div className="top-avatar">M</div></div></header>
      <div className="content">
        {page === 'overview' && <><div className="welcome-row"><div><div className="eyebrow"><Sparkles size={13}/> YOUR ROBOTICS WORKSPACE</div><h1>Biến ý tưởng thành <span>robot thật.</span></h1><p>Thiết kế, kiểm tra linh kiện và phát triển dự án robot trong một không gian.</p></div><button className="primary-btn" onClick={openCreateProject}><Plus size={16}/> Tạo dự án mới</button></div>
          <div className="hero-card"><div className="hero-copy"><div className="hero-tag"><span className="live-dot"/> WORKSPACE OVERVIEW</div><h2>Mọi thứ bắt đầu từ<br/>một bản thiết kế.</h2><p>Quản lý linh kiện, firmware và cấu hình robot — tất cả được kết nối trong cùng một dự án.</p><button className="hero-btn" onClick={() => navigatePage('projects')}>Mở dự án của bạn <ArrowRight size={15}/></button></div><div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="robot-graphic"><div className="robot-head"><span/><span/></div><div className="robot-body"><i/><i/><i/></div><div className="robot-base"/></div><div className="float-chip chip-a"><Cpu size={15}/> MCU</div><div className="float-chip chip-b"><Zap size={15}/> 12V</div><div className="float-chip chip-c"><Cuboid size={15}/> 3D</div></div></div>
          <div className="section-heading"><div><h2>Không gian làm việc</h2><p>Tổng quan hoạt động của bạn</p></div><button className="text-btn" onClick={() => navigatePage('projects')}>Xem tất cả <ArrowRight size={14}/></button></div>
          <div className="stats-grid"><Stat icon={<FolderKanban/>} label="Dự án" value={String(projects.length).padStart(2,'0')} note="Trong workspace" color="violet"/><Stat icon={<Blocks/>} label="Linh kiện" value="06" note="Trong thư viện demo" color="blue"/><Stat icon={<Activity/>} label="Mô phỏng" value="—" note="Chưa có engine kết nối" color="orange"/><Stat icon={<GitFork/>} label="Bản chia sẻ" value="00" note="Sẵn sàng mở rộng" color="green"/></div>
          <div className="bottom-grid"><div className="panel"><div className="panel-head"><div><h3>Dự án gần đây</h3><p>Tiếp tục công việc đang dang dở</p></div><button className="icon-btn"><MoreHorizontal size={18}/></button></div>{projectsLoading ? <p className="muted">Đang tải dự án...</p> : projects.length === 0 ? <p className="muted">Chưa có dự án. Tạo dự án đầu tiên của ông nhé.</p> : projects.slice(0,3).map((p,i)=><div className="project-row" key={p.id}><div className={`project-icon pi-${i%3}`}><Bot size={19}/></div><div className="project-meta"><b>{p.name}</b><small>{p.description || 'Bản nháp · Workspace cá nhân'}</small></div><span className="draft-pill">DRAFT</span><button className="icon-btn" onClick={() => navigatePage('cad')}><ArrowRight size={16}/></button></div>)}</div><div className="panel activity-panel"><div className="panel-head"><div><h3>Bắt đầu nhanh</h3><p>Các công cụ cốt lõi</p></div><Sparkles size={17} className="muted-icon"/></div><QuickLink icon={<Cuboid/>} title="CAD Studio" desc="Xem không gian thiết kế" onClick={() => navigatePage('cad')}/><QuickLink icon={<ShieldCheck/>} title="Kiểm tra tương thích" desc="Kiểm tra cấu hình linh kiện" onClick={() => navigatePage('components')}/></div></div>
        </>}
        {page === 'projects' && <><PageTitle eyebrow="WORKSPACE" title="Dự án của tôi" desc="Tập hợp thiết kế, code và cấu hình robot của bạn." action={<button className="primary-btn" onClick={openCreateProject}><Plus size={16}/> Tạo dự án</button>}/><div className="project-grid">{projectsLoading ? <p className="muted">Đang tải dự án...</p> : projects.length === 0 ? <div className="empty-state">Chưa có dự án nào. Nhấn “Tạo dự án” để bắt đầu.</div> : projects.map((p,i)=><div className="project-card" key={p.id}><div className={`project-cover cover-${i%3}`}><Bot size={42}/><span>ROBOTICS PROJECT</span></div><div className="project-card-body"><div className="row-between"><b>{p.name}</b></div><p>{p.description || 'Bản nháp · Workspace cá nhân'}</p><div className="project-card-foot"><span><Layers3 size={13}/> {i+2} thành phần</span><div className="project-menu-wrap" ref={openProjectMenuId === p.id ? projectMenuRef : null}><button className="project-menu-trigger" aria-label={`Tùy chọn dự án ${p.name}`} aria-haspopup="menu" aria-expanded={openProjectMenuId === p.id} onClick={() => setOpenProjectMenuId(current => current === p.id ? null : p.id)}><MoreHorizontal size={19}/></button>{openProjectMenuId === p.id && <div className="project-menu" role="menu"><button role="menuitem" onClick={() => { setOpenProjectMenuId(null); window.location.href = '/dashboard/project/' + encodeURIComponent(p.id) }}>Go to workspace <ArrowRight size={14}/></button><button role="menuitem" onClick={() => { setOpenProjectMenuId(null); window.location.href = `${PROGRAM_APP_URL}/project/${encodeURIComponent(p.id)}` }}>Edit with Program</button><button role="menuitem" onClick={() => { setOpenProjectMenuId(null); window.location.href = `${ADVANCED_APP_URL}/project/${encodeURIComponent(p.id)}` }}>Edit with Code</button><button role="menuitem" onClick={() => { setOpenProjectMenuId(null); openEditProject(p) }}>Sửa thông tin</button><button role="menuitem" className="danger-text" onClick={() => { setOpenProjectMenuId(null); void deleteProject(p) }}>Xóa dự án</button></div>}</div></div></div></div>)}</div></>}
        {page === 'components' && <><PageTitle eyebrow="COMPONENT LIBRARY" title="Thư viện linh kiện" desc="Linh kiện mẫu để xây dựng BOM và thử kiểm tra tương thích."/><div className="toolbar"><div className="search-box"><Search size={16}/><input placeholder="Tìm tên linh kiện hoặc nhà sản xuất..." value={search} onChange={e => setSearch(e.target.value)}/></div><select value={filter} onChange={e => setFilter(e.target.value)}><option>Tất cả</option>{['Động cơ','Vi điều khiển','Driver','Cảm biến','Nguồn'].map(x=><option key={x}>{x}</option>)}</select><button className="secondary-btn" onClick={() => setSelected([])}><SlidersHorizontal size={15}/> Xóa cấu hình</button></div><div className="component-layout"><div className="component-list">{filteredParts.map(p=><div className="component-card" key={p.id}><div className="part-thumb"><Cpu size={25}/></div><div className="part-info"><div className="part-type">{p.type}</div><b>{p.name}</b><small>{p.maker} · {p.voltage} · {p.interface}</small><strong>{money(p.price)}</strong></div><button className={`add-btn ${selected.includes(p.id)?'added':''}`} onClick={() => togglePart(p.id)}>{selected.includes(p.id)?<><Check size={14}/> Đã chọn</>:<><Plus size={14}/> Thêm</>}</button></div>)}{filteredParts.length===0&&<div className="empty-state">Không tìm thấy linh kiện phù hợp.</div>}</div><aside className="panel config-panel"><div className="panel-head"><div><h3>Cấu hình đang chọn</h3><p>{chosenParts.length} linh kiện trong BOM</p></div><span className="config-count">{chosenParts.length}</span></div>{chosenParts.map(p=><div className="bom-row" key={p.id}><span>{p.name}</span><b>{money(p.price)}</b></div>)}{chosenParts.length===0&&<p className="muted">Chọn linh kiện từ danh sách để thêm vào BOM.</p>}<div className="bom-total"><span>Tạm tính</span><b>{money(total)}</b></div><div className="compat-title"><ShieldCheck size={16}/> KIỂM TRA SƠ BỘ</div>{checks.map(c=><div className="check-row" key={c.title}><span className={c.ok?'check-ok':'check-warn'}>{c.ok?<Check size={13}/>:<X size={13}/>}</span><div><b>{c.title}</b><small>{c.detail}</small></div></div>)}<p className="disclaimer">Kết quả chỉ dựa trên dữ liệu demo. Chưa thay thế việc đối chiếu datasheet và thử nghiệm phần cứng.</p></aside></div></>}
        {page === 'cad' && <><PageTitle eyebrow="DESIGN ENVIRONMENT" title="CAD Studio" desc="Không gian xem trước bố cục robot — bản dựng giao diện MVP." action={<button className="secondary-btn" onClick={() => notify('Xuất CAD sẽ được tích hợp sau khi có định dạng mô hình.') }><ArrowDownToLine size={15}/> Xuất thiết kế</button>}/><div className="cad-layout"><div className="cad-workspace"><div className="cad-toolbar"><span><Cuboid size={15}/> Untitled assembly</span><div><button className="tool-active">Select</button><button>Move</button><button>Rotate</button></div><span className="view-label">ISOMETRIC · PREVIEW</span></div><div className="cad-stage"><div className="grid-floor"/><svg className="robot-svg" viewBox="0 0 620 400" role="img" aria-label="Minh họa bố cục robot rover"><g stroke="#80a6c6" strokeWidth="2"><path d="M190 175 L310 115 L440 175 L320 240 Z" fill="#233e55"/><path d="M190 175 L190 230 L320 300 L320 240 Z" fill="#172c3e"/><path d="M320 240 L440 175 L440 230 L320 300 Z" fill="#1d3549"/><path d="M250 145 L310 115 L375 145 L315 180 Z" fill="#527e9f"/><path d="M250 145 L250 180 L315 215 L315 180 Z" fill="#2c526f"/><path d="M315 180 L375 145 L375 180 L315 215 Z" fill="#3a6685"/><path d="M310 115 L310 78 L350 57 L350 96 Z" fill="#315c79"/><path d="M350 57 L390 77 L390 116 L350 96 Z" fill="#24465f"/><path d="M310 78 L350 57 L390 77 L350 96 Z" fill="#5d8aa8"/><path d="M190 190 L160 205 L160 255 L190 270 L220 255 L220 205 Z" fill="#101c29"/><path d="M410 190 L440 205 L440 255 L410 270 L380 255 L380 205 Z" fill="#101c29"/><path d="M160 205 L190 220 L220 205 M160 255 L190 270 L220 255 M380 205 L410 220 L440 205 M380 255 L410 270 L440 255" fill="none" stroke="#68b9c9" strokeWidth="4"/></g><g fill="#7ee0d0"><circle cx="350" cy="76" r="5"/><circle cx="287" cy="160" r="5"/><circle cx="338" cy="183" r="5"/></g><g stroke="#79a4bf" strokeDasharray="5 5" fill="none"><path d="M350 57 L480 20"/><path d="M440 175 L520 145"/><path d="M190 230 L100 285"/></g><g fill="#a9c3d5" fontSize="12" fontFamily="monospace"><text x="485" y="20">SENSOR</text><text x="525" y="145">CHASSIS</text><text x="40" y="290">DRIVE</text></g></svg><div className="axis-widget">X <b>Y</b> Z</div><div className="stage-caption">Concept preview · Không phải bản CAD có thể sản xuất</div></div><div className="cad-footer"><span><span className="live-dot"/> Preview mode</span><span>Units: mm · Grid: 10</span></div></div><aside className="panel properties"><h3>Assembly properties</h3><p className="muted">Thông tin mô hình demo</p><div className="property-row"><span>Components</span><b>04</b></div><div className="property-row"><span>Constraints</span><b>—</b></div><div className="property-row"><span>Dimensions</span><b>Editable soon</b></div><div className="property-row"><span>Export format</span><b>—</b></div><div className="notice-box"><CircleHelp size={16}/><p>CAD editor, ràng buộc hình học và xuất STEP/STL chưa được kết nối trong bản MVP này.</p></div></aside></div></>}
        {page === 'code' && <><PageTitle eyebrow="FIRMWARE WORKSPACE" title="Code Studio" desc="Chỉnh sửa firmware mẫu. Nội dung được lưu trong trình duyệt hiện tại." action={<button className="primary-btn" onClick={saveCode}><Check size={15}/> Lưu code</button>}/><div className="editor-layout"><div className="editor-main"><div className="editor-top"><span><FileCode2 size={15}/> rover_firmware.ino</span><span className="editor-language">C++ · Arduino</span></div><textarea className="code-editor" spellCheck={false} value={code} onChange={e=>{setCode(e.target.value);setSaved(false)}}/><div className="editor-foot"><span>{saved?'Saved locally':'Unsaved changes'}</span><span>UTF-8 · LF</span></div></div><aside className="panel editor-side"><h3>Sample library</h3><p className="muted">Mẫu code tích hợp</p><button className="sample-item" onClick={()=>{setCode(initialCode);setSaved(false)}}><Code2 size={17}/><span><b>Stepper motor</b><small>AccelStepper · C++</small></span><ArrowRight size={14}/></button><div className="notice-box"><ShieldCheck size={16}/><p>Luôn kiểm tra chân kết nối, điện áp và thư viện trước khi nạp firmware lên phần cứng.</p></div></aside></div></>}
        {page === 'simulation' && <><PageTitle eyebrow="PHYSICS WORKSPACE" title="Mô phỏng" desc="Quản lý cấu hình mô phỏng và kết quả thử nghiệm."/><div className="empty-feature"><div className="empty-illustration"><Activity size={42}/></div><h2>Simulation engine chưa được kết nối</h2><p>MVP hiện có khu vực chuẩn bị mô phỏng. Chưa chạy mô phỏng vật lý, động học hay kiểm tra va chạm thực tế.</p><div className="feature-chips"><span>Physics</span><span>Kinematics</span><span>Collision</span><span>Sensor model</span></div><button className="secondary-btn" onClick={()=>navigatePage('cad')}>Xem CAD preview <ArrowRight size={14}/></button></div></>}
        {page === 'market' && <><PageTitle eyebrow="MAKER MARKETPLACE" title="Marketplace" desc="Danh mục demo cho linh kiện và thiết kế do cộng đồng chia sẻ."/><div className="market-banner"><ShoppingBag size={24}/><div><b>Marketplace đang ở chế độ xem thử</b><p>Chưa có thanh toán, đơn hàng hoặc người bán được xác minh.</p></div></div><div className="market-grid">{parts.slice(0,4).map(p=><div className="market-card" key={p.id}><div className="market-thumb"><Cpu size={35}/></div><div className="part-type">{p.type}</div><b>{p.name}</b><small>{p.maker}</small><div className="row-between"><strong>{money(p.price)}</strong><span className="stock">{p.stock}</span></div><button className="secondary-btn full-btn" onClick={()=>{navigatePage('components');setSearch(p.name)}}>Xem linh kiện <ArrowRight size={13}/></button></div>)}</div></>}
        {page === 'funding' && <><PageTitle eyebrow="COMMUNITY FUNDING" title="Gọi vốn & đấu giá" desc="Khu vực thử nghiệm cho dự án cộng đồng và thiết bị đã qua sử dụng."/><div className="funding-grid"><div className="panel funding-card"><div className="fund-icon"><Wallet size={22}/></div><span className="beta-label">PLANNED</span><h3>Gọi vốn cộng đồng</h3><p>Trang dự án, mục tiêu gây quỹ và cập nhật tiến độ. Bản này chưa nhận hoặc giữ tiền.</p><button className="secondary-btn" onClick={()=>notify('Luồng gọi vốn sẽ cần đối tác thanh toán và rà soát pháp lý.')}>Tìm hiểu thêm <ArrowRight size={14}/></button></div><div className="panel funding-card"><div className="fund-icon blue"><CreditCard size={22}/></div><span className="beta-label">PLANNED</span><h3>Đấu giá linh kiện</h3><p>Đăng sản phẩm, thời hạn đấu giá và lịch sử giá. Chưa có đặt giá hoặc giao dịch thật.</p><button className="secondary-btn" onClick={()=>notify('Hệ thống đấu giá sẽ cần xác minh người bán và cơ chế bảo vệ giao dịch.')}>Tìm hiểu thêm <ArrowRight size={14}/></button></div></div><div className="notice-box wide-notice"><ShieldCheck size={18}/><p>Gọi vốn nhận phần thưởng và đầu tư đổi cổ phần là hai hình thức khác nhau. Tính năng giao dịch tài chính chỉ nên triển khai qua đối tác được cấp phép và sau khi hoàn tất rà soát pháp lý.</p></div></>}
      </div>
    </main>
    {showNew&&<div className="modal-backdrop" onClick={()=>setShowNew(false)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="row-between"><h2>{editingProjectId ? 'Chỉnh sửa dự án' : 'Tạo dự án mới'}</h2><button className="icon-btn" onClick={()=>setShowNew(false)}><X size={18}/></button></div><p>{editingProjectId ? 'Cập nhật thông tin dự án robot của bạn.' : 'Đặt tên cho dự án robot của bạn.'}</p><input autoFocus value={projectName} onChange={e=>setProjectName(e.target.value)} onKeyDown={e=>e.key==='Enter'&&addProject()} placeholder="Ví dụ: Autonomous Rover"/><textarea className="project-description-input" value={projectDescription} onChange={e=>setProjectDescription(e.target.value)} maxLength={500} placeholder="Mô tả dự án (không bắt buộc, tối đa 500 ký tự)"/><div className="modal-actions"><button className="secondary-btn" onClick={()=>setShowNew(false)}>Hủy</button><button className="primary-btn" onClick={addProject} disabled={!projectName.trim()}><Plus size={15}/> {editingProjectId ? 'Lưu thay đổi' : 'Tạo dự án'}</button></div></div></div>}
    {notice&&<div className="toast"><Check size={16}/>{notice}</div>}
  </div>
}

function Stat({icon,label,value,note,color}:{icon:ReactNode;label:string;value:string;note:string;color:string}) { return <div className="stat-card"><div className={`stat-icon ${color}`}>{icon}</div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-note">{note}</div></div> }
function PageTitle({eyebrow,title,desc,action}:{eyebrow:string;title:string;desc:string;action?:ReactNode}) { return <div className="page-title"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{desc}</p></div>{action}</div> }
function QuickLink({icon,title,desc,onClick}:{icon:ReactNode;title:string;desc:string;onClick:()=>void}) { return <button className="quick-link" onClick={onClick}><span className="quick-icon">{icon}</span><span><b>{title}</b><small>{desc}</small></span><ArrowRight size={15}/></button> }
export default App