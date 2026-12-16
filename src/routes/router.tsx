import { Suspense } from 'react'
import { createBrowserRouter, Navigate } from 'react-router'
import { AppLayout } from '@/components/layout/AppLayout'
import { AppLoader } from '@/components/ui/AppLoader'
import { CreatorGate } from '@/features/creator/CreatorGate'
import { GuestOnly, RequireAuth, RequireBusiness, RequirePage } from './guards'
import { pages } from './pages'
import { paths } from './paths'

const { AuthPage, SelectBusinessPage, OverviewPage, TransactionsPage, /* BranchesPage, (switched off) */ PaymentsPage, ExpensesPage, InvoicesPage, CreateInvoicePage, /* ReconciliationPage, (switched off for now) */ PayoutsPage, TerminalsPage, AccountsPage, DevelopersPage, /* PayrollPage, (switched off) */ CompliancePage, KycPage } = pages
const { CustomersPage, CustomerDetailPage, ExpenseCategoryPage /* , StorefrontPage, BnplPage (switched off) */ } = pages
const { InvoiceDetailPage } = pages
const { CampaignsPage, CampaignNewPage, CampaignFundPage } = pages
const { CreatorHomePage, CreatorProductsPage, AffiliateHubPage, ProductBuilderPage, StorefrontPreviewPage, ProductSalesPage } = pages

export const router = createBrowserRouter([
  {
    element: <GuestOnly/>,
    children: [
      { path: paths.login, element: <AuthPage/> },
      { path: paths.signup, element: <AuthPage/> },
    ],
  },
  // Onboarding steps after signup: the user is already signed in by then.
  { path: `${paths.signup}/:step`, element: <Suspense fallback={<AppLoader/>}><AuthPage/></Suspense> },
  {
    element: <RequireAuth/>,
    children: [
      { path: paths.selectBusiness, element: <SelectBusinessPage/> },
      {
        element: <RequireBusiness/>,
        children: [
      {
        element: <AppLayout/>,
        children: [{
          element: <RequirePage/>,
          children: [
          { index: true, element: <OverviewPage/> },
          { path: paths.transactions, element: <TransactionsPage/> },
          // Branches is switched off for now: old links land on Overview. Restore with its nav item and page loader.
          // { path: paths.branches, element: <BranchesPage/> },
          { path: paths.branches, element: <Navigate to={paths.overview} replace/> },
          { path: paths.payments, element: <PaymentsPage/> },
          { path: paths.expenses, element: <ExpensesPage/> },
          { path: paths.invoices, element: <InvoicesPage/> },
          { path: paths.invoiceNew, element: <CreateInvoicePage/> },
          { path: paths.invoiceDetail, element: <InvoiceDetailPage/> },
          { path: paths.invoiceEdit, element: <CreateInvoicePage/> },
          { path: paths.approvals, element: <Navigate to={paths.expenseApprovals} replace/> },
          // Reconciliation is switched off for now; restore with its nav item and page loader.
          // { path: paths.reconciliation, element: <ReconciliationPage/> },
          { path: paths.payouts, element: <PayoutsPage/> },
          { path: paths.terminals, element: <TerminalsPage/> },
          { path: paths.accounts, element: <AccountsPage/> },
          { path: paths.developers, element: <DevelopersPage/> },
          // Payroll is switched off for now: old links land on Overview.
          { path: paths.payroll, element: <Navigate to={paths.overview} replace/> },
          { path: paths.compliance, element: <CompliancePage/> },
          { path: paths.kyc, element: <KycPage/> },
          { path: paths.expenseCategory, element: <ExpenseCategoryPage/> },
          { path: paths.customers, element: <CustomersPage/> },
          { path: paths.customerDetail, element: <CustomerDetailPage/> },
          { path: paths.campaigns, element: <CampaignsPage/> },
          { path: paths.campaignNew, element: <CampaignNewPage/> },
          { path: paths.campaignFund, element: <CampaignFundPage/> },
          // Create & sell: real creator API only; "coming soon" where the server doesn't have it yet.
          { element: <CreatorGate/>, children: [
            { path: paths.creatorHome, element: <CreatorHomePage/> },
            { path: paths.creatorProducts, element: <CreatorProductsPage/> },
            { path: paths.affiliateHub, element: <AffiliateHubPage/> },
            { path: paths.creatorBuilder, element: <ProductBuilderPage/> },
            { path: paths.creatorProductSales, element: <ProductSalesPage/> },
          ] },
          // Storefront is switched off for now: old links land on Overview. Restore with its nav item and page loader.
          // { path: paths.storefront, element: <StorefrontPage/> },
          { path: paths.storefront, element: <Navigate to={paths.overview} replace/> },
          // Pay later is switched off for now; restore with its nav item.
          // { path: paths.bnpl, element: <BnplPage/> },
          ],
        }],
      },
      // The sales-page preview fills the screen, like the page buyers will open (no sidebar).
      { element: <RequirePage/>, children: [{ path: paths.creatorPreview, element: <Suspense fallback={<AppLoader/>}><StorefrontPreviewPage/></Suspense> }] },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to={paths.dashboard} replace/> },
])
