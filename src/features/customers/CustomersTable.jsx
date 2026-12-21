import { Eye, Pencil, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { hasIncompleteCustomerData, isMissingValue } from "./customerHelpers";
import GlowLoader from "../../components/ui/GlowLoader";
import PaginationBar from "../../components/ui/PaginationBar";
import { DEFAULT_PAGE_SIZE_OPTIONS } from "@/components/ui/hooks/usePagination";

const REBUY_THRESHOLD_DAYS = 45;
const MS_PER_DAY = 1000 * 60 * 60 * 24;
const COPY_FEEDBACK_MS = 1600;
const MISSING_TEXT_FALLBACK = "No proporciona";

const formatCOP = (value) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(Number(value)) ? Number(value) : 0);

function FieldText({ value, fallback = MISSING_TEXT_FALLBACK, className = "" }) {
  if (isMissingValue(value)) {
    return <span className={`italic text-[#733a22]/50 ${className}`}>{fallback}</span>;
  }
  return <span className={className}>{value}</span>;
}

function formatNotesPreview(notes) {
  if (isMissingValue(notes)) return null;
  return String(notes)
    .replace(/^Historial\/Productos:\s*/i, "")
    .trim();
}

function getRelationshipBadge(stats) {
  const count = Number(stats?.count ?? 0);
  const lastTs = stats?.lastOrderDate;
  const daysSinceLastOrder =
    typeof lastTs === "number" ? Math.floor((Date.now() - lastTs) / MS_PER_DAY) : null;

  if (count >= 2 && daysSinceLastOrder !== null && daysSinceLastOrder > REBUY_THRESHOLD_DAYS) {
    return {
      label: "Pendiente de recompra",
      className: "bg-amber-100 text-amber-900",
    };
  }
  if (count >= 2) {
    return {
      label: "Recurrente",
      className: "bg-emerald-100 text-emerald-800",
    };
  }
  if (count === 1) {
    return {
      label: "Nuevo",
      className: "bg-[#e2c6bc]/65 text-[#733a22]",
    };
  }
  return {
    label: "Prospecto",
    className: "bg-[#f2f2f2] text-[#733a22]/75",
  };
}

export default function CustomersTable({
  customers,
  orderStatsByCustomer = {},
  totalFiltered,
  loading,
  currentPage,
  totalPages,
  pageSize,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  onPageChange,
  onPageSizeChange,
  onSelectCustomer,
  onEditCustomer,
  onDeleteCustomer,
  onResetFilters,
}) {
  const [copiedId, setCopiedId] = useState(null);
  const copyTimeoutRef = useRef(null);
  const rows = Array.isArray(customers) ? customers : [];

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  const handleCopyPhone = async (e, customer) => {
    e.stopPropagation();
    if (isMissingValue(customer.phone)) return;

    try {
      await navigator.clipboard.writeText(String(customer.phone).trim());
      setCopiedId(customer.id);
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
      copyTimeoutRef.current = setTimeout(() => setCopiedId(null), COPY_FEEDBACK_MS);
    } catch {
      // Silencioso si el navegador bloquea portapapeles
    }
  };

  if (loading && totalFiltered === 0) {
    return (
      <div className="min-h-64" data-component="customers-table" data-state="loading">
        <GlowLoader
          loading={loading}
          label="Cargando clientes..."
          className="min-h-64 rounded-2xl border border-[#e2c6bc] bg-white shadow-xs"
        />
      </div>
    );
  }

  if (totalFiltered === 0) {
    return (
      <div
        className="flex flex-col items-center justify-center rounded-2xl border border-[#e2c6bc] bg-[#ffffff] px-6 py-14 text-center shadow-xs"
        data-component="customers-table"
        data-state="empty"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e2c6bc]/45 text-lg font-bold text-[#733a22]">
          ?
        </div>
        <h3 className="mt-3 text-base font-bold text-[#222222]">
          No encontramos clientes con esos criterios
        </h3>
        <p className="mt-1 max-w-md text-xs text-[#733a22]/80 sm:text-sm">
          Prueba cambiando el término de búsqueda, quitando el filtro de ciudad o limpiando los
          filtros activos.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-4 cursor-pointer rounded-xl bg-[#733a22] px-4 py-2 text-xs font-semibold text-[#ffffff] transition hover:bg-[#a86d43] sm:text-sm"
        >
          Ver todos los clientes
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <GlowLoader
        loading={loading}
        label="Cargando clientes..."
        className="pointer-events-none absolute inset-0 z-10 items-center justify-start overflow-hidden rounded-2xl border border-[#e2c6bc] bg-white/90 pt-12"
      />
      <div
        className="overflow-hidden rounded-2xl border border-[#e2c6bc] bg-[#ffffff] shadow-xs"
        data-component="customers-table"
        data-state={loading ? "loading" : "ready"}
      >
        {/* Vista Escritorio (Tabla) */}
        <div className="hidden overflow-x-auto lg:block">
          <table
            className="w-full border-collapse text-left text-sm"
            data-table="customers-desktop"
          >
            <thead>
              <tr className="border-b border-[#e2c6bc] bg-[#f2f2f2]/75 text-xs font-semibold tracking-wide text-[#733a22] uppercase">
                <th className="px-4 py-3.5">Cliente</th>
                <th className="px-4 py-3.5">Contacto</th>
                <th className="px-4 py-3.5">Ubicación</th>
                <th className="px-4 py-3.5">Compras / Notas</th>
                <th className="px-4 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2c6bc]/55">
              {rows.map((customer) => {
                const incomplete = hasIncompleteCustomerData(customer);
                const notesPreview = formatNotesPreview(customer.notes);
                const stats = orderStatsByCustomer[customer.id] || {
                  count: 0,
                  total: 0,
                  lastOrderDate: null,
                };
                const relation = getRelationshipBadge(stats);

                return (
                  <tr
                    key={customer.id}
                    onClick={() => onSelectCustomer(customer)}
                    className="cursor-pointer transition-colors hover:bg-[#e2c6bc]/18"
                    data-record="customer"
                  >
                    {/* Cliente + Documento */}
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[#222222]">
                          <FieldText value={customer.full_name} />
                        </span>
                        {incomplete && (
                          <span
                            title="Faltan datos de contacto o documento"
                            className="rounded-full bg-[#e2c6bc]/50 px-2 py-0.5 text-[10px] font-semibold text-[#733a22]"
                          >
                            Incompleto
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-[#733a22]/85">
                        CC: <FieldText value={customer.document_id} className="text-xs" />
                      </div>
                    </td>

                    {/* Contacto */}
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex items-center gap-2">
                        <FieldText value={customer.phone} className="font-medium text-[#222222]" />
                        {!isMissingValue(customer.phone) && (
                          <button
                            type="button"
                            onClick={(e) => handleCopyPhone(e, customer)}
                            title="Copiar celular"
                            className="cursor-pointer rounded-md border border-[#e2c6bc] bg-[#f2f2f2]/80 px-1.5 py-0.5 text-[11px] font-medium text-[#733a22] transition hover:bg-[#e2c6bc]/45"
                          >
                            {copiedId === customer.id ? "Copiado" : "Copiar"}
                          </button>
                        )}
                      </div>
                      <div className="mt-0.5 max-w-55 truncate text-xs text-[#733a22]/85">
                        <FieldText value={customer.email} className="text-xs" />
                      </div>
                    </td>

                    {/* Ubicación */}
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-medium text-[#222222]">
                        <FieldText value={customer.city} />
                      </div>
                      <div
                        title={customer.address || ""}
                        className="mt-0.5 max-w-60 truncate text-xs text-[#733a22]/85"
                      >
                        <FieldText value={customer.address} className="text-xs" />
                      </div>
                    </td>

                    {/* Compras + Etiqueta + Notas */}
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${relation.className}`}
                        >
                          {relation.label}
                        </span>
                        <span className="rounded-full bg-[#e2c6bc]/45 px-2 py-0.5 text-[11px] font-semibold text-[#733a22]">
                          {stats.count === 1 ? "1 compra" : `${stats.count} compras`}
                        </span>
                        {stats.total > 0 && (
                          <span className="text-xs font-semibold text-[#222222]">
                            {formatCOP(stats.total)}
                          </span>
                        )}
                      </div>

                      {notesPreview && (
                        <p
                          title={notesPreview}
                          className="mt-1 line-clamp-1 max-w-65 text-xs text-[#222222]/80"
                        >
                          {notesPreview}
                        </p>
                      )}
                    </td>

                    {/* Acciones */}
                    <td
                      onClick={(e) => e.stopPropagation()}
                      className="px-4 py-3.5 text-right align-top whitespace-nowrap"
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectCustomer(customer)}
                          title="Ver cliente"
                          aria-label={`Ver ${customer.full_name ?? "cliente"}`}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#e2c6bc] bg-[#ffffff] px-2.5 py-1.5 text-xs font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/30"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Ver
                        </button>

                        <button
                          type="button"
                          onClick={() => onEditCustomer(customer)}
                          title="Editar cliente"
                          aria-label={`Editar ${customer.full_name ?? "cliente"}`}
                          className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-[#a86d43] p-1.5 text-[#ffffff] transition hover:bg-[#733a22]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>

                        {typeof onDeleteCustomer === "function" && (
                          <button
                            type="button"
                            onClick={() => onDeleteCustomer(customer)}
                            title="Eliminar cliente"
                            aria-label={`Eliminar ${customer.full_name ?? "cliente"}`}
                            className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 transition hover:bg-rose-100"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Vista Móvil / Tablet (Cards) */}
        <div className="divide-y divide-[#e2c6bc]/60 lg:hidden" data-list="customers-mobile">
          {rows.map((customer) => {
            const incomplete = hasIncompleteCustomerData(customer);
            const notesPreview = formatNotesPreview(customer.notes);
            const stats = orderStatsByCustomer[customer.id] || {
              count: 0,
              total: 0,
              lastOrderDate: null,
            };
            const relation = getRelationshipBadge(stats);

            return (
              <div
                key={customer.id}
                onClick={() => onSelectCustomer(customer)}
                className="cursor-pointer space-y-2.5 p-4 transition-colors hover:bg-[#e2c6bc]/15"
                data-record="customer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="font-bold text-[#222222]">
                        <FieldText value={customer.full_name} />
                      </h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${relation.className}`}
                      >
                        {relation.label}
                      </span>
                      <span className="rounded-full bg-[#e2c6bc]/55 px-2 py-0.5 text-[10px] font-semibold text-[#733a22]">
                        {stats.count === 1 ? "1 compra" : `${stats.count} compras`}
                      </span>
                      {incomplete && (
                        <span className="rounded-full bg-[#e2c6bc]/50 px-2 py-0.5 text-[10px] font-semibold text-[#733a22]">
                          Incompleto
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#733a22]/85">
                      CC: <FieldText value={customer.document_id} /> •{" "}
                      <FieldText value={customer.city} />
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => onEditCustomer(customer)}
                      className="cursor-pointer rounded-lg bg-[#a86d43] px-2.5 py-1 text-xs font-semibold text-[#ffffff]"
                    >
                      Editar
                    </button>
                    {typeof onDeleteCustomer === "function" && (
                      <button
                        type="button"
                        onClick={() => onDeleteCustomer(customer)}
                        className="cursor-pointer rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700"
                      >
                        Eliminar
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#222222]">
                  <span>
                    Tel: <FieldText value={customer.phone} className="font-medium" />
                  </span>
                  {stats.total > 0 && (
                    <span className="font-semibold text-[#733a22]">
                      Total: {formatCOP(stats.total)}
                    </span>
                  )}
                </div>

                {notesPreview && (
                  <p className="line-clamp-2 rounded-lg bg-[#f2f2f2]/80 px-2.5 py-1.5 text-xs text-[#222222]/85">
                    {notesPreview}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Pie de tabla / Paginación única */}
        <PaginationBar
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalFiltered}
          pageSize={pageSize}
          pageSizeOptions={pageSizeOptions}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          itemLabel="clientes"
        />
      </div>
    </div>
  );
}