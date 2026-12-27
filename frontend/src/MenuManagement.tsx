
import { useEffect, useState } from 'react'
import { apiRequest } from './api'
import type { Category, Product } from './types'

const emptyForm = {
  name: '',
  price: '',
  categoryId: '',
  isAvailable: true
}

async function fetchMenu(signal?: AbortSignal) {
  return Promise.all([
    apiRequest<Category[]>('/api/categories', { signal }),
    apiRequest<Product[]>('/api/products', { signal })
  ])
}

function MenuManagement() {
  const [categories, setCategories] = useState<Category[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  // Load all categories and products
  useEffect(() => {
    const controller = new AbortController()

    fetchMenu(controller.signal)
      .then(([categoryData, productData]) => {
        if (controller.signal.aborted) return

        setCategories(categoryData)
        setProducts(productData)
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) {
          setError(err.message)
        }
      })

    return () => controller.abort()
  }, [])

  // Refresh menu after database changes
  async function loadMenu() {
    const [categoryData, productData] = await fetchMenu()
    setCategories(categoryData)
    setProducts(productData)
  }

  // Execute an operation and handle API errors
  async function performAction(
    action: () => Promise<void>,
    successMessage: string
  ) {
    setBusy(true)
    setError('')
    setMessage('')

    try {
      await action()
      setMessage(successMessage)
      await loadMenu()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Operation failed.'
      )
    } finally {
      setBusy(false)
    }
  }

  // Create or update a product
  async function saveProduct() {
    const price = Number(form.price)

    if (
      !form.name.trim() ||
      !form.categoryId ||
      !Number.isFinite(price) ||
      price <= 0
    ) {
      setError('Please enter valid product details.')
      return
    }

    await performAction(async () => {
      const url = editingId === null
        ? '/api/products'
        : `/api/products/${editingId}`

      await apiRequest(url, {
        method: editingId === null ? 'POST' : 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: form.name.trim(),
          price,
          categoryId: Number(form.categoryId),
          isAvailable: form.isAvailable
        })
      })

      setForm(emptyForm)
      setEditingId(null)
    }, editingId === null
      ? 'Product added successfully.'
      : 'Product updated successfully.')
  }

  // Populate form with existing product details
  function editProduct(product: Product) {
    setEditingId(product.id)

    setForm({
      name: product.name,
      price: String(product.price),
      categoryId: String(product.categoryId),
      isAvailable: product.isAvailable
    })

    setError('')
    setMessage('')
  }

  // Update product availability
  async function toggleAvailability(product: Product) {
    await performAction(async () => {
      await apiRequest(`/api/products/${product.id}/availability`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          isAvailable: !product.isAvailable
        })
      })

      if (editingId === product.id) {
        setForm(current => ({
          ...current,
          isAvailable: !product.isAvailable
        }))
      }
    }, 'Product availability updated.')
  }

  // Delete a product
  async function deleteProduct(product: Product) {
    if (!window.confirm(`Delete ${product.name}?`)) return

    await performAction(async () => {
      await apiRequest(`/api/products/${product.id}`, {
        method: 'DELETE'
      })

      if (editingId === product.id) {
        setEditingId(null)
        setForm(emptyForm)
      }
    }, 'Product deleted successfully.')
  }

  return (
    <main className="management-page">
      <h2>Menu Management</h2>

      {error && <p className="management-error">{error}</p>}
      {message && <p className="management-success">{message}</p>}

      <section className="management-panel">
        <h3>
          {editingId === null ? 'Add Product' : 'Edit Product'}
        </h3>

        <form
          className="management-form"
          onSubmit={event => {
            event.preventDefault()
            void saveProduct()
          }}
        >
          <label>
            Product Name
            <input
              required
              maxLength={150}
              value={form.name}
              onChange={event => setForm({
                ...form,
                name: event.target.value
              })}
            />
          </label>

          <label>
            Price ($)
            <input
              required
              type="number"
              min="0.01"
              step="0.01"
              value={form.price}
              onChange={event => setForm({
                ...form,
                price: event.target.value
              })}
            />
          </label>

          <label>
            Category
            <select
              required
              value={form.categoryId}
              onChange={event => setForm({
                ...form,
                categoryId: event.target.value
              })}
            >
              <option value="">Select category</option>

              {categories.map(category => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>

          <label className="availability-checkbox">
            <input
              type="checkbox"
              checked={form.isAvailable}
              onChange={event => setForm({
                ...form,
                isAvailable: event.target.checked
              })}
            />
            Available
          </label>

          <button type="submit" disabled={busy}>
            {editingId === null ? 'Add Product' : 'Save Changes'}
          </button>

          {editingId !== null && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setForm(emptyForm)
                setEditingId(null)
              }}
            >
              Cancel
            </button>
          )}
        </form>
      </section>

      <section className="management-panel">
        <h3>Products ({products.length})</h3>

        <div className="management-table-wrapper">
          <table className="management-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Availability</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {products.map(product => (
                <tr key={product.id}>
                  <td>{product.name}</td>
                  <td>{product.categoryName}</td>
                  <td>${product.price.toFixed(2)}</td>

                  <td>
                    <span className={product.isAvailable
                      ? 'product-available'
                      : 'product-unavailable'}>
                      {product.isAvailable
                        ? 'Available'
                        : 'Unavailable'}
                    </span>
                  </td>

                  <td>
                    <div className="management-actions">
                      <button
                        disabled={busy}
                        onClick={() => editProduct(product)}
                      >
                        Edit
                      </button>

                      <button
                        disabled={busy}
                        onClick={() => void toggleAvailability(product)}
                      >
                        {product.isAvailable ? 'Disable' : 'Enable'}
                      </button>

                      <button
                        className="delete-product"
                        disabled={busy}
                        onClick={() => void deleteProduct(product)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {products.length === 0 && (
                <tr>
                  <td colSpan={5}>No products found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  )
}

export default MenuManagement
