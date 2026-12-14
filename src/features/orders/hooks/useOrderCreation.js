import { useMemo, useState } from "react";
import { supabaseRest } from "../../../lib/supabaseApi";
import { calculateOrderFinancials } from "../../../lib/paymentRules";
import { createOrder, createOrderItems, deleteOrder } from "../../../services/ordersService";
import { updateProductStock } from "../../../services/inventoryService";
import { requestSupabase } from "../../../services/serviceErrors";
import { EMPTY_LABEL, formatProductLabel } from "../orderUtils";

function normalizeDoc(value) {
    const cleaned = String(value || "").trim();
    if (!cleaned || cleaned.toLowerCase() === EMPTY_LABEL.toLowerCase()) return null;
    return cleaned;
}

function toStoredText(value) {
    const cleaned = String(value || "").trim();
    return cleaned === "" ? EMPTY_LABEL : cleaned;
}

function toInputText(value) {
    const cleaned = String(value ?? "").trim();
    return cleaned.toLowerCase() === EMPTY_LABEL.toLowerCase() ? "" : cleaned;
}

export default function useOrderCreation({
    preselectedCustomer,
    customers,
    products,
    loadData,
    selectedProductId,
    setSelectedProductId,
    itemQty,
    setItemQty,
}) {
    // Modal nuevo pedido (inicializado desde preselectedCustomer vía key en App.jsx)
    const [isCreateOpen, setIsCreateOpen] = useState(() => Boolean(preselectedCustomer?.id))
    const [customerInput, setCustomerInput] = useState(() => preselectedCustomer?.full_name || "")
    const [selectedCustomer, setSelectedCustomer] = useState(() => preselectedCustomer || null)

    const [showNewCustomerFields, setShowNewCustomerFields] = useState(false)
    const [newCustomerDoc, setNewCustomerDoc] = useState("")
    const [newCustomerPhone, setNewCustomerPhone] = useState("")
    const [customerCity, setCustomerCity] = useState(() =>
        toInputText(preselectedCustomer?.city)
    )
    const [customerAddress, setCustomerAddress] = useState(() =>
        toInputText(preselectedCustomer?.address)
    )
    const [customerLocation, setCustomerLocation] = useState(null)

    const [orderItemsDraft, setOrderItemsDraft] = useState([])

    const [orderDate, setOrderDate] = useState(() => new Date().toISOString().slice(0, 10))
    const [channel, setChannel] = useState("WhatsApp")
    const [paymentMethod, setPaymentMethod] = useState("Transferencia")
    const [status, setStatus] = useState("Pagado")
    const [totalOverride, setTotalOverride] = useState("")
    const [notes, setNotes] = useState("")
    const [saving, setSaving] = useState(false)
    const [formError, setFormError] = useState("")

    const resetOrderForm = () => {
        setFormError("")
        setCustomerInput("")
        setSelectedCustomer(null)
        setShowNewCustomerFields(false)
        setNewCustomerDoc("")
        setNewCustomerPhone("")
        setCustomerCity("")
        setCustomerAddress("")
        setCustomerLocation(null)
        setSelectedProductId(products[0]?.id || "")
        setItemQty(1)
        setOrderItemsDraft([])
        setOrderDate(new Date().toISOString().slice(0, 10))
        setChannel("WhatsApp")
        setPaymentMethod("Transferencia")
        setStatus("Pagado")
        setTotalOverride("")
        setNotes("")
    }

    const itemsSubtotal = useMemo(
        () =>
            orderItemsDraft.reduce(
                (acc, line) => acc + Number(line.quantity || 0) * Number(line.unit_price || 0),
                0
            ),
        [orderItemsDraft]
    )

    const effectiveTotal = useMemo(() => {
        if (totalOverride !== "" && Number.isFinite(Number(totalOverride))) {
            return Number(totalOverride)
        }
        return itemsSubtotal
    }, [totalOverride, itemsSubtotal])

    const draftFinancials = useMemo(
        () =>
            calculateOrderFinancials({
                totalAmount: effectiveTotal,
                paymentMethod,
                orderDate,
                status,
            }),
        [effectiveTotal, paymentMethod, orderDate, status]
    )

    const handleAddItem = () => {
        const qty = Number(itemQty || 0)
        if (!selectedProductId || qty <= 0) return

        const product = products.find((p) => p.id === selectedProductId)
        if (!product) return

        setOrderItemsDraft((prev) => {
            const idx = prev.findIndex((item) => item.product_id === product.id)
            if (idx >= 0) {
                const updated = [...prev]
                updated[idx] = {
                    ...updated[idx],
                    quantity: Number(updated[idx].quantity) + qty,
                }
                return updated
            }
            return [
                ...prev,
                {
                    product_id: product.id,
                    label: formatProductLabel(product),
                    quantity: qty,
                    unit_price: Number(product.unit_price ?? 0),
                    unit_cost: Number(product.unit_cost ?? 0),
                },
            ]
        })
        setItemQty(1)
    }

    const handleRemoveItem = (productId) => {
        setOrderItemsDraft((prev) => prev.filter((item) => item.product_id !== productId))
    }

    const matchingCustomers = useMemo(() => {
        const q = customerInput.trim().toLowerCase()
        if (!q) return customers.slice(0, 8)
        return customers
            .filter((c) =>
                [c.full_name, c.document_id, c.phone, c.city]
                    .filter(Boolean)
                    .join(" ")
                    .toLowerCase()
                    .includes(q)
            )
            .slice(0, 8)
    }, [customers, customerInput])

    const exactNameMatch = useMemo(() => {
        const q = customerInput.trim().toLowerCase()
        if (!q) return null
        return (
            customers.find(
                (c) => String(c.full_name || "").trim().toLowerCase() === q
            ) || null
        )
    }, [customers, customerInput])

    const resolveOrCreateCustomer = async () => {
        if (selectedCustomer?.id) return selectedCustomer
        if (exactNameMatch?.id) return exactNameMatch

        const cleanName = customerInput.trim()
        if (!cleanName) {
            throw new Error("Escribe o selecciona el nombre del cliente.")
        }

        const docClean = normalizeDoc(newCustomerDoc)
        if (docClean) {
            const { data: existingByDoc } = await requestSupabase(
                () =>
                    supabaseRest.get("/customers", {
                        params: {
                            select: "id,full_name,document_id,phone,city,address",
                            document_id: `eq.${docClean}`,
                            deleted: "eq.false",
                            limit: 1,
                        },
                    }),
                "No se pudo consultar el cliente."
            )
            if (Array.isArray(existingByDoc) && existingByDoc[0]?.id) {
                return existingByDoc[0]
            }
        }

        const { data: createdData } = await requestSupabase(
            () =>
                supabaseRest.post(
                    "/customers",
                    {
                        full_name: cleanName,
                        document_id: docClean,
                        phone: toStoredText(newCustomerPhone),
                        email: EMPTY_LABEL,
                        city: toStoredText(customerCity),
                        address: toStoredText(customerAddress),
                        notes: EMPTY_LABEL,
                    },
                    { headers: { Prefer: "return=representation" } }
                ),
            "No se pudo crear el cliente."
        )

        const createdCustomer = Array.isArray(createdData) ? createdData[0] : createdData
        if (!createdCustomer?.id) {
            throw new Error("No se pudo crear el cliente automáticamente.")
        }
        return createdCustomer
    }

    const updateCustomerLocation = async (customerRecord) => {
        const updates = {};
        const city = String(customerCity ?? "").trim();
        const address = String(customerAddress ?? "").trim();

        if (city && city !== String(customerRecord.city ?? "").trim()) {
            updates.city = city;
        }
        if (address && address !== String(customerRecord.address ?? "").trim()) {
            updates.address = address;
        }
        if (Object.keys(updates).length === 0) return;

        await requestSupabase(
            () =>
                supabaseRest.patch("/customers", updates, {
                    params: { id: `eq.${customerRecord.id}` },
                }),
            "No se pudo actualizar la ciudad o dirección del cliente."
        );
    }

    const handleSubmitOrder = async (e) => {
        e.preventDefault()
        setFormError("")

        if (orderItemsDraft.length === 0) {
            setFormError("Agrega al menos un producto al pedido antes de guardar.")
            return
        }

        const qtyByProduct = new Map()
        for (const item of orderItemsDraft) {
            const qty = Number(item.quantity || 0)
            if (!item.product_id || qty <= 0) {
                setFormError("Revisa las cantidades de los productos en el pedido.")
                return
            }
            qtyByProduct.set(item.product_id, (qtyByProduct.get(item.product_id) || 0) + qty)
        }

        for (const [productId, requestedQty] of qtyByProduct.entries()) {
            const prod = products.find((p) => p.id === productId)
            const available = Number(prod?.stock_qty ?? 0)
            if (prod && requestedQty > available) {
                setFormError(
                    `Stock insuficiente para "${prod.name}": solicitas ${requestedQty} y hay ${available} disponibles.`
                )
                return
            }
        }

        setSaving(true)
        let createdOrderId = null

        try {
            const customerRecord = await resolveOrCreateCustomer()
            await updateCustomerLocation(customerRecord)

            const summaryNotes =
                notes.trim() ||
                orderItemsDraft.map((i) => `${i.quantity}× ${i.label}`).join(", ")

            const createdOrder = await createOrder({
                customer_id: customerRecord.id,
                order_date: orderDate || new Date().toISOString().slice(0, 10),
                channel,
                payment_method: paymentMethod,
                total_amount: Number(effectiveTotal || 0),
                status,
                notes: summaryNotes,
            })

            createdOrderId = Array.isArray(createdOrder)
                ? createdOrder[0]?.id
                : createdOrder?.id

            if (!createdOrderId) {
                throw new Error("Se creó el pedido pero no se obtuvo su ID para guardar los ítems.")
            }

            const itemsPayload = orderItemsDraft.map((item) => ({
                product_id: item.product_id,
                quantity: item.quantity,
                unit_price: item.unit_price,
                unit_cost: item.unit_cost,
            }))

            await createOrderItems(createdOrderId, itemsPayload)

            for (const [productId, requestedQty] of qtyByProduct.entries()) {
                const prod = products.find((p) => p.id === productId)
                const currentQty = Number(prod?.stock_qty ?? 0)
                const nextQty = Math.max(0, currentQty - requestedQty)
                await updateProductStock(productId, nextQty)
            }

            setIsCreateOpen(false)
            resetOrderForm()
            await loadData()
        } catch (err) {
            if (createdOrderId) {
                try {
                    await deleteOrder(createdOrderId)
                } catch {
                    // Evitar ocultar el error original si falla la limpieza
                }
            }
            setFormError(
                err?.response?.data?.message ||
                err?.message ||
                "No se pudo guardar el pedido."
            )
        } finally {
            setSaving(false)
        }
    }

    const hasTypedNewCustomer =
        !selectedCustomer?.id && !exactNameMatch?.id && customerInput.trim().length > 0

    const orderCreateForm = {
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
    }

    return {
        isCreateOpen,
        setIsCreateOpen,
        customerInput,
        setCustomerInput,
        selectedCustomer,
        setSelectedCustomer,
        showNewCustomerFields,
        setShowNewCustomerFields,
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
        itemQty,
        setItemQty,
        orderItemsDraft,
        setOrderItemsDraft,
        orderDate,
        setOrderDate,
        channel,
        setChannel,
        paymentMethod,
        setPaymentMethod,
        status,
        setStatus,
        totalOverride,
        setTotalOverride,
        notes,
        setNotes,
        saving,
        formError,
        setFormError,
        resetOrderForm,
        itemsSubtotal,
        effectiveTotal,
        draftFinancials,
        handleAddItem,
        handleRemoveItem,
        matchingCustomers,
        exactNameMatch,
        handleSubmitOrder,
        hasTypedNewCustomer,
        orderCreateForm,
    };
}
