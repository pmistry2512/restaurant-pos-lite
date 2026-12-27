export interface Category {
  id: number
  name: string
}

export interface Product {
  id: number
  name: string
  price: number
  isAvailable: boolean
  categoryId: number
  categoryName: string
}

export interface CartItem {
  product: Product
  quantity: number
}

export interface OrderResponse {
  id: number
  status: string
  subtotal: number
  tax: number
  total: number


}

export interface OrderItem {
  productId: number
  productName: string
  quantity: number
  unitPrice: number
  lineTotal: number
}

export interface OrderDetails extends OrderResponse {
  createdAtUtc: string
  orderType: string
  paymentMethod: string
  taxRate: number
  items: OrderItem[]
}

export interface TopProduct {
  productId: number
  name: string
  quantity: number
  revenue: number
}

export interface ReportSummary {
  date: string
  totalOrders: number
  completedOrders: number
  activeOrders: number
  cancelledOrders: number
  netSales: number
  tax: number
  grossSales: number
  averageOrderValue: number
  topProducts: TopProduct[]
}

export type UserRole = 'Cashier' | 'Kitchen' | 'Manager'

export interface AuthSession {
  token: string
  username: string
  role: UserRole
  expiresAtUtc: string
}