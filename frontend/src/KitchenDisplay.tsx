import { useCallback, useEffect, useState } from 'react'
import { apiRequest } from './api'
import type { OrderDetails } from './types'

const stages = [
  {
    status: 'Pending',
    title: 'Pending',
    next: 'Preparing',
    action: 'Start Preparing'
  },
  {
    status: 'Preparing',
    title: 'Preparing',
    next: 'Ready',
    action: 'Mark Ready'
  },
  {
    status: 'Ready',
    title: 'Ready',
    next: 'Completed',
    action: 'Complete Order'
  }
] as const

function KitchenDisplay() {
  const [orders, setOrders] = useState<OrderDetails[]>([])
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<number | null>(null)

  const loadOrders = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await apiRequest<OrderDetails[]>(
        '/api/orders?activeOnly=true&limit=100',
        { signal }
      )

      setOrders(data)
      setError('')
    } catch (error) {
      if (!signal?.aborted) {
        setError(
          error instanceof Error
            ? error.message
            : 'Unable to load orders.'
        )
      }
    }
  }, [])

  // Refresh kitchen orders every five seconds
    useEffect(() => {
    const controller = new AbortController()

    const refresh = () => {
        void loadOrders(controller.signal)
    }

    const initialTimer = window.setTimeout(refresh, 0)
    const timer = window.setInterval(refresh, 5000)

    return () => {
        controller.abort()
        window.clearTimeout(initialTimer)
        window.clearInterval(timer)
    }
}, [loadOrders])
  // Update an order's preparation status
  async function updateStatus(id: number, status: string) {
    setBusyId(id)

    try {
      await apiRequest<void>(`/api/orders/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status })
      })

      await loadOrders()
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to update order.'
      )
    } finally {
      setBusyId(null)
    }
  }

  return (
    <main className="kitchen-layout">
      <div className="kitchen-heading">
        <h2>Kitchen Display</h2>
        <span>Refreshes every 5 seconds</span>
      </div>

      {error && <p className="error" role="alert">{error}</p>}

      <div className="kitchen-columns">
        {stages.map(stage => {
          const stageOrders = orders.filter(
            order => order.status === stage.status
          )

          return (
            <section className="kitchen-column" key={stage.status}>
              <h3 className={`stage-${stage.status.toLowerCase()}`}>
                {stage.title} ({stageOrders.length})
              </h3>

              {stageOrders.length === 0 && (
                <p className="muted">No orders</p>
              )}

              {stageOrders.map(order => (
                <article className="kitchen-card" key={order.id}>
                  <h3>Order #{order.id}</h3>

                  <p className="muted">
                    {order.orderType} · {
                      new Date(order.createdAtUtc).toLocaleTimeString(
                        [], { hour: '2-digit', minute: '2-digit' }
                      )
                    }
                  </p>

                  <div className="kitchen-items">
                    {order.items.map(item => (
                      <div key={item.productId}>
                        <strong>{item.quantity} × </strong>
                        {item.productName}
                      </div>
                    ))}
                  </div>

                  <button
                    className="checkout"
                    disabled={busyId !== null}
                    onClick={() => updateStatus(order.id, stage.next)}
                  >
                    {busyId === order.id
                      ? 'Updating...'
                      : stage.action}
                  </button>
                </article>
              ))}
            </section>
          )
        })}
      </div>
    </main>
  )
}

export default KitchenDisplay