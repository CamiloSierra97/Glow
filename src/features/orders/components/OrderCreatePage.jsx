import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  ListOrdered,
  MapPin,
  Minus,
  PackagePlus,
  Plus,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import {
  CHANNELS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  EMPTY_LABEL,
  filterOrderProducts,
  formatCOP,
  formatProductLabel,
} from "../orderUtils";
import GooglePlacesAddressInput from "../../../components/GooglePlacesAddressInput";
import GoogleMapPreview from "../../../components/GoogleMapPreview";
import { GlowSpinner } from "../../../components/ui/GlowLoader";
import { isGoogleMapsConfigured } from "../../../lib/googleMaps";

function toEditableCustomerValue(value) {
  const text = String(value ?? "").trim();
  return text.toLowerCase() === EMPTY_LABEL.toLowerCase() ? "" : text;
}

function getBrandName(product) {
  return (
    String(
      product?.brands?.name || product?.brand_name || "Sin marca",
    ).trim() || "Sin marca"
  );
}

export default function OrderCreatePage({ form }) {
  const [productSearch, setProductSearch] = useState("");
  const [selectedBrandFilter, setSelectedBrandFilter] = useState("TODAS");
  const [selectedProductGroup, setSelectedProductGroup] = useState("TODOS");
  const [productOptionsOpen, setProductOptionsOpen] = useState(false);
  const [activeProductIndex, setActiveProductIndex] = useState(-1);
  const [productDropdownPosition, setProductDropdownPosition] = useState({
    placement: "below",
    maxHeight: 384,
  });
  const [isLocationMapOpen, setIsLocationMapOpen] = useState(false);
  const [isKitBuilderOpen, setIsKitBuilderOpen] = useState(false);
  const [kitName, setKitName] = useState("Kit / Promo");
  const [kitBundlePrice, setKitBundlePrice] = useState("");
  const [kitComponentId, setKitComponentId] = useState("");
  const [kitComponentQty, setKitComponentQty] = useState(1);
  const [kitDraftEntries, setKitDraftEntries] = useState([]);
  const [customerSearchOpen, setCustomerSearchOpen] = useState(false);
  const [copiedReceipt, setCopiedReceipt] = useState(false);
  const productSearchInputRef = useRef(null);

  const {
    isCreateOpen,
    setIsCreateOpen,
    handleSubmitOrder,
    formError,
    customerMode,
    setCustomerMode,
    customerInput,
    setCustomerInput,
    selectedCustomer,
    setSelectedCustomer,
    newCustomerName,
    setNewCustomerName,
    matchingCustomers,
    newCustomerDoc,
    setNewCustomerDoc,
    newCustomerPhone,
    setNewCustomerPhone,
    newCustomerEmail,
    setNewCustomerEmail,
    customerCity,
    setCustomerCity,
    customerAddress,
    setCustomerAddress,
    customerLocation,
    setCustomerLocation,
    selectedProductId,
    setSelectedProductId,
    products,
    itemQty,
    setItemQty,
    handleAddItem,
    handleAddKitDraft,
    orderItemsDraft,
    setOrderItemsDraft,
    handleRemoveItem,
    handleDuplicateItem,
    handleUpdateItemQty,
    orderDate,
    setOrderDate,
    channel,
    setChannel,
    status,
    setStatus,
    paymentMethod,
    setPaymentMethod,
    shippingCost,
    setShippingCost,
    shippingCostActual,
    setShippingCostActual,
    discountType,
    setDiscountType,
    discountInput,
    setDiscountInput,
    discountAmount,
    shippingCharged,
    shippingActual,
    totalOverride,
    setTotalOverride,
    itemsSubtotal,
    calculatedTotal,
    draftFinancials,
    effectiveTotal,
    saving,
    notes,
    setNotes,
    createdOrderReceipt,
    clearOrderReceipt,
    onOpenCreatedOrder,
    onCreateAnotherOrder,
    onGoToOrders,
  } = form;

  const selectedProduct = useMemo(
    () => products.find((product) => product.id === selectedProductId) ?? null,
    [products, selectedProductId],
  );
  const selectedStock = Number(selectedProduct?.stock_qty ?? 0);
  const mapsConfigured = isGoogleMapsConfigured();

  const brandOptions = useMemo(() => {
    const counts = new Map();
    for (const product of products) {
      const brand = getBrandName(product);
      counts.set(brand, (counts.get(brand) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => a[0].localeCompare(b[0], "es"))
      .map(([name, count]) => ({ name, count }));
  }, [products]);

  const productNameOptions = useMemo(() => {
    const source =
      selectedBrandFilter === "TODAS"
        ? products
        : products.filter((p) => getBrandName(p) === selectedBrandFilter);
    const names = new Set();
    for (const p of source) {
      const cleanName = String(p.name || "").trim();
      if (cleanName) names.add(cleanName);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b, "es"));
  }, [products, selectedBrandFilter]);

  const matchingProducts = useMemo(() => {
    const byBrand =
      selectedBrandFilter === "TODAS"
        ? products
        : products.filter((p) => getBrandName(p) === selectedBrandFilter);
    const byName =
      selectedProductGroup === "TODOS"
        ? byBrand
        : byBrand.filter(
            (p) => String(p.name || "").trim() === selectedProductGroup,
          );
    return filterOrderProducts(byName, productSearch).slice(0, 20);
  }, [products, selectedBrandFilter, selectedProductGroup, productSearch]);

  const siblingVariants = useMemo(() => {
    if (!selectedProduct) return [];
    const baseName = String(selectedProduct.name || "")
      .trim()
      .toLowerCase();
    const baseBrand = getBrandName(selectedProduct).toLowerCase();
    return products.filter(
      (p) =>
        p.id !== selectedProduct.id &&
        getBrandName(p).toLowerCase() === baseBrand &&
        String(p.name || "")
          .trim()
          .toLowerCase() === baseName,
    );
  }, [products, selectedProduct]);

  useLayoutEffect(() => {
    if (!productOptionsOpen) return undefined;

    const updateDropdownPosition = () => {
      const input = productSearchInputRef.current;
      if (!input) return;

      const bounds = input.getBoundingClientRect();
      const viewportHeight =
        window.visualViewport?.height ?? window.innerHeight;
      const spaceAbove = Math.max(0, bounds.top - 8);
      const spaceBelow = Math.max(0, viewportHeight - bounds.bottom - 8);
      const placement =
        spaceBelow < 240 && spaceAbove > spaceBelow ? "above" : "below";
      const availableSpace = placement === "above" ? spaceAbove : spaceBelow;

      setProductDropdownPosition({
        placement,
        maxHeight: Math.min(384, availableSpace),
      });
    };

    updateDropdownPosition();
    window.addEventListener("resize", updateDropdownPosition);
    window.addEventListener("scroll", updateDropdownPosition, true);
    window.visualViewport?.addEventListener("resize", updateDropdownPosition);
    window.visualViewport?.addEventListener("scroll", updateDropdownPosition);

    return () => {
      window.removeEventListener("resize", updateDropdownPosition);
      window.removeEventListener("scroll", updateDropdownPosition, true);
      window.visualViewport?.removeEventListener(
        "resize",
        updateDropdownPosition,
      );
      window.visualViewport?.removeEventListener(
        "scroll",
        updateDropdownPosition,
      );
    };
  }, [productOptionsOpen]);

  const handleCloseReceipt = () => {
    setCopiedReceipt(false);
    clearOrderReceipt?.();
  };

  const handleGoToOrderDetail = () => {
    const orderId = createdOrderReceipt?.order_id || createdOrderReceipt?.id;
    handleCloseReceipt();
    if (typeof onOpenCreatedOrder === "function" && orderId) {
      onOpenCreatedOrder(orderId);
      return;
    }
    if (orderId) {
      window.location.hash = `orders/${encodeURIComponent(orderId)}`;
    }
    setIsCreateOpen(false);
  };

  const handleCreateAnother = () => {
    handleCloseReceipt();
    if (typeof onCreateAnotherOrder === "function") {
      onCreateAnotherOrder();
      return;
    }
    setIsCreateOpen(true);
  };

  const handleGoToOrdersList = () => {
    handleCloseReceipt();
    if (typeof onGoToOrders === "function") {
      onGoToOrders();
      return;
    }
    setIsCreateOpen(false);
  };

  const handleAddKitComponentRow = () => {
    if (!kitComponentId) return;
    const qty = Math.max(1, Math.floor(Number(kitComponentQty || 1)));
    setKitDraftEntries((prev) => {
      const idx = prev.findIndex((r) => r.product_id === kitComponentId);
      if (idx !== -1) {
        return prev.map((r, i) =>
          i === idx ? { ...r, quantity: r.quantity + qty } : r,
        );
      }
      return [...prev, { product_id: kitComponentId, quantity: qty }];
    });
    setKitComponentQty(1);
  };

  const handleInsertKitToOrder = () => {
    if (typeof handleAddKitDraft !== "function") return;
    handleAddKitDraft({
      kitName,
      entries: kitDraftEntries,
      bundlePrice: kitBundlePrice === "" ? null : Number(kitBundlePrice),
    });
    setKitDraftEntries([]);
    setKitBundlePrice("");
    setIsKitBuilderOpen(false);
  };

  const receiptModal = createdOrderReceipt ? (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#222222]/55 p-4 backdrop-blur-[1px]"
      data-component="order-receipt-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-receipt-title"
    >
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-[#e2c6bc] bg-white p-5 text-[#222222] shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#e2c6bc]/70 pb-3">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  id="order-receipt-title"
                  className="text-base font-bold text-[#222222]"
                >
                  Pedido creado
                </h3>
                {(createdOrderReceipt.order_number ||
                  createdOrderReceipt.order_id) && (
                  <span className="rounded-full bg-[#e2c6bc]/50 px-2 py-0.5 text-[11px] font-semibold text-[#733a22]">
                    #
                    {createdOrderReceipt.order_number ||
                      String(createdOrderReceipt.order_id).slice(0, 8)}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#733a22]/80">
                {createdOrderReceipt.order_date} ·{" "}
                {createdOrderReceipt.payment_method}
                {createdOrderReceipt.channel
                  ? ` · ${createdOrderReceipt.channel}`
                  : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseReceipt}
            aria-label="Cerrar resumen"
            className="cursor-pointer rounded-lg p-1 text-[#733a22] hover:bg-[#e2c6bc]/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-0.5 rounded-xl bg-[#f2f2f2]/55 px-3 py-2 text-xs">
          <p className="font-semibold text-[#222222]">
            {createdOrderReceipt.customer_name}
          </p>
          {(createdOrderReceipt.customer_phone ||
            createdOrderReceipt.customer_city ||
            createdOrderReceipt.customer_address) && (
            <p className="text-[#733a22]/85">
              {[
                createdOrderReceipt.customer_phone,
                createdOrderReceipt.customer_city,
                createdOrderReceipt.customer_address,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
        </div>

        <div className="max-h-56 divide-y divide-[#e2c6bc]/60 overflow-y-auto rounded-xl border border-[#e2c6bc]/70 bg-[#f2f2f2]/35 px-3 text-xs">
          {(createdOrderReceipt.items || []).map((item, idx) => (
            <div
              key={item.id || item.product_id || `${item.label}-${idx}`}
              className="flex items-center justify-between gap-2 py-2"
            >
              <span className="font-medium text-[#222222]">
                {item.quantity}× {item.label}
              </span>
              <span className="shrink-0 font-semibold text-[#733a22]">
                {formatCOP(item.subtotal)}
              </span>
            </div>
          ))}
        </div>

        <div className="space-y-1 border-t border-[#e2c6bc] pt-3 text-xs">
          {Number(createdOrderReceipt.discount_amount || 0) > 0 && (
            <div className="flex items-center justify-between text-[#733a22]/80">
              <span>Descuento</span>
              <span>-{formatCOP(createdOrderReceipt.discount_amount)}</span>
            </div>
          )}
          {Number(createdOrderReceipt.shipping_cost || 0) > 0 && (
            <div className="flex items-center justify-between text-[#733a22]/80">
              <span>Envío cobrado</span>
              <span>{formatCOP(createdOrderReceipt.shipping_cost)}</span>
            </div>
          )}
          <div className="flex items-center justify-between text-sm font-bold text-[#222222]">
            <span>Total a cobrar</span>
            <span>{formatCOP(createdOrderReceipt.total_amount)}</span>
          </div>
          {createdOrderReceipt.net_amount !== undefined && (
            <div className="flex items-center justify-between text-[11px] text-[#733a22]/80">
              <span>Neto estimado</span>
              <span className="font-semibold text-emerald-800">
                {formatCOP(createdOrderReceipt.net_amount)}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={async () => {
              const lines = [
                `Pedido creado (${createdOrderReceipt.order_date})`,
                `Cliente: ${createdOrderReceipt.customer_name}`,
                ...(createdOrderReceipt.customer_phone
                  ? [`Tel: ${createdOrderReceipt.customer_phone}`]
                  : []),
                ...(createdOrderReceipt.customer_city ||
                createdOrderReceipt.customer_address
                  ? [
                      `Entrega: ${[
                        createdOrderReceipt.customer_city,
                        createdOrderReceipt.customer_address,
                      ]
                        .filter(Boolean)
                        .join(" · ")}`,
                    ]
                  : []),
                ...(createdOrderReceipt.items || []).map(
                  (i) =>
                    `- ${i.quantity}× ${i.label}: ${formatCOP(i.subtotal)}`,
                ),
                ...(Number(createdOrderReceipt.discount_amount || 0) > 0
                  ? [
                      `Descuento: -${formatCOP(createdOrderReceipt.discount_amount)}`,
                    ]
                  : []),
                ...(Number(createdOrderReceipt.shipping_cost || 0) > 0
                  ? [
                      `Envío cobrado: ${formatCOP(createdOrderReceipt.shipping_cost)}`,
                    ]
                  : []),
                `Total: ${formatCOP(createdOrderReceipt.total_amount)}`,
              ];
              try {
                await navigator.clipboard?.writeText(lines.join("\n"));
                setCopiedReceipt(true);
              } catch {
                setCopiedReceipt(false);
              }
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#e2c6bc] px-3 py-2 text-xs font-semibold text-[#733a22] hover:bg-[#e2c6bc]/20"
          >
            <Copy className="h-3.5 w-3.5" />
            {copiedReceipt ? "Copiado" : "Copiar texto"}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCreateAnother}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#e2c6bc] bg-white px-3 py-2 text-xs font-semibold text-[#733a22] hover:bg-[#e2c6bc]/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Otro pedido
            </button>
            <button
              type="button"
              onClick={handleGoToOrdersList}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/70 px-3 py-2 text-xs font-semibold text-[#222222] hover:bg-[#e2c6bc]/35"
            >
              <ListOrdered className="h-3.5 w-3.5" />
              Pedidos
            </button>
            <button
              type="button"
              onClick={handleGoToOrderDetail}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-linear-to-r from-[#a86d43] to-[#733a22] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Ver pedido
            </button>
          </div>
        </div>
      </div>
    </div>
  ) : null;

  if (!isCreateOpen) return receiptModal;

  const chooseProduct = (product) => {
    setSelectedProductId(product.id);
    setProductOptionsOpen(false);
    setActiveProductIndex(-1);
  };

  const handleDuplicateDraftRow = (item) => {
    if (typeof handleDuplicateItem === "function") {
      handleDuplicateItem(item);
      return;
    }
    const sourceProduct = products.find((p) => p.id === item.product_id);
    if (sourceProduct) {
      setSelectedBrandFilter(getBrandName(sourceProduct));
      setSelectedProductGroup(String(sourceProduct.name || "TODOS"));
      setProductSearch("");
      setSelectedProductId("");
      setProductOptionsOpen(true);
      productSearchInputRef.current?.focus();
    }
    if (typeof setOrderItemsDraft === "function") {
      setOrderItemsDraft((prev) => {
        const idx = prev.findIndex((row) => row === item);
        const clone = {
          ...item,
          _dupKey: `${item.product_id}-dup-${Date.now()}`,
        };
        if (idx === -1) return [...prev, clone];
        return [...prev.slice(0, idx + 1), clone, ...prev.slice(idx + 1)];
      });
    }
  };

  const handleChangeDraftQty = (item, delta) => {
    const nextQty = Math.max(1, Number(item.quantity || 1) + delta);
    if (typeof handleUpdateItemQty === "function") {
      handleUpdateItemQty(item, nextQty);
      return;
    }
    if (typeof setOrderItemsDraft === "function") {
      setOrderItemsDraft((prev) =>
        prev.map((row) => (row === item ? { ...row, quantity: nextQty } : row)),
      );
    }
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
      chooseProduct(
        matchingProducts[activeProductIndex] || matchingProducts[0],
      );
    }
  };

  const clearCustomerLocation = () => {
    setCustomerCity("");
    setCustomerAddress("");
    setCustomerLocation(null);
  };

  const clearNewCustomerDetails = () => {
    setNewCustomerName("");
    setNewCustomerDoc("");
    setNewCustomerPhone("");
    setNewCustomerEmail("");
  };

  const startNewCustomer = (name = "") => {
    setCustomerMode("new");
    setSelectedCustomer(null);
    setCustomerInput("");
    setCustomerSearchOpen(false);
    clearNewCustomerDetails();
    setNewCustomerName(name);
    clearCustomerLocation();
  };

  const startCustomerSearch = () => {
    setCustomerMode("search");
    setSelectedCustomer(null);
    setCustomerInput("");
    setCustomerSearchOpen(false);
    clearNewCustomerDetails();
    clearCustomerLocation();
  };

  const chooseCustomer = (customer) => {
    setCustomerMode("search");
    setSelectedCustomer(customer);
    setCustomerInput(customer.full_name);
    setCustomerCity(toEditableCustomerValue(customer.city));
    setCustomerAddress(toEditableCustomerValue(customer.address));
    setCustomerLocation(null);
    setCustomerSearchOpen(false);
    clearNewCustomerDetails();
  };

  const getCustomerSecondaryInfo = (customer) => {
    const phone = toEditableCustomerValue(customer.phone);
    const document = toEditableCustomerValue(customer.document_id);
    const city = toEditableCustomerValue(customer.city);
    const details = [
      phone && `Cel. ${phone}`,
      document && `CC ${document}`,
      city,
    ].filter(Boolean);

    return details.length > 0
      ? details.join(" · ")
      : `Registro ${String(customer.id).slice(0, 8)}`;
  };

  return (
    <>
      {receiptModal}
      <section
        className="mx-auto max-w-350 space-y-5 text-[#222222]"
        data-component="order-create-page"
      >
        <header className="flex flex-col gap-3 border-b border-[#e2c6bc] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-[#222222]">
              Registrar pedido
            </h1>
            <p className="text-sm text-[#733a22]/80">
              Calcula automáticamente comisión, neto y plazo de liquidación.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsCreateOpen(false)}
            className="w-fit cursor-pointer rounded-xl border border-[#e2c6bc] bg-white px-4 py-2 text-sm font-semibold text-[#733a22] hover:bg-[#e2c6bc]/20"
          >
            ← Volver a pedidos
          </button>
        </header>

        <form
          onSubmit={handleSubmitOrder}
          className="space-y-5"
          data-role="order-form"
        >
          {formError && (
            <div
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
              data-role="form-error"
            >
              {formError}
            </div>
          )}

          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(380px,0.95fr)]">
            <div className="space-y-5">
              {/* 1. Cliente */}
              <section className="rounded-xl border border-[#e2c6bc] bg-white p-3.5">
                <p className="mb-1 block text-xs font-semibold text-[#222222]">
                  Cliente <span className="text-[#a86d43]">*</span>
                </p>
                <div
                  className="mb-3 inline-flex rounded-xl bg-[#f2f2f2] p-1"
                  role="tablist"
                  aria-label="Seleccionar tipo de cliente"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={customerMode === "search"}
                    onClick={() => {
                      if (customerMode !== "search") startCustomerSearch();
                    }}
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      customerMode === "search"
                        ? "bg-white text-[#733a22] shadow-sm"
                        : "text-[#733a22]/75 hover:text-[#733a22]"
                    }`}
                  >
                    Buscar cliente
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={customerMode === "new"}
                    onClick={() => {
                      if (customerMode !== "new") {
                        startNewCustomer(
                          selectedCustomer ? "" : customerInput.trim(),
                        );
                      }
                    }}
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      customerMode === "new"
                        ? "bg-white text-[#733a22] shadow-sm"
                        : "text-[#733a22]/75 hover:text-[#733a22]"
                    }`}
                  >
                    + Nuevo cliente
                  </button>
                </div>

                {customerMode === "search" ? (
                  selectedCustomer ? (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#a86d43]/40 bg-[#e2c6bc]/20 px-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#222222]">
                          {selectedCustomer.full_name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[#733a22]/80">
                          {getCustomerSecondaryInfo(selectedCustomer)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCustomer(null);
                          setCustomerInput(selectedCustomer.full_name);
                          setCustomerSearchOpen(true);
                          clearNewCustomerDetails();
                          clearCustomerLocation();
                        }}
                        className="shrink-0 cursor-pointer rounded-lg px-2 py-1 text-xs font-semibold text-[#733a22] underline"
                      >
                        Cambiar
                      </button>
                    </div>
                  ) : (
                    <div
                      className="relative"
                      onBlur={(event) => {
                        if (
                          !event.currentTarget.contains(event.relatedTarget)
                        ) {
                          setCustomerSearchOpen(false);
                        }
                      }}
                    >
                      <label
                        className="sr-only"
                        htmlFor="order-customer-search"
                      >
                        Buscar cliente
                      </label>
                      <input
                        id="order-customer-search"
                        type="search"
                        role="combobox"
                        aria-autocomplete="list"
                        aria-expanded={customerSearchOpen}
                        aria-controls={
                          customerSearchOpen
                            ? "order-customer-results"
                            : undefined
                        }
                        value={customerInput}
                        onFocus={() => setCustomerSearchOpen(true)}
                        onChange={(event) => {
                          setCustomerInput(event.target.value);
                          setCustomerSearchOpen(true);
                        }}
                        placeholder="Nombre, celular/WhatsApp o cédula"
                        className="h-10 w-full rounded-xl border border-[#e2c6bc] bg-white px-3.5 text-sm text-[#222222] outline-none transition focus:border-[#a86d43] focus:ring-2 focus:ring-[#e2c6bc]/40"
                      />
                      {customerSearchOpen && (
                        <div
                          id="order-customer-results"
                          role="listbox"
                          className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-[#e2c6bc] bg-white p-1 shadow-lg"
                        >
                          {matchingCustomers.length > 0 ? (
                            matchingCustomers.map((customer) => (
                              <button
                                key={customer.id}
                                type="button"
                                role="option"
                                aria-selected={false}
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => chooseCustomer(customer)}
                                className="flex w-full cursor-pointer flex-col gap-0.5 rounded-lg px-3 py-2 text-left transition hover:bg-[#e2c6bc]/25"
                              >
                                <span className="text-xs font-semibold text-[#222222]">
                                  {customer.full_name}
                                </span>
                                <span className="text-[11px] text-[#733a22]/75">
                                  {getCustomerSecondaryInfo(customer)}
                                </span>
                              </button>
                            ))
                          ) : customerInput.trim() ? (
                            <p className="px-3 py-2 text-xs text-[#733a22]/75">
                              No hay clientes que coincidan.
                            </p>
                          ) : null}
                          {customerInput.trim() && (
                            <button
                              type="button"
                              role="option"
                              aria-selected={false}
                              onMouseDown={(event) => event.preventDefault()}
                              onClick={() =>
                                startNewCustomer(customerInput.trim())
                              }
                              className="mt-1 w-full cursor-pointer border-t border-[#e2c6bc]/70 px-3 py-2.5 text-left text-xs font-semibold text-[#733a22] hover:bg-[#e2c6bc]/20"
                            >
                              + Crear nuevo cliente con &ldquo;
                              {customerInput.trim()}&rdquo;
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="order-new-customer-name"
                          className="mb-1 block text-xs font-semibold text-[#733a22]"
                        >
                          Nombre completo{" "}
                          <span className="text-[#a86d43]">*</span>
                        </label>
                        <input
                          id="order-new-customer-name"
                          type="text"
                          autoComplete="name"
                          value={newCustomerName}
                          onChange={(event) =>
                            setNewCustomerName(event.target.value)
                          }
                          placeholder="Nombre y apellido"
                          className="h-10 w-full rounded-xl border border-[#e2c6bc] bg-white px-3 text-sm text-[#222222] outline-none transition focus:border-[#a86d43] focus:ring-2 focus:ring-[#e2c6bc]/40"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="order-new-customer-phone"
                          className="mb-1 block text-xs font-semibold text-[#733a22]"
                        >
                          Celular / WhatsApp
                        </label>
                        <input
                          id="order-new-customer-phone"
                          type="tel"
                          autoComplete="tel"
                          value={newCustomerPhone}
                          onChange={(event) =>
                            setNewCustomerPhone(event.target.value)
                          }
                          placeholder="Número de contacto (opcional)"
                          className="h-10 w-full rounded-xl border border-[#e2c6bc] bg-white px-3 text-sm text-[#222222] outline-none transition focus:border-[#a86d43] focus:ring-2 focus:ring-[#e2c6bc]/40"
                        />
                      </div>
                    </div>
                    <details className="rounded-lg border border-[#e2c6bc]/70 px-3 py-2">
                      <summary className="cursor-pointer text-xs font-semibold text-[#733a22]">
                        Más datos (opcional)
                      </summary>
                      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={newCustomerDoc}
                          onChange={(event) =>
                            setNewCustomerDoc(event.target.value)
                          }
                          placeholder="Cédula"
                          aria-label="Cédula del cliente (opcional)"
                          className="h-9 w-full rounded-lg border border-[#e2c6bc] bg-white px-2.5 text-xs"
                        />
                        <input
                          type="email"
                          value={newCustomerEmail}
                          onChange={(event) =>
                            setNewCustomerEmail(event.target.value)
                          }
                          placeholder="Correo electrónico"
                          aria-label="Correo electrónico del cliente (opcional)"
                          className="h-9 w-full rounded-lg border border-[#e2c6bc] bg-white px-2.5 text-xs"
                        />
                      </div>
                    </details>
                  </div>
                )}
              </section>

              {/* 2. Ubicación del cliente */}
              <section className="rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/45 p-3.5">
                <h2 className="mb-2 text-xs font-semibold text-[#733a22]">
                  Datos de ubicación
                </h2>
                <div className="grid grid-cols-1 items-start gap-2.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="order-customer-city"
                      className="mb-1 block text-xs font-semibold text-[#733a22]"
                    >
                      Ciudad
                    </label>
                    <input
                      id="order-customer-city"
                      type="text"
                      data-field="customer-city"
                      value={customerCity}
                      onChange={(event) => {
                        setCustomerCity(event.target.value);
                        setCustomerLocation(null);
                      }}
                      placeholder="Ciudad o municipio"
                      className="h-10 w-full rounded-lg border border-[#e2c6bc] bg-white px-2.5 text-xs"
                    />
                  </div>
                  <GooglePlacesAddressInput
                    id="order-customer-address"
                    value={customerAddress}
                    onChange={(value) => {
                      setCustomerAddress(value);
                      setCustomerLocation(null);
                    }}
                    onPlaceSelected={({ address, city, location }) => {
                      if (address) setCustomerAddress(address);
                      if (city) setCustomerCity(city);
                      setCustomerLocation(location);
                    }}
                    placeholder="Calle, carrera, barrio o referencia"
                    inputClassName="h-10 w-full rounded-lg border border-[#e2c6bc] bg-white px-2.5 text-xs"
                    fallbackMessage="Ubicación manual activa — se guardará al registrar el pedido."
                    showLoadingStatus={false}
                  />
                </div>
                {!mapsConfigured && (
                  <p className="mt-1.5 text-[11px] text-[#733a22]/70">
                    Ubicación manual activa — se guardará al registrar el
                    pedido.
                  </p>
                )}
              </section>

              {/* 3. Ítems del pedido + Kits / Promos */}
              <div className="space-y-3 rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/45 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-[#222222]">
                    Productos del pedido (order_items){" "}
                    <span className="text-[#a86d43]">*</span>
                  </label>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setIsKitBuilderOpen((v) => !v)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#a86d43]/50 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#733a22] hover:bg-[#e2c6bc]/25"
                    >
                      <PackagePlus className="h-3.5 w-3.5" />
                      {isKitBuilderOpen
                        ? "Cerrar kit / promo"
                        : "+ Kit / promo"}
                    </button>
                    {(selectedBrandFilter !== "TODAS" ||
                      selectedProductGroup !== "TODOS" ||
                      productSearch.trim()) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBrandFilter("TODAS");
                          setSelectedProductGroup("TODOS");
                          setProductSearch("");
                        }}
                        className="cursor-pointer text-[11px] font-semibold text-[#733a22] underline"
                      >
                        Limpiar filtros
                      </button>
                    )}
                  </div>
                </div>

                {isKitBuilderOpen && (
                  <div className="space-y-2.5 rounded-xl border border-[#a86d43]/40 bg-white p-3 text-xs">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={kitName}
                        onChange={(e) => setKitName(e.target.value)}
                        placeholder="Nombre del kit (ej. Dúo Reset 2027)"
                        className="h-9 rounded-lg border border-[#e2c6bc] px-2.5 text-xs"
                      />
                      <input
                        type="number"
                        min="0"
                        value={kitBundlePrice}
                        onChange={(e) => setKitBundlePrice(e.target.value)}
                        placeholder="Precio combo total (opcional)"
                        className="h-9 rounded-lg border border-[#e2c6bc] px-2.5 text-xs"
                      />
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <select
                        value={kitComponentId}
                        onChange={(e) => setKitComponentId(e.target.value)}
                        className="h-9 min-w-0 flex-1 rounded-lg border border-[#e2c6bc] bg-white px-2.5 text-xs"
                      >
                        <option value="">
                          Selecciona componente del kit...
                        </option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {formatProductLabel(p)} (Stock:{" "}
                            {Number(p.stock_qty ?? 0)})
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="1"
                        value={kitComponentQty}
                        onChange={(e) => setKitComponentQty(e.target.value)}
                        aria-label="Cantidad del componente"
                        className="h-9 w-20 rounded-lg border border-[#e2c6bc] px-2.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleAddKitComponentRow}
                        className="h-9 cursor-pointer rounded-lg border border-[#a86d43] px-3 font-semibold text-[#733a22] hover:bg-[#e2c6bc]/20"
                      >
                        + Componente
                      </button>
                    </div>
                    {kitDraftEntries.length > 0 && (
                      <div className="space-y-1.5 border-t border-[#e2c6bc]/60 pt-2">
                        {kitDraftEntries.map((entry) => {
                          const prod = products.find(
                            (p) => p.id === entry.product_id,
                          );
                          return (
                            <div
                              key={entry.product_id}
                              className="flex items-center justify-between text-[11px]"
                            >
                              <span>
                                {entry.quantity}×{" "}
                                {prod
                                  ? formatProductLabel(prod)
                                  : entry.product_id}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setKitDraftEntries((prev) =>
                                    prev.filter(
                                      (r) => r.product_id !== entry.product_id,
                                    ),
                                  )
                                }
                                className="cursor-pointer text-red-600 hover:underline"
                              >
                                Quitar
                              </button>
                            </div>
                          );
                        })}
                        <div className="flex justify-end pt-1">
                          <button
                            type="button"
                            onClick={handleInsertKitToOrder}
                            className="cursor-pointer rounded-lg bg-[#733a22] px-3 py-1.5 font-semibold text-white"
                          >
                            Insertar kit al pedido
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Chips rápidos de marca */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBrandFilter("TODAS");
                      setSelectedProductGroup("TODOS");
                      setProductOptionsOpen(true);
                    }}
                    className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      selectedBrandFilter === "TODAS"
                        ? "bg-[#733a22] text-white"
                        : "border border-[#e2c6bc] bg-white text-[#733a22] hover:bg-[#e2c6bc]/25"
                    }`}
                  >
                    Todas ({products.length})
                  </button>
                  {brandOptions.map((b) => (
                    <button
                      key={b.name}
                      type="button"
                      onClick={() => {
                        setSelectedBrandFilter(b.name);
                        setSelectedProductGroup("TODOS");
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

                {/* Filtro por producto base + buscador */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <select
                    aria-label="Filtrar por producto"
                    value={selectedProductGroup}
                    onChange={(e) => {
                      setSelectedProductGroup(e.target.value);
                      setProductOptionsOpen(true);
                    }}
                    className="h-9 rounded-xl border border-[#e2c6bc] bg-white px-2.5 text-xs text-[#222222] outline-none focus:border-[#a86d43]"
                  >
                    <option value="TODOS">
                      Todos los productos de la marca
                    </option>
                    {productNameOptions.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>

                  <div
                    className="relative"
                    onBlur={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget)) {
                        setProductOptionsOpen(false);
                      }
                    }}
                  >
                    <Search
                      aria-hidden="true"
                      className="absolute left-3 top-2.5 z-10 h-3.5 w-3.5 text-[#733a22]/70"
                    />
                    <input
                      ref={productSearchInputRef}
                      type="search"
                      role="combobox"
                      aria-label="Buscar producto o variante"
                      aria-autocomplete="list"
                      aria-expanded={productOptionsOpen}
                      aria-controls={
                        productOptionsOpen ? "order-product-options" : undefined
                      }
                      aria-activedescendant={
                        productOptionsOpen &&
                        activeProductIndex >= 0 &&
                        matchingProducts[activeProductIndex]
                          ? `order-product-option-${matchingProducts[activeProductIndex].id}`
                          : undefined
                      }
                      value={productSearch}
                      onFocus={() => setProductOptionsOpen(true)}
                      onChange={(event) => {
                        setProductSearch(event.target.value);
                        setActiveProductIndex(-1);
                        setProductOptionsOpen(true);
                      }}
                      onKeyDown={handleProductSearchKeyDown}
                      placeholder="Filtrar tono, variante o SKU..."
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
                        id="order-product-options"
                        role="listbox"
                        className="absolute left-0 right-0 z-30 overflow-y-auto overscroll-contain rounded-xl border border-[#e2c6bc] bg-white p-1 shadow-lg"
                        style={{
                          maxHeight: `${productDropdownPosition.maxHeight}px`,
                          ...(productDropdownPosition.placement === "above"
                            ? { bottom: "calc(100% + 0.25rem)" }
                            : { top: "calc(100% + 0.25rem)" }),
                        }}
                      >
                        {matchingProducts.length > 0 ? (
                          matchingProducts.map((product, index) => {
                            const stock = Number(product.stock_qty ?? 0);
                            return (
                              <button
                                id={`order-product-option-${product.id}`}
                                key={product.id}
                                type="button"
                                role="option"
                                aria-selected={product.id === selectedProductId}
                                onMouseDown={(event) => event.preventDefault()}
                                onMouseEnter={() =>
                                  setActiveProductIndex(index)
                                }
                                onClick={() => chooseProduct(product)}
                                className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs transition ${
                                  product.id === selectedProductId
                                    ? "bg-[#e2c6bc]/45 text-[#222222]"
                                    : activeProductIndex === index
                                      ? "bg-[#e2c6bc]/35 text-[#222222]"
                                      : "text-[#222222] hover:bg-[#e2c6bc]/25"
                                }`}
                              >
                                <span className="min-w-0">
                                  <span className="block whitespace-normal wrap-break-word font-semibold">
                                    {product.name || "Producto"}
                                  </span>
                                  <span className="mt-0.5 block whitespace-normal wrap-break-word text-[11px] font-medium text-[#a86d43]">
                                    {getBrandName(product)}
                                  </span>
                                  <span className="mt-0.5 block whitespace-normal wrap-break-word text-[11px] text-[#733a22]/75">
                                    {product.variant_name
                                      ? `Tono / variante: ${product.variant_name}`
                                      : "Sin tono o variante"}
                                  </span>
                                  <span className="mt-0.5 flex items-center gap-2 text-[11px]">
                                    <span
                                      className={`rounded-full px-1.5 py-0.5 font-semibold ${
                                        stock > 0
                                          ? "bg-emerald-50 text-emerald-800"
                                          : "bg-rose-50 text-rose-700"
                                      }`}
                                    >
                                      Stock: {stock}
                                    </span>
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
                </div>

                {/* Cantidad + Agregar */}
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1 rounded-xl border border-[#e2c6bc] bg-white px-3 py-2 text-xs">
                    {selectedProduct ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#222222]">
                          {formatProductLabel(selectedProduct)}
                        </span>
                        <span className="font-semibold text-[#733a22]">
                          {formatCOP(selectedProduct.unit_price)} · Stock:{" "}
                          {Number(selectedProduct.stock_qty ?? 0)}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[#733a22]/70">
                        Elige un producto o variante del filtro para agregarlo.
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    min="1"
                    value={itemQty}
                    onChange={(e) => setItemQty(e.target.value)}
                    aria-label="Cantidad"
                    className="h-9 w-full shrink-0 rounded-xl border border-[#e2c6bc] bg-white px-2.5 text-xs outline-none sm:w-20"
                  />
                  <button
                    type="button"
                    onClick={handleAddItem}
                    disabled={!selectedProductId || selectedStock <= 0}
                    className="inline-flex h-9 min-w-28 shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-xl bg-[#a86d43] px-4 text-xs font-semibold text-white transition hover:bg-[#733a22] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    + Agregar
                  </button>
                </div>

                {/* Atajos rápidos para duplicar misma marca / otra variante */}
                {selectedProduct && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBrandFilter(getBrandName(selectedProduct));
                        setSelectedProductGroup("TODOS");
                        setProductSearch("");
                        setSelectedProductId("");
                        setProductOptionsOpen(true);
                        productSearchInputRef.current?.focus();
                      }}
                      className="cursor-pointer rounded-lg border border-[#e2c6bc] bg-white px-2.5 py-1 font-semibold text-[#733a22] hover:bg-[#e2c6bc]/25"
                    >
                      + Otro producto de {getBrandName(selectedProduct)}
                    </button>
                    {siblingVariants.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBrandFilter(getBrandName(selectedProduct));
                          setSelectedProductGroup(
                            String(selectedProduct.name || "TODOS"),
                          );
                          setProductSearch("");
                          setProductOptionsOpen(true);
                          productSearchInputRef.current?.focus();
                        }}
                        className="cursor-pointer rounded-lg border border-[#e2c6bc] bg-white px-2.5 py-1 font-semibold text-[#733a22] hover:bg-[#e2c6bc]/25"
                      >
                        Ver {siblingVariants.length} variante(s) más de{" "}
                        {selectedProduct.name}
                      </button>
                    )}
                  </div>
                )}

                {orderItemsDraft.length === 0 ? (
                  <p className="text-xs text-[#733a22]/80">
                    Aún no has agregado productos. Agrega al menos uno para
                    guardar.
                  </p>
                ) : (
                  <div className="divide-y divide-[#e2c6bc]/60 rounded-xl border border-[#e2c6bc] bg-white">
                    {orderItemsDraft.map((item, idx) => {
                      const catalogProduct = products.find(
                        (p) => p.id === item.product_id,
                      );
                      const hasKnownStock = catalogProduct !== undefined;
                      const productStock = Number(
                        catalogProduct?.stock_qty ?? 0,
                      );
                      const totalInDraft = orderItemsDraft
                        .filter((row) => row.product_id === item.product_id)
                        .reduce(
                          (acc, row) => acc + Number(row.quantity || 0),
                          0,
                        );
                      const atStockLimit =
                        hasKnownStock &&
                        (productStock <= 0 || totalInDraft >= productStock);

                      return (
                        <div
                          key={
                            item.draft_id ||
                            item._dupKey ||
                            `${item.product_id}-${idx}`
                          }
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#222222]">
                              {item.quantity}× {item.label}
                            </p>
                            <p className="text-[#733a22]/80">
                              Unitario: {formatCOP(item.unit_price)} • Subtotal:{" "}
                              {formatCOP(item.quantity * item.unit_price)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleChangeDraftQty(item, -1)}
                              disabled={Number(item.quantity || 1) <= 1}
                              aria-label="Disminuir cantidad"
                              className="cursor-pointer rounded-lg border border-[#e2c6bc] p-1 text-[#733a22] hover:bg-[#e2c6bc]/25 disabled:opacity-40"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleChangeDraftQty(item, 1)}
                              disabled={atStockLimit}
                              aria-label="Aumentar cantidad"
                              className="cursor-pointer rounded-lg border border-[#e2c6bc] p-1 text-[#733a22] hover:bg-[#e2c6bc]/25 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicateDraftRow(item)}
                              disabled={atStockLimit}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#e2c6bc] px-2 py-1 font-semibold text-[#733a22] hover:bg-[#e2c6bc]/25 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Copy className="h-3 w-3" />
                              Duplicar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(item)}
                              className="cursor-pointer px-1.5 py-1 font-semibold text-red-600 hover:underline"
                            >
                              Quitar
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-5">
              <section
                className="overflow-hidden rounded-2xl border border-[#e2c6bc] bg-white shadow-xs"
                data-component="order-location-map"
              >
                <button
                  type="button"
                  aria-expanded={isLocationMapOpen}
                  aria-controls="order-location-map-panel"
                  onClick={() => setIsLocationMapOpen((open) => !open)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[#e2c6bc]/15"
                >
                  <span className="flex items-center gap-2.5">
                    <MapPin className="h-4 w-4 shrink-0 text-[#a86d43]" />
                    <span>
                      <span className="block text-sm font-semibold text-[#222222]">
                        Seleccionar ubicación en el mapa
                      </span>
                      <span className="mt-0.5 block text-xs text-[#733a22]/75">
                        Haz clic o arrastra el pin para completar dirección y
                        ciudad.
                      </span>
                    </span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#733a22]">
                    {isLocationMapOpen ? "Ocultar mapa" : "Mostrar mapa"}
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-4 w-4 transition-transform ${isLocationMapOpen ? "rotate-180" : ""}`}
                    />
                  </span>
                </button>
                {isLocationMapOpen && (
                  <div
                    id="order-location-map-panel"
                    className="border-t border-[#e2c6bc] p-3"
                  >
                    <GoogleMapPreview
                      location={customerLocation}
                      onLocationSelect={({ location, address, city }) => {
                        setCustomerLocation(location);
                        setCustomerAddress(address);
                        setCustomerCity(city);
                      }}
                      compact
                      showHeader={false}
                    />
                  </div>
                )}
              </section>

              {/* 4. Datos del pedido */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={orderDate}
                    onChange={(e) => setOrderDate(e.target.value)}
                    className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Canal
                  </label>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value)}
                    className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                  >
                    {CHANNELS.map((ch) => (
                      <option key={ch} value={ch}>
                        {ch}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Estado
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                  >
                    {ORDER_STATUSES.map((st) => (
                      <option key={st.value} value={st.value}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Envío cobrado
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={shippingCost}
                    onChange={(e) => setShippingCost(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Costo real envío
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={shippingCostActual}
                    onChange={(e) => setShippingCostActual(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Descuento ({discountType === "percent" ? "%" : "$"}: -
                    {formatCOP(discountAmount)})
                  </label>
                  <div className="flex gap-1.5">
                    <select
                      aria-label="Tipo de descuento"
                      value={discountType}
                      onChange={(e) => setDiscountType(e.target.value)}
                      className="rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-2 py-2 text-xs font-semibold text-[#733a22]"
                    >
                      <option value="amount">$</option>
                      <option value="percent">%</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      max={discountType === "percent" ? "100" : undefined}
                      value={discountInput}
                      onChange={(e) => setDiscountInput(e.target.value)}
                      placeholder="0"
                      className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Método de pago
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Total a cobrar (calc: {formatCOP(calculatedTotal)})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={totalOverride}
                    onChange={(e) => setTotalOverride(e.target.value)}
                    placeholder={String(calculatedTotal)}
                    className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Desglose rápido */}
              <div className="rounded-xl border border-[#e2c6bc]/70 bg-[#f2f2f2]/45 px-3 py-2 text-[11px] text-[#733a22]">
                Subtotal ítems: <strong>{formatCOP(itemsSubtotal)}</strong>
                {" · "}Descuento: <strong>-{formatCOP(discountAmount)}</strong>
                {" · "}Envío cobrado:{" "}
                <strong>+{formatCOP(shippingCharged)}</strong>
                {shippingActual > 0 && (
                  <>
                    {" · "}Costo real flete:{" "}
                    <strong>{formatCOP(shippingActual)}</strong>
                  </>
                )}
              </div>

              {/* Vista previa de comisión y recaudo */}
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#e2c6bc] bg-[#e2c6bc]/20 p-3 text-xs">
                <div>
                  <span className="block text-[#733a22]/80">
                    Comisión pasarela
                  </span>
                  <strong className="text-[#a86d43]">
                    -{formatCOP(draftFinancials.gateway_fee)}
                  </strong>
                </div>
                <div>
                  <span className="block text-[#733a22]/80">
                    Neto real Glow
                  </span>
                  <strong className="text-emerald-800">
                    {formatCOP(draftFinancials.net_amount)}
                  </strong>
                </div>
                <div>
                  <span className="block text-[#733a22]/80">
                    Recaudo previsto
                  </span>
                  <strong className="text-[#222222]">
                    {draftFinancials.payout_status === "Recibido"
                      ? "Inmediata"
                      : draftFinancials.expected_payout_date || "Por cobrar"}
                  </strong>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Notas (opcional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Si lo dejas vacío, se genera automáticamente con los productos..."
                  className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                />
              </div>

              <div className="flex items-center justify-between border-t border-[#e2c6bc]/70 pt-3">
                <span className="text-sm font-bold text-[#222222]">
                  Bruto: {formatCOP(effectiveTotal)} • Neto:{" "}
                  {formatCOP(draftFinancials.net_amount)}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsCreateOpen(false)}
                    className="cursor-pointer rounded-xl border border-[#e2c6bc] px-4 py-2 text-xs font-semibold text-[#733a22]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="cursor-pointer rounded-xl bg-linear-to-r from-[#a86d43] to-[#733a22] px-4 py-2 text-xs font-semibold text-white"
                  >
                    {saving ? (
                      <span className="inline-flex items-center gap-2">
                        <GlowSpinner size="xs" />
                        Guardando...
                      </span>
                    ) : (
                      "Guardar pedido"
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </form>
      </section>
    </>
  );
}
