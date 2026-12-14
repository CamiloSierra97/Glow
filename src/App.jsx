import { Analytics } from "@vercel/analytics/react";
import { lazy, Suspense, useEffect, useState, useCallback } from "react";
import DashboardLayout from "./components/DashboardLayout"
import SessionExpiredModal from "./features/auth/components/SessionExpiredModal"
import {
  getCurrentProfile,
  getValidAccessToken,
  isAuthenticated,
  logout,
  notifySessionExpired,
  SESSION_EXPIRED_EVENT,
} from "./services/authService"

const LogInChart = lazy(() => import("./features/auth/components/LogInChart"));
const MainPage = lazy(() => import("./features/inventory/pages/InventoryPage"));
const CustomersPage = lazy(() => import("./features/customers/CustomersPage"));
const OrdersPage = lazy(() => import("./features/orders/pages/OrdersPage"));
const ExpensesPage = lazy(() => import("./features/expenses/ExpensesPage"));
const DashboardPage = lazy(() => import("./features/dashboard/pages/DashboardPage"));

function App() {
  const [inventoryIssueFilter, setInventoryIssueFilter] = useState("ALL");
  const [user, setUser] = useState(() =>
    isAuthenticated() ? getCurrentProfile() : null
  )
  const [orderDraftCustomer, setOrderDraftCustomer] = useState(null)
  const [productToOpenId, setProductToOpenId] = useState(null)
  const [productSearchToOpen, setProductSearchToOpen] = useState("")
  const [customerToOpenId, setCustomerToOpenId] = useState(null)
  const [sessionExpiredModal, setSessionExpiredModal] = useState({
    open: false,
    reason: "",
    email: "",
  })

  useEffect(() => {
    const handleExpired = (event) => {
      const currentEmail = user?.email || getCurrentProfile()?.email || ""
      setSessionExpiredModal({
        open: true,
        reason:
          event?.detail?.reason ||
          "Tu sesión ha expirado. Vuelve a iniciar sesión para continuar.",
        email: currentEmail,
      })
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, handleExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleExpired)
  }, [user?.email])

  useEffect(() => {
    if (!user) return

    const checkSessionHealth = async () => {
      const token = await getValidAccessToken()
      if (!token) {
        notifySessionExpired(
          "Tu sesión expiró mientras trabajabas. Inicia sesión de nuevo para seguir."
        )
      }
    }

    checkSessionHealth()
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        checkSessionHealth()
      }
    }

    const interval = setInterval(checkSessionHealth, 5 * 60 * 1000)
    document.addEventListener("visibilitychange", onVisibility)
    return () => {
      clearInterval(interval)
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [user])

  const handleLogout = () => {
    logout()
    setOrderDraftCustomer(null)
    setSessionExpiredModal({ open: false, reason: "", email: "" })
    setUser(null)
  }

  const handleCloseSessionModal = useCallback(() => {
    setSessionExpiredModal((prev) => ({
      ...prev,
      open: false,
    }));
  }, []);

  const handleReauthSuccess = useCallback(async () => {
    const refreshedProfile = getCurrentProfile();
    if (refreshedProfile) {
      setUser(refreshedProfile);
    }
    handleCloseSessionModal();
  }, [handleCloseSessionModal]);

  if (user) {
    return (
      <>
        <DashboardLayout user={user} onLogout={handleLogout}>
          {(activeTab, setActiveTab) => {
            if (activeTab === "dashboard") {
              return (
                <DashboardPage
                  onNavigateTab={(tab) => setActiveTab(tab)}
                  onOpenProduct={(productTarget) => {
                    if (typeof productTarget === "string") {
                      setProductToOpenId(productTarget);
                      setProductSearchToOpen("");
                    } else {
                      setProductToOpenId(null);
                      setProductSearchToOpen(productTarget.search);
                    }
                    setActiveTab("inventory");
                  }}
                  onOpenCustomer={(customerId) => {
                    setCustomerToOpenId(customerId);
                    setActiveTab("customers");
                  }}
                  onOpenOrder={(orderId) => {
                    window.location.hash = `orders/${encodeURIComponent(orderId)}`;
                    setActiveTab("orders");
                  }}
                  onSelectConsistencyAlert={(issueKey) => {
                    setInventoryIssueFilter(issueKey);
                    setActiveTab("inventory");
                  }}
                />
              );
            }

            if (activeTab === "inventory") {
              return (
                <MainPage
                  key={inventoryIssueFilter}
                  initialIssueFilter={inventoryIssueFilter}
                  onClearIssueFilter={() => setInventoryIssueFilter("ALL")}
                  initialProductId={productToOpenId}
                  initialProductSearch={productSearchToOpen}
                  onInitialProductHandled={() => setProductToOpenId(null)}
                />
              );
            }

            if (activeTab === "orders") {
              return (
                <OrdersPage
                  key={orderDraftCustomer?.id || "orders"}
                  preselectedCustomer={orderDraftCustomer}
                />
              );
            }

            if (activeTab === "customers") {
              return (
                <CustomersPage
                  initialCustomerId={customerToOpenId}
                  onInitialCustomerHandled={() => setCustomerToOpenId(null)}
                  onCreateOrderForCustomer={(customer) => {
                    setOrderDraftCustomer(customer);
                    setActiveTab("orders");
                  }}
                />
              );
            }

            if (activeTab === "expenses") {
              return <ExpensesPage />;
            }

            return null;
          }}
        </DashboardLayout>

        <SessionExpiredModal
          key={sessionExpiredModal.open ? sessionExpiredModal.email || "open" : "closed"}
          isOpen={sessionExpiredModal.open}
          defaultEmail={sessionExpiredModal.email}
          onReauthSuccess={handleReauthSuccess}
          onClose={handleCloseSessionModal}
        />
        <Analytics />
      </>
    )
  }

  return (
    <div data-component="application-login" className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#f2f2f2] px-4 text-[#222222]">
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#e2c6bc66_1px,transparent_1px),linear-gradient(to_bottom,#e2c6bc66_1px,transparent_1px)] bg-size-[4rem_4rem] mask-[radial-gradient(ellipse_65%_55%_at_50%_50%,#000_70%,transparent_100%)]" />
      <div className="pointer-events-none absolute -top-24 left-1/3 h-96 w-96 rounded-full bg-[#e2c6bc]/55 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-1/3 h-96 w-96 rounded-full bg-[#a86d43]/20 blur-3xl" />

      <div className="relative z-10 flex w-full max-w-sm flex-col items-center gap-6 py-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-[#a86d43] to-[#733a22] text-lg font-bold text-[#ffffff] shadow-md shadow-[#733a22]/25">
            G
          </div>
          <div className="flex flex-col">
            <span className="text-xl font-bold leading-none tracking-tight text-[#222222]">
              Glow
            </span>
            <span className="text-[11px] font-semibold tracking-widest text-[#a86d43] uppercase">
              Cosméticos
            </span>
          </div>
        </div>

        <Suspense
          fallback={
            <div
              className="grid min-h-64 w-full place-items-center text-sm text-[#733a22]"
              role="status"
            >
              Cargando acceso...
            </div>
          }
        >
          <LogInChart onLoginSuccess={(userData) => setUser(userData)} />
        </Suspense>

        <p className="text-center text-xs text-[#733a22]/80">
          Portal de gestión interna • Glow Cosméticos
        </p>
      </div>

      <footer data-role="application-footer" className="relative z-10 mt-8 w-full max-w-md border-t border-[#e2c6bc] pt-4 text-center">
        <div className="flex flex-col items-center justify-between gap-2 text-xs text-[#733a22] sm:flex-row">
          <p className="font-medium text-[#222222]">
            © {new Date().getFullYear()} Glow Cosméticos
          </p>

          <div className="flex items-center gap-4">
            <a
              href="https://glowcosmeticoscol.com"
              target="_blank"
              rel="noreferrer"
              className="underline-offset-4 transition-colors hover:text-[#a86d43] hover:underline"
            >
              Tienda oficial
            </a>
          </div>
        </div>

        <p className="mt-2 text-[11px] text-[#733a22]/75">
          Sistema de gestión interna • Uso exclusivo del equipo autorizado
        </p>
      </footer>
      <Analytics />
    </div>
  )
}

export default App