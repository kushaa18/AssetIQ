import { useEffect, useState } from 'react'
import { supabase, supabaseUrl, supabaseAnonKey } from '../lib/supabaseClient'
import BarcodeDisplay from '../components/BarcodeDisplay'

type Item = {
  id: string
  code: string
  status: string
  product: {
    id: string
    name: string
    sku: string
  }
}

export default function Inventory() {
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<'all' | 'in_stock' | 'issued'>('all')
  const [search, setSearch] = useState('')

  useEffect(() => {
    loadItems()
  }, [filter])

  async function loadItems() {
    try {
      setLoading(true)
      setError('')

      // Build REST API URL with filters
      let url = `${supabaseUrl}/rest/v1/items?select=*&order=code.asc`
      if (filter !== 'all') {
        url += `&status=eq.${filter}`
      }

      const headers = {
        'apikey': supabaseAnonKey,
        'Content-Type': 'application/json',
      }

      const itemsRes = await fetch(url, { headers })
      const itemsText = await itemsRes.text()
      let data = []
      if (itemsText) {
        try {
          data = JSON.parse(itemsText)
        } catch (e) {
          console.error('Failed to parse items:', e)
        }
      }

      if (!data || data.length === 0) {
        setItems([])
        setError('No items found in database')
        setLoading(false)
        return
      }

      // Get product IDs and fetch products
      const productIds = [...new Set((data || []).map((d: any) => d.product_id))]
      
      if (productIds.length === 0) {
        setItems([])
        setLoading(false)
        return
      }

      // Fetch products using in() operator
      const productUrl = `${supabaseUrl}/rest/v1/products?id=in.(${productIds.join(',')})&select=*`
      const productsRes = await fetch(productUrl, { headers })
      const productsText = await productsRes.text()
      let products = []
      if (productsText) {
        try {
          products = JSON.parse(productsText)
        } catch (e) {
          console.error('Failed to parse products:', e)
        }
      }

      const prodMap = new Map(products.map((p: any) => [p.id, p]))

      const formattedItems: Item[] = (data || []).map((item: any) => ({
        id: item.id,
        code: item.code,
        status: item.status,
        product: prodMap.get(item.product_id) || { id: '', name: 'Unknown', sku: '' },
      }))

      setItems(formattedItems)
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load items')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="mx-auto max-w-7xl px-4 py-6">
        <div className="flex flex-col gap-4 mb-6 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-bold">Inventory</h1>
          <div className="flex gap-2">
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-2 rounded-md text-sm ${filter === 'all' ? 'bg-brand text-neutral-950' : 'border border-neutral-800'}`}
            >
              All
            </button>
            <button
              onClick={() => setFilter('in_stock')}
              className={`px-3 py-2 rounded-md text-sm ${filter === 'in_stock' ? 'bg-brand text-neutral-950' : 'border border-neutral-800'}`}
            >
              In Stock
            </button>
            <button
              onClick={() => setFilter('issued')}
              className={`px-3 py-2 rounded-md text-sm ${filter === 'issued' ? 'bg-brand text-neutral-950' : 'border border-neutral-800'}`}
            >
              Issued
            </button>
          </div>
        </div>

        <div className="mb-4">
          <input
            type="text"
            placeholder="Search by code or product name..."
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            className="w-full px-3 py-2 rounded-md border border-neutral-800 bg-neutral-950 text-sm outline-none focus:border-neutral-700"
          />
        </div>

        {error && <div className="mb-4 text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded p-3">{error}</div>}

        {loading ? (
          <div className="text-neutral-400">Loading...</div>
        ) : items.length === 0 ? (
          <div className="text-neutral-400">No items found.</div>
        ) : (
          <>
            <div className="text-xs text-neutral-500 mb-3">{items.filter(i => i.code.toLowerCase().includes(search.toLowerCase()) || i.product.name.toLowerCase().includes(search.toLowerCase())).length} items shown</div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {items.filter(item => item.code.toLowerCase().includes(search.toLowerCase()) || item.product.name.toLowerCase().includes(search.toLowerCase())).map((item) => (
                <div key={item.id} className="rounded-lg border border-neutral-800 bg-neutral-950/60 p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="font-mono text-sm font-semibold">{item.code}</div>
                    <span
                      className={`px-2 py-0.5 text-xs rounded ${
                        item.status === 'issued'
                          ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                          : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                      }`}
                    >
                      {item.status === 'issued' ? 'Issued' : 'In Stock'}
                    </span>
                  </div>
                  <div className="text-sm text-neutral-300 mb-3">{item.product.name}</div>
                  <div className="mt-4 overflow-x-auto pb-2">
                    <BarcodeDisplay code={item.code} width={2.2} height={50} fontSize={10} />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

