import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Pencil,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import GlowLoader, { GlowSpinner } from "../../../components/ui/GlowLoader";
import { isNonRevenueOrderStatus } from "../../../lib/paymentRules";
import {
  CHANNELS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  filterOrderProducts,
  formatCOP,
  formatProductLabel,
} from "../orderUtils";

function getBrandName(product) {
  return (
    String(
      product?.brands?.name || product?.brand_name || "Sin marca",
    ).trim() || "Sin marca"
  );
}

export function OrderStatusConfirmationModal({
  change,
  loading,
  onCancel,
  onConfirm,
}) {
  if (!change) return null;

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center bg-[#222222]/45 p-4 backdrop-blur-[1px]"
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
            ¿Cambiar el estado de <strong>{change.previousStatus}</strong> a{" "}
            <strong>{change.nextStatus}</strong>?
          </p>
          {isNonRevenueOrderStatus(change.nextStatus) && (
            <p className="text-xs">
              Esta acción excluye el pedido de los ingresos y reintegra sus
              unidades al inventario.
            </p>
          )}
          {change.nextStatus === "Devolución" && change.wasReceived && (
            <p className="text-xs font-semibold text-amber-800">
              Si se devolvió dinero al cliente, registra el reembolso en Gastos.
            </p>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-[#e2c6bc]/70 px-5 py-3.5">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="cursor-pointer rounded-xl border border-[#e2c6bc] px-3.5 py-2 text-xs font-semibold text-[#733a22] disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="cursor-pointer rounded-xl bg-[#733a22] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {loading ? (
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
  );
}

function buildOrderDraft(order) {
  return {
    order_date: order?.order_date || "",
    channel: order?.channel || CHANNELS[0] || "WhatsApp",
    payment_method:
      order?.payment_method || PAYMENT_METHODS[0] || "Transferencia",
    shipping_cost: String(order?.shipping_cost ?? 0),
    discount_amount: String(order?.discount_amount ?? 0),
    total_amount: String(order?.total_amount ?? 0),
    notes: order?.notes || "",
  };
}

function buildItemsDraft(items = []) {
  return items.map((item, idx) => {
    const product = Array.isArray(item.products)
      ? item.products[0]
      : item.products;
    const qty = Number(item.quantity);
    const unitPrice = Number(item.unit_price ?? product?.unit_price ?? 0);
    const unitCost = Number(item.unit_cost ?? product?.unit_cost ?? 0);

    return {
      key: item.id || `${item.product_id}-${idx}`,
      id: item.id || null,
      product_id: item.product_id,
      quantity: Number.isFinite(qty) && qty > 0 ? qty : 1,
      unit_price: Number.isFinite(unitPrice) && unitPrice >= 0 ? unitPrice : 0,
      unit_cost: Number.isFinite(unitCost) && unitCost >= 0 ? unitCost : 0,
      product: product || null,
    };
  });
}

export function OrderDetailView({
  order,
  items,
  catalogProducts = [],
  loading,
  error,
  itemsError,
  assistantReply,
  assistantError,
  askingAssistant,
  onBack,
  onStatusChange,
  onUpdatePaymentMethod,
  onUpdateOrder,
  onAskAssistant,
}) {
  const [paymentEditor, setPaymentEditor] = useState(null);
  const [orderEditor, setOrderEditor] = useState(null);
  const [selectedNewProductId, setSelectedNewProductId] = useState("");
  const [newProductQty, setNewProductQty] = useState("1");
  const [productSearch, setProductSearch] = useState("");
  const [selectedBrandFilter, setSelectedBrandFilter] = useState("TODAS");
  const [productOptionsOpen, setProductOptionsOpen] = useState(false);
  const [activeProductIndex, setActiveProductIndex] = useState(-1);

  const orderId = order?.id ?? null;

  const initialPaymentEditor = {
    orderId,
    draftPaymentMethod: order?.payment_method || "",
    isEditing: false,
    saving: false,
    confirmingReceivedChange: false,
    error: "",
    notice: "",
  };
  const paymentEditorState =
    paymentEditor?.orderId === orderId ? paymentEditor : initialPaymentEditor;

  const initialOrderEditor = {
    orderId,
    isEditing: false,
    saving: false,
    error: "",
    notice: "",
    draft: buildOrderDraft(order),
    draftItems: buildItemsDraft(items),
  };
  const orderEditorState =
    orderEditor?.orderId === orderId ? orderEditor : initialOrderEditor;

  const updatePaymentEditor = (updates) => {
    setPaymentEditor((previous) => ({
      ...(previous?.orderId === orderId ? previous : initialPaymentEditor),
      ...updates,
      orderId,
    }));
  };

  const updateOrderEditor = (updates) => {
    setOrderEditor((previous) => ({
      ...(previous?.orderId === orderId ? previous : initialOrderEditor),
      ...updates,
      orderId,
    }));
  };

  const brandOptions = useMemo(() => {
    const counts = new Map();
    for (const product of catalogProducts) {
      const brand = getBrandName(product);
      counts.set(brand, (counts.get(brand) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => a[0].localeCompare(b[0], "es"))
      .map(([name, count]) => ({ name, count }));
  }, [catalogProducts]);

  const matchingProducts = useMemo(() => {
    const byBrand =
      selectedBrandFilter === "TODAS"
        ? catalogProducts
        : catalogProducts.filter(
            (p) => getBrandName(p) === selectedBrandFilter,
          );
    return filterOrderProducts(byBrand, productSearch).slice(0, 20);
  }, [catalogProducts, selectedBrandFilter, productSearch]);

  const selectedNewProduct = useMemo(
    () => catalogProducts.find((p) => p.id === selectedNewProductId) ?? null,
    [catalogProducts, selectedNewProductId],
  );

  const customer = order?.customers;
  const lines = items.map((item) => {
    const product = Array.isArray(item.products)
      ? item.products[0]
      : item.products;
    const quantity = Number(item.quantity);
    const unitPrice = Number(item.unit_price);
    const unitCost = Number(item.unit_cost);
    const safeQuantity = Number.isFinite(quantity) ? quantity : 0;
    const safePrice = Number.isFinite(unitPrice) ? unitPrice : 0;
    const safeCost = Number.isFinite(unitCost) ? unitCost : 0;

    return {
      ...item,
      product,
      quantity: safeQuantity,
      unitPrice: safePrice,
      unitCost: safeCost,
      subtotal: safeQuantity * safePrice,
    };
  });

  const itemsSubtotal = lines.reduce((sum, item) => sum + item.subtotal, 0);
  const shippingCost = Number(order?.shipping_cost ?? 0);
  const discount = Number(order?.discount_amount ?? 0);
  const total = Number(order?.total_amount ?? 0);
  const expectedTotal =
    itemsSubtotal +
    (Number.isFinite(shippingCost) ? shippingCost : 0) -
    (Number.isFinite(discount) ? discount : 0);
  const totalIsValid = Number.isFinite(total) && total >= 0;
  const totalDifference = totalIsValid ? total - expectedTotal : 0;

  const allProductsFound =
    lines.length > 0 && lines.every((line) => line.product);
  const validLineItems =
    lines.length > 0 &&
    lines.every(
      (line) =>
        Number.isInteger(line.quantity) &&
        line.quantity > 0 &&
        Number.isFinite(line.unitPrice) &&
        line.unitPrice >= 0,
    );

  const checks = [
    {
      ok: Boolean(order?.customer_id && customer?.id),
      label: "Cliente asociado al pedido",
    },
    {
      ok: lines.length > 0,
      label: "El pedido contiene productos",
    },
    {
      ok: allProductsFound,
      label: "Los productos siguen disponibles en el catálogo",
    },
    {
      ok: validLineItems,
      label: "Cantidades y precios de las líneas son válidos",
    },
    {
      ok: totalIsValid,
      label: "El total del pedido es válido",
    },
  ];

  const paymentMethodRequiresConfirmation = order?.payout_status === "Recibido";
  const isConciliated = Boolean(order?.cash_inflow_id);

  const beginPaymentMethodEdit = () => {
    if (!order) return;
    updateOrderEditor({ isEditing: false, error: "" });
    updatePaymentEditor({
      draftPaymentMethod: order.payment_method || "",
      isEditing: true,
      confirmingReceivedChange: false,
      error: "",
      notice: "",
    });
  };

  const cancelPaymentMethodEdit = () => {
    updatePaymentEditor({
      draftPaymentMethod: order?.payment_method || "",
      isEditing: false,
      confirmingReceivedChange: false,
      error: "",
    });
  };

  const savePaymentMethod = async () => {
    if (!order) return;
    if (paymentEditorState.draftPaymentMethod === order.payment_method) {
      cancelPaymentMethodEdit();
      return;
    }
    if (
      paymentMethodRequiresConfirmation &&
      !paymentEditorState.confirmingReceivedChange
    ) {
      updatePaymentEditor({ confirmingReceivedChange: true });
      return;
    }

    updatePaymentEditor({ saving: true, error: "" });
    try {
      await onUpdatePaymentMethod?.(
        order.id,
        paymentEditorState.draftPaymentMethod,
        {
          confirmReceivedChange: paymentMethodRequiresConfirmation,
        },
      );
      updatePaymentEditor({
        isEditing: false,
        confirmingReceivedChange: false,
        notice:
          "Método actualizado; los valores de recaudo fueron recalculados.",
      });
    } catch (err) {
      updatePaymentEditor({
        error: err?.message || "No se pudo actualizar el método de pago.",
      });
    } finally {
      updatePaymentEditor({ saving: false });
    }
  };

  const beginOrderEdit = () => {
    if (!order) return;
    updatePaymentEditor({
      isEditing: false,
      confirmingReceivedChange: false,
      error: "",
    });
    setSelectedNewProductId("");
    setNewProductQty("1");
    setProductSearch("");
    setSelectedBrandFilter("TODAS");
    setProductOptionsOpen(false);
    setActiveProductIndex(-1);
    updateOrderEditor({
      isEditing: true,
      error: "",
      notice: "",
      draft: buildOrderDraft(order),
      draftItems: buildItemsDraft(items),
    });
  };

  const cancelOrderEdit = () => {
    setSelectedNewProductId("");
    setNewProductQty("1");
    setProductSearch("");
    setSelectedBrandFilter("TODAS");
    setProductOptionsOpen(false);
    setActiveProductIndex(-1);
    updateOrderEditor({
      isEditing: false,
      error: "",
      draft: buildOrderDraft(order),
      draftItems: buildItemsDraft(items),
    });
  };

  const computeSuggestedTotal = (nextDraft, nextItems) => {
    const subtotal = nextItems.reduce(
      (sum, row) =>
        sum + Number(row.quantity || 0) * Number(row.unit_price || 0),
      0,
    );
    const ship = Number(nextDraft.shipping_cost);
    const disc = Number(nextDraft.discount_amount);
    return Math.max(
      0,
      subtotal +
        (Number.isFinite(ship) ? ship : 0) -
        (Number.isFinite(disc) ? disc : 0),
    );
  };

  const handleDraftItemQtyChange = (key, rawQty) => {
    const qty = Math.max(1, Math.floor(Number(rawQty) || 1));
    const nextItems = orderEditorState.draftItems.map((row) =>
      row.key === key ? { ...row, quantity: qty } : row,
    );
    const nextDraft = {
      ...orderEditorState.draft,
      total_amount: String(
        computeSuggestedTotal(orderEditorState.draft, nextItems),
      ),
    };
    updateOrderEditor({ draftItems: nextItems, draft: nextDraft, error: "" });
  };

  const handleRemoveDraftItem = (key) => {
    const nextItems = orderEditorState.draftItems.filter(
      (row) => row.key !== key,
    );
    const nextDraft = {
      ...orderEditorState.draft,
      total_amount: String(
        computeSuggestedTotal(orderEditorState.draft, nextItems),
      ),
    };
    updateOrderEditor({ draftItems: nextItems, draft: nextDraft, error: "" });
  };

  const chooseNewProduct = (product) => {
    setSelectedNewProductId(product.id);
    setProductOptionsOpen(false);
    setActiveProductIndex(-1);
  };

  const handleProductSearchKeyDown = (event) => {
    if (event.key === "Escape") {
      setProductOptionsOpen(false);
      return;
    }
    if (event.key === "ArrowDown" && matchingProducts.length > 0) {
      event.preventDefault();
      setProductOptionsOpen(true);
      setActiveProductIndex((index) =>
        Math.min(index + 1, matchingProducts.length - 1),
      );
    } else if (event.key === "ArrowUp" && matchingProducts.length > 0) {
      event.preventDefault();
      setProductOptionsOpen(true);
      setActiveProductIndex((index) =>
        index < 0 ? matchingProducts.length - 1 : Math.max(index - 1, 0),
      );
    } else if (
      event.key === "Enter" &&
      productOptionsOpen &&
      matchingProducts.length > 0
    ) {
      event.preventDefault();
      chooseNewProduct(
        matchingProducts[activeProductIndex] || matchingProducts[0],
      );
    }
  };

  const handleAddDraftItem = () => {
    const product = selectedNewProduct;
    if (!product) {
      updateOrderEditor({ error: "Selecciona un producto del catálogo." });
      return;
    }
    const qty = Math.floor(Number(newProductQty) || 0);
    if (!Number.isFinite(qty) || qty < 1) {
      updateOrderEditor({
        error: "La cantidad a agregar debe ser al menos 1.",
      });
      return;
    }

    const existingIdx = orderEditorState.draftItems.findIndex(
      (row) => row.product_id === product.id,
    );

    const nextItems =
      existingIdx >= 0
        ? orderEditorState.draftItems.map((row, i) =>
            i === existingIdx ? { ...row, quantity: row.quantity + qty } : row,
          )
        : [
            ...orderEditorState.draftItems,
            {
              key: `new-${product.id}`,
              id: null,
              product_id: product.id,
              quantity: qty,
              unit_price: Number(product.unit_price ?? 0),
              unit_cost: Number(product.unit_cost ?? 0),
              product,
            },
          ];

    const nextDraft = {
      ...orderEditorState.draft,
      total_amount: String(
        computeSuggestedTotal(orderEditorState.draft, nextItems),
      ),
    };

    setSelectedNewProductId("");
    setNewProductQty("1");
    updateOrderEditor({ draftItems: nextItems, draft: nextDraft, error: "" });
  };

  const saveOrderDetails = async () => {
    if (!onUpdateOrder || !order?.id) return;

    const { draft, draftItems } = orderEditorState;
    const parsedShipping = Number(draft.shipping_cost);
    const parsedDiscount = Number(draft.discount_amount);
    const parsedTotal = Number(draft.total_amount);

    if (!draft.order_date) {
      updateOrderEditor({ error: "La fecha del pedido es obligatoria." });
      return;
    }
    if (draftItems.length === 0) {
      updateOrderEditor({
        error: "El pedido debe tener al menos un producto.",
      });
      return;
    }
    if (
      !Number.isFinite(parsedShipping) ||
      parsedShipping < 0 ||
      !Number.isFinite(parsedDiscount) ||
      parsedDiscount < 0 ||
      !Number.isFinite(parsedTotal) ||
      parsedTotal < 0
    ) {
      updateOrderEditor({
        error:
          "Envío, descuento y total deben ser números válidos mayores o iguales a 0.",
      });
      return;
    }

    const normalizedItems = draftItems.map((row) => ({
      id: row.id || undefined,
      product_id: row.product_id,
      quantity: Math.floor(Number(row.quantity)),
      unit_price: Number(row.unit_price ?? 0),
      unit_cost: Number(row.unit_cost ?? 0),
    }));

    const payload = {
      order_date: draft.order_date,
      channel: draft.channel,
      payment_method: draft.payment_method,
      shipping_cost: parsedShipping,
      discount_amount: parsedDiscount,
      total_amount: parsedTotal,
      notes: draft.notes.trim(),
      items: normalizedItems,
    };

    updateOrderEditor({ saving: true, error: "" });
    try {
      await onUpdateOrder(order.id, payload);
      updateOrderEditor({
        isEditing: false,
        notice: "Pedido y productos actualizados.",
      });
    } catch (err) {
      updateOrderEditor({
        error: err?.message || "No se pudieron guardar los cambios del pedido.",
      });
    } finally {
      updateOrderEditor({ saving: false });
    }
  };

  if (!order) {
    return (
      <section
        className="relative min-h-48 rounded-2xl border border-[#e2c6bc] bg-white p-8 text-center"
        data-component="order-detail-state"
      >
        <GlowLoader
          loading={loading}
          label="Cargando pedido..."
          size="sm"
          className="pointer-events-none absolute inset-0 z-10 rounded-2xl bg-white/90 p-8"
        />
        {!loading && (
          <>
            <p className="font-semibold">
              {error || "No se encontró el pedido."}
            </p>
            <button
              type="button"
              onClick={onBack}
              className="mt-4 rounded-xl border border-[#e2c6bc] px-4 py-2 text-sm text-[#733a22]"
            >
              Volver a pedidos
            </button>
          </>
        )}
      </section>
    );
  }

  const draft = orderEditorState.draft;
  const draftSubtotal = orderEditorState.draftItems.reduce(
    (sum, row) => sum + Number(row.quantity || 0) * Number(row.unit_price || 0),
    0,
  );

  return (
    <section className="space-y-5 text-[#222222]" data-component="order-detail">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="mb-2 inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-[#733a22] hover:text-[#a86d43]"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver a pedidos
          </button>
          <h1 className="text-xl font-bold">
            Pedido {order.wc_order_number ? `#${order.wc_order_number}` : ""}
          </h1>
          <p className="text-xs text-[#733a22]/80">
            Referencia: {order.external_ref || order.id}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onUpdateOrder && !isConciliated && (
            <button
              type="button"
              onClick={
                orderEditorState.isEditing ? cancelOrderEdit : beginOrderEdit
              }
              disabled={orderEditorState.saving}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#a86d43] bg-white px-3.5 py-2 text-xs font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/25 disabled:opacity-50"
            >
              {orderEditorState.isEditing ? (
                <X className="h-3.5 w-3.5" />
              ) : (
                <Pencil className="h-3.5 w-3.5" />
              )}
              {orderEditorState.isEditing
                ? "Cancelar edición"
                : "Editar pedido"}
            </button>
          )}

          <label className="flex items-center gap-2 text-xs font-semibold text-[#733a22]">
            Estado
            <select
              value={String(order.status || "Pendiente")}
              data-field="order-status"
              onChange={(event) => onStatusChange(order.id, event.target.value)}
              className="rounded-xl border border-[#e2c6bc] bg-white px-3 py-2 text-sm text-[#222222]"
            >
              {ORDER_STATUSES.map((statusOption) => (
                <option key={statusOption.value} value={statusOption.value}>
                  {statusOption.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="relative min-h-64">
        <GlowLoader
          loading={loading}
          label="Cargando líneas del pedido..."
          className="pointer-events-none absolute inset-0 z-10 min-h-64 rounded-2xl border border-[#e2c6bc] bg-white/90"
        />
        {!loading && (
          <>
            <div className="grid items-start gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#e2c6bc] bg-white p-5">
                <h2 className="mb-3 text-sm font-bold">Cliente</h2>
                <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                  <DetailField label="Nombre" value={customer?.full_name} />
                  <DetailField
                    label="Documento"
                    value={customer?.document_id}
                  />
                  <DetailField label="Teléfono" value={customer?.phone} />
                  <DetailField label="Correo" value={customer?.email} />
                  <DetailField label="Ciudad" value={customer?.city} />
                  <DetailField label="Dirección" value={customer?.address} />
                </dl>
              </div>

              <div className="rounded-2xl border border-[#e2c6bc] bg-white p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold">Datos y recaudo</h2>
                  {isConciliated ? (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                      Conciliado en caja
                    </span>
                  ) : !orderEditorState.isEditing && onUpdatePaymentMethod ? (
                    <button
                      type="button"
                      onClick={
                        paymentEditorState.isEditing
                          ? cancelPaymentMethodEdit
                          : beginPaymentMethodEdit
                      }
                      disabled={paymentEditorState.saving}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#e2c6bc] px-2.5 py-1.5 text-xs font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/20 disabled:opacity-50"
                    >
                      {paymentEditorState.isEditing ? (
                        <X className="h-3.5 w-3.5" />
                      ) : (
                        <Pencil className="h-3.5 w-3.5" />
                      )}
                      {paymentEditorState.isEditing
                        ? "Cancelar"
                        : "Editar método"}
                    </button>
                  ) : null}
                </div>

                {orderEditorState.isEditing ? (
                  <div className="space-y-3 text-sm">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="edit-order-date"
                          className="text-[11px] font-semibold uppercase text-[#733a22]/75"
                        >
                          Fecha
                        </label>
                        <input
                          id="edit-order-date"
                          type="date"
                          value={draft.order_date}
                          onChange={(e) =>
                            updateOrderEditor({
                              draft: { ...draft, order_date: e.target.value },
                            })
                          }
                          disabled={orderEditorState.saving}
                          className="mt-1 w-full rounded-lg border border-[#e2c6bc] bg-white px-2.5 py-2 text-sm"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="edit-order-channel"
                          className="text-[11px] font-semibold uppercase text-[#733a22]/75"
                        >
                          Canal
                        </label>
                        <select
                          id="edit-order-channel"
                          value={draft.channel}
                          onChange={(e) =>
                            updateOrderEditor({
                              draft: { ...draft, channel: e.target.value },
                            })
                          }
                          disabled={orderEditorState.saving}
                          className="mt-1 w-full rounded-lg border border-[#e2c6bc] bg-white px-2.5 py-2 text-sm"
                        >
                          {CHANNELS.map((ch) => (
                            <option key={ch} value={ch}>
                              {ch}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="edit-order-payment"
                          className="text-[11px] font-semibold uppercase text-[#733a22]/75"
                        >
                          Método de pago
                        </label>
                        <select
                          id="edit-order-payment"
                          value={draft.payment_method}
                          onChange={(e) =>
                            updateOrderEditor({
                              draft: {
                                ...draft,
                                payment_method: e.target.value,
                              },
                            })
                          }
                          disabled={orderEditorState.saving}
                          className="mt-1 w-full rounded-lg border border-[#e2c6bc] bg-white px-2.5 py-2 text-sm"
                        >
                          {PAYMENT_METHODS.map((method) => (
                            <option key={method} value={method}>
                              {method}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="edit-order-total"
                          className="text-[11px] font-semibold uppercase text-[#733a22]/75"
                        >
                          Total bruto
                        </label>
                        <input
                          id="edit-order-total"
                          type="number"
                          min="0"
                          value={draft.total_amount}
                          onChange={(e) =>
                            updateOrderEditor({
                              draft: { ...draft, total_amount: e.target.value },
                            })
                          }
                          disabled={orderEditorState.saving}
                          className="mt-1 w-full rounded-lg border border-[#e2c6bc] bg-white px-2.5 py-2 text-sm"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="edit-order-shipping"
                          className="text-[11px] font-semibold uppercase text-[#733a22]/75"
                        >
                          Envío cobrado
                        </label>
                        <input
                          id="edit-order-shipping"
                          type="number"
                          min="0"
                          value={draft.shipping_cost}
                          onChange={(e) => {
                            const nextDraft = {
                              ...draft,
                              shipping_cost: e.target.value,
                            };
                            nextDraft.total_amount = String(
                              computeSuggestedTotal(
                                nextDraft,
                                orderEditorState.draftItems,
                              ),
                            );
                            updateOrderEditor({ draft: nextDraft });
                          }}
                          disabled={orderEditorState.saving}
                          className="mt-1 w-full rounded-lg border border-[#e2c6bc] bg-white px-2.5 py-2 text-sm"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="edit-order-discount"
                          className="text-[11px] font-semibold uppercase text-[#733a22]/75"
                        >
                          Descuento
                        </label>
                        <input
                          id="edit-order-discount"
                          type="number"
                          min="0"
                          value={draft.discount_amount}
                          onChange={(e) => {
                            const nextDraft = {
                              ...draft,
                              discount_amount: e.target.value,
                            };
                            nextDraft.total_amount = String(
                              computeSuggestedTotal(
                                nextDraft,
                                orderEditorState.draftItems,
                              ),
                            );
                            updateOrderEditor({ draft: nextDraft });
                          }}
                          disabled={orderEditorState.saving}
                          className="mt-1 w-full rounded-lg border border-[#e2c6bc] bg-white px-2.5 py-2 text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="edit-order-notes"
                        className="text-[11px] font-semibold uppercase text-[#733a22]/75"
                      >
                        Notas / Guía
                      </label>
                      <textarea
                        id="edit-order-notes"
                        rows={2}
                        value={draft.notes}
                        onChange={(e) =>
                          updateOrderEditor({
                            draft: { ...draft, notes: e.target.value },
                          })
                        }
                        disabled={orderEditorState.saving}
                        className="mt-1 w-full rounded-lg border border-[#e2c6bc] bg-white px-2.5 py-2 text-sm"
                      />
                    </div>

                    {orderEditorState.error && (
                      <p
                        className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                        role="alert"
                      >
                        {orderEditorState.error}
                      </p>
                    )}

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={cancelOrderEdit}
                        disabled={orderEditorState.saving}
                        className="cursor-pointer rounded-lg border border-[#e2c6bc] px-3 py-2 text-xs font-semibold text-[#733a22] disabled:opacity-50"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={saveOrderDetails}
                        disabled={orderEditorState.saving}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#733a22] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#a86d43] disabled:opacity-50"
                      >
                        {orderEditorState.saving ? (
                          <GlowSpinner size="xs" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        {orderEditorState.saving
                          ? "Guardando..."
                          : "Guardar cambios"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                      <DetailField label="Fecha" value={order.order_date} />
                      <DetailField label="Canal" value={order.channel} />
                      {paymentEditorState.isEditing ? (
                        <div>
                          <label
                            htmlFor="order-payment-method"
                            className="text-[11px] font-semibold uppercase text-[#733a22]/70"
                          >
                            Método de pago del cliente
                          </label>
                          <select
                            id="order-payment-method"
                            value={paymentEditorState.draftPaymentMethod}
                            onChange={(event) =>
                              updatePaymentEditor({
                                draftPaymentMethod: event.target.value,
                              })
                            }
                            disabled={paymentEditorState.saving}
                            className="mt-1 w-full rounded-lg border border-[#e2c6bc] bg-white px-2.5 py-2 text-sm text-[#222222] outline-none focus:border-[#a86d43] disabled:opacity-60"
                          >
                            {PAYMENT_METHODS.map((method) => (
                              <option key={method} value={method}>
                                {method}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <DetailField
                          label="Método de pago del cliente"
                          value={order.payment_method}
                        />
                      )}
                      <DetailField
                        label="Estado de recaudo"
                        value={order.payout_status}
                      />
                      <DetailField
                        label="Recaudo estimado"
                        value={order.expected_payout_date}
                      />
                      <DetailField
                        label="Fecha de recaudo"
                        value={order.payout_date}
                      />
                      <DetailField
                        label="Notas"
                        value={order.notes || order.external_ref}
                      />
                    </dl>

                    {paymentEditorState.isEditing && (
                      <div className="mt-3 space-y-3">
                        {paymentEditorState.confirmingReceivedChange && (
                          <div
                            className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900"
                            role="alert"
                          >
                            El recaudo ya figura como recibido. El cambio
                            recalculará comisión, neto y recaudo; confirma que
                            el método actual fue registrado por error.
                            <div className="mt-2 flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  updatePaymentEditor({
                                    confirmingReceivedChange: false,
                                  })
                                }
                                disabled={paymentEditorState.saving}
                                className="rounded-lg border border-amber-300 px-2.5 py-1.5 font-semibold disabled:opacity-50"
                              >
                                Volver
                              </button>
                              <button
                                type="button"
                                onClick={savePaymentMethod}
                                disabled={paymentEditorState.saving}
                                className="rounded-lg bg-[#733a22] px-2.5 py-1.5 font-semibold text-white disabled:opacity-50"
                              >
                                {paymentEditorState.saving ? (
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
                        )}
                        {paymentEditorState.error && (
                          <p
                            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                            role="alert"
                          >
                            {paymentEditorState.error}
                          </p>
                        )}
                        {!paymentEditorState.confirmingReceivedChange && (
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={savePaymentMethod}
                              disabled={
                                paymentEditorState.saving ||
                                paymentEditorState.draftPaymentMethod ===
                                  order.payment_method
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#733a22] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#a86d43] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {paymentEditorState.saving ? (
                                <GlowSpinner size="xs" />
                              ) : (
                                <Save className="h-3.5 w-3.5" />
                              )}
                              {paymentEditorState.saving
                                ? "Guardando..."
                                : "Guardar método"}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

                {paymentEditorState.notice && (
                  <p
                    className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
                    role="status"
                  >
                    {paymentEditorState.notice}
                  </p>
                )}
                {orderEditorState.notice && (
                  <p
                    className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
                    role="status"
                  >
                    {orderEditorState.notice}
                  </p>
                )}
                {isConciliated && (
                  <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    El pedido está vinculado a un ingreso de caja; primero
                    ajusta o deshaz la conciliación para editarlo.
                  </p>
                )}
                {!isConciliated && (
                  <p className="mt-3 text-xs text-[#733a22]/75">
                    El estado del pedido es independiente del recaudo que Glow
                    recibe del canal de pago.
                  </p>
                )}

                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#e2c6bc]/60 pt-3 text-sm sm:grid-cols-3">
                  <MoneyField label="Bruto" value={order.total_amount} />
                  <MoneyField label="Envío" value={order.shipping_cost} />
                  <MoneyField label="Descuento" value={order.discount_amount} />
                  <MoneyField label="Comisión" value={order.gateway_fee} />
                  <MoneyField label="Neto" value={order.net_amount} strong />
                </div>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#e2c6bc] bg-white">
              <div className="space-y-3 border-b border-[#e2c6bc]/70 px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold">Productos solicitados</h2>
                  {orderEditorState.isEditing &&
                    (selectedBrandFilter !== "TODAS" ||
                      productSearch.trim()) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBrandFilter("TODAS");
                          setProductSearch("");
                        }}
                        className="cursor-pointer text-xs font-semibold text-[#733a22] underline"
                      >
                        Limpiar filtros
                      </button>
                    )}
                </div>

                {orderEditorState.isEditing && catalogProducts.length > 0 && (
                  <div className="space-y-2.5 rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/45 p-3">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBrandFilter("TODAS");
                          setProductOptionsOpen(true);
                        }}
                        className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                          selectedBrandFilter === "TODAS"
                            ? "bg-[#733a22] text-white"
                            : "border border-[#e2c6bc] bg-white text-[#733a22] hover:bg-[#e2c6bc]/25"
                        }`}
                      >
                        Todas ({catalogProducts.length})
                      </button>
                      {brandOptions.map((b) => (
                        <button
                          key={b.name}
                          type="button"
                          onClick={() => {
                            setSelectedBrandFilter(b.name);
                            setProductOptionsOpen(true);
                          }}
                          className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                            selectedBrandFilter === b.name
                              ? "bg-[#733a22] text-white"
                              : "border border-[#e2c6bc] bg-white text-[#733a22] hover:bg-[#e2c6bc]/25"
                          }`}
                        >
                          {b.name} ({b.count})
                        </button>
                      ))}
                    </div>

                    <div
                      className="relative"
                      onBlur={(event) => {
                        if (
                          !event.currentTarget.contains(event.relatedTarget)
                        ) {
                          setProductOptionsOpen(false);
                        }
                      }}
                    >
                      <Search
                        aria-hidden="true"
                        className="absolute left-3 top-2.5 z-10 h-3.5 w-3.5 text-[#733a22]/70"
                      />
                      <input
                        type="search"
                        role="combobox"
                        aria-label="Buscar producto, tono o SKU"
                        aria-autocomplete="list"
                        aria-expanded={productOptionsOpen}
                        aria-controls={
                          productOptionsOpen
                            ? "detail-product-options"
                            : undefined
                        }
                        value={productSearch}
                        onFocus={() => setProductOptionsOpen(true)}
                        onChange={(e) => {
                          setProductSearch(e.target.value);
                          setActiveProductIndex(-1);
                          setProductOptionsOpen(true);
                        }}
                        onKeyDown={handleProductSearchKeyDown}
                        disabled={orderEditorState.saving}
                        placeholder="Filtrar producto, tono/variante o SKU..."
                        className="h-9 w-full rounded-xl border border-[#e2c6bc] bg-white pl-8 pr-7 text-xs outline-none transition focus:border-[#a86d43] focus:ring-2 focus:ring-[#e2c6bc]/50"
                      />
                      {productSearch && (
                        <button
                          type="button"
                          onClick={() => setProductSearch("")}
                          aria-label="Limpiar búsqueda"
                          className="absolute right-2 top-2 cursor-pointer text-[#733a22]/70 hover:text-[#222222]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}

                      {productOptionsOpen && (
                        <div
                          id="detail-product-options"
                          role="listbox"
                          className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-xl border border-[#e2c6bc] bg-white p-1 shadow-lg"
                        >
                          {matchingProducts.length > 0 ? (
                            matchingProducts.map((product, index) => {
                              const stock = Number(product.stock_qty ?? 0);
                              return (
                                <button
                                  key={product.id}
                                  type="button"
                                  role="option"
                                  aria-selected={
                                    product.id === selectedNewProductId
                                  }
                                  onMouseDown={(e) => e.preventDefault()}
                                  onMouseEnter={() =>
                                    setActiveProductIndex(index)
                                  }
                                  onClick={() => chooseNewProduct(product)}
                                  className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs transition ${
                                    product.id === selectedNewProductId
                                      ? "bg-[#e2c6bc]/45 text-[#222222]"
                                      : activeProductIndex === index
                                        ? "bg-[#e2c6bc]/35 text-[#222222]"
                                        : "text-[#222222] hover:bg-[#e2c6bc]/25"
                                  }`}
                                >
                                  <span className="min-w-0">
                                    <span className="block font-semibold">
                                      {product.name || "Producto"}
                                    </span>
                                    <span className="block text-[11px] font-medium text-[#a86d43]">
                                      {getBrandName(product)}
                                    </span>
                                    <span className="block text-[11px] text-[#733a22]/75">
                                      {product.variant_name
                                        ? `Tono / variante: ${product.variant_name}`
                                        : "Sin tono o variante"}{" "}
                                      · SKU: {product.sku || "—"}
                                    </span>
                                    <span
                                      className={`mt-0.5 inline-block rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                                        stock > 0
                                          ? "bg-emerald-50 text-emerald-800"
                                          : "bg-rose-50 text-rose-700"
                                      }`}
                                    >
                                      Stock: {stock}
                                    </span>
                                  </span>
                                  <span className="shrink-0 font-semibold text-[#733a22]">
                                    {formatCOP(product.unit_price)}
                                  </span>
                                </button>
                              );
                            })
                          ) : (
                            <p className="px-3 py-4 text-center text-xs text-[#733a22]/80">
                              No hay productos que coincidan con el filtro.
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1 rounded-xl border border-[#e2c6bc] bg-white px-3 py-2 text-xs">
                        {selectedNewProduct ? (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-[#222222]">
                              {formatProductLabel(selectedNewProduct)}
                            </span>
                            <span className="font-semibold text-[#733a22]">
                              {formatCOP(selectedNewProduct.unit_price)} ·
                              Stock: {Number(selectedNewProduct.stock_qty ?? 0)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[#733a22]/70">
                            Elige un producto o variante del filtro para
                            agregarlo.
                          </span>
                        )}
                      </div>
                      <input
                        type="number"
                        min="1"
                        aria-label="Cantidad a agregar"
                        value={newProductQty}
                        onChange={(e) => setNewProductQty(e.target.value)}
                        disabled={orderEditorState.saving}
                        className="h-9 w-20 rounded-xl border border-[#e2c6bc] bg-white px-2.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleAddDraftItem}
                        disabled={
                          orderEditorState.saving || !selectedNewProductId
                        }
                        className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl bg-[#733a22] px-3.5 text-xs font-semibold text-white transition hover:bg-[#a86d43] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Agregar
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {orderEditorState.isEditing ? (
                orderEditorState.draftItems.length === 0 ? (
                  <p className="p-5 text-sm text-amber-800">
                    Agrega al menos un producto al pedido.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table
                      className="w-full text-left text-sm"
                      data-table="order-items-edit"
                    >
                      <thead className="bg-[#f2f2f2]/70 text-xs uppercase text-[#733a22]">
                        <tr>
                          <th className="px-4 py-3">Producto / SKU</th>
                          <th className="px-4 py-3 text-right">Unidades</th>
                          <th className="px-4 py-3 text-right">
                            Precio unitario
                          </th>
                          <th className="px-4 py-3 text-right">Subtotal</th>
                          <th className="px-4 py-3 text-right">Quitar</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e2c6bc]/55">
                        {orderEditorState.draftItems.map((row) => {
                          const rowSubtotal =
                            Number(row.quantity || 0) *
                            Number(row.unit_price || 0);
                          return (
                            <tr key={row.key}>
                              <td className="px-4 py-3">
                                <p className="font-semibold">
                                  {row.product
                                    ? formatProductLabel(row.product)
                                    : row.product_id}
                                </p>
                                <p className="text-xs text-[#733a22]/75">
                                  SKU: {row.product?.sku || "—"} · Stock:{" "}
                                  {row.product?.stock_qty ?? "—"}
                                </p>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <input
                                  type="number"
                                  min="1"
                                  value={row.quantity}
                                  onChange={(e) =>
                                    handleDraftItemQtyChange(
                                      row.key,
                                      e.target.value,
                                    )
                                  }
                                  disabled={orderEditorState.saving}
                                  className="w-20 rounded-lg border border-[#e2c6bc] bg-white px-2 py-1 text-right text-sm"
                                />
                              </td>
                              <td className="px-4 py-3 text-right">
                                {formatCOP(row.unit_price)}
                              </td>
                              <td className="px-4 py-3 text-right font-semibold">
                                {formatCOP(rowSubtotal)}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveDraftItem(row.key)}
                                  disabled={orderEditorState.saving}
                                  title="Quitar producto"
                                  className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-rose-200 p-1.5 text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )
              ) : itemsError ? (
                <p className="p-5 text-sm text-red-700">{itemsError}</p>
              ) : lines.length === 0 ? (
                <p className="p-5 text-sm text-amber-800">
                  Este pedido no tiene productos registrados.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table
                    className="w-full text-left text-sm"
                    data-table="order-items"
                  >
                    <thead className="bg-[#f2f2f2]/70 text-xs uppercase text-[#733a22]">
                      <tr>
                        <th className="px-4 py-3">Producto / SKU</th>
                        <th className="px-4 py-3 text-right">Unidades</th>
                        <th className="px-4 py-3 text-right">
                          Precio unitario
                        </th>
                        <th className="px-4 py-3 text-right">Costo unitario</th>
                        <th className="px-4 py-3 text-right">Subtotal</th>
                        <th className="px-4 py-3 text-right">Stock actual</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e2c6bc]/55">
                      {lines.map((line) => (
                        <tr
                          key={line.id || `${line.order_id}-${line.product_id}`}
                        >
                          <td className="px-4 py-3">
                            <p className="font-semibold">
                              {line.product
                                ? formatProductLabel(line.product)
                                : "Producto no disponible"}
                            </p>
                            <p className="text-xs text-[#733a22]/75">
                              SKU: {line.product?.sku || "—"} · Marca:{" "}
                              {line.product?.brands?.name || "—"}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {line.quantity}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {formatCOP(line.unitPrice)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {line.unitCost > 0 ? (
                              formatCOP(line.unitCost)
                            ) : (
                              <span className="text-amber-800">Sin costo</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold">
                            {formatCOP(line.subtotal)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {line.product?.stock_qty ?? "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-x-6 gap-y-1 border-t border-[#e2c6bc]/60 px-5 py-3 text-sm">
                <span>
                  Subtotal productos:{" "}
                  <strong>
                    {formatCOP(
                      orderEditorState.isEditing
                        ? draftSubtotal
                        : itemsSubtotal,
                    )}
                  </strong>
                </span>
                <span>
                  Total guardado:{" "}
                  <strong>
                    {formatCOP(
                      orderEditorState.isEditing
                        ? Number(draft.total_amount || 0)
                        : total,
                    )}
                  </strong>
                </span>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#e2c6bc] bg-white p-5">
                <h2 className="mb-3 text-sm font-bold">Validaciones</h2>
                <ul className="space-y-2 text-sm">
                  {checks.map((check) => (
                    <li key={check.label} className="flex items-center gap-2">
                      {check.ok ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                      ) : (
                        <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
                      )}
                      <span>{check.label}</span>
                    </li>
                  ))}
                  {Math.abs(totalDifference) > 1 && (
                    <li className="flex items-start gap-2 text-amber-800">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        Total guardado y suma de líneas + envío - descuento
                        difieren en {formatCOP(totalDifference)}; revisa si hubo
                        un ajuste manual.
                      </span>
                    </li>
                  )}
                </ul>
              </div>

              <div className="rounded-2xl border border-[#e2c6bc] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="flex items-center gap-2 text-sm font-bold">
                      <Sparkles className="h-4 w-4 text-[#a86d43]" />
                      Recomendaciones de Asistente Glow
                    </h2>
                    <p className="mt-1 text-xs text-[#733a22]/75">
                      Envía solo datos operativos del pedido, sin datos
                      personales del cliente.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={askingAssistant || lines.length === 0}
                    onClick={onAskAssistant}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#733a22] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {askingAssistant && <GlowSpinner size="xs" />}
                    {askingAssistant ? "Analizando..." : "Analizar pedido"}
                  </button>
                </div>
                {assistantError && (
                  <p className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-700">
                    {assistantError}
                  </p>
                )}
                {assistantReply && (
                  <p className="mt-3 whitespace-pre-wrap rounded-xl bg-[#f2f2f2]/70 p-3.5 text-sm leading-relaxed">
                    {assistantReply}
                  </p>
                )}
                {!assistantReply && !assistantError && (
                  <p className="mt-3 text-xs text-[#733a22]/70">
                    El agente puede señalar inconsistencias y sugerir pasos de
                    revisión; confirma sus recomendaciones con los registros.
                  </p>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function DetailField({ label, value }) {
  return (
    <div data-component="order-detail-field">
      <dt className="text-[11px] font-semibold uppercase text-[#733a22]/70">
        {label}
      </dt>
      <dd className="wrap-break-word font-medium">{value || "—"}</dd>
    </div>
  );
}

function MoneyField({ label, value, strong = false }) {
  return (
    <div data-component="order-money-field">
      <p className="text-[11px] font-semibold uppercase text-[#733a22]/70">
        {label}
      </p>
      <p className={strong ? "font-bold text-[#733a22]" : "font-medium"}>
        {formatCOP(value ?? 0)}
      </p>
    </div>
  );
}

