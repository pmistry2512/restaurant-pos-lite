import { useEffect, useState } from 'react'
import { apiRequest } from './api'
import type { OrderDetails } from './types'

const money = (amount: number) =>
  new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency: 'CAD'
  }).format(amount)

function OrderHistory() {
  const [orders, setOrders] = useState<OrderDetails[]>([])
  const [status, setStatus] = useState('All')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Retrieve order history
  useEffect(() => {
    const controller = new AbortController()

    const params = new URLSearchParams({ limit: '100' })

    if (status !== 'All') {
      params.set('status', status)
    }

    apiRequest<OrderDetails[]>(
      `/api/orders?${params.toString()}`,
      { signal: controller.signal }
    )
      .then(setOrders)
      .catch((error: Error) => {
        if (!controller.signal.aborted) {
          setError(error.message)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [status, revision])

  const selectedOrder =
    orders.find(order => order.id === selectedId) ?? orders[0]

  return (
    <main className="history-layout">
      <div className="history-heading">
        <div>
          <h2>Order History</h2>
          <small>Latest 100 orders</small>
        </div>

        <div className="history-controls">
          <select
            aria-label="Filter by order status"
            value={status}
            onChange={e => {
              setLoading(true)
              setStatus(e.target.value)
              setError('')
            }}
          >
            <option>All</option>
            <option>Pending</option>
            <option>Preparing</option>
            <option>Ready</option>
            <option>Completed</option>
            <option>Cancelled</option>
          </select>

          <button
            onClick={() => {
              setLoading(true)
              setError('')
              setRevision(previous => previous + 1)
            }}
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="history-content">
        <section className="order-table-panel">
          {loading && <p>Loading orders...</p>}
          {error && <p className="error">{error}</p>}

          {!loading && orders.length === 0 && (
            <p>No orders found.</p>
          )}

          <table className="order-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Date & Time</th>
                <th>Type</th>
                <th>Status</th>
                <th>Total</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {orders.map(order => (
                <tr key={order.id}>
                  <td>#{order.id}</td>
                  <td>
                    {new Date(order.createdAtUtc).toLocaleString('en-CA')}
                  </td>
                  <td>{order.orderType}</td>
                  <td>
                    <span
                      className={`order-status ${order.status.toLowerCase()}`}
                    >
                      {order.status}
                    </span>
                  </td>
                  <td>{money(order.total)}</td>
                  <td>
                    <button
                      className="view-receipt"
                      onClick={() => setSelectedId(order.id)}
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {selectedOrder && (
          <aside className="receipt-panel">
            <h2>Restaurant POS Lite</h2>
            <h3>Receipt #{selectedOrder.id}</h3>

            <p className="muted">
              {new Date(
                selectedOrder.createdAtUtc
              ).toLocaleString('en-CA')}
            </p>

            <p>{selectedOrder.orderType}</p>

            <div className="receipt-items">
              {selectedOrder.items.map(item => (
                <div className="receipt-line" key={item.productId}>
                  <div>
                    <strong>{item.productName}</strong>
                    <small>
                      {item.quantity} × {money(item.unitPrice)}
                    </small>
                  </div>

                  <span>{money(item.lineTotal)}</span>
                </div>
              ))}
            </div>

            <div className="totals">
              <div>
                <span>Subtotal</span>
                <span>{money(selectedOrder.subtotal)}</span>
              </div>

              <div>
                <span>Tax</span>
                <span>{money(selectedOrder.tax)}</span>
              </div>

              <div className="grand-total">
                <span>Total</span>
                <span>{money(selectedOrder.total)}</span>
              </div>
            </div>

            <p>Payment: {selectedOrder.paymentMethod} (Demo)</p>
            <p>Status: {selectedOrder.status}</p>

            <button
              className="checkout print-button"
              onClick={() => window.print()}
            >
              Print Receipt
            </button>
          </aside>
        )}
      </div>
    </main>
  )
}

export default OrderHistory