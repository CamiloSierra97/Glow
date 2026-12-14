import { useCallback, useEffect, useMemo, useState } from "react"
import { supabaseRest } from "../../lib/supabaseApi"
import {
    hasIncompleteCustomerData,
    isMissingValue,
    softDeleteCustomer,
} from "./customerHelpers"
import CustomersToolbar from "./CustomersToolbar"
import CustomersTable from "./CustomersTable"
import CustomerDetailDrawer from "./CustomerDetailDrawer"
import CustomerFormPage from "./CustomerFormPage"
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal"

const PAGE_SIZE = 15
const EMPTY_LABEL = "No proporciona"

function normalizeTextOrEmpty(value) {
    const cleaned = String(value ?? "").trim()
    return cleaned === "" ? EMPTY_LABEL : cleaned
}

export default function CustomersPage({
    onCreateOrderForCustomer,
    initialCustomerId = null,
    onInitialCustomerHandled,
}) {
    const [customers, setCustomers] = useState([])
    const [orders, setOrders] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")

    // Filtros y paginación
    const [search, setSearch] = useState("")
    const [selectedCity, setSelectedCity] = useState("ALL")
    const [segmentFilter, setSegmentFilter] = useState("ALL")
    const [onlyIncomplete, setOnlyIncomplete] = useState(false)
    const [currentPage, setCurrentPage] = useState(1)

    // Panel de detalle y página crear/editar
    const [selectedCustomer, setSelectedCustomer] = useState(null)
    const [isDetailOpen, setIsDetailOpen] = useState(false)
    const [isFormOpen, setIsFormOpen] = useState(false)
    const [editingCustomer, setEditingCustomer] = useState(null)

    // Eliminación lógica con confirmación
    const [customerToDelete, setCustomerToDelete] = useState(null)
    const [deletingCustomer, setDeletingCustomer] = useState(false)

    const fetchCustomersAndOrders = useCallback(async () => {
        setLoading(true)
        setError("")

        try {
            const [customersRes, ordersRes] = await Promise.all([
                supabaseRest.get("/customers", {
                    params: {
                        select: "*",
                        deleted: "eq.false",
                        order: "created_at.desc",
                    },
                }),
                supabaseRest.get("/orders", {
                    params: {
                        select: "id,customer_id,total_amount,status,order_date,created_at",
                        deleted: "eq.false",
                    },
                }),
            ])

            setCustomers(Array.isArray(customersRes.data) ? customersRes.data : [])
            setOrders(Array.isArray(ordersRes.data) ? ordersRes.data : [])
        } catch (err) {
            const apiMsg =
                err?.response?.data?.message ||
                err?.message ||
                "No se pudieron cargar los clientes."
            setError(apiMsg)
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        let cancelled = false

        Promise.all([
            supabaseRest.get("/customers", {
                params: {
                    select: "*",
                    deleted: "eq.false",
                    order: "created_at.desc",
                },
            }),
            supabaseRest.get("/orders", {
                params: {
                    select: "id,customer_id,total_amount,status,order_date,created_at",
                    deleted: "eq.false",
                },
            }),
        ])
            .then(([customersRes, ordersRes]) => {
                if (cancelled) return
                setCustomers(Array.isArray(customersRes.data) ? customersRes.data : [])
                setOrders(Array.isArray(ordersRes.data) ? ordersRes.data : [])
                setError("")
            })
            .catch((err) => {
                if (cancelled) return
                const apiMsg =
                    err?.response?.data?.message ||
                    err?.message ||
                    "No se pudieron cargar los clientes."
                setError(apiMsg)
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false)
                }
            })

        return () => {
            cancelled = true
        }
    }, [])

    const orderStatsByCustomer = useMemo(() => {
        const map = {}
        for (const o of orders) {
            if (!o.customer_id || o.status === "Cancelado") continue
            if (!map[o.customer_id]) {
                map[o.customer_id] = { count: 0, total: 0, lastOrderDate: null }
            }
            map[o.customer_id].count += 1
            map[o.customer_id].total += Number(o.total_amount ?? 0)

            const rawDate = o.order_date || o.created_at
            if (rawDate) {
                const ts = new Date(rawDate).getTime()
                if (
                    !Number.isNaN(ts) &&
                    (map[o.customer_id].lastOrderDate === null ||
                        ts > map[o.customer_id].lastOrderDate)
                ) {
                    map[o.customer_id].lastOrderDate = ts
                }
            }
        }
        return map
    }, [orders])

    const cityOptions = useMemo(() => {
        const cities = new Set()
        customers.forEach((c) => {
            if (!isMissingValue(c.city)) {
                cities.add(String(c.city).trim())
            }
        })
        return Array.from(cities).sort((a, b) => a.localeCompare(b, "es"))
    }, [customers])

    const filteredCustomers = useMemo(() => {
        const q = search.trim().toLowerCase()

        return customers.filter((customer) => {
            const stats = orderStatsByCustomer[customer.id] || { count: 0, total: 0 }

            if (segmentFilter === "RECURRING" && stats.count < 2) {
                return false
            }
            if (segmentFilter === "NO_ORDERS" && stats.count > 0) {
                return false
            }

            if (onlyIncomplete && !hasIncompleteCustomerData(customer)) {
                return false
            }

            if (selectedCity !== "ALL") {
                const customerCity = String(customer.city || "").trim().toLowerCase()
                if (customerCity !== selectedCity.toLowerCase()) {
                    return false
                }
            }

            if (q) {
                const haystack = [
                    customer.full_name,
                    customer.document_id,
                    customer.phone,
                    customer.email,
                    customer.city,
                    customer.address,
                    customer.notes,
                ]
                    .filter(Boolean)
                    .join(" ")
                    .toLowerCase()

                if (!haystack.includes(q)) {
                    return false
                }
            }

            return true
        })
    }, [customers, orderStatsByCustomer, search, selectedCity, segmentFilter, onlyIncomplete])

    const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / PAGE_SIZE))
    const safePage = Math.min(currentPage, totalPages)

    const paginatedCustomers = useMemo(() => {
        const start = (safePage - 1) * PAGE_SIZE
        return filteredCustomers.slice(start, start + PAGE_SIZE)
    }, [filteredCustomers, safePage])

    const handleSearchChange = (value) => {
        setSearch(value)
        setCurrentPage(1)
    }

    const handleCityChange = (value) => {
        setSelectedCity(value)
        setCurrentPage(1)
    }

    const handleSegmentChange = (value) => {
        setSegmentFilter(value)
        setCurrentPage(1)
    }

    const handleToggleIncomplete = () => {
        setOnlyIncomplete((prev) => !prev)
        setCurrentPage(1)
    }

    const handleOpenCreate = () => {
        setEditingCustomer(null)
        setIsFormOpen(true)
    }

    const handleOpenEdit = (customer) => {
        setEditingCustomer(customer)
        setIsFormOpen(true)
    }

    const handleCloseForm = () => {
        setIsFormOpen(false)
        setEditingCustomer(null)
    }

    const handleOpenDetail = (customer) => {
        setSelectedCustomer(customer)
        setIsDetailOpen(true)
    }

    const handleCloseDetail = () => {
        setIsDetailOpen(false)
        onInitialCustomerHandled?.()
    }

    const fetchCustomerOrders = useCallback(async (customerId) => {
        if (!customerId) return []
        const { data } = await supabaseRest.get("/orders", {
            params: {
                select: "id,total_amount,status,order_date,created_at,payment_method,wc_order_number",
                customer_id: `eq.${customerId}`,
                deleted: "eq.false",
                order: "order_date.desc",
            },
        })
        return Array.isArray(data) ? data : []
    }, [])

    const handleSaveCustomer = async (formValues, customerId) => {
        const payload = {
            full_name: String(formValues.full_name || "").trim(),
            phone: normalizeTextOrEmpty(formValues.phone),
            email: normalizeTextOrEmpty(formValues.email),
            city: normalizeTextOrEmpty(formValues.city),
            address: normalizeTextOrEmpty(formValues.address),
            notes: normalizeTextOrEmpty(formValues.notes),
        }

        let savedRecord = null
        if (customerId) {
            const { data } = await supabaseRest.patch("/customers", payload, {
                params: { id: `eq.${customerId}` },
                headers: { Prefer: "return=representation" },
            })
            savedRecord = Array.isArray(data) ? data[0] : data
        } else {
            const { data } = await supabaseRest.post("/customers", payload, {
                headers: { Prefer: "return=representation" },
            })
            savedRecord = Array.isArray(data) ? data[0] : data
        }

        setIsFormOpen(false)
        setEditingCustomer(null)
        if (savedRecord?.id && selectedCustomer?.id === savedRecord.id) {
            setSelectedCustomer((prev) => ({ ...prev, ...savedRecord }))
        }
        await fetchCustomersAndOrders()
    }

    const handleSaveCustomerNotes = async (customerId, nextNotes) => {
        const normalizedNotes = normalizeTextOrEmpty(nextNotes)
        const { data } = await supabaseRest.patch(
            "/customers",
            { notes: normalizedNotes },
            {
                params: { id: `eq.${customerId}` },
                headers: { Prefer: "return=representation" },
            }
        )
        const updated = Array.isArray(data) && data[0] ? data[0] : { id: customerId, notes: normalizedNotes }
        setCustomers((prev) =>
            prev.map((c) => (c.id === customerId ? { ...c, ...updated } : c))
        )
        setSelectedCustomer((prev) =>
            prev?.id === customerId ? { ...prev, ...updated } : prev
        )
    }

    const handleRequestDelete = (customer) => {
        setCustomerToDelete(customer)
    }

    const handleConfirmDeleteCustomer = async () => {
        if (!customerToDelete?.id || deletingCustomer) return

        setDeletingCustomer(true)
        setError("")
        try {
            await softDeleteCustomer(customerToDelete.id)
            setCustomers((prev) => prev.filter((c) => c.id !== customerToDelete.id))
            if (selectedCustomer?.id === customerToDelete.id) {
                setIsDetailOpen(false)
                setSelectedCustomer(null)
            }
            setCustomerToDelete(null)
        } catch (err) {
            const apiMsg =
                err?.response?.data?.message ||
                err?.message ||
                "No se pudo marcar el cliente como eliminado."
            setError(apiMsg)
        } finally {
            setDeletingCustomer(false)
        }
    }

    const hasActiveFilters =
        search.trim() !== "" ||
        selectedCity !== "ALL" ||
        segmentFilter !== "ALL" ||
        onlyIncomplete

    const handleResetFilters = () => {
        setSearch("")
        setSelectedCity("ALL")
        setSegmentFilter("ALL")
        setOnlyIncomplete(false)
        setCurrentPage(1)
    }

    const requestedCustomer = initialCustomerId
        ? customers.find((item) => item.id === initialCustomerId) ?? null
        : null
    const detailCustomer = selectedCustomer || requestedCustomer
    const detailOpen =
        isDetailOpen || Boolean(initialCustomerId && requestedCustomer)
    const pageError =
        error ||
        (initialCustomerId && !loading && !requestedCustomer
            ? "No se encontró el cliente seleccionado en el directorio."
            : "")

    if (isFormOpen) {
        return (
            <CustomerFormPage
                key={editingCustomer?.id || "new-customer"}
                customer={editingCustomer}
                onSave={handleSaveCustomer}
                onClose={handleCloseForm}
            />
        )
    }

    return (
        <section className="space-y-5 text-[#222222]" data-component="customers-page">
            {/* Barra de contexto y acción */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2.5">
                    <p className="text-xs text-[#733a22]/85 sm:text-sm">
                        Directorio de clientas, relación comercial e historial acumulado de compras.
                    </p>
                    <span className="rounded-full bg-[#e2c6bc]/45 px-2.5 py-0.5 text-xs font-semibold text-[#733a22]">
                        {filteredCustomers.length} de {customers.length}
                    </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {typeof onCreateOrderForCustomer === "function" && detailCustomer?.id && (
                        <button
                            type="button"
                            onClick={() => onCreateOrderForCustomer(detailCustomer)}
                            className="inline-flex shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#a86d43] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/25"
                        >
                            + Pedido para {detailCustomer.full_name}
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={handleOpenCreate}
                        className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-linear-to-r from-[#a86d43] to-[#733a22] px-4 py-2.5 text-sm font-semibold text-[#ffffff] shadow-sm shadow-[#733a22]/20 transition hover:opacity-95"
                    >
                        <span>+</span>
                        <span>Nuevo cliente</span>
                    </button>
                </div>
            </div>

            {/* Barra de búsqueda y filtros */}
            <CustomersToolbar
                search={search}
                onSearchChange={handleSearchChange}
                selectedCity={selectedCity}
                onCityChange={handleCityChange}
                cityOptions={cityOptions}
                segmentFilter={segmentFilter}
                onSegmentChange={handleSegmentChange}
                onlyIncomplete={onlyIncomplete}
                onToggleIncomplete={handleToggleIncomplete}
                hasActiveFilters={hasActiveFilters}
                onResetFilters={handleResetFilters}
            />

            {/* Error */}
            {pageError && (
                <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" data-role="page-error">
                    <span>{pageError}</span>
                    <button
                        type="button"
                        onClick={fetchCustomersAndOrders}
                        className="cursor-pointer font-semibold underline"
                    >
                        Reintentar
                    </button>
                </div>
            )}

            {/* Tabla / Cards + Paginación */}
            <CustomersTable
                customers={paginatedCustomers}
                orderStatsByCustomer={orderStatsByCustomer}
                totalFiltered={filteredCustomers.length}
                loading={loading}
                currentPage={safePage}
                totalPages={totalPages}
                pageSize={PAGE_SIZE}
                onPageChange={setCurrentPage}
                onSelectCustomer={handleOpenDetail}
                onEditCustomer={handleOpenEdit}
                onDeleteCustomer={handleRequestDelete}
                onResetFilters={handleResetFilters}
            />

            {/* Panel lateral de detalle */}
            <CustomerDetailDrawer
                key={detailOpen ? detailCustomer?.id || "open" : "closed"}
                isOpen={detailOpen}
                customer={detailCustomer}
                fetchCustomerOrders={fetchCustomerOrders}
                onSaveNotes={handleSaveCustomerNotes}
                onCreateOrderForCustomer={onCreateOrderForCustomer}
                onClose={handleCloseDetail}
            />

            {/* Modal de confirmación de eliminación lógica */}
            <ConfirmDeleteModal
                isOpen={Boolean(customerToDelete)}
                title="Eliminar cliente"
                description="El cliente se marcará como eliminado (deleted = true) y dejará de mostrarse en el directorio activo."
                itemLabel={
                    customerToDelete
                        ? `${isMissingValue(customerToDelete.full_name)
                            ? "Cliente sin nombre"
                            : customerToDelete.full_name
                        }${!isMissingValue(customerToDelete.document_id)
                            ? ` · CC ${customerToDelete.document_id}`
                            : ""
                        }`
                        : ""
                }
                loading={deletingCustomer}
                onConfirm={handleConfirmDeleteCustomer}
                onCancel={() => {
                    if (!deletingCustomer) setCustomerToDelete(null)
                }}
            />
        </section>
    )
}