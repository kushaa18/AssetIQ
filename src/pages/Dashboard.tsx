import { Link } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { supabase, isSupabaseConfigured, supabaseUrl, supabaseAnonKey } from '../lib/supabaseClient'
import Inventory from './Inventory'
import IssuePage from './IssuePage'
import ReturnPage from './ReturnPage'
import ProductsPage from './ProductsPage'

function StatCard({ title, value, hint }: { title: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-950/60 p-5 hover:bg-neutral-900/60 transition-colors">
      <div className="text-xs text-neutral-400">{title}</div>
      <div className="mt-1 text-2xl font-bold">{value}</div>
      {hint ? <div className="mt-2 text-xs text-neutral-500">{hint}</div> : null}
    </div>
  )
}

function MobileActivityList({ rows }: { rows: ActivityRow[] }) {
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div key={r.code} className="rounded-lg border border-neutral-800 bg-neutral-950/60 p-3">
          <div className="flex items-center justify-between">
            <div className="font-mono text-sm">{r.code}</div>
            <span className={`px-2 py-0.5 text-[11px] rounded ${r.status === 'Issued' ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'}`}>{r.status}</span>
          </div>
          <div className="mt-1 text-sm">{r.product}</div>
          <div className="mt-1 text-xs text-neutral-400">{r.holder} • {r.updated}</div>
        </div>
      ))}
    </div>
  )
}

function Topbar({
  onMenuClick,
  onNavigate,
  onExportCSV,
}: {
  onMenuClick: () => void
  onNavigate: (page: string) => void
  onExportCSV: () => void
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        {/* Mobile menu button */}
        <button
          className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-md border border-neutral-800 hover:bg-neutral-900"
          onClick={onMenuClick}
          aria-label="Open Menu"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-neutral-300">
            <path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <div className="h-8 w-8 rounded-sm bg-brand flex items-center justify-center">
          <div className="h-4 w-4 bg-neutral-900 rotate-45" />
        </div>
        <div>
          <div className="font-semibold">ScanSetu</div>
          <div className="text-xs text-neutral-400">Lab Inventory Dashboard</div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={onExportCSV}
          className="hidden sm:inline-flex px-3 py-2 rounded-md border border-neutral-800 text-sm hover:bg-neutral-900"
        >
          Export CSV
        </button>
        <Link to="/" className="px-3 py-2 rounded-md bg-neutral-200 text-neutral-900 text-sm font-medium hover:opacity-90">
          Home
        </Link>
      </div>
    </div>
  )
}

function Sidebar({ currentPage, onNavigate }: { currentPage: string; onNavigate: (page: string) => void }) {
  const items = [
    { name: 'Overview', page: 'overview' },
    { name: 'Inventory', page: 'inventory' },
    { name: 'Issue', page: 'issue' },
    { name: 'Return', page: 'return' },
    { name: 'Products', page: 'products' },
  ]
  return (
    <aside className="w-60 shrink-0 border-r border-neutral-800 hidden md:block">
      <div className="p-4">
        <div className="text-xs uppercase tracking-widest text-neutral-500">Navigation</div>
        <div className="mt-3 space-y-1">
          {items.map((it) => (
            <button
              key={it.name}
              onClick={() => onNavigate(it.page)}
              className={`w-full text-left px-3 py-2 rounded-md text-sm border ${
                currentPage === it.page
                  ? 'bg-neutral-900/70 border-neutral-800 text-white'
                  : 'border-transparent hover:border-neutral-800 hover:bg-neutral-900/50'
              }`}
            >
              {it.name}
            </button>
          ))}
        </div>
      </div>
      <div className="p-4 border-t border-neutral-800">
        <div className="text-xs text-neutral-500">Quick Actions</div>
        <div className="mt-3 grid grid-cols-1 gap-2">
          <button
            onClick={() => onNavigate('issue')}
            className="px-3 py-2 rounded-md bg-brand text-neutral-950 text-sm font-semibold"
          >
            Scan to Issue
          </button>
          <button
            onClick={() => onNavigate('return')}
            className="px-3 py-2 rounded-md border border-neutral-800 text-sm"
          >
            Scan to Return
          </button>
          <button
            onClick={() => onNavigate('products')}
            className="px-3 py-2 rounded-md border border-neutral-800 text-sm"
          >
            Add Product
          </button>
        </div>
      </div>
    </aside>
  )
}

type ActivityRow = {
  code: string
  product: string
  holder: string
  status: 'Issued' | 'In Stock'
  updated: string
  due_at?: string
}

function Table({ rows }: { rows: ActivityRow[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-neutral-800">
      <div className="min-w-[900px]">
        <div className="grid grid-cols-12 bg-neutral-950/80 px-4 py-2 text-xs text-neutral-400">
          <div className="col-span-2">Item Code</div>
          <div className="col-span-2">Product</div>
          <div className="col-span-2">Holder</div>
          <div className="col-span-2">Status</div>
          <div className="col-span-2">Due Date</div>
          <div className="col-span-2 text-right">Updated</div>
        </div>
        {rows.map((r, idx) => (
          <div key={r.code} className={`grid grid-cols-12 px-4 py-3 text-sm ${idx % 2 === 0 ? 'bg-neutral-950/40' : ''} hover:bg-neutral-900/60` }>
            <div className="col-span-2 font-mono">{r.code}</div>
            <div className="col-span-2">{r.product}</div>
            <div className="col-span-2">{r.holder}</div>
            <div className="col-span-2">
              <span className={`px-2 py-0.5 text-xs rounded ${r.status === 'Issued' ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'}`}>{r.status}</span>
            </div>
            <div className="col-span-2 text-neutral-400">{r.due_at ? new Date(r.due_at).toLocaleDateString() : '-'}</div>
            <div className="col-span-2 text-right text-neutral-400">{r.updated}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const [currentPage, setCurrentPage] = useState('overview')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [overviewSearch, setOverviewSearch] = useState('')
  const [stats, setStats] = useState({
    totalProducts: 0,
    itemsInStock: 0,
    currentlyIssued: 0,
    overdue: 0,
  })
  const [activity, setActivity] = useState<ActivityRow[]>([])

  useEffect(() => {
    loadDashboardData()
  }, [])

  async function loadDashboardData() {
    if (!isSupabaseConfigured()) return
    try {
      // Stats via direct REST API calls
      const headers = {
        'apikey': supabaseAnonKey,
        'Content-Type': 'application/json',
        'Prefer': 'count=exact',
      }
      
      const [productRes, inStockRes, issuedRes, overdueRes] = await Promise.all([
        fetch(`${supabaseUrl}/rest/v1/products?select=*`, { headers }),
        fetch(`${supabaseUrl}/rest/v1/items?status=eq.in_stock&select=*`, { headers }),
        fetch(`${supabaseUrl}/rest/v1/items?status=eq.issued&select=*`, { headers }),
        fetch(`${supabaseUrl}/rest/v1/assignments?status=eq.issued&due_at=lt.${new Date().toISOString()}&select=*`, { headers }),
      ])

      const productCount = parseInt(productRes.headers.get('content-range')?.split('/')[1] ?? '0', 10)
      const inStockCount = parseInt(inStockRes.headers.get('content-range')?.split('/')[1] ?? '0', 10)
      const issuedCount = parseInt(issuedRes.headers.get('content-range')?.split('/')[1] ?? '0', 10)
      const overdueCount = parseInt(overdueRes.headers.get('content-range')?.split('/')[1] ?? '0', 10)

      setStats({
        totalProducts: productCount,
        itemsInStock: inStockCount,
        currentlyIssued: issuedCount,
        overdue: overdueCount,
      })

      // Recent activity: fetch from view via direct REST API
      try {
        const recentUrl = `${supabaseUrl}/rest/v1/recent_activity?select=*&order=updated.desc&limit=6`
        console.log('[loadDashboardData] Fetching recent activity from:', recentUrl)
        const recentResponse = await fetch(recentUrl, {
          headers: {
            'apikey': supabaseAnonKey,
            'Content-Type': 'application/json',
          },
        })
        console.log('[loadDashboardData] Recent activity response status:', recentResponse.status)
        
        const recentText = await recentResponse.text()
        console.log('[loadDashboardData] Recent activity response length:', recentText.length)
        console.log('[loadDashboardData] Recent activity response text:', recentText.substring(0, 200))
        let recent = null
        if (recentText) {
          try {
            recent = JSON.parse(recentText)
            console.log('[loadDashboardData] Parsed recent activity:', recent)
          } catch (e) {
            console.warn('Failed to parse recent_activity response:', e)
          }
        }
        
        if (Array.isArray(recent) && recent.length > 0) {
          const rows: ActivityRow[] = recent.map((r: any) => ({
            code: r.code,
            product: r.product,
            holder: r.holder ?? '-',
            status: (r.status === 'issued' ? 'Issued' : 'In Stock') as ActivityRow['status'],
            updated: new Date(r.updated).toLocaleString(),
            due_at: r.due_at,
          }))
          console.log('[loadDashboardData] Mapped activity rows:', rows)
          setActivity(rows)
        } else {
          console.warn('[loadDashboardData] No recent activity found')
          setActivity([])
        }
      } catch (e) {
        console.warn('Recent activity fetch failed:', e)
        setActivity([])
      }
    } catch (e) {
      console.warn('Supabase fetch failed:', e)
      setActivity([])
    }
  }

  async function handleExportCSV() {
    try {
      // Fetch all items and products via REST API
      const headers = {
        'apikey': supabaseAnonKey,
        'Content-Type': 'application/json',
      }
      
      const itemsRes = await fetch(`${supabaseUrl}/rest/v1/items?select=*&order=code.asc`, { headers })
      const itemsText = await itemsRes.text()
      let items = []
      if (itemsText) {
        try {
          items = JSON.parse(itemsText)
        } catch (e) {
          console.error('Failed to parse items:', e)
        }
      }

      const productsRes = await fetch(`${supabaseUrl}/rest/v1/products?select=*`, { headers })
      const productsText = await productsRes.text()
      let products: any = {}
      if (productsText) {
        try {
          const productList = JSON.parse(productsText)
          products = Object.fromEntries(productList.map((p: any) => [p.id, p]))
        } catch (e) {
          console.error('Failed to parse products:', e)
        }
      }

      // For each item, fetch the latest assignment
      const itemsWithAssignments = await Promise.all(
        items.map(async (item: any) => {
          const assignRes = await fetch(
            `${supabaseUrl}/rest/v1/assignments?item_id=eq.${item.id}&select=*&order=issued_at.desc&limit=1`,
            { headers }
          )
          const assignText = await assignRes.text()
          let assignment = null
          if (assignText) {
            try {
              const assignData = JSON.parse(assignText)
              assignment = assignData?.[0] || null
            } catch (e) {
              console.error('Failed to parse assignment:', e)
            }
          }

          // Fetch user details if assignment exists
          let user = null
          if (assignment?.user_id) {
            const userRes = await fetch(
              `${supabaseUrl}/rest/v1/users?id=eq.${assignment.user_id}&select=*`,
              { headers }
            )
            const userText = await userRes.text()
            if (userText) {
              try {
                const userData = JSON.parse(userText)
                user = userData?.[0] || null
              } catch (e) {
                console.error('Failed to parse user:', e)
              }
            }
          }

          return {
            ...item,
            product: products[item.product_id],
            assignment,
            user,
          }
        })
      )

      // Format CSV
      const csvHeaders = ['Code', 'Product', 'SKU', 'Status', 'Holder', 'Issued At', 'Returned At']
      const rows = itemsWithAssignments.map((item: any) => [
        item.code,
        item.product?.name || '',
        item.product?.sku || '',
        item.status,
        item.user?.full_name || item.user?.email || '',
        item.assignment?.issued_at ? new Date(item.assignment.issued_at).toLocaleString() : '',
        item.assignment?.returned_at ? new Date(item.assignment.returned_at).toLocaleString() : '',
      ])

      const csvContent = [csvHeaders, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n')
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
      const link = document.createElement('a')
      const url = URL.createObjectURL(blob)
      link.setAttribute('href', url)
      link.setAttribute('download', `scansetu-inventory-${new Date().toISOString().split('T')[0]}.csv`)
      link.style.visibility = 'hidden'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } catch (err: any) {
      console.error('CSV export error:', err)
      alert(`Failed to export CSV: ${err?.message ?? 'Unknown error'}`)
    }
  }

  function renderPage() {
    switch (currentPage) {
      case 'inventory':
        return <Inventory />
      case 'issue':
        return <IssuePage />
      case 'return':
        return <ReturnPage />
      case 'products':
        return <ProductsPage />
      case 'overview':
      default:
        return renderOverview()
    }
  }

  function renderOverview() {
    const filteredActivity = activity.filter(row => {
      const q = overviewSearch.toLowerCase()
      return row.code.toLowerCase().includes(q) || row.product.toLowerCase().includes(q) || row.holder.toLowerCase().includes(q)
    })

    return (
      <>
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
          <StatCard title="Total Products" value={stats.totalProducts} />
          <StatCard title="Items in Stock" value={stats.itemsInStock} />
          <StatCard title="Currently Issued" value={stats.currentlyIssued} />
          <StatCard title="Overdue" value={stats.overdue} />
        </div>
        <div className="mt-4 md:mt-6">
          <div>
            <div className="flex flex-col gap-3 mb-4">
              <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                <h2 className="text-lg font-semibold whitespace-nowrap">Recent Activity {overviewSearch && `(${filteredActivity.length})`}</h2>
                <button
                  onClick={() => setCurrentPage('inventory')}
                  className="text-sm text-neutral-300 hover:text-white hidden sm:inline-flex self-end"
                >
                  View all
                </button>
              </div>
              <input
                type="text"
                placeholder="Search activity..."
                value={overviewSearch}
                onChange={(e) => setOverviewSearch(e.currentTarget.value)}
                className="w-full px-3 py-2 rounded-md border border-neutral-800 bg-neutral-950 text-sm outline-none focus:border-neutral-700"
              />
            </div>
            <div className="hidden md:block">
              <Table rows={filteredActivity} />
            </div>
            <div className="md:hidden">
              <MobileActivityList rows={filteredActivity} />
            </div>
          </div>
        </div>
      </>
    )
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      {/* Mobile drawer overlay */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 md:hidden" aria-hidden onClick={() => setMobileNavOpen(false)}>
          <div className="absolute inset-0 bg-black/50" />
          <div className="absolute left-0 top-0 h-full w-72 max-w-[80%] bg-neutral-950 border-r border-neutral-800 p-4 overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-sm bg-brand flex items-center justify-center">
                  <div className="h-3.5 w-3.5 bg-neutral-900 rotate-45" />
                </div>
                <div className="font-semibold">Menu</div>
              </div>
              <button
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-neutral-800 hover:bg-neutral-900"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close Menu"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="text-neutral-300">
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            <div className="mt-4">
              <div className="text-xs uppercase tracking-widest text-neutral-500">Navigation</div>
              <div className="mt-3 space-y-1">
                {[
                  { name: 'Overview', page: 'overview' },
                  { name: 'Inventory', page: 'inventory' },
                  { name: 'Issue', page: 'issue' },
                  { name: 'Return', page: 'return' },
                  { name: 'Products', page: 'products' },
                ].map((item) => (
                  <button
                    key={item.name}
                    onClick={() => {
                      setCurrentPage(item.page)
                      setMobileNavOpen(false)
                    }}
                    className={`w-full text-left px-3 py-2 rounded-md text-sm border ${
                      currentPage === item.page
                        ? 'bg-neutral-900/70 border-neutral-800 text-white'
                        : 'border-transparent hover:border-neutral-800 hover:bg-neutral-900/50'
                    }`}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
              <div className="mt-6 text-xs text-neutral-500">Quick Actions</div>
              <div className="mt-3 grid grid-cols-1 gap-2">
                <button
                  onClick={() => {
                    setCurrentPage('issue')
                    setMobileNavOpen(false)
                  }}
                  className="px-3 py-2 rounded-md bg-brand text-neutral-950 text-sm font-semibold"
                >
                  Scan to Issue
                </button>
                <button
                  onClick={() => {
                    setCurrentPage('return')
                    setMobileNavOpen(false)
                  }}
                  className="px-3 py-2 rounded-md border border-neutral-800 text-sm"
                >
                  Scan to Return
                </button>
                <button
                  onClick={() => {
                    setCurrentPage('products')
                    setMobileNavOpen(false)
                  }}
                  className="px-3 py-2 rounded-md border border-neutral-800 text-sm"
                >
                  Add Product
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      <div className="mx-auto max-w-7xl px-4 py-4 md:py-6">
        <Topbar
          onMenuClick={() => setMobileNavOpen(true)}
          onNavigate={setCurrentPage}
          onExportCSV={handleExportCSV}
        />
        <div className="mt-4 md:mt-6 flex gap-6">
          <Sidebar currentPage={currentPage} onNavigate={setCurrentPage} />
          <main className="flex-1">{renderPage()}</main>
        </div>
      </div>
    </div>
  )
}
