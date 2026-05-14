import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, supabaseUrl, supabaseAnonKey } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import BarcodeScanner from '../components/BarcodeScanner'
import { issueItem } from '../lib/inventoryUtils'

type MyItem = {
  code: string
  product: string
  status: 'Issued' | 'In Stock'
  issued_at: string | null
  due_at: string | null
}

export default function StudentDashboard() {
  const { profile, user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [stats, setStats] = useState({ myItems: 0, overdue: 0 })
  const [items, setItems] = useState<MyItem[]>([])

  const [scannerOpen, setScannerOpen] = useState(false)
  const [manualCode, setManualCode] = useState('')
  const [loadingIssue, setLoadingIssue] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [dueDate, setDueDate] = useState('')

  async function loadMyItems(showLoading = true) {
    let timeoutId: any = null
    try {
      if (showLoading) setLoading(true)
      setError('')
      
      // Add timeout guard to prevent infinite loading
      timeoutId = setTimeout(() => {
        console.warn('loadMyItems timeout - clearing loading state')
        setLoading(false)
      }, 5000)
      
      // Get user ID from context instead of calling supabase.auth.getUser() which hangs
      if (!user?.id) {
        console.log('[loadMyItems] No user in context')
        setItems([])
        setStats({ myItems: 0, overdue: 0 })
        return
      }
      
      const uid = user.id
      console.log('[loadMyItems] Got uid from context:', uid)

      // Fetch user record via REST API
      console.log('[loadMyItems] Fetching user record...')
      const userUrl = `${supabaseUrl}/rest/v1/users?auth_user_id=eq.${encodeURIComponent(uid)}&select=id&limit=1`
      const userRes = await fetch(userUrl, {
        headers: {
          'apikey': supabaseAnonKey,
          'Content-Type': 'application/json',
        },
      })
      console.log('[loadMyItems] User response status:', userRes.status)
      
      const userText = await userRes.text()
      let userRecord = null
      if (userText) {
        try {
          const userData = JSON.parse(userText)
          userRecord = userData?.[0] || null
        } catch (e) {
          console.error('Failed to parse user record:', e)
        }
      }
      
      console.log('[loadMyItems] User record:', userRecord)
      if (!userRecord) {
        setItems([])
        setStats({ myItems: 0, overdue: 0 })
        return
      }

      // Fetch assignments via REST API
      console.log('[loadMyItems] Fetching assignments for user_id:', userRecord.id)
      const assignUrl = `${supabaseUrl}/rest/v1/assignments?user_id=eq.${userRecord.id}&select=*&order=issued_at.desc`
      console.log('[loadMyItems] Assignment URL:', assignUrl)
      const assignRes = await fetch(assignUrl, {
        headers: {
          'apikey': supabaseAnonKey,
          'Content-Type': 'application/json',
        },
      })
      console.log('[loadMyItems] Assignments response status:', assignRes.status)
      
      const assignText = await assignRes.text()
      let data = []
      if (assignText) {
        try {
          data = JSON.parse(assignText)
        } catch (e) {
          console.error('Failed to parse assignments:', e)
          data = []
        }
      }
      
      console.log('[loadMyItems] Got', data.length, 'assignments')

      // Fetch all items and products at once for better performance
      const itemIds = data.map((d: any) => d.item_id).filter(Boolean)
      console.log('[loadMyItems] Item IDs to fetch:', itemIds)
      let items: any = {}
      let products: any = {}
      
      if (itemIds.length > 0) {
        try {
          // Fetch all items
          console.log('[loadMyItems] Fetching items...')
          const itemUrl = `${supabaseUrl}/rest/v1/items?id=in.(${itemIds.join(',')})`
          console.log('[loadMyItems] Item URL:', itemUrl)
          const itemRes = await fetch(itemUrl, {
            headers: {
              'apikey': supabaseAnonKey,
              'Content-Type': 'application/json',
            },
          })
          console.log('[loadMyItems] Items response status:', itemRes.status)
          const itemText = await itemRes.text()
          console.log('[loadMyItems] Items response length:', itemText.length)
          if (itemText) {
            try {
              const itemList = JSON.parse(itemText)
              console.log('[loadMyItems] Parsed', itemList.length, 'items')
              items = Object.fromEntries(itemList.map((i: any) => [i.id, i]))
              
              // Fetch all products for these items
              const productIds = itemList.map((i: any) => i.product_id).filter(Boolean)
              console.log('[loadMyItems] Product IDs to fetch:', productIds)
              if (productIds.length > 0) {
                console.log('[loadMyItems] Fetching products...')
                const prodUrl = `${supabaseUrl}/rest/v1/products?id=in.(${productIds.join(',')})`
                const prodRes = await fetch(prodUrl, {
                  headers: {
                    'apikey': supabaseAnonKey,
                    'Content-Type': 'application/json',
                  },
                })
                console.log('[loadMyItems] Products response status:', prodRes.status)
                const prodText = await prodRes.text()
                console.log('[loadMyItems] Products response length:', prodText.length)
                if (prodText) {
                  try {
                    const prodList = JSON.parse(prodText)
                    console.log('[loadMyItems] Parsed', prodList.length, 'products')
                    products = Object.fromEntries(prodList.map((p: any) => [p.id, p]))
                  } catch (e) {
                    console.error('Failed to parse products:', e)
                  }
                }
              }
            } catch (e) {
              console.error('Failed to parse items:', e)
            }
          }
        } catch (e) {
          console.error('Failed to fetch items/products:', e)
        }
      } else {
        console.log('[loadMyItems] No items to fetch')
      }
      
      console.log('[loadMyItems] Mapping assignments to items...')

      // Map assignments to items
      const list: MyItem[] = (data || []).map((row: any) => {
        const item = items[row.item_id]
        const product = item ? products[item.product_id] : null
        return {
          code: item?.code ?? '-',
          product: product?.name ?? '-',
          status: row.status === 'issued' ? 'Issued' : 'In Stock',
          issued_at: row.issued_at,
          due_at: row.due_at,
        }
      })
      
      console.log('[loadMyItems] Mapped to', list.length, 'items')
      setItems(list)
      const myItems = list.filter((i) => i.status === 'Issued').length
      const nowISO = new Date().toISOString()
      const overdue = list.filter((i) => i.status === 'Issued' && i.due_at && i.due_at < nowISO).length
      console.log('[loadMyItems] Stats:', { myItems, overdue })
      setStats({ myItems, overdue })
      console.log('[loadMyItems] Completed successfully')
    } catch (e: any) {
      console.error('loadMyItems error:', e)
      setError(e?.message ?? 'Failed to load your items.')
    } finally {
      if (timeoutId) clearTimeout(timeoutId)
      if (showLoading) setLoading(false)
    }
  }

  useEffect(() => {
    void loadMyItems(true)
  }, [])

  async function handleIssue(code: string) {
    if (!user) {
      setMessage({ type: 'error', text: 'You must be logged in to issue items' })
      return
    }

    setLoadingIssue(true)
    setMessage(null)

    try {
      console.log('[handleIssue] dueDate state:', dueDate)
      let due: Date | undefined = undefined
      if (dueDate) {
        // dueDate is in YYYY-MM-DD format from date input
        // Parse it and set time to end of day (23:59)
        const [year, month, day] = dueDate.split('-')
        due = new Date(parseInt(year), parseInt(month) - 1, parseInt(day), 23, 59, 0)
      }
      console.log('[handleIssue] parsed due date:', due)
      const result = await Promise.race([
        issueItem(code, user.id, due),
        new Promise<{ success: false; error: string }>((resolve) =>
          setTimeout(() => resolve({ success: false, error: 'Issue request timed out. Please try again.' }), 12000)
        ),
      ])

      if (result.success) {
        setMessage({ type: 'success', text: `Item "${code}" issued successfully!` })
        setManualCode('')
        setDueDate('')
        setScannerOpen(false)
        // Refresh in background; do not block button state.
        void loadMyItems(false)
      } else {
        setMessage({ type: 'error', text: result.error ?? 'Failed to issue item' })
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message ?? 'Unknown error occurred' })
    } finally {
      setLoadingIssue(false)
    }
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="mx-auto max-w-7xl p-4 md:p-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold">My Items</h1>
          <div className="flex gap-2">
            <button
              className="px-3 py-2 rounded-md bg-brand text-neutral-950 text-sm font-semibold"
              onClick={() => setScannerOpen(true)}
            >
              Scan to Issue
            </button>
            <Link
              to="/"
              className="px-3 py-2 rounded-md border border-neutral-800 text-neutral-100 text-sm font-semibold hover:bg-neutral-900"
            >
              Home
            </Link>
          </div>
        </div>

        {message && (
          <div
            className={`mt-4 p-3 rounded ${
              message.type === 'success'
                ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400'
                : 'bg-amber-500/10 border border-amber-500/30 text-amber-400'
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="mt-4 rounded-lg border border-neutral-800 bg-neutral-950/60 p-4">
          <h2 className="text-sm font-semibold mb-3">Issue New Item</h2>
          <div className="grid md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-neutral-300 mb-1">Item Code</label>
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                placeholder="e.g., SPNA1"
                className="w-full px-3 py-2 rounded-md bg-neutral-950 border border-neutral-800 outline-none font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-300 mb-1">Due Date (Optional)</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-neutral-950 border border-neutral-800 outline-none text-sm"
              />
            </div>
          </div>
          <button
            onClick={() => handleIssue(manualCode)}
            disabled={!manualCode || loadingIssue}
            className="mt-3 w-full px-4 py-2 rounded-md bg-brand text-neutral-950 text-sm font-semibold hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loadingIssue ? 'Issuing...' : 'Issue Item'}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
          <div className="rounded-lg border border-neutral-800 bg-neutral-950/60 p-5"><div className="text-xs text-neutral-400">Currently Issued</div><div className="mt-1 text-2xl font-bold">{stats.myItems}</div></div>
          <div className="rounded-lg border border-neutral-800 bg-neutral-950/60 p-5"><div className="text-xs text-neutral-400">Overdue</div><div className="mt-1 text-2xl font-bold">{stats.overdue}</div></div>
        </div>

        <div className="mt-6">
          <h2 className="text-lg font-semibold mb-3">Your Recent Activity</h2>
          {loading ? (
            <div className="text-neutral-400">Loading…</div>
          ) : error ? (
            <div className="text-amber-400">{error}</div>
          ) : items.length === 0 ? (
            <div className="text-neutral-400">No records yet.</div>
          ) : (
            <div className="space-y-2 md:hidden">
              {items.map((r, idx) => (
                <div key={idx} className="rounded-lg border border-neutral-800 bg-neutral-950/60 p-3">
                  <div className="flex items-center justify-between">
                    <div className="font-mono text-sm">{r.code}</div>
                    <span className={`px-2 py-0.5 text-[11px] rounded ${r.status === 'Issued' ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'}`}>{r.status}</span>
                  </div>
                  <div className="mt-1 text-sm">{r.product}</div>
                  <div className="mt-1 text-xs text-neutral-400">Issued: {r.issued_at ? new Date(r.issued_at).toLocaleString() : '-'}{r.due_at ? ` • Due: ${new Date(r.due_at).toLocaleString()}` : ''}</div>
                </div>
              ))}
            </div>
          )}

          <div className="hidden md:block overflow-x-auto rounded-lg border border-neutral-800 mt-2">
            <table className="w-full text-sm">
              <thead className="bg-neutral-900/40 text-neutral-300">
                <tr>
                  <th className="text-left px-4 py-2">Code</th>
                  <th className="text-left px-4 py-2">Product</th>
                  <th className="text-left px-4 py-2">Status</th>
                  <th className="text-left px-4 py-2">Issued</th>
                  <th className="text-left px-4 py-2">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800/80">
                {items.map((r, idx) => (
                  <tr key={idx}>
                    <td className="px-4 py-2 font-mono">{r.code}</td>
                    <td className="px-4 py-2">{r.product}</td>
                    <td className="px-4 py-2">{r.status}</td>
                    <td className="px-4 py-2">{r.issued_at ? new Date(r.issued_at).toLocaleString() : '-'}</td>
                    <td className="px-4 py-2">{r.due_at ? new Date(r.due_at).toLocaleString() : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <BarcodeScanner
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={(code) => handleIssue(code)}
        title="Scan Item to Issue"
      />
    </div>
  )
}
