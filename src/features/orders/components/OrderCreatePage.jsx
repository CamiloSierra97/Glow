import {
    CHANNELS,
    ORDER_STATUSES,
    PAYMENT_METHODS,
    EMPTY_LABEL,
    formatCOP,
    formatProductLabel,
} from "../orderUtils"
import GooglePlacesAddressInput from "../../../components/GooglePlacesAddressInput"
import GoogleMapPreview from "../../../components/GoogleMapPreview"

function toEditableCustomerValue(value) {
    const text = String(value ?? "").trim()
    return text.toLowerCase() === EMPTY_LABEL.toLowerCase() ? "" : text
}

export default function OrderCreatePage({ form }) {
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

    if (!isCreateOpen) return null;

    return (
        <section className="mx-auto max-w-[1400px] space-y-5 text-[#222222]" data-component="order-create-page">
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
                                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700" data-role="form-error">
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
                                        setCustomerInput(e.target.value)
                                        if (selectedCustomer) {
                                            setCustomerCity("")
                                            setCustomerAddress("")
                                            setCustomerLocation(null)
                                        }
                                        setSelectedCustomer(null)
                                    }}
                                    placeholder="Ej. Milena Vélez, cédula o nombre nuevo..."
                                    className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#a86d43] focus:bg-[#ffffff]"
                                />

                                <div className="mt-2 rounded-xl border border-[#e2c6bc]/80 bg-white/80 p-3">
                                    <p className="mb-2 text-xs font-semibold text-[#733a22]">
                                        Ciudad y dirección del cliente
                                    </p>
                                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                        <input
                                            type="text"
                                            aria-label="Ciudad del cliente"
                                            data-field="customer-city"
                                            value={customerCity}
                                            onChange={(e) => setCustomerCity(e.target.value)}
                                            placeholder="Ciudad"
                                            className="w-full rounded-lg border border-[#e2c6bc] bg-white px-2.5 py-1.5 text-xs"
                                        />
                                        <GooglePlacesAddressInput
                                            id="order-customer-address"
                                            value={customerAddress}
                                            onChange={(value) => {
                                                setCustomerAddress(value)
                                                setCustomerLocation(null)
                                            }}
                                            onPlaceSelected={({ address, city, location }) => {
                                                if (address) setCustomerAddress(address)
                                                if (city) setCustomerCity(city)
                                                setCustomerLocation(location)
                                            }}
                                            placeholder="Dirección"
                                            inputClassName="w-full rounded-lg border border-[#e2c6bc] bg-white px-2.5 py-1.5 text-xs"
                                        />
                                    </div>
                                    <p className="mt-1.5 text-[11px] text-[#733a22]/70">
                                        Se guardan en la ficha del cliente al registrar el pedido.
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
                                                setSelectedCustomer(null)
                                                setCustomerInput("")
                                                setCustomerCity("")
                                                setCustomerAddress("")
                                                setCustomerLocation(null)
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
                                                            setSelectedCustomer(c)
                                                            setCustomerInput(c.full_name)
                                                            setCustomerCity(toEditableCustomerValue(c.city))
                                                            setCustomerAddress(toEditableCustomerValue(c.address))
                                                            setCustomerLocation(null)
                                                            setShowNewCustomerFields(false)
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
                                                        {showNewCustomerFields ? "Ocultar cédula y teléfono" : "+ Cédula y teléfono opcionales"}
                                                    </button>
                                                </div>

                                                {showNewCustomerFields && (
                                                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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

                                <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
                                    <select
                                        value={selectedProductId}
                                        onChange={(e) => setSelectedProductId(e.target.value)}
                                        className="min-w-0 flex-1 rounded-xl border border-[#e2c6bc] bg-white px-3 py-2 text-xs outline-none"
                                    >
                                        {products.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {formatProductLabel(p)} ({formatCOP(p.unit_price)})
                                            </option>
                                        ))}
                                    </select>
                                    <input
                                        type="number"
                                        min="1"
                                        value={itemQty}
                                        onChange={(e) => setItemQty(e.target.value)}
                                        className="w-20 shrink-0 rounded-xl border border-[#e2c6bc] bg-white px-2.5 py-2 text-xs outline-none"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleAddItem}
                                        className="inline-flex min-w-28 shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-xl bg-[#a86d43] px-4 py-2 text-xs font-semibold text-white hover:bg-[#733a22]"
                                    >
                                        + Agregar
                                    </button>
                                </div>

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
                        <GoogleMapPreview location={customerLocation} />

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
                                        {saving ? "Guardando..." : "Guardar pedido"}
                                    </button>
                                </div>
                            </div>
                    </div>
                </div>
            </form>
        </section>
    );
}
