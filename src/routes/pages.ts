import { lazy } from 'react'

/** Page modules, split per route. Import functions are kept so pages can be warmed up before they're needed. */
const loaders = {
  auth: () => import('@/features/auth/AuthPage'),
  selectBusiness: () => import('@/features/business/SelectBusinessPage'),
  overview: () => import('@/features/overview/OverviewPage'),
  transactions: () => import('@/features/transactions/TransactionsPage'),
  // Branches and Storefront are switched off for now (see router.tsx).
  // branches: () => import('@/features/branches/BranchesPage'),
  payments: () => import('@/features/payments/PaymentsPage'),
  expenses: () => import('@/features/expenses/ExpensesPage'),
  invoices: () => import('@/features/invoices/InvoicesPage'),
  invoiceNew: () => import('@/features/invoices/CreateInvoicePage'),
  invoiceDetail: () => import('@/features/invoices/InvoiceDetailPage'),
  // Reconciliation is switched off for now (see router.tsx).
  // reconciliation: () => import('@/features/reconciliation/ReconciliationPage'),
  payouts: () => import('@/features/payouts/PayoutsPage'),
  terminals: () => import('@/features/terminals/TerminalsPage'),
  accounts: () => import('@/features/accounts/AccountsPage'),
  developers: () => import('@/features/developers/DevelopersPage'),
  // Payroll is switched off for now; restore this loader at launch.
  // payroll: () => import('@/features/payroll/PayrollComingSoon'),
  compliance: () => import('@/features/compliance/CompliancePage'),
  kyc: () => import('@/features/kyc/KycPage'),
  customers: () => import('@/features/customers/CustomersPage'),
  expenseCategory: () => import('@/features/expenses/ExpenseCategoryPage'),
  customerDetail: () => import('@/features/customers/CustomerDetailPage'),
  campaigns: () => import('@/features/campaigns/CampaignsPage'),
  campaignNew: () => import('@/features/campaigns/CampaignNewPage'),
  campaignFund: () => import('@/features/campaigns/CampaignFundPage'),
  creatorHome: () => import('@/features/creator/CreatorHomePage'),
  creatorProducts: () => import('@/features/creator/ProductsPage'),
  affiliateHub: () => import('@/features/creator/AffiliateHubPage'),
  creatorBuilder: () => import('@/features/creator/ProductBuilderPage'),
  creatorPreview: () => import('@/features/creator/StorefrontPreviewPage'),
  creatorProductSales: () => import('@/features/creator/ProductSalesPage'),
  // storefront: () => import('@/features/storefront/StorefrontPage'),
  bnpl: () => import('@/features/bnpl/BnplPage'),
}

export const pages = {
  AuthPage: lazy(loaders.auth),
  SelectBusinessPage: lazy(loaders.selectBusiness),
  OverviewPage: lazy(loaders.overview),
  TransactionsPage: lazy(loaders.transactions),
  // BranchesPage: lazy(loaders.branches),
  PaymentsPage: lazy(loaders.payments),
  ExpensesPage: lazy(loaders.expenses),
  InvoicesPage: lazy(loaders.invoices),
  CreateInvoicePage: lazy(loaders.invoiceNew),
  InvoiceDetailPage: lazy(loaders.invoiceDetail),
  // ReconciliationPage: lazy(loaders.reconciliation),
  PayoutsPage: lazy(loaders.payouts),
  TerminalsPage: lazy(loaders.terminals),
  AccountsPage: lazy(loaders.accounts),
  DevelopersPage: lazy(loaders.developers),
  CompliancePage: lazy(loaders.compliance),
  KycPage: lazy(loaders.kyc),
  CustomersPage: lazy(loaders.customers),
  ExpenseCategoryPage: lazy(loaders.expenseCategory),
  CustomerDetailPage: lazy(loaders.customerDetail),
  CampaignsPage: lazy(loaders.campaigns),
  CampaignNewPage: lazy(loaders.campaignNew),
  CampaignFundPage: lazy(loaders.campaignFund),
  CreatorHomePage: lazy(loaders.creatorHome),
  CreatorProductsPage: lazy(loaders.creatorProducts),
  AffiliateHubPage: lazy(loaders.affiliateHub),
  ProductBuilderPage: lazy(loaders.creatorBuilder),
  StorefrontPreviewPage: lazy(loaders.creatorPreview),
  ProductSalesPage: lazy(loaders.creatorProductSales),
  // StorefrontPage: lazy(loaders.storefront),
  BnplPage: lazy(loaders.bnpl),
}

/** Downloads the app's pages in the background, ignoring failures, so navigating never waits on code. */
export const preloadAppShell = () => {
  for (const load of Object.values(loaders)) load().catch(() => undefined)
}
