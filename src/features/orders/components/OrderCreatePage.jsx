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
import { isGoogleMapsConfigured } from "../../../lib/googleMaps";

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
  const [customerSearchOpen, setCustomerSearchOpen] = useState(false);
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
    notes,
    setNotes,
  } = form;

  const selectedProduct = products.find((product) => product.id === selectedProductId);
  const mapsConfigured = isGoogleMapsConfigured();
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
    const details = [phone && `Cel. ${phone}`, document && `CC ${document}`, city].filter(Boolean);

    return details.length > 0 ? details.join(" · ") : `Registro ${String(customer.id).slice(0, 8)}`;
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
                      startNewCustomer(selectedCustomer ? "" : customerInput.trim());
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
                      if (!event.currentTarget.contains(event.relatedTarget)) {
                        setCustomerSearchOpen(false);
                      }
                    }}
                  >
                    <label className="sr-only" htmlFor="order-customer-search">
                      Buscar cliente
                    </label>
                    <input
                      id="order-customer-search"
                      type="search"
                      role="combobox"
                      aria-autocomplete="list"
                      aria-expanded={customerSearchOpen}
                      aria-controls={customerSearchOpen ? "order-customer-results" : undefined}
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
                            onClick={() => startNewCustomer(customerInput.trim())}
                            className="mt-1 w-full cursor-pointer border-t border-[#e2c6bc]/70 px-3 py-2.5 text-left text-xs font-semibold text-[#733a22] hover:bg-[#e2c6bc]/20"
                          >
                            + Crear nuevo cliente con &ldquo;{customerInput.trim()}&rdquo;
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
                        Nombre completo <span className="text-[#a86d43]">*</span>
                      </label>
                      <input
                        id="order-new-customer-name"
                        type="text"
                        autoComplete="name"
                        value={newCustomerName}
                        onChange={(event) => setNewCustomerName(event.target.value)}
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
                        onChange={(event) => setNewCustomerPhone(event.target.value)}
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
                        onChange={(event) => setNewCustomerDoc(event.target.value)}
                        placeholder="Cédula"
                        aria-label="Cédula del cliente (opcional)"
                        className="h-9 w-full rounded-lg border border-[#e2c6bc] bg-white px-2.5 text-xs"
                      />
                      <input
                        type="email"
                        value={newCustomerEmail}
                        onChange={(event) => setNewCustomerEmail(event.target.value)}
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
              <h2 className="mb-2 text-xs font-semibold text-[#733a22]">Datos de ubicación</h2>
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
                  Ubicación manual activa — se guardará al registrar el pedido.
                </p>
              )}
            </section>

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
