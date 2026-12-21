const DEFAULT_PAGE_SIZE_OPTIONS = [5, 10, 15, 20];

const toPositiveInt = (value, fallback) => {
    const num = Number(value);
    return Number.isFinite(num) && num > 0 ? Math.floor(num) : fallback;
};

export default function PaginationBar({
    currentPage,
    totalPages,
    totalItems,
    pageSize,
    onPageChange,
    onPageSizeChange,
    pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
    itemLabel = "registros",
}) {
    const total = Number(totalItems);
    if (!Number.isFinite(total) || total <= 0) return null;

    const safePageSize = toPositiveInt(pageSize, DEFAULT_PAGE_SIZE_OPTIONS[1]);
    const safeTotalPages = toPositiveInt(totalPages, Math.max(1, Math.ceil(total / safePageSize)));
    const safeCurrentPage = Math.min(toPositiveInt(currentPage, 1), safeTotalPages);

    const start = (safeCurrentPage - 1) * safePageSize + 1;
    const end = Math.min(safeCurrentPage * safePageSize, total);

    return (
        <div
            className="flex flex-col gap-3 border-t border-[#e2c6bc]/60 bg-[#ffffff] px-4 py-3 text-xs text-[#733a22] sm:flex-row sm:items-center sm:justify-between"
            data-component="pagination-bar"
        >
            <div className="flex flex-wrap items-center gap-3">
                <span>
                    Mostrando <strong className="text-[#222222]">{start}</strong>–
                    <strong className="text-[#222222]">{end}</strong> de{" "}
                    <strong className="text-[#222222]">{total}</strong> {itemLabel}
                </span>

                {typeof onPageSizeChange === "function" && (
                    <div className="flex items-center gap-1.5" role="group" aria-label="Registros por página">
                        <span className="text-[11px] text-[#733a22]/80">Por página:</span>
                        {pageSizeOptions.map((size) => {
                            const active = safePageSize === Number(size);
                            return (
                                <button
                                    key={size}
                                    type="button"
                                    onClick={() => onPageSizeChange(size)}
                                    aria-pressed={active}
                                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition ${active
                                            ? "bg-[#733a22] text-white shadow-2xs"
                                            : "border border-[#e2c6bc] bg-white text-[#733a22] hover:bg-[#e2c6bc]/25"
                                        }`}
                                >
                                    {size}
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
                <button
                    type="button"
                    disabled={safeCurrentPage <= 1}
                    onClick={() => onPageChange(safeCurrentPage - 1)}
                    className="cursor-pointer rounded-lg border border-[#e2c6bc] bg-white px-3 py-1.5 font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/25 disabled:cursor-not-allowed disabled:opacity-45"
                >
                    Anterior
                </button>
                <span className="px-1 font-medium text-[#222222]">
                    {safeCurrentPage} / {safeTotalPages}
                </span>
                <button
                    type="button"
                    disabled={safeCurrentPage >= safeTotalPages}
                    onClick={() => onPageChange(safeCurrentPage + 1)}
                    className="cursor-pointer rounded-lg border border-[#e2c6bc] bg-white px-3 py-1.5 font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/25 disabled:cursor-not-allowed disabled:opacity-45"
                >
                    Siguiente
                </button>
            </div>
        </div>
    );
}