import { currentUser, database, json, requestBody, type PagesFunction } from './auth/_shared'

type ProjectRow = {
  id: string
  owner_id: string
  name: string
  description: string
  visibility: 'private' | 'unlisted' | 'public'
  created_at: string
  updated_at: string
}
type ProjectFileRow = { id: string; kind: string; name: string; content: string; version: number }

export const onRequestGet: PagesFunction = async context => {
  try {
    const db = database(context)
    if (!db) return json({ error: 'D1 chưa được cấu hình (binding DB).' }, 503)
    const id = new URL(context.request.url).searchParams.get('id')?.trim()
    if (!id) return json({ error: 'Thiếu mã dự án.' }, 400)
    const project = await db.prepare(
      'SELECT id, owner_id, name, description, visibility, created_at, updated_at FROM projects WHERE id = ?'
    ).bind(id).first<ProjectRow>()
    if (!project) return json({ error: 'Không tìm thấy dự án.' }, 404)

    const user = await currentUser(context.request, db)
    const isOwner = Boolean(user && user.id === project.owner_id)
    if (!isOwner && project.visibility !== 'public') {
      return json({ error: 'Dự án này đang ở chế độ riêng tư.' }, 403)
    }
    const files = await db.prepare(
      'SELECT id, kind, name, content, version FROM project_files WHERE project_id = ? ORDER BY created_at ASC'
    ).bind(id).all<ProjectFileRow>()
    const { owner_id: _ownerId, ...safeProject } = project
    return json({ project: safeProject, files: files.results ?? [], isOwner })
  } catch (error) {
    console.error('[project/read] Request failed:', error)
    return json({ error: 'Không thể tải workspace dự án.' }, 500)
  }
}

export const onRequestPost: PagesFunction = async context => {
  try {
    const db = database(context)
    if (!db) return json({ error: 'D1 chưa được cấu hình (binding DB).' }, 503)
    const user = await currentUser(context.request, db)
    if (!user) return json({ error: 'Cần đăng nhập để lưu thay đổi.' }, 401)
    const body = await requestBody(context.request)
    const id = typeof body?.projectId === 'string' ? body.projectId.trim() : ''
    const kind = body?.kind
    const content = body?.content
    if (!id || !['cad', 'firmware', 'simulation', 'document'].includes(String(kind)) || typeof content !== 'string') {
      return json({ error: 'Dữ liệu tệp dự án không hợp lệ.' }, 400)
    }
    if (content.length > 500000) return json({ error: 'Nội dung vượt quá giới hạn 500 KB.' }, 413)
    const project = await db.prepare('SELECT id FROM projects WHERE id = ? AND owner_id = ?').bind(id, user.id).first<{ id: string }>()
    if (!project) return json({ error: 'Không tìm thấy dự án hoặc bạn không có quyền chỉnh sửa.' }, 404)
    const existing = await db.prepare('SELECT id, version FROM project_files WHERE project_id = ? AND kind = ? LIMIT 1')
      .bind(id, kind).first<{ id: string; version: number }>()
    if (existing) {
      await db.prepare('UPDATE project_files SET content = ?, version = version + 1, name = ? WHERE id = ? AND project_id = ?')
        .bind(content, kind === 'firmware' ? 'rover_firmware.ino' : String(kind), existing.id, id).run()
    } else {
      await db.prepare('INSERT INTO project_files (id, project_id, kind, name, content) VALUES (?, ?, ?, ?, ?)')
        .bind(crypto.randomUUID(), id, kind, kind === 'firmware' ? 'rover_firmware.ino' : String(kind), content).run()
    }
    await db.prepare('UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE id = ? AND owner_id = ?').bind(id, user.id).run()
    return json({ ok: true })
  } catch (error) {
    console.error('[project/save-file] Request failed:', error)
    return json({ error: 'Không thể lưu dữ liệu dự án.' }, 500)
  }
}

export const onRequestPatch: PagesFunction = async context => {
  try {
    const db = database(context)
    if (!db) return json({ error: 'D1 chưa được cấu hình (binding DB).' }, 503)
    const user = await currentUser(context.request, db)
    if (!user) return json({ error: 'Cần đăng nhập để thay đổi chế độ chia sẻ.' }, 401)
    const body = await requestBody(context.request)
    const id = typeof body?.projectId === 'string' ? body.projectId.trim() : ''
    const visibility = body?.visibility
    if (!id || !['private', 'public'].includes(String(visibility))) return json({ error: 'Yêu cầu chia sẻ không hợp lệ.' }, 400)
    const result = await db.prepare('UPDATE projects SET visibility = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND owner_id = ?')
      .bind(visibility, id, user.id).run()
    if (!result.success) return json({ error: 'Không thể cập nhật chế độ chia sẻ.' }, 500)
    const project = await db.prepare('SELECT id, visibility FROM projects WHERE id = ? AND owner_id = ?')
      .bind(id, user.id).first<{ id: string; visibility: string }>()
    if (!project) return json({ error: 'Không tìm thấy dự án.' }, 404)
    return json({ ok: true, visibility: project.visibility })
  } catch (error) {
    console.error('[project/share] Request failed:', error)
    return json({ error: 'Không thể cập nhật chia sẻ dự án.' }, 500)
  }
}
