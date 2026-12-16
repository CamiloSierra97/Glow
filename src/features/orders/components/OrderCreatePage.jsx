import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, MapPin, Search } from "lucide-react";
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

function toEditableCustomerValue(value) {
  const text = String(value ?? "").trim();
  return text.toLowerCase() === EMPTY_LABEL.toLowerCase() ? "" : text;
}

export default function OrderCreatePage({ form }) {
  const [productSearch, setProductSearch] = useState("");
  const [productOptionsOpen, setProductOptionsOpen] = useState(false);
  const [activeProductIndex, setActiveProductIndex] = useState(-1);
  const [productDropdownPosition, setProductDropdownPosition] = useState({
    placement: "below",
    maxHeight: 384,
  });
  const [isLocationMapOpen, setIsLocationMapOpen] = useState(false);
  const productSearchInputRef = useRef(null);
  const {
    isCreateOpen,
    setIsCreateOpen,
    handleSubmitOrder,
    formError,
    customerInput,
    setCustomerInput,
    selectedCustomer,
    setSelectedCustomer,
    matchingCustomers,
    setShowNewCustomerFields,
    showNewCustomerFields,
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
    orderItemsDraft,
    handleRemoveItem,
    orderDate,
    setOrderDate,
    channel,
    setChannel,
    status,
    setStatus,
    paymentMethod,
    setPaymentMethod,
    totalOverride,
    setTotalOverride,
    itemsSubtotal,
    draftFinancials,
    effectiveTotal,
    saving,
    hasTypedNewCustomer,
    notes,
    setNotes,
  } = form;

  const selectedProduct = products.find((product) => product.id === selectedProductId);
  const matchingProducts = useMemo(
    () => filterOrderProducts(products, productSearch).slice(0, 12),
    [products, productSearch],
  );

  useLayoutEffect(() => {
    if (!productOptionsOpen) return undefined;

    const updateDropdownPosition = () => {
      const input = productSearchInputRef.current;
      if (!input) return;

      const bounds = input.getBoundingClientRect();
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      const spaceAbove = Math.max(0, bounds.top - 8);
      const spaceBelow = Math.max(0, viewportHeight - bounds.bottom - 8);
      const placement = spaceBelow < 240 && spaceAbove > spaceBelow ? "above" : "below";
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
      window.visualViewport?.removeEventListener("resize", updateDropdownPosition);
      window.visualViewport?.removeEventListener("scroll", updateDropdownPosition);
    };
  }, [productOptionsOpen]);

  if (!isCreateOpen) return null;

  const chooseProduct = (product) => {
    setSelectedProductId(product.id);
    setProductSearch("");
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
      setActiveProductIndex((index) => Math.min(index + 1, matchingProducts.length - 1));
    } else if (event.key === "ArrowUp" && matchingProducts.length > 0) {
      event.preventDefault();
      setProductOptionsOpen(true);
      setActiveProductIndex((index) =>
        index < 0 ? matchingProducts.length - 1 : Math.max(index - 1, 0),
      );
    } else if (event.key === "Enter" && productOptionsOpen && matchingProducts.length > 0) {
      event.preventDefault();
      chooseProduct(matchingProducts[activeProductIndex] || matchingProducts[0]);
    }
  };

  return (
    <section
      className="mx-auto max-w-[1400px] space-y-5 text-[#222222]"
      data-component="order-create-page"
    >
      <header className="flex flex-col gap-3 border-b border-[#e2c6bc] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#222222]">Registrar pedido</h1>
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

      <form onSubmit={handleSubmitOrder} className="space-y-5" data-role="order-form">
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
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#222222]">
                Cliente (buscar o crear si no existe) <span className="text-[#a86d43]">*</span>
              </label>
              <input
                type="text"
                required
                value={customerInput}
                onChange={(e) => {
                  setCustomerInput(e.target.value);
                  setNewCustomerDoc("");
                  setNewCustomerPhone("");
                  setNewCustomerEmail("");
                  if (selectedCustomer) {
                    setCustomerCity("");
                    setCustomerAddress("");
                    setCustomerLocation(null);
                  }
                  setSelectedCustomer(null);
                }}
                placeholder="Ej. Milena Vélez, cédula o nombre nuevo..."
                className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#a86d43] focus:bg-[#ffffff]"
              />

              <div className="mt-2 rounded-xl border border-[#e2c6bc]/80 bg-white/80 p-3">
                <p className="mb-2 text-xs font-semibold text-[#733a22]">Datos de ubicación</p>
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
                      onChange={(e) => setCustomerCity(e.target.value)}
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
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-[#733a22]/70">
                  Puedes escribir la ciudad y la dirección manualmente. Se guardarán en la ficha del
                  cliente al registrar el pedido.
                </p>
              </div>

              {selectedCustomer ? (
                <div className="mt-2 flex items-center justify-between rounded-xl border border-[#a86d43]/50 bg-[#e2c6bc]/25 px-3 py-2 text-xs">
                  <div>
                    <p className="font-bold text-[#222222]">
                      Cliente vinculado: {selectedCustomer.full_name}
                    </p>
                    <p className="text-[#733a22]">
                      CC: {selectedCustomer.document_id || "Sin cédula"} •{" "}
                      {selectedCustomer.phone || "Sin teléfono"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCustomer(null);
                      setCustomerInput("");
                      setNewCustomerDoc("");
                      setNewCustomerPhone("");
                      setNewCustomerEmail("");
                      setCustomerCity("");
                      setCustomerAddress("");
                      setCustomerLocation(null);
                    }}
                    className="cursor-pointer font-semibold text-[#733a22] underline"
                  >
                    Cambiar
                  </button>
                </div>
              ) : (
                <>
                  {matchingCustomers.length > 0 && (
                    <div className="mt-1.5 max-h-28 divide-y divide-[#e2c6bc]/40 overflow-y-auto rounded-xl border border-[#e2c6bc]/80">
                      {matchingCustomers.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSelectedCustomer(c);
                            setCustomerInput(c.full_name);
                            setCustomerCity(toEditableCustomerValue(c.city));
                            setCustomerAddress(toEditableCustomerValue(c.address));
                            setCustomerLocation(null);
                            setShowNewCustomerFields(false);
                            setNewCustomerDoc("");
                            setNewCustomerPhone("");
                            setNewCustomerEmail("");
                          }}
                          className="flex w-full cursor-pointer items-center justify-between px-3 py-2 text-left text-xs hover:bg-[#e2c6bc]/25"
                        >
                          <span className="font-semibold text-[#222222]">{c.full_name}</span>
                          <span className="text-[#733a22]/80">
                            {c.document_id || c.phone || c.city || ""}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {hasTypedNewCustomer && (
                    <div className="mt-2 rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/55 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#733a22]">
                          Se creará &ldquo;{customerInput.trim()}&rdquo; al guardar.
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowNewCustomerFields((prev) => !prev)}
                          className="cursor-pointer font-semibold text-[#a86d43] underline"
                        >
                          {showNewCustomerFields
                            ? "Ocultar datos opcionales"
                            : "+ Cédula, teléfono y correo opcionales"}
                        </button>
                      </div>

                      {showNewCustomerFields && (
                        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                          <input
                            type="text"
                            value={newCustomerDoc}
                            onChange={(e) => setNewCustomerDoc(e.target.value)}
                            placeholder="Cédula (opcional)"
                            className="rounded-lg border border-[#e2c6bc] bg-white px-2.5 py-1.5 text-xs"
                          />
                          <input
                            type="text"
                            value={newCustomerPhone}
                            onChange={(e) => setNewCustomerPhone(e.target.value)}
                            placeholder="Celular / WhatsApp"
                            className="rounded-lg border border-[#e2c6bc] bg-white px-2.5 py-1.5 text-xs"
                          />
                          <input
                            type="email"
                            value={newCustomerEmail}
                            onChange={(e) => setNewCustomerEmail(e.target.value)}
                            placeholder="Correo (opcional)"
                            aria-label="Correo electrónico del cliente"
                            className="rounded-lg border border-[#e2c6bc] bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* 2. Ítems del pedido */}
            <div className="rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/45 p-3.5">
              <label className="mb-2 block text-xs font-semibold text-[#222222]">
                Productos del pedido (order_items) <span className="text-[#a86d43]">*</span>
              </label>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
                <div
                  className="relative min-w-0 flex-1"
                  onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget)) {
                      setProductOptionsOpen(false);
                    }
                  }}
                >
                  <Search
                    aria-hidden="true"
                    className="absolute left-3 top-2.5 z-10 h-4 w-4 text-[#733a22]/70"
                  />
                  <input
                    ref={productSearchInputRef}
                    type="search"
                    role="combobox"
                    aria-label="Buscar producto"
                    aria-autocomplete="list"
                    aria-expanded={productOptionsOpen}
                    aria-controls={productOptionsOpen ? "order-product-options" : undefined}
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
                      setSelectedProductId("");
                      setActiveProductIndex(-1);
                      setProductOptionsOpen(true);
                    }}
                    onKeyDown={handleProductSearchKeyDown}
                    placeholder="Buscar por nombre, variante, marca o SKU..."
                    className="w-full rounded-xl border border-[#e2c6bc] bg-white py-2 pl-9 pr-3 text-xs outline-none transition focus:border-[#a86d43] focus:ring-2 focus:ring-[#e2c6bc]/50"
                  />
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
                        matchingProducts.map((product, index) => (
                          <button
                            id={`order-product-option-${product.id}`}
                            key={product.id}
                            type="button"
                            role="option"
                            aria-selected={product.id === selectedProductId}
                            onMouseDown={(event) => event.preventDefault()}
                            onMouseEnter={() => setActiveProductIndex(index)}
                            onClick={() => chooseProduct(product)}
                            className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs transition ${
                              activeProductIndex === index
                                ? "bg-[#e2c6bc]/35 text-[#222222]"
                                : "text-[#222222] hover:bg-[#e2c6bc]/25"
                            }`}
                          >
                            <span className="min-w-0">
                              <span className="block whitespace-normal break-words font-semibold">
                                {product.name || "Producto"}
                              </span>
                              <span className="mt-0.5 block whitespace-normal break-words text-[11px] text-[#733a22]/75">
                                {product.variant_name
                                  ? `Tono / variante: ${product.variant_name}`
                                  : "Sin tono o variante"}
                              </span>
                              <span className="mt-0.5 block truncate text-[10px] text-[#733a22]/65">
                                {product.sku ? `SKU: ${product.sku} · ` : ""}
                                Stock: {Number(product.stock_qty ?? 0)}
                              </span>
                            </span>
                            <span className="shrink-0 font-semibold text-[#733a22]">
                              {formatCOP(product.unit_price)}
                            </span>
                          </button>
                        ))
                      ) : (
                        <p className="px-3 py-4 text-center text-xs text-[#733a22]/80">
                          No hay productos que coincidan con la búsqueda.
                        </p>
                      )}
                    </div>
                  )}
                </div>
                <input
                  type="number"
                  min="1"
                  value={itemQty}
                  onChange={(e) => setItemQty(e.target.value)}
                  aria-label="Cantidad"
                  className="w-full shrink-0 rounded-xl border border-[#e2c6bc] bg-white px-2.5 py-2 text-xs outline-none sm:w-20"
                />
                <button
                  type="button"
                  onClick={handleAddItem}
                  disabled={!selectedProductId}
                  className="inline-flex min-w-28 shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-xl bg-[#a86d43] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#733a22] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  + Agregar
                </button>
              </div>
              {selectedProduct && (
                <p className="mt-2 text-xs text-[#733a22]" aria-live="polite">
                  Seleccionado:{" "}
                  <span className="font-semibold">{formatProductLabel(selectedProduct)}</span> ·{" "}
                  {formatCOP(selectedProduct.unit_price)}
                </p>
              )}

              {orderItemsDraft.length === 0 ? (
                <p className="mt-2.5 text-xs text-[#733a22]/80">
                  Aún no has agregado productos. Agrega al menos uno para guardar.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[#e2c6bc]/60 rounded-xl border border-[#e2c6bc] bg-white">
                  {orderItemsDraft.map((item) => (
                    <div
                      key={item.product_id}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#222222]">
                          {item.quantity}× {item.label}
                        </p>
                        <p className="text-[#733a22]/80">
                          Unitario: {formatCOP(item.unit_price)} • Subtotal:{" "}
                          {formatCOP(item.quantity * item.unit_price)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.product_id)}
                        className="cursor-pointer font-semibold text-red-600 hover:underline"
                      >
                        Quitar
                      </button>
                    </div>
                  ))}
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
                      Haz clic o arrastra el pin para completar dirección y ciudad.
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
                <div id="order-location-map-panel" className="border-t border-[#e2c6bc] p-3">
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

            {/* 3. Datos del pedido */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Fecha</label>
                <input
                  type="date"
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                  className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Canal</label>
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
                <label className="mb-1 block text-xs font-semibold">Estado</label>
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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Método de pago</label>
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
                  Total a cobrar (subtotal ítems: {formatCOP(itemsSubtotal)})
                </label>
                <input
                  type="number"
                  min="0"
                  value={totalOverride}
                  onChange={(e) => setTotalOverride(e.target.value)}
                  placeholder={String(itemsSubtotal)}
                  className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                />
              </div>
            </div>

            {/* Vista previa de comisión y recaudo */}
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#e2c6bc] bg-[#e2c6bc]/20 p-3 text-xs">
              <div>
                <span className="block text-[#733a22]/80">Comisión pasarela</span>
                <strong className="text-[#a86d43]">
                  -{formatCOP(draftFinancials.gateway_fee)}
                </strong>
              </div>
              <div>
                <span className="block text-[#733a22]/80">Neto real Glow</span>
                <strong className="text-emerald-800">
                  {formatCOP(draftFinancials.net_amount)}
                </strong>
              </div>
              <div>
                <span className="block text-[#733a22]/80">Recaudo previsto</span>
                <strong className="text-[#222222]">
                  {draftFinancials.payout_status === "Recibido"
                    ? "Inmediata"
                    : draftFinancials.expected_payout_date || "Por cobrar"}
                </strong>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Notas (opcional)</label>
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
                Bruto: {formatCOP(effectiveTotal)} • Neto: {formatCOP(draftFinancials.net_amount)}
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
  );
}
