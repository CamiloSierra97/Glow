import { useCallback, useMemo, useState } from "react";

export const DEFAULT_PAGE_SIZE_OPTIONS = [5, 10, 15, 20];

export function usePagination(items, initialPageSize = 10, resetKey = "") {
    const [pageState, setPageState] = useState({ key: resetKey, page: 1 });
    const [pageSize, setPageSize] = useState(initialPageSize);

    const list = useMemo(() => (Array.isArray(items) ? items : []), [items]);
    const totalPages = useMemo(
        () => Math.max(1, Math.ceil(list.length / pageSize)),
        [list.length, pageSize],
    );

    const currentPage = pageState.key === resetKey ? pageState.page : 1;
    const safePage = Math.min(Math.max(1, currentPage), totalPages);

    const setCurrentPage = useCallback(
        (nextPage) => {
            const resolved =
                typeof nextPage === "function" ? nextPage(currentPage) : nextPage;
            const clamped = Math.min(Math.max(1, Number(resolved) || 1), totalPages);
            setPageState({ key: resetKey, page: clamped });
        },
        [currentPage, resetKey, totalPages],
    );

    const paginatedItems = useMemo(() => {
        const start = (safePage - 1) * pageSize;
        return list.slice(start, start + pageSize);
    }, [list, safePage, pageSize]);

    const changePageSize = useCallback(
        (nextSize) => {
            const parsed = Number(nextSize);
            if (!Number.isFinite(parsed) || parsed <= 0) return;
            setPageSize(Math.floor(parsed));
            setPageState({ key: resetKey, page: 1 });
        },
        [resetKey],
    );

    const resetPage = useCallback(
        () => setPageState({ key: resetKey, page: 1 }),
        [resetKey],
    );

    return {
        currentPage,
        setCurrentPage,
        safePage,
        totalPages,
        pageSize,
        pageSizeOptions: DEFAULT_PAGE_SIZE_OPTIONS,
        changePageSize,
        paginatedItems,
        resetPage,
    };
}