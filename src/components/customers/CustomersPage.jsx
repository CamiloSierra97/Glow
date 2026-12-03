import { useCallback, useEffect, useMemo, useState } from "react"
import { supabaseRest } from "../../lib/supabaseApi"
import CustomersToolbar from "./CustomersToolbar"
import CustomersTable from "./CustomersTable"
import CustomerDetailDrawer from "./CustomerDetailDrawer"
import CustomerFormModal from "./CustomerFormModal"

const PAGE_SIZE = 15
const EMPTY_LABEL = "No proporciona"

export function isMissingValue(value) {
    return (
        !value ||
        String(value).trim() === "" ||
        String(value).trim().toLowerCase() === EMPTY_LABEL.toLowerCase()
    )
}

export function hasIncompleteCustomerData(customer) {
    if (!customer) return false
    return [
        customer.document_id,
        customer.phone,
        customer.email,
        customer.city,
        customer.address,
    ].some(isMissingValue)
}

export default function CustomersPage() {
    const [customers, setCustomers] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")

    // Filtros y paginación
    const [search, setSearch] = useState("")
    const [selectedCity, setSelectedCity] = useState("ALL")
    const [onlyIncomplete, setOnlyIncomplete] = useState(false)
    const [currentPage, setCurrentPage] = useState(1)

    // Panel de detalle y modal crear/editar
    const [selectedCustomer, setSelectedCustomer] = useState(null)
    const [isDetailOpen, setIsDetailOpen] = useState(false)
    const [isFormOpen, setIsFormOpen] = useState(false)
    const [editingCustomer, setEditingCustomer] = useState(null)

    const fetchCustomers = useCallback(async () => {
        setLoading(true)
        setError("")

        try {
            const { data } = await supabaseRest.get("/customers", {
                params: {
                    select: "*",
                    order: "created_at.desc",
                },
            })

            setCustomers(Array.isArray(data) ? data : [])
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
        fetchCustomers()
    }, [fetchCustomers])

    // Ciudades únicas disponibles para filtrar
    const cityOptions = useMemo(() => {
        const cities = new Set()
        customers.forEach((c) => {
            if (!isMissingValue(c.city)) {
                cities.add(String(c.city).trim())
            }
        })
        return Array.from(cities).sort((a, b) => a.localeCompare(b, "es"))
    }, [customers])

    // Filtrado en memoria rápido y limpio
    const filteredCustomers = useMemo(() => {
        const q = search.trim().toLowerCase()

        return customers.filter((customer) => {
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
    }, [customers, search, selectedCity, onlyIncomplete])

    useEffect(() => {
        setCurrentPage(1)
    }, [search, selectedCity, onlyIncomplete])

    const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / PAGE_SIZE))
    const safePage = Math.min(currentPage, totalPages)

    const paginatedCustomers = useMemo(() => {
        const start = (safePage - 1) * PAGE_SIZE
        return filteredCustomers.slice(start, start + PAGE_SIZE)
    }, [filteredCustomers, safePage])

    const handleOpenCreate = () => {
        setEditingCustomer(null)
        setIsFormOpen(true)
    }

    const handleOpenEdit = (customer) => {
        setEditingCustomer(customer)
        setIsFormOpen(true)
    }

    const handleOpenDetail = (customer) => {
        setSelectedCustomer(customer)
        setIsDetailOpen(true)
    }

    const handleSavedCustomer = async () => {
        setIsFormOpen(false)
        setEditingCustomer(null)
        await fetchCustomers()
    }

    const hasActiveFilters =
        search.trim() !== "" || selectedCity !== "ALL" || onlyIncomplete

    const handleResetFilters = () => {
        setSearch("")
        setSelectedCity("ALL")
        setOnlyIncomplete(false)
        setCurrentPage(1)
    }

    return (
        <section className="space-y-5 text-[#222222]">
            {/* Encabezado */}
            <div className="flex flex-col gap-3 rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <div className="flex items-center gap-2.5">
                        <h1 className="text-xl font-bold tracking-tight text-[#222222] sm:text-2xl">
                            Clientes
                        </h1>
                        <span className="rounded-full bg-[#e2c6bc]/45 px-2.5 py-0.5 text-xs font-semibold text-[#733a22]">
                            {filteredCustomers.length} de {customers.length}
                        </span>
                    </div>
                    <p className="mt-1 text-xs text-[#733a22]/85 sm:text-sm">
                        Directorio de clientas, datos de contacto e historial de productos.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={handleOpenCreate}
                    className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-linear-to-r from-[#a86d43] to-[#733a22] px-4 py-2.5 text-sm font-semibold text-[#ffffff] shadow-sm shadow-[#733a22]/20 transition hover:opacity-95"
                >
                    <span>+</span>
                    <span>Nuevo cliente</span>
                </button>
            </div>

            {/* Barra de búsqueda y filtros */}
            <CustomersToolbar
                search={search}
                onSearchChange={setSearch}
                selectedCity={selectedCity}
                onCityChange={setSelectedCity}
                cityOptions={cityOptions}
                onlyIncomplete={onlyIncomplete}
                onToggleIncomplete={() => setOnlyIncomplete((prev) => !prev)}
                hasActiveFilters={hasActiveFilters}
                onResetFilters={handleResetFilters}
            />

            {/* Error de conexión / permisos */}
            {error && (
                <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={fetchCustomers}
                        className="cursor-pointer font-semibold underline"
                    >
                        Reintentar
                    </button>
                </div>
            )}

            {/* Tabla / Cards + Paginación */}
            <CustomersTable
                customers={paginatedCustomers}
                totalFiltered={filteredCustomers.length}
                loading={loading}
                currentPage={safePage}
                totalPages={totalPages}
                pageSize={PAGE_SIZE}
                onPageChange={setCurrentPage}
                onSelectCustomer={handleOpenDetail}
                onEditCustomer={handleOpenEdit}
                onResetFilters={handleResetFilters}
            />

            {/* Panel lateral de detalle */}
            <CustomerDetailDrawer
                customer={selectedCustomer}
                isOpen={isDetailOpen}
                onClose={() => setIsDetailOpen(false)}
                onEdit={(customer) => {
                    setIsDetailOpen(false)
                    handleOpenEdit(customer)
                }}
            />

            {/* Modal de crear / editar */}
            <CustomerFormModal
                isOpen={isFormOpen}
                customer={editingCustomer}
                onClose={() => {
                    setIsFormOpen(false)
                    setEditingCustomer(null)
                }}
                onSaved={handleSavedCustomer}
            />
        </section>
    )
}