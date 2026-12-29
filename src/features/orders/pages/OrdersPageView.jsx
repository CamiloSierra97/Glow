import { Eye, Pencil, Trash2 } from "lucide-react";
import ConfirmDeleteModal from "../../../components/ConfirmDeleteModal";
import PaginationBar from "../../../components/ui/PaginationBar";
import { isNonRevenueOrderStatus } from "../../../lib/paymentRules";

import {
  CHANNELS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  compactText,
  formatCOP,
  SELECT_CLASS,
  DATE_INPUT_CLASS,
} from "../orderUtils";
import {
  OrderDetailView,
  OrderStatusConfirmationModal,
} from "../components/OrderDetails";
import OrderCreatePage from "../components/OrderCreatePage";
import OrderSettlementModal from "../components/OrderSettlementModal";
import GlowLoader, { GlowSpinner } from "../../../components/ui/GlowLoader";
import { DEFAULT_PAGE_SIZE_OPTIONS } from "@/components/ui/hooks/usePagination";

function resolveOrderNet(order) {
  const gross = Number(order?.total_amount ?? 0);
  const fee = Number(order?.gateway_fee ?? 0);
  const safeGross = Number.isFinite(gross) ? gross : 0;
  const safeFee = Number.isFinite(fee) ? fee : 0;
  const rawNet = order?.net_amount;
  if (
    rawNet !== null &&
    rawNet !== undefined &&
    Number.isFinite(Number(rawNet))
  ) {
    return { fee: safeFee, net: Number(rawNet) };
  }
  return { fee: safeFee, net: safeGross - safeFee };
}

export default function OrdersPageView({ page }) {
  const {
    loading,
    hasLoaded,
    error,
    statusNotice,
    detailOrderId,
    detailItems,
    detailLoading,
    detailError,
    assistantReply,
    assistantError,
    askingAssistant,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    payoutFilter,
    setPayoutFilter,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    paymentFilter,
    setPaymentFilter,
    channelFilter,
    setChannelFilter,
    cityFilter,
    setCityFilter,
    setOrdersPage,
    setOrdersPageSize,
    ordersPageSize,
    totalOrderPages,
    safeOrdersPage,
    paginatedOrders,
    setIsCreateOpen,
    orderToDelete,
    setOrderToDelete,
    deletingOrder,
    pendingStatusChange,
    setPendingStatusChange,
    updatingOrderStatus,
    resetOrderForm,
    kpis,
    availableCities,
    filteredOrders,
    filteredNetSum,
    hasActiveFilters,
    clearFilters,
    selectedOrder,
    handleStatusChange,
    handleUpdatePaymentMethod,
    handleUpdateOrder,
    handleConfirmStatusChange,
    openOrderDetail,
    openEditOrder,
    closeOrderDetail,
    handleAskAssistant,
    handleConfirmDeleteOrder,
    openSettleModal,
    orderCreateForm,
    orderSettlementForm,
  } = page;

  const handlePageSizeChange = (nextSize) => {
    const parsed = Number(nextSize);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    setOrdersPageSize?.(Math.floor(parsed));
    setOrdersPage?.(1);
  };

  const handleEditOrderClick = (order) => {
    if (typeof openEditOrder === "function") {
      openEditOrder(order);
      return;
    }
    openOrderDetail(order.id);
  };

  const isSistecreditoRefundFilterActive =
    paymentFilter === "Sistecredito" &&
    statusFilter === "Anulado / Reembolsado";

  if (detailOrderId) {
    return (
      <section className="space-y-5" data-component="order-detail-page">
        <OrderDetailView
          order={selectedOrder}
          items={detailItems}
          loading={loading || detailLoading}
          error={error}
          itemsError={detailError}
          assistantReply={assistantReply}
          assistantError={assistantError}
          askingAssistant={askingAssistant}
          onBack={closeOrderDetail}
          onStatusChange={handleStatusChange}
          onUpdatePaymentMethod={handleUpdatePaymentMethod}
          onUpdateOrder={handleUpdateOrder}
          onEditOrder={handleEditOrderClick}
          canEditOrder
          onAskAssistant={handleAskAssistant}
        />
        <OrderStatusConfirmationModal
          change={pendingStatusChange}
          loading={updatingOrderStatus}
          onCancel={() => {
            if (!updatingOrderStatus) setPendingStatusChange(null);
          }}
          onConfirm={handleConfirmStatusChange}
        />
      </section>
    );
  }

  if (orderCreateForm.isCreateOpen) {
    return <OrderCreatePage form={orderCreateForm} />;
  }

  return (
    <section className="space-y-5 text-[#222222]" data-component="orders-page">
      {/* Resumen financiero de pedidos */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-4 shadow-xs">
          <p className="text-[11px] font-semibold tracking-wide text-[#733a22] uppercase">
            Ventas Brutas
          </p>
          <p className="mt-1 text-xl font-bold text-[#222222]">
            {hasLoaded
              ? formatCOP(kpis.totalGross)
              : loading
                ? "Cargando..."
                : "—"}
          </p>
          <p className="mt-0.5 text-xs text-[#733a22]/80">
            Total facturado en pedidos
          </p>
        </div>

        <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-4 shadow-xs">
          <p className="text-[11px] font-semibold tracking-wide text-[#733a22] uppercase">
            Comisiones Pasarela
          </p>
          <p className="mt-1 text-xl font-bold text-[#a86d43]">
            {hasLoaded
              ? formatCOP(kpis.totalFees)
              : loading
                ? "Cargando..."
                : "—"}
          </p>
          <p className="mt-0.5 text-xs text-[#733a22]/80">
            Sistecrédito 3% / ePayco
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-xs">
          <p className="text-[11px] font-semibold tracking-wide text-amber-800 uppercase">
            Recaudo pendiente
          </p>
          <p className="mt-1 text-xl font-bold text-amber-900">
            {hasLoaded
              ? formatCOP(kpis.receivableNet)
              : loading
                ? "Cargando..."
                : "—"}
          </p>
          <p className="mt-0.5 text-xs text-amber-800/80">
            {hasLoaded
              ? `${kpis.receivableCount} pedidos pendientes de abono del canal`
              : loading
                ? "Consultando pedidos..."
                : "Datos no disponibles"}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-xs">
          <p className="text-[11px] font-semibold tracking-wide text-emerald-800 uppercase">
            Neto Recibido en Caja
          </p>
          <p className="mt-1 text-xl font-bold text-emerald-900">
            {hasLoaded
              ? formatCOP(kpis.receivedNet)
              : loading
                ? "Cargando..."
                : "—"}
          </p>
          <p className="mt-0.5 text-xs text-emerald-800/80">
            Plata efectiva conciliada
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="flex flex-wrap items-center gap-2"
          data-role="order-actions"
        >
          <p className="text-xs text-[#733a22]/85 sm:text-sm">
            Control de ventas, comisiones y liquidaciones de pasarela.
          </p>
          <span className="rounded-full bg-[#e2c6bc]/45 px-2.5 py-0.5 text-xs font-semibold text-[#733a22]">
            {hasLoaded
              ? `${filteredOrders.length} pedidos`
              : loading
                ? "Cargando pedidos..."
                : "—"}
          </span>
          {hasActiveFilters && (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              Neto filtrado: {formatCOP(filteredNetSum)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openSettleModal}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#a86d43] bg-white px-4 py-2.5 text-sm font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/25"
          >
            <span>Conciliar abono</span>
            {hasLoaded && kpis.receivableCount > 0 && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
                {kpis.receivableCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              resetOrderForm();
              setIsCreateOpen(true);
            }}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-linear-to-r from-[#a86d43] to-[#733a22] px-4 py-2.5 text-sm font-semibold text-[#ffffff] shadow-sm transition hover:opacity-95"
          >
            <span>+</span>
            <span>Nuevo pedido</span>
          </button>
        </div>
      </div>

      {/* Filtros */}
      <div
        className="space-y-3 rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-4 shadow-xs"
        data-role="order-filters"
      >
        {/* Fila 1: Buscador + Rango de fechas + Limpiar */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex-1">
            <input
              type="text"
              data-field="order-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por cliente, teléfono, ciudad, guía, referencia o nota..."
              className="h-10 w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/65 px-3.5 text-sm outline-none transition focus:border-[#a86d43] focus:bg-[#ffffff]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-[#733a22] uppercase">
                Desde
              </span>
              <input
                type="date"
                data-field="order-date-from"
                aria-label="Desde"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className={DATE_INPUT_CLASS}
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-[#733a22] uppercase">
                Hasta
              </span>
              <input
                type="date"
                data-field="order-date-to"
                aria-label="Hasta"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className={DATE_INPUT_CLASS}
              />
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="h-10 cursor-pointer rounded-xl border border-[#a86d43]/50 bg-[#e2c6bc]/25 px-3 text-xs font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/45"
              >
                Limpiar
              </button>
            )}
          </div>
        </div>

        {/* Fila 2: Dimensiones operativas */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <select
            aria-label="Estado del pedido"
            data-filter="order-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={SELECT_CLASS}
          >
            <option value="ALL">Estado: Todos</option>
            {ORDER_STATUSES.map((st) => (
              <option key={st.value} value={st.value}>
                Estado: {st.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Estado de recaudo"
            data-filter="payout-status"
            value={payoutFilter}
            onChange={(e) => setPayoutFilter(e.target.value)}
            className={SELECT_CLASS}
          >
            <option value="ALL">Recaudo: Todos</option>
            <option value="Por cobrar">Recaudo: Por cobrar</option>
            <option value="Recibido">Recaudo: Recibido</option>
            <option value="No aplica">Recaudo: No aplica</option>
          </select>

          <select
            aria-label="Método de pago"
            data-filter="payment-method"
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className={SELECT_CLASS}
          >
            <option value="ALL">Pago: Todos</option>
            {PAYMENT_METHODS.map((method) => (
              <option key={method} value={method}>
                Pago: {method}
              </option>
            ))}
          </select>

          <select
            aria-label="Canal de venta"
            data-filter="sales-channel"
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className={SELECT_CLASS}
          >
            <option value="ALL">Canal: Todos</option>
            {CHANNELS.map((channelOption) => (
              <option key={channelOption} value={channelOption}>
                Canal: {channelOption}
              </option>
            ))}
          </select>

          <select
            aria-label="Ciudad"
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className={SELECT_CLASS}
          >
            <option value="ALL">Ciudad: Todas</option>
            {availableCities.map((city) => (
              <option key={city} value={city}>
                Ciudad: {city}
              </option>
            ))}
          </select>
        </div>

        {/* Fila 3: Atajos operativos */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => {
              if (isSistecreditoRefundFilterActive) {
                setPaymentFilter("ALL");
                setStatusFilter("ALL");
              } else {
                setPaymentFilter("Sistecredito");
                setStatusFilter("Anulado / Reembolsado");
              }
            }}
            className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition ${
              isSistecreditoRefundFilterActive
                ? "border-[#733a22] bg-[#733a22] text-white"
                : "border-[#e2c6bc] bg-[#f8f6f5] text-[#733a22] hover:bg-[#e2c6bc]/35"
            }`}
          >
            Sistecrédito · Anulados / Reembolsados
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {statusNotice && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {statusNotice}
        </div>
      )}

      {/* Tabla de pedidos */}
      <div className="relative min-h-44 overflow-hidden rounded-2xl border border-[#e2c6bc] bg-[#ffffff] shadow-xs">
        <GlowLoader
          loading={loading}
          label="Cargando pedidos..."
          className="pointer-events-none absolute inset-0 z-10 rounded-2xl bg-white/90"
        />
        {!loading &&
          (filteredOrders.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-[#733a22]/80">
              No hay pedidos que coincidan con los filtros actuales.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table
                  className="w-full min-w-255 table-fixed border-collapse text-left text-sm"
                  data-table="orders"
                >
                  <colgroup>
                    <col className="w-[10%]" />
                    <col className="w-[19%]" />
                    <col className="w-[15%]" />
                    <col className="w-[14%]" />
                    <col className="w-[12%]" />
                    <col className="w-[12%]" />
                    <col className="w-[18%]" />
                  </colgroup>
                  <thead>
                    <tr className="border-b border-[#e2c6bc] bg-[#f2f2f2]/75 text-xs font-semibold tracking-wide text-[#733a22] uppercase">
                      <th className="px-3.5 py-3.5">Fecha</th>
                      <th className="px-3.5 py-3.5">Cliente / Pago</th>
                      <th className="px-3 py-3.5">Nota / Guía</th>
                      <th className="px-3.5 py-3.5">Bruto / Neto</th>
                      <th className="px-3.5 py-3.5">Recaudo</th>
                      <th className="px-3.5 py-3.5">Estado</th>
                      <th className="px-3.5 py-3.5 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e2c6bc]/55">
                    {paginatedOrders.map((order) => {
                      const { fee, net } = resolveOrderNet(order);
                      const payoutStatus = order.payout_status || "Recibido";
                      const cityText = order.customers?.city;
                      const trackingText = order.tracking_number
                        ? `${order.shipping_company ? `${order.shipping_company}: ` : "Guía: "}${order.tracking_number}`
                        : null;

                      return (
                        <tr key={order.id} className="hover:bg-[#e2c6bc]/15">
                          <td className="px-3.5 py-3.5 text-xs font-medium whitespace-nowrap">
                            {order.order_date ||
                              String(order.created_at || "").slice(0, 10)}
                          </td>
                          <td className="px-3.5 py-3.5">
                            <p className="truncate font-semibold text-[#222222]">
                              {order.customers?.full_name ||
                                "Cliente sin asignar"}
                            </p>
                            <p className="truncate text-xs text-[#733a22]/80">
                              {order.payment_method} • {order.channel}
                              {cityText ? ` • ${cityText}` : ""}
                            </p>
                          </td>
                          <td className="overflow-hidden px-3 py-3.5 text-xs text-[#222222]/85">
                            <p
                              className="line-clamp-2 wrap-break-word"
                              title={
                                order.notes || order.external_ref || "Sin notas"
                              }
                            >
                              {compactText(
                                order.notes ||
                                  order.external_ref ||
                                  "Sin notas",
                              )}
                            </p>
                            {trackingText && (
                              <p
                                className="mt-1 truncate font-mono text-[11px] font-semibold text-[#733a22]"
                                title={trackingText}
                              >
                                {trackingText}
                              </p>
                            )}
                          </td>
                          <td className="px-3.5 py-3.5 whitespace-nowrap">
                            <p className="font-bold text-[#222222]">
                              {formatCOP(net)}
                            </p>
                            {fee > 0 ? (
                              <p className="text-[11px] text-[#733a22]/80">
                                Bruto {formatCOP(order.total_amount)} (-
                                {formatCOP(fee)})
                              </p>
                            ) : (
                              <p className="text-[11px] text-[#733a22]/60">
                                Sin comisión
                              </p>
                            )}
                          </td>
                          <td className="px-3.5 py-3.5 whitespace-nowrap">
                            {payoutStatus === "Por cobrar" ? (
                              <div>
                                <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                                  Por cobrar
                                </span>
                                {order.expected_payout_date && (
                                  <p className="mt-0.5 text-[11px] text-[#733a22]/80">
                                    Est: {order.expected_payout_date}
                                  </p>
                                )}
                              </div>
                            ) : payoutStatus === "Recibido" ? (
                              <div>
                                <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900">
                                  Recibido
                                </span>
                                {order.payout_date && (
                                  <p className="mt-0.5 text-[11px] text-[#733a22]/80">
                                    {order.payout_date}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <span className="inline-flex rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-semibold text-gray-600">
                                No aplica
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-3.5 whitespace-nowrap">
                            <select
                              data-field="order-status"
                              value={String(order.status || "Pagado")}
                              onChange={(e) =>
                                handleStatusChange(order.id, e.target.value)
                              }
                              disabled={updatingOrderStatus}
                              className="w-full max-w-[136px] cursor-pointer rounded-lg border border-[#e2c6bc] bg-[#f2f2f2]/70 px-2 py-1 text-xs font-semibold text-[#733a22] outline-none"
                            >
                              {ORDER_STATUSES.map((st) => (
                                <option key={st.value} value={st.value}>
                                  {st.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3.5 py-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openOrderDetail(order.id)}
                                className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-[#a86d43] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/25"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Ver pedido
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEditOrderClick(order)}
                                title="Editar pedido"
                                aria-label={`Editar pedido ${order.wc_order_number || order.id}`}
                                className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-[#e2c6bc] bg-white p-1.5 text-[#733a22] transition hover:bg-[#e2c6bc]/25"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setOrderToDelete(order)}
                                title="Eliminar pedido"
                                aria-label={`Eliminar pedido ${order.wc_order_number || order.id}`}
                                className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-rose-200 p-1.5 text-rose-700 transition hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <PaginationBar
                currentPage={safeOrdersPage}
                totalPages={totalOrderPages}
                totalItems={filteredOrders.length}
                pageSize={ordersPageSize}
                pageSizeOptions={DEFAULT_PAGE_SIZE_OPTIONS}
                onPageChange={setOrdersPage}
                onPageSizeChange={handlePageSizeChange}
                itemLabel="pedidos"
              />
            </>
          ))}
      </div>

      <OrderSettlementModal form={orderSettlementForm} />

      <ConfirmDeleteModal
        isOpen={Boolean(orderToDelete)}
        title="Eliminar pedido"
        description="El pedido se marcará como eliminado (deleted = true) y dejará de mostrarse en el listado activo."
        itemLabel={
          orderToDelete
            ? `${
                orderToDelete.wc_order_number
                  ? `WC #${orderToDelete.wc_order_number}`
                  : orderToDelete.external_ref || "Pedido"
              } · ${orderToDelete.customers?.full_name || "Cliente sin asignar"} (${formatCOP(orderToDelete.total_amount)})`
            : ""
        }
        loading={deletingOrder}
        onConfirm={handleConfirmDeleteOrder}
        onCancel={() => {
          if (!deletingOrder) setOrderToDelete(null);
        }}
      />
      {pendingStatusChange && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#222222]/45 p-4 backdrop-blur-[1px]"
          data-component="order-status-confirmation"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-order-status-title"
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#e2c6bc] bg-white shadow-2xl">
            <div className="border-b border-[#e2c6bc] bg-[#f2f2f2]/70 px-5 py-4">
              <h2
                id="confirm-order-status-title"
                className="text-sm font-bold text-[#222222]"
              >
                Confirmar cambio de estado
              </h2>
            </div>
            <div className="space-y-2 p-5 text-sm text-[#733a22]">
              <p>
                ¿Cambiar el estado de{" "}
                <strong>{pendingStatusChange.previousStatus}</strong> a{" "}
                <strong>{pendingStatusChange.nextStatus}</strong>?
              </p>
              {isNonRevenueOrderStatus(pendingStatusChange.nextStatus) && (
                <p className="text-xs">
                  Esta acción excluye el pedido de los ingresos y reintegra sus
                  unidades al inventario.
                </p>
              )}
              {pendingStatusChange.nextStatus === "Devolución" &&
                pendingStatusChange.wasReceived && (
                  <p className="text-xs font-semibold text-amber-800">
                    Si se devolvió dinero al cliente, registra el reembolso en
                    Gastos.
                  </p>
                )}
            </div>
            <div className="flex justify-end gap-2 border-t border-[#e2c6bc]/70 px-5 py-3.5">
              <button
                type="button"
                disabled={updatingOrderStatus}
                onClick={() => setPendingStatusChange(null)}
                className="cursor-pointer rounded-xl border border-[#e2c6bc] px-3.5 py-2 text-xs font-semibold text-[#733a22] disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={updatingOrderStatus}
                onClick={handleConfirmStatusChange}
                className="cursor-pointer rounded-xl bg-[#733a22] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {updatingOrderStatus ? (
                  <span className="inline-flex items-center gap-2">
                    <GlowSpinner size="xs" />
                    Guardando...
                  </span>
                ) : (
                  "Confirmar cambio"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
