import type { AuthSession } from './types'
import MenuManagement from './MenuManagement'
import Dashboard from './Dashboard'
import OrderHistory from './OrderHistory'
import KitchenDisplay from './KitchenDisplay'
import { useEffect, useState } from 'react'
import { apiRequest } from './api'
import type {
  Category,
  Product,
  CartItem,
  OrderResponse
} from './types'
import './App.css'


const money = (amount: number) =>
  new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency: 'CAD'
  }).format(amount)

function App({
  session,
  onLogout
}: {
  session: AuthSession
  onLogout: () => void
}) {
  //const [view, setView] = useState<'pos' | 'kitchen' | 'history' | 'dashboard' | 'menu'>('pos')
  const [view, setView] = useState<
  'pos' | 'kitchen' | 'history' | 'dashboard' | 'menu'
> (
  session.role === 'Kitchen' ? 'kitchen' : 'pos'
  )

  const canUsePos =
  session.role === 'Cashier' ||
  session.role === 'Manager'

  const canUseKitchen =
  session.role === 'Kitchen' ||
  session.role === 'Manager'

  const canManage =
  session.role === 'Manager'

  const [categories, setCategories] = useState<Category[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [cart, setCart] = useState<CartItem[]>([])

  const [selectedCategory, setSelectedCategory] = useState(0)
  const [search, setSearch] = useState('')
  const [orderType, setOrderType] = useState('Takeaway')
  const [paymentMethod, setPaymentMethod] = useState('Card')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [menuError, setMenuError] = useState('')
  const [checkoutError, setCheckoutError] = useState('')
  const [receipt, setReceipt] = useState<OrderResponse | null>(null)

  // Retrieve menu data from the backend
  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      apiRequest<Category[]>('/api/categories', {
        signal: controller.signal
      }),
      apiRequest<Product[]>('/api/products?availableOnly=true', {
        signal: controller.signal
      })
    ])
      .then(([categoryData, productData]) => {
        setCategories(categoryData)
        setProducts(productData)
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted) {
          setMenuError(error.message)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [])

  // Filter products by category and search text
  const filteredProducts = products.filter(product =>
    (selectedCategory === 0 ||
      product.categoryId === selectedCategory) &&
    product.name.toLowerCase().includes(search.toLowerCase())
  )

  // Add products to shopping cart
  function addToCart(product: Product) {
    setCart(previous => {
      const existing = previous.find(
        item => item.product.id === product.id
      )

      if (existing) {
        return previous.map(item =>
          item.product.id === product.id
            ? {
                ...item,
                quantity: Math.min(100, item.quantity + 1)
              }
            : item
        )
      }

      return [...previous, { product, quantity: 1 }]
    })
  }

  // Adjust quantity or remove an item
  function changeQuantity(productId: number, change: number) {
    setCart(previous =>
      previous
        .map(item =>
          item.product.id === productId
            ? {
                ...item,
                quantity: Math.min(100, item.quantity + change)
              }
            : item
        )
        .filter(item => item.quantity > 0)
    )
  }

  // Calculate estimated totals using integer cents
  const subtotalCents = cart.reduce(
    (sum, item) =>
      sum + Math.round(item.product.price * 100) * item.quantity,
    0
  )

  const taxCents = Math.round(subtotalCents * 13 / 100)
  const totalCents = subtotalCents + taxCents

  // Send order to ASP.NET Core
  async function checkout() {
    if (cart.length === 0 || submitting) return

    setSubmitting(true)
    setCheckoutError('')
    setReceipt(null)

    try {
      const order = await apiRequest<OrderResponse>('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          orderType,
          paymentMethod,
          items: cart.map(item => ({
            productId: item.product.id,
            quantity: item.quantity
          }))
        })
      })

      setReceipt(order)
      setCart([])
    } catch (error) {
      setCheckoutError(
        error instanceof Error ? error.message : 'Checkout failed.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <header className="topbar">
        <h1>Restaurant POS Lite</h1>

        
      <nav className="top-nav">
        {canUsePos && (
          <button
            className={view === 'pos' ? 'selected' : ''}
            onClick={() => setView('pos')}
          >
            Point of Sale
          </button>
        )}

        {canUseKitchen && (
          <button
            className={view === 'kitchen' ? 'selected' : ''}
            onClick={() => setView('kitchen')}
          >
            Kitchen Display
          </button>
        )}

        {canUsePos && (
          <button
            className={view === 'history' ? 'selected' : ''}
            onClick={() => setView('history')}
          >
            Order History
          </button>
        )}

        {canManage && (
          <button
            className={view === 'dashboard' ? 'selected' : ''}
            onClick={() => setView('dashboard')}
          >
            Dashboard
          </button>
        )}

        {canManage && (
          <button
            className={view === 'menu' ? 'selected' : ''}
            onClick={() => setView('menu')}
          >
            Menu Management
          </button>
        )}
      </nav>

        <div className="session-controls">
        <div>
          <strong>{session.username}</strong>
          <span>{session.role}</span>
        </div>

        <button
          className="logout-button"
          onClick={onLogout}
        >
          Logout
        </button>
      </div>
      </header>

      {view === 'pos' ? (
        <main className="pos-layout">
        <section className="menu-panel">
          <h2>Menu</h2>

          <input
            className="search-input"
            placeholder="Search menu items..."
            aria-label="Search menu items"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          <div className="categories">
            <button
              className={selectedCategory === 0 ? 'active' : ''}
              onClick={() => setSelectedCategory(0)}
            >
              All Items
            </button>

            {categories.map(category => (
              <button
                key={category.id}
                className={
                  selectedCategory === category.id ? 'active' : ''
                }
                onClick={() => setSelectedCategory(category.id)}
              >
                {category.name}
              </button>
            ))}
          </div>

          {loading && <p>Loading menu...</p>}
          {menuError && <p className="error">{menuError}</p>}

          {!loading && !menuError && filteredProducts.length === 0 && (
            <p>No products found.</p>
          )}

          <div className="product-grid">
            {filteredProducts.map(product => (
              <article className="product-card" key={product.id}>
                <small>{product.categoryName}</small>
                <h3>{product.name}</h3>
                <strong>{money(product.price)}</strong>

                <button
                  disabled={submitting}
                  onClick={() => addToCart(product)}
                >
                  + Add
                </button>
              </article>
            ))}
          </div>
        </section>

        <aside className="cart-panel">
          <h2>Current Order</h2>

          <label>Order type</label>
          <select
            value={orderType}
            disabled={submitting}
            onChange={e => setOrderType(e.target.value)}
          >
            <option value="DineIn">Dine-in</option>
            <option value="Takeaway">Takeaway</option>
            <option value="DriveThru">Drive-thru</option>
          </select>

          <div className="cart-items">
            {cart.length === 0 && (
              <p className="muted">Your cart is empty.</p>
            )}

            {cart.map(item => (
              <div className="cart-item" key={item.product.id}>
                <div>
                  <h4>{item.product.name}</h4>
                  <small>{money(item.product.price)} each</small>

                  <div className="quantity">
                    <button
                      disabled={submitting}
                      onClick={() => changeQuantity(item.product.id, -1)}
                    >
                      −
                    </button>

                    <span>{item.quantity}</span>

                    <button
                      disabled={submitting || item.quantity >= 100}
                      onClick={() => changeQuantity(item.product.id, 1)}
                    >
                      +
                    </button>
                  </div>
                </div>

                <strong>
                  {money(item.product.price * item.quantity)}
                </strong>
              </div>
            ))}
          </div>

          <div className="totals">
            <div>
              <span>Subtotal</span>
              <span>{money(subtotalCents / 100)}</span>
            </div>

            <div>
              <span>Demo tax (13%)</span>
              <span>{money(taxCents / 100)}</span>
            </div>

            <div className="grand-total">
              <span>Total</span>
              <span>{money(totalCents / 100)}</span>
            </div>
          </div>

          <label>Payment method (simulated)</label>
          <select
            value={paymentMethod}
            disabled={submitting}
            onChange={e => setPaymentMethod(e.target.value)}
          >
            <option value="Card">Card</option>
            <option value="Cash">Cash</option>
          </select>

          <button
            className="checkout"
            disabled={cart.length === 0 || submitting}
            onClick={checkout}
          >
            {submitting ? 'Processing...' : 'Place Order'}
          </button>

          {checkoutError && (
            <p className="error" role="alert">{checkoutError}</p>
          )}

          {receipt && (
            <div className="success" role="status">
              <strong>Order #{receipt.id} created!</strong>
              <p>{money(receipt.total)} · Sent to kitchen</p>
            </div>
          )}
        </aside>
      </main>
) : view === 'kitchen' ? (
  <KitchenDisplay />
) : view === 'history' ? (
  <OrderHistory />
) : view === 'dashboard' ? (
  <Dashboard />
) : (
  <MenuManagement />
)}
    </>
  )
}

export default App