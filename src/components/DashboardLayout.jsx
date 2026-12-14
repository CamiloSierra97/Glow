import { Suspense, useState } from "react";
import GlowAssistantModal from "./GlowAssistantModal";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Users,
  Receipt,
  LogOut,
  TrendingUp,
  AlertTriangle,
  Wallet,
  Sparkles,
} from "lucide-react";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "inventory", label: "Inventario", icon: Package },
  { id: "orders", label: "Pedidos", icon: ShoppingBag },
  { id: "customers", label: "Clientes", icon: Users },
  { id: "expenses", label: "Gastos", icon: Receipt, adminOnly: true },
];

export default function DashboardLayout({ user, onLogout, children }) {
  const [activeTab, setActiveTab] = useState(() =>
    window.location.hash.startsWith("#orders/") ? "orders" : "dashboard"
  );

  const navigateToTab = (tab) => {
    if (tab !== "orders" && window.location.hash.startsWith("#orders/")) {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`
      );
    }
    setActiveTab(tab);
  };

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.adminOnly || user?.role === "admin"
  );

  return (
    <div data-component="dashboard-layout" className="min-h-screen bg-[#f2f2f2] text-[#222222] flex">
      {/* Sidebar fijo */}
      <aside className="w-64 bg-[#ffffff] border-r border-[#e2c6bc] flex flex-col justify-between sticky top-0 h-screen">
        <div>
          {/* Marca */}
          <div className="h-16 px-5 border-b border-[#e2c6bc]/70 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-linear-to-br from-[#a86d43] to-[#733a22] text-base font-bold text-white shadow-sm">
              G
            </div>
            <div>
              <p className="font-bold leading-none text-[#222222]">Glow</p>
              <p className="text-[10px] font-semibold tracking-widest text-[#a86d43] uppercase mt-0.5">
                Back-Office
              </p>
            </div>
          </div>

          {/* Menú */}
          <nav className="p-3 space-y-1" data-role="primary-navigation">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  data-nav-item={item.id}
                  onClick={() => navigateToTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${isActive
                    ? "bg-[#a86d43] text-white shadow-xs"
                    : "text-[#733a22] hover:bg-[#e2c6bc]/30"
                    }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Perfil y salida */}
        <div className="p-4 border-t border-[#e2c6bc]/70 space-y-3">
          <div className="rounded-xl bg-[#f2f2f2] p-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#222222] truncate">
                {user?.full_name || "Equipo Glow"}
              </p>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#e2c6bc]/60 text-[#733a22]">
                {user?.role || "staff"}
              </span>
            </div>
            <p className="text-[11px] text-[#733a22]/80 truncate mt-0.5">
              {user?.email}
            </p>
          </div>

          <button
            data-role="logout"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#e2c6bc] bg-white py-2 text-xs font-medium text-[#733a22] hover:bg-[#e2c6bc]/25 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Área principal */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-16 bg-[#ffffff]/80 backdrop-blur border-b border-[#e2c6bc] px-6 flex items-center justify-between sticky top-0 z-10">
          <h1 className="text-lg font-bold text-[#222222] capitalize">
            {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
          </h1>
        </header>

        {/* Contenido dinámico */}
        <main className="p-6 max-w-7xl w-full mx-auto space-y-6" data-role="page-content">
          {children ? (
            <Suspense
              fallback={
                <div
                  className="grid min-h-64 place-items-center text-sm text-[#733a22]"
                  role="status"
                >
                  Cargando módulo...
                </div>
              }
            >
              {children(activeTab, navigateToTab)}
            </Suspense>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                title="Inversión en Stock"
                value="$5,799,027"
                subtitle="258 unidades en 12 marcas"
                icon={Wallet}
              />
              <StatCard
                title="Venta Potencial"
                value="$8,897,730"
                subtitle="Valor PVP actual"
                icon={TrendingUp}
              />
              <StatCard
                title="Ganancia Bruta Est."
                value="$3,098,703"
                subtitle="Margen promedio 34.8%"
                icon={Sparkles}
              />
              <StatCard
                title="SKUs Agotados"
                value="22"
                subtitle="De 195 referencias totales"
                icon={AlertTriangle}
              />
            </div>
          )}
        </main>
      </div>

      {/* Botón flotante y modal global del asistente */}
      <GlowAssistantModal />
    </div>
  );
}

function StatCard({ title, value, subtitle, icon: Icon }) {
  return (
    <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-5 shadow-xs" data-component="dashboard-stat-card">
      <div className="flex items-center justify-between text-[#733a22]">
        <span className="text-xs font-semibold uppercase tracking-wide">
          {title}
        </span>
        <div className="p-2 rounded-lg bg-[#e2c6bc]/35 text-[#a86d43]">
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <p className="text-2xl font-bold text-[#222222] mt-3">{value}</p>
      <p className="text-xs text-[#733a22]/80 mt-1">{subtitle}</p>
    </div>
  );
}