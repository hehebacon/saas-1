import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Bot, Check, Code2, Copy, Cuboid, Eye, FileCode2, Globe2, LockKeyhole, Save, Share2, ShieldCheck, Sparkles } from 'lucide-react'

type Project = { id: string; name: string; description: string; visibility: 'private' | 'public'; created_at: string; updated_at: string }
type ProjectFile = { id: string; kind: string; name: string; content: string; version: number }
type Payload = { project: Project; files: ProjectFile[]; isOwner: boolean }

const starterCode = `// Robotics Hub · Project firmware
// Firmware belongs to this project and is saved to its workspace.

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
const starterCad = `{
  "assembly": "Robot assembly",
  "units": "mm",
  "parts": [
    { "name": "Chassis", "type": "Structure", "quantity": 1 },
    { "name": "Drive motor", "type": "Actuator", "quantity": 2 },
    { "name": "Controller", "type": "Electronics", "quantity": 1 },
    { "name": "Distance sensor", "type": "Sensor", "quantity": 1 }
  ],
  "notes": "Add dimensions, constraints and component references here."
}`

async function readProject(id: string): Promise<Payload> {
  const response = await fetch(`/api/project?id=${encodeURIComponent(id)}`, { credentials: 'same-origin' })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Không thể tải dự án.')
  return data as Payload
}

export default function ProjectWorkspace({ projectId }: { projectId: string }) {
  const [payload, setPayload] = useState<Payload | null>(null)
  const [activeTab, setActiveTab] = useState<'overview' | 'cad' | 'code' | 'simulation'>('overview')
  const [code, setCode] = useState(starterCode)
  const [cad, setCad] = useState(starterCad)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [shareBusy, setShareBusy] = useState(false)

  useEffect(() => {
    let alive = true
    readProject(projectId).then(data => {
      if (!alive) return
      setPayload(data)
      const firmware = data.files.find(file => file.kind === 'firmware')
      const cadFile = data.files.find(file => file.kind === 'cad')
      if (firmware) setCode(firmware.content)
      if (cadFile) setCad(cadFile.content)
    }).catch(error => { if (alive) setNotice(error instanceof Error ? error.message : 'Không thể tải workspace.') })
    return () => { alive = false }
  }, [projectId])

  const projectFiles = payload?.files ?? []
  const firmwareFile = projectFiles.find(file => file.kind === 'firmware')
  const cadFile = projectFiles.find(file => file.kind === 'cad')

  async function saveFile(kind: 'cad' | 'firmware', content: string) {
    setBusy(true)
    try {
      const response = await fetch('/api/project', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ projectId, kind, content }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Không thể lưu dữ liệu.')
      const refreshed = await readProject(projectId)
      setPayload(refreshed)
      setNotice(kind === 'cad' ? 'Đã lưu dữ liệu CAD vào dự án.' : 'Đã lưu firmware vào dự án.')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Không thể lưu dữ liệu.')
    } finally {
      setBusy(false)
    }
  }

  async function toggleShare() {
    if (!payload?.isOwner) return
    const visibility = payload.project.visibility === 'public' ? 'private' : 'public'
    setShareBusy(true)
    try {
      const response = await fetch('/api/project', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ projectId, visibility }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Không thể đổi chế độ chia sẻ.')
      setPayload(current => current ? { ...current, project: { ...current.project, visibility: data.visibility } } : current)
      setNotice(visibility === 'public' ? 'Đã công khai toàn bộ dự án.' : 'Dự án đã chuyển về riêng tư.')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Không thể đổi chế độ chia sẻ.')
    } finally {
      setShareBusy(false)
    }
  }

  async function copyShareLink() {
    const url = `${window.location.origin}/template/${projectId}`
    try {
      await navigator.clipboard.writeText(url)
      setNotice('Đã sao chép liên kết template của dự án.')
    } catch {
      setNotice(url)
    }
  }

  if (!payload) return <main className="project-shell"><div className="project-loading">{notice || 'Đang mở workspace dự án…'}</div></main>
  if (!payload.isOwner) return <ProjectTemplateView payload={payload}/>
  const { project } = payload

  return <main className="project-shell">
    <header className="project-topbar">
      <a className="project-back" href="/dashboard/projects"><ArrowLeft size={16}/> Dự án của tôi</a>
      <div className="project-brand"><Bot size={19}/> robotics<span>hub</span></div>
      <div className="project-owner-actions">
        <span className={project.visibility === 'public' ? 'project-status public' : 'project-status'}>{project.visibility === 'public' ? <Globe2 size={13}/> : <LockKeyhole size={13}/>} {project.visibility === 'public' ? 'Public' : 'Private'}</span>
        <button className="project-share-btn" onClick={toggleShare} disabled={shareBusy}><Share2 size={15}/> {project.visibility === 'public' ? 'Tắt chia sẻ' : 'Chia sẻ dự án'}</button>
        {project.visibility === 'public' && <button className="project-copy-btn" onClick={copyShareLink}><Copy size={15}/> Sao chép link</button>}
      </div>
    </header>
    <section className="project-heading">
      <div><div className="project-eyebrow"><Sparkles size={13}/> PROJECT WORKSPACE</div><h1>{project.name}</h1><p>{project.description || 'Chưa có mô tả cho dự án này.'}</p></div>
      <div className="project-owner-note"><ShieldCheck size={16}/> Chỉ chủ sở hữu có quyền chỉnh sửa dự án.</div>
    </section>
    <div className="project-workspace-layout">
      <aside className="project-workspace-nav">
        <div className="project-nav-label">PROJECT</div>
        <button className={activeTab === 'overview' ? 'selected' : ''} onClick={() => setActiveTab('overview')}><Bot size={16}/>Tổng quan</button>
        <button className={activeTab === 'cad' ? 'selected' : ''} onClick={() => setActiveTab('cad')}><Cuboid size={16}/>CAD Studio</button>
        <button className={activeTab === 'code' ? 'selected project-nav-nested' : 'project-nav-nested'} onClick={() => setActiveTab('code')}><Code2 size={15}/>Code Studio</button>
        <button className={activeTab === 'simulation' ? 'selected' : ''} onClick={() => setActiveTab('simulation')}><Sparkles size={16}/>Mô phỏng</button>
        <div className="project-nav-divider"/>
        <div className="project-nav-label">PROJECT DATA</div>
        <div className="project-file-status"><Cuboid size={14}/><span>CAD data</span><b>{cadFile ? 'Saved' : 'New'}</b></div>
        <div className="project-file-status"><FileCode2 size={14}/><span>Firmware</span><b>{firmwareFile ? 'Saved' : 'New'}</b></div>
      </aside>
      <section className="project-workspace-main">
        {activeTab === 'overview' && <div className="project-overview">
          <div className="project-overview-hero"><div><div className="project-eyebrow">YOUR PROJECT</div><h2>Mọi thành phần trong cùng một workspace.</h2><p>CAD, firmware và dữ liệu kỹ thuật được lưu theo dự án này — không dùng chung một bản code toàn trình duyệt nữa.</p></div><div className="project-overview-art"><Cuboid size={58}/></div></div>
          <div className="project-data-grid">
            <button onClick={() => setActiveTab('cad')}><Cuboid size={21}/><b>CAD Studio</b><span>Thiết kế và dữ liệu lắp ráp</span><small>{cadFile ? 'Đã có dữ liệu lưu' : 'Chưa lưu dữ liệu'}</small></button>
            <button onClick={() => setActiveTab('code')}><Code2 size={21}/><b>Code Studio</b><span>Firmware gắn với dự án</span><small>{firmwareFile ? 'Đã có firmware lưu' : 'Chưa lưu firmware'}</small></button>
            <button onClick={() => setActiveTab('simulation')}><Sparkles size={21}/><b>Mô phỏng</b><span>Cấu hình và kết quả mô phỏng</span><small>Engine đang phát triển</small></button>
          </div>
          <div className="project-privacy-card"><LockKeyhole size={18}/><div><b>{project.visibility === 'public' ? 'Dự án đang được chia sẻ' : 'Dự án đang ở chế độ riêng tư'}</b><p>{project.visibility === 'public' ? 'Người có liên kết template có thể xem toàn bộ nội dung dự án đã lưu.' : 'Chỉ tài khoản tạo dự án mới có thể mở workspace này.'}</p></div></div>
        </div>}
        {activeTab === 'cad' && <div className="project-editor-panel">
          <div className="project-panel-heading"><div><div className="project-eyebrow">DESIGN ENVIRONMENT</div><h2><Cuboid size={20}/> CAD Studio</h2><p>Dữ liệu thiết kế được lưu bên trong dự án này.</p></div><button className="project-save-btn" disabled={busy} onClick={() => saveFile('cad', cad)}><Save size={15}/> {busy ? 'Đang lưu…' : 'Lưu CAD'}</button></div>
          <div className="project-cad-preview"><div className="project-cad-graphic"><div className="cad-wire-cube"><i/><b/><span/></div><div className="cad-axis-label">X <b>Y</b> Z · 3D ASSEMBLY PREVIEW</div></div><div className="project-cad-caption">CAD data editor · JSON assembly metadata · mm</div></div>
          <label className="project-field-label">Dữ liệu mô hình / linh kiện</label><textarea className="project-data-editor" spellCheck={false} value={cad} onChange={event => setCad(event.target.value)}/>
        </div>}
        {activeTab === 'code' && <div className="project-editor-panel">
          <div className="project-panel-heading"><div><div className="project-eyebrow">FIRMWARE ENVIRONMENT</div><h2><Code2 size={20}/> Code Studio</h2><p>Firmware này thuộc riêng dự án “{project.name}”.</p></div><button className="project-save-btn" disabled={busy} onClick={() => saveFile('firmware', code)}><Save size={15}/> {busy ? 'Đang lưu…' : 'Lưu firmware'}</button></div>
          <div className="project-code-toolbar"><span><FileCode2 size={15}/> rover_firmware.ino</span><span>C++ · Arduino</span></div><textarea className="project-code-editor" spellCheck={false} value={code} onChange={event => setCode(event.target.value)}/>
          <div className="project-code-foot">Firmware được lưu trên D1 theo mã dự án, không lưu trong localStorage.</div>
        </div>}
        {activeTab === 'simulation' && <div className="project-editor-panel project-simulation-panel"><Sparkles size={36}/><h2>Simulation workspace</h2><p>Khu vực mô phỏng được gắn với dự án này. Engine vật lý chưa được tích hợp nên hiện chưa chạy mô phỏng thực tế.</p><div className="project-simulation-tags"><span>Physics</span><span>Kinematics</span><span>Collision</span><span>Sensor model</span></div></div>}
      </section>
    </div>
    {notice && <div className="project-toast"><Check size={15}/>{notice}</div>}
  </main>
}

export function ProjectTemplateView({ payload }: { payload: Payload }) {
  const { project, files } = payload
  const [tab, setTab] = useState<'overview' | 'cad' | 'firmware' | 'simulation' | 'documents'>('overview')
  const cad = files.find(file => file.kind === 'cad')?.content || 'Chủ dự án chưa thêm dữ liệu CAD.'
  const firmware = files.find(file => file.kind === 'firmware')?.content || 'Chủ dự án chưa thêm firmware.'
  const otherFiles = useMemo(() => files.filter(file => !['cad', 'firmware'].includes(file.kind)), [files])
  return <main className="project-template-shell">
    <header className="template-topbar"><a href="/" className="project-brand"><Bot size={19}/> robotics<span>hub</span></a><span className="template-public-label"><Globe2 size={14}/> PUBLIC PROJECT</span></header>
    <section className="template-hero"><div className="project-eyebrow">SHARED ROBOTICS PROJECT</div><h1>{project.name}</h1><p>{project.description || 'Dự án robotics được chia sẻ trên Robotics Hub.'}</p><div className="template-meta"><span><Eye size={14}/> Chế độ xem công khai</span><span><Cuboid size={14}/> Toàn bộ dự án</span></div></section>
    <div className="template-layout">
      <nav className="template-tabs">
        <button className={tab==='overview'?'active':''} onClick={()=>setTab('overview')}>Tổng quan</button>
        <button className={tab==='cad'?'active':''} onClick={()=>setTab('cad')}>CAD Studio</button>
        <button className={tab==='firmware'?'active template-tab-nested':''} onClick={()=>setTab('firmware')}>Code Studio</button>
        <button className={tab==='simulation'?'active':''} onClick={()=>setTab('simulation')}>Mô phỏng</button>
        <button className={tab==='documents'?'active':''} onClick={()=>setTab('documents')}>Tài liệu</button>
      </nav>
      <section className="template-content">
        {tab === 'overview' && <><h2>Tổng quan dự án</h2><p>{project.description || 'Không có mô tả bổ sung.'}</p><div className="template-resource-grid"><button onClick={()=>setTab('cad')}><Cuboid size={22}/><b>CAD Studio</b><span>{files.some(file=>file.kind==='cad')?'Có dữ liệu thiết kế':'Chưa có dữ liệu thiết kế'}</span></button><button onClick={()=>setTab('firmware')}><Code2 size={22}/><b>Code Studio</b><span>{files.some(file=>file.kind==='firmware')?'Có firmware trong dự án':'Chưa có firmware'}</span></button><button onClick={()=>setTab('simulation')}><Sparkles size={22}/><b>Mô phỏng</b><span>{otherFiles.some(file=>file.kind==='simulation')?'Có dữ liệu mô phỏng':'Chưa có dữ liệu mô phỏng'}</span></button><button onClick={()=>setTab('documents')}><FileCode2 size={22}/><b>Tài liệu</b><span>{otherFiles.filter(file=>file.kind==='document').length} tài liệu được lưu</span></button></div></>}
        {tab === 'cad' && <><h2>CAD Studio · Dữ liệu thiết kế</h2><p>Thông tin lắp ráp và dữ liệu CAD được chia sẻ cùng dự án.</p><pre>{cad}</pre></>}
        {tab === 'firmware' && <><h2>Code Studio · Firmware</h2><p>Firmware là một phần của dự án được chia sẻ.</p><pre>{firmware}</pre></>}
        {tab === 'simulation' && <><h2>Dữ liệu mô phỏng</h2><p>{otherFiles.find(file=>file.kind==='simulation')?.content || 'Chưa có dữ liệu mô phỏng được lưu.'}</p></>}
        {tab === 'documents' && <><h2>Tài liệu dự án</h2>{otherFiles.filter(file=>file.kind==='document').length ? otherFiles.filter(file=>file.kind==='document').map(file=><article key={file.id}><h3>{file.name}</h3><pre>{file.content}</pre></article>) : <p>Chưa có tài liệu được lưu trong dự án.</p>}</>}
      </section>
    </div>
    <footer className="template-footer">Shared with Robotics Hub · BUILD · TEST · SHARE</footer>
  </main>
}


export function ProjectTemplateRoute({ projectId }: { projectId: string }) {
  const [payload, setPayload] = useState<Payload | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    readProject(projectId).then(data => {
      if (alive) setPayload(data)
    }).catch(cause => {
      if (alive) setError(cause instanceof Error ? cause.message : 'Không thể tải template dự án.')
    })
    return () => { alive = false }
  }, [projectId])
  if (error) return <main className="project-template-shell"><header className="template-topbar"><a href="/" className="project-brand"><Bot size={19}/> robotics<span>hub</span></a></header><section className="template-error"><LockKeyhole size={28}/><h1>Không thể truy cập dự án</h1><p>{error}</p><a href="/">Về trang chủ</a></section></main>
  if (!payload) return <main className="project-template-shell"><div className="project-loading">Đang tải dự án được chia sẻ…</div></main>
  return <ProjectTemplateView payload={payload}/>
}
