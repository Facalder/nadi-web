import { applyD1Migrations } from 'cloudflare:test'
import { describe, expect, it } from 'vitest'
import { testBindings } from '../support/store-fixture'

describe('Migrasi ke jenis usaha F&B', () => {
  it('memindahkan toko ritel dan fesyen ke kuliner tanpa mengubah toko lain', async () => {
    const { DB, TEST_MIGRATIONS } = testBindings
    await applyD1Migrations(
      DB,
      TEST_MIGRATIONS.filter((migration) => migration.name < '0015')
    )
    await DB.prepare("INSERT INTO user (id, name, email) VALUES ('u1', 'Uji', 'u@nadi.test')").run()
    for (const [id, type, deletedAt] of [
      ['ritel', 'retail', null],
      ['fesyen', 'fashion', 1],
      ['kopi', 'coffee_shop', null]
    ] as const) {
      await DB.prepare(
        'INSERT INTO workspaces (id, owner_id, name, slug, business_type, deleted_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
        .bind(id, 'u1', id, id, type, deletedAt)
        .run()
    }

    await applyD1Migrations(DB, TEST_MIGRATIONS)

    const rows = await DB.prepare(
      'SELECT id, business_type AS type, business_type_label AS label FROM workspaces ORDER BY id'
    ).all()
    expect(rows.results).toEqual([
      { id: 'fesyen', type: 'culinary', label: null },
      { id: 'kopi', type: 'coffee_shop', label: null },
      { id: 'ritel', type: 'culinary', label: null }
    ])
  })
})
