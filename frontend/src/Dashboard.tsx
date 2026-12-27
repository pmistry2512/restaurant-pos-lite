import { useEffect, useState } from 'react'
import { apiRequest } from './api'
import type { ReportSummary } from './types'

const money = (amount: number) =>
  new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency: 'CAD'
  }).format(amount)

function todayInToronto() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date())

  const values = Object.fromEntries(
    parts.map(part => [part.type, part.value])
  )

  return `${values.year}-${values.month}-${values.day}`
}

function Dashboard() {
  const [date, setDate] = useState(todayInToronto)
  const [summary, setSummary] = useState<ReportSummary | null>(null)
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Retrieve dashboard data whenever the date changes
  useEffect(() => {
    const controller = new AbortController()

    apiRequest<ReportSummary>(
      `/api/reports/summary?date=${encodeURIComponent(date)}`,
      { signal: controller.signal }
    )
      .then(setSummary)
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
  }, [date, revision])

  const maxQuantity = Math.max(
    1,
    ...(summary?.topProducts ?? []).map(product => product.quantity)
  )

  return (
    <main className="dashboard-layout">
      <div className="dashboard-heading">
        <div>
          <h2>Manager Dashboard</h2>
          <small>Daily restaurant performance · Toronto time</small>
        </div>

        <div className="dashboard-controls">
          <input
            type="date"
            aria-label="Report date"
            value={date}
            onChange={event => {
              const nextDate = event.target.value || todayInToronto()

              if (nextDate === date) return

              setLoading(true)
              setError('')
              setDate(nextDate)
            }}
          />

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

      {loading && <p>Loading dashboard...</p>}
      {error && <p className="error" role="alert">{error}</p>}

      {!loading && !error && summary && (
        <>
          <div className="kpi-grid">
            <article className="kpi-card">
              <span>Net Sales</span>
              <strong>{money(summary.netSales)}</strong>
              <small>Completed orders, before tax</small>
            </article>

            <article className="kpi-card">
              <span>Total Orders</span>
              <strong>{summary.totalOrders}</strong>
              <small>All order statuses</small>
            </article>

            <article className="kpi-card">
              <span>Completed Orders</span>
              <strong>{summary.completedOrders}</strong>
              <small>Successfully fulfilled</small>
            </article>

            <article className="kpi-card">
              <span>Average Order Value</span>
              <strong>{money(summary.averageOrderValue)}</strong>
              <small>Before tax</small>
            </article>
          </div>

          <div className="dashboard-details">
            <section className="dashboard-card">
              <h3>Best-selling Products</h3>

              {summary.topProducts.length === 0 && (
                <p className="muted">No completed sales for this date.</p>
              )}

              {summary.topProducts.map(product => (
                <div
                  className="product-performance"
                  key={`${product.productId}-${product.name}`}
                >
                  <div className="performance-label">
                    <strong>{product.name}</strong>
                    <span>{product.quantity} sold</span>
                  </div>

                  <div className="performance-track">
                    <div
                      className="performance-bar"
                      style={{
                        width: `${product.quantity / maxQuantity * 100}%`
                      }}
                    />
                  </div>

                  <small>Revenue: {money(product.revenue)}</small>
                </div>
              ))}
            </section>

            <section className="dashboard-card">
              <h3>Sales Breakdown</h3>

              <div className="summary-line">
                <span>Net sales</span>
                <strong>{money(summary.netSales)}</strong>
              </div>

              <div className="summary-line">
                <span>Tax collected (Demo)</span>
                <strong>{money(summary.tax)}</strong>
              </div>

              <div className="summary-line summary-total">
                <span>Gross sales</span>
                <strong>{money(summary.grossSales)}</strong>
              </div>

              <h3>Order Overview</h3>

              <div className="summary-line">
                <span>Active</span>
                <strong>{summary.activeOrders}</strong>
              </div>

              <div className="summary-line">
                <span>Completed</span>
                <strong>{summary.completedOrders}</strong>
              </div>

              <div className="summary-line">
                <span>Cancelled</span>
                <strong>{summary.cancelledOrders}</strong>
              </div>
            </section>
          </div>
        </>
      )}
    </main>
  )
}

export default Dashboard