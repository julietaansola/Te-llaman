import { NextResponse } from 'next/server'
import { adminDb } from '@/lib/db'

export const dynamic = 'force-dynamic'

/** Chequeo de salud: hace una consulta mínima, así también despierta la base si estaba dormida. */
export async function GET() {
  const inicio = Date.now()
  const { error } = await adminDb().from('sedes').select('id', { count: 'exact', head: true })
  return NextResponse.json({ ok: !error, ms: Date.now() - inicio }, { status: error ? 503 : 200, headers: { 'cache-control': 'no-store' } })
}
