export const paths = {
  login: '/login',
  signup: '/signup',
  signupVerify: '/signup/verify',
  signupBusiness: '/signup/business',
  signupKyc: '/signup/kyc',
  selectBusiness: '/select-business',
  dashboard: '/',
  overview: '/',
  transactions: '/transactions',
  branches: '/branches',
  payments: '/payments',
  expenses: '/expenses',
  /** One expense category: its budget and everything recorded in it. */
  expenseCategory: '/expenses/categories/:categoryId',
  invoices: '/invoices',
  invoiceNew: '/invoices/new',
  /** One invoice: `${paths.invoices}/:invoiceId` (the backend id). */
  invoiceDetail: '/invoices/:invoiceId',
  /** Edit a draft invoice (same screen as New invoice). */
  invoiceEdit: '/invoices/:invoiceId/edit',
  /** Old Approvals page; redirects to the Approvals tab on Expenses. */
  approvals: '/approvals',
  expenseApprovals: '/expenses?tab=approvals',
  reconciliation: '/reconciliation',
  payouts: '/payouts',
  terminals: '/terminals',
  accounts: '/accounts',
  developers: '/developers',
  payroll: '/payroll',
  compliance: '/compliance',
  kyc: '/kyc',
  customers: '/customers',
  /** One customer's profile: `${paths.customers}/:customerId`. */
  customerDetail: '/customers/:customerId',
  campaigns: '/campaigns',
  campaignNew: '/campaigns/new',
  campaignFund: '/campaigns/fund',
  storefront: '/storefront',
  bnpl: '/bnpl',
  /** Create & sell (sample data until the backend exists). */
  creatorHome: '/creator',
  creatorProducts: '/creator/products',
  affiliateHub: '/creator/affiliate',
  /** Product builder: `/creator/products/new/ebook` or `/creator/products/new/course`. */
  creatorBuilder: '/creator/products/new/:kind',
  /** One product's sales and transactions: `/creator/products/p1/sales`. */
  creatorProductSales: '/creator/products/:productId/sales',
  /** The sales page as buyers will see it, full screen: `/creator/preview/ebook`. */
  creatorPreview: '/creator/preview/:kind',
} as const

export const expenseCategoryPath = (categoryId: string) => paths.expenseCategory.replace(':categoryId', encodeURIComponent(categoryId))
export const creatorBuilderPath = (kind: 'ebook' | 'course') => paths.creatorBuilder.replace(':kind', kind)
export const creatorProductSalesPath = (productId: string) => paths.creatorProductSales.replace(':productId', productId)
export const creatorPreviewPath = (kind: 'ebook' | 'course') => paths.creatorPreview.replace(':kind', kind)
