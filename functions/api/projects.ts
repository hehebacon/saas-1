import { currentUser, database, json, newId, requestBody, type PagesFunction } from './auth/_shared'

type ProjectRow = { id: string; name: string; description: string; visibility: string; created_at: string; updated_at: string }

export const onRequestGet: PagesFunction = async context => {
  try {
    const db = database(context)
    if (!db) return json({ error: 'D1 chưa được cấu hình (binding DB).' }, 503)
    const user = await currentUser(context.request, db)
    if (!user) return json({ error: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.' }, 401)
    const result = await db.prepare(
      'SELECT id, name, description, visibility, created_at, updated_at FROM projects WHERE owner_id = ? ORDER BY updated_at DESC, created_at DESC'
    ).bind(user.id).all<ProjectRow>()
    return json({ projects: result.results ?? [] })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('[projects/list] Request failed:', error)
    if (message.toLowerCase().includes('no such table')) {
      return json({ error: 'D1 chưa có bảng projects. Chạy migration migrations/0001_init.sql cho database robotichub.' }, 503)
    }
    return json({ error: 'Không thể tải dự án từ D1.' }, 500)
  }
}

export const onRequestPost: PagesFunction = async context => {
  try {
    const db = database(context)
    if (!db) return json({ error: 'D1 chưa được cấu hình (binding DB).' }, 503)
    const user = await currentUser(context.request, db)
    if (!user) return json({ error: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.' }, 401)
    const body = await requestBody(context.request)
    const name = typeof body?.name === 'string' ? body.name.trim() : ''
    const description = typeof body?.description === 'string' ? body.description.trim() : ''
    if (name.length < 2 || name.length > 80) return json({ error: 'Tên dự án cần từ 2 đến 80 ký tự.' }, 400)
    if (description.length > 500) return json({ error: 'Mô tả tối đa 500 ký tự.' }, 400)
    const id = newId()
    await db.prepare(
      "INSERT INTO projects (id, owner_id, name, description, visibility) VALUES (?, ?, ?, ?, 'private')"
    ).bind(id, user.id, name, description).run()
    const project = await db.prepare(
      'SELECT id, name, description, visibility, created_at, updated_at FROM projects WHERE id = ? AND owner_id = ?'
    ).bind(id, user.id).first<ProjectRow>()
    return json({ project }, 201)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('[projects/create] Request failed:', error)
    if (message.toLowerCase().includes('no such table')) {
      return json({ error: 'D1 chưa có bảng projects. Chạy migration migrations/0001_init.sql cho database robotichub.' }, 503)
    }
    return json({ error: 'Không thể lưu dự án vào D1.' }, 500)
  }
}


export const onRequestPatch: PagesFunction = async context => {
  try {
    const db = database(context)
    if (!db) return json({ error: 'D1 chưa được cấu hình (binding DB).' }, 503)
    const user = await currentUser(context.request, db)
    if (!user) return json({ error: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.' }, 401)
    const body = await requestBody(context.request)
    const id = typeof body?.id === 'string' ? body.id.trim() : ''
    const name = typeof body?.name === 'string' ? body.name.trim() : ''
    const description = typeof body?.description === 'string' ? body.description.trim() : ''
    if (!id) return json({ error: 'Thiếu mã dự án.' }, 400)
    if (name.length < 2 || name.length > 80) return json({ error: 'Tên dự án cần từ 2 đến 80 ký tự.' }, 400)
    if (description.length > 500) return json({ error: 'Mô tả tối đa 500 ký tự.' }, 400)
    const result = await db.prepare(
      "UPDATE projects SET name = ?, description = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND owner_id = ?"
    ).bind(name, description, id, user.id).run()
    if (!result.success) return json({ error: 'Không thể cập nhật dự án.' }, 500)
    const project = await db.prepare(
      'SELECT id, name, description, visibility, created_at, updated_at FROM projects WHERE id = ? AND owner_id = ?'
    ).bind(id, user.id).first<ProjectRow>()
    if (!project) return json({ error: 'Không tìm thấy dự án.' }, 404)
    return json({ project })
  } catch (error) {
    console.error('[projects/update] Request failed:', error)
    return json({ error: 'Không thể cập nhật dự án trong D1.' }, 500)
  }
}

export const onRequestDelete: PagesFunction = async context => {
  try {
    const db = database(context)
    if (!db) return json({ error: 'D1 chưa được cấu hình (binding DB).' }, 503)
    const user = await currentUser(context.request, db)
    if (!user) return json({ error: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.' }, 401)
    const body = await requestBody(context.request)
    const id = typeof body?.id === 'string' ? body.id.trim() : ''
    if (!id) return json({ error: 'Thiếu mã dự án.' }, 400)
    const result = await db.prepare('DELETE FROM projects WHERE id = ? AND owner_id = ?').bind(id, user.id).run()
    if (!result.success) return json({ error: 'Không thể xóa dự án.' }, 500)
    return json({ ok: true })
  } catch (error) {
    console.error('[projects/delete] Request failed:', error)
    return json({ error: 'Không thể xóa dự án trong D1.' }, 500)
  }
}
