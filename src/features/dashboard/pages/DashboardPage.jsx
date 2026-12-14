import {
    lazy,
    Suspense,
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";
import { GripVertical } from "lucide-react";
import { supabaseRest } from "../../../lib/supabaseApi";
import { getOrders } from "../../../services/ordersService";
import { getProducts } from "../../../services/inventoryService";
import { getExpenses } from "../../../services/expensesService";
import { getCashInflows } from "../../../services/cashInflowsService";
import { requestSupabase } from "../../../services/serviceErrors";
import { isNonRevenueOrderStatus } from "../../../lib/paymentRules";
import {
    DEFAULT_SECTION_ORDER,
    SECTION_LABELS,
    STORAGE_CHARTS_KEY,
    STORAGE_LAYOUT_KEY,
    STORAGE_VISIBILITY_KEY,
    getDateOnly,
    getISOWeekString,
    matchesDateFilter,
    parseDiscountAmount,
    readStoredJSON,
} from "../components/dashboardHelpers";
import DashboardFiltersBar from "../components/DashboardFiltersBar";
import {
    DashboardDiscountsAndProfitKpis,
    DashboardMainKpis,
} from "../components/DashboardKpisSection";
import DashboardAlertsSection from "../components/DashboardAlertsSection";
import DashboardRankingsSection from "../components/DashboardRankingsSection";
import DashboardJoinsAndUtilsSection from "../components/DashboardJoinsAndUtilsSection";

const DashboardChartsSection = lazy(
    () => import("../components/DashboardChartsSection")
);

async function fetchDashboardDatasets() {
    const [
        ordersData,
        productsData,
        expensesData,
        inflowsData,
        itemsRes,
        customersRes,
    ] = await Promise.all([
        getOrders(),
        getProducts(),
        getExpenses(),
        getCashInflows(),
        requestSupabase(
            () =>
                supabaseRest.get("/order_items", {
                    params: {
                        select:
                            "id,order_id,product_id,quantity,unit_price,unit_cost,products(id,name,variant_name,unit_price,unit_cost,brand_id,brands(id,name))",
                    },
                }),
            "No se pudieron cargar los productos de los pedidos."
        ),
        requestSupabase(
            () =>
                supabaseRest.get("/customers", {
                    params: {
                        select: "id,full_name,phone,city",
                        deleted: "eq.false",
                    },
                }),
            "No se pudieron cargar los clientes."
        ),
    ]);

    return {
        orders: Array.isArray(ordersData) ? ordersData : [],
        products: Array.isArray(productsData) ? productsData : [],
        expenses: Array.isArray(expensesData) ? expensesData : [],
        cashInflows: Array.isArray(inflowsData) ? inflowsData : [],
        orderItems: Array.isArray(itemsRes?.data) ? itemsRes.data : [],
        customers: Array.isArray(customersRes?.data) ? customersRes.data : [],
    };
}

export default function DashboardPage({
    onNavigateTab,
    onSelectConsistencyAlert,
    onOpenProduct,
    onOpenCustomer,
    onOpenOrder,
}) {
    const todayISO = new Date().toISOString().slice(0, 10);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [orders, setOrders] = useState([]);
    const [orderItems, setOrderItems] = useState([]);
    const [products, setProducts] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [expenses, setExpenses] = useState([]);
    const [cashInflows, setCashInflows] = useState([]);

    // Filtros temporales avanzados
    const [periodType, setPeriodType] = useState("ALL");
    const [dayValue, setDayValue] = useState(todayISO);
    const [weekValue, setWeekValue] = useState(() => getISOWeekString(todayISO));
    const [monthValue, setMonthValue] = useState(() => todayISO.slice(0, 7));
    const [yearValue, setYearValue] = useState(() => todayISO.slice(0, 4));
    const [rangeFrom, setRangeFrom] = useState("");
    const [rangeTo, setRangeTo] = useState("");

    // Filtros de dimensión
    const [selectedBrand, setSelectedBrand] = useState("TODAS");
    const [selectedStatus, setSelectedStatus] = useState("TODOS");

    // Edición, visibilidad y Drag & Drop
    const [editMode, setEditMode] = useState(false);
    const [draggedSection, setDraggedSection] = useState(null);
    const [dragOverSection, setDragOverSection] = useState(null);

    const [sectionOrder, setSectionOrder] = useState(() => {
        const saved = readStoredJSON(STORAGE_LAYOUT_KEY, DEFAULT_SECTION_ORDER);
        const valid = Array.isArray(saved)
            ? saved.filter((id) => DEFAULT_SECTION_ORDER.includes(id))
            : [];
        const missing = DEFAULT_SECTION_ORDER.filter((id) => !valid.includes(id));
        return [...valid, ...missing];
    });

    const [visibleSections, setVisibleSections] = useState(() =>
        readStoredJSON(STORAGE_VISIBILITY_KEY, {
            kpis: true,
            discounts: true,
            alerts: true,
            charts: true,
            rankings: true,
            joins: true,
        })
    );

    const [chartTypes, setChartTypes] = useState(() =>
        readStoredJSON(STORAGE_CHARTS_KEY, {
            timeline: "bar",
            brands: "bar",
        })
    );

    useEffect(() => {
        localStorage.setItem(STORAGE_LAYOUT_KEY, JSON.stringify(sectionOrder));
    }, [sectionOrder]);

    useEffect(() => {
        localStorage.setItem(STORAGE_VISIBILITY_KEY, JSON.stringify(visibleSections));
    }, [visibleSections]);

    useEffect(() => {
        localStorage.setItem(STORAGE_CHARTS_KEY, JSON.stringify(chartTypes));
    }, [chartTypes]);

    const applyDatasets = useCallback((data) => {
        setOrders(data.orders);
        setProducts(data.products);
        setExpenses(data.expenses);
        setCashInflows(data.cashInflows);
        setOrderItems(data.orderItems);
        setCustomers(data.customers);
    }, []);

    const loadDashboardData = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const data = await fetchDashboardDatasets();
            applyDatasets(data);
        } catch (err) {
            console.error("Error cargando dashboard:", err);
            setError(
                err?.response?.data?.message ||
                err?.message ||
                "No se pudieron cargar los datos del dashboard."
            );
        } finally {
            setLoading(false);
        }
    }, [applyDatasets]);

    useEffect(() => {
        let cancelled = false;

        fetchDashboardDatasets()
            .then((data) => {
                if (cancelled) return;
                applyDatasets(data);
                setError("");
            })
            .catch((err) => {
                if (cancelled) return;
                console.error("Error cargando dashboard:", err);
                setError(
                    err?.response?.data?.message ||
                    err?.message ||
                    "No se pudieron cargar los datos del dashboard."
                );
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [applyDatasets]);

    const availableYears = useMemo(() => {
        const years = new Set([todayISO.slice(0, 4)]);
        for (const o of orders) {
            const y = getDateOnly(o.order_date || o.created_at).slice(0, 4);
            if (/^\d{4}$/.test(y)) years.add(y);
        }
        for (const e of expenses) {
            const y = getDateOnly(e.expense_date || e.created_at).slice(0, 4);
            if (/^\d{4}$/.test(y)) years.add(y);
        }
        return Array.from(years).sort((a, b) => b.localeCompare(a));
    }, [orders, expenses, todayISO]);

    const availableBrands = useMemo(() => {
        const set = new Set();
        for (const p of products) {
            const b = p?.brands?.name || p?.brand_name;
            if (b) set.add(b);
        }
        return Array.from(set).sort((a, b) => a.localeCompare(b, "es"));
    }, [products]);

    const productMap = useMemo(() => {
        const map = new Map();
        for (const p of products) {
            map.set(p.id, p);
        }
        return map;
    }, [products]);

    const customerMap = useMemo(() => {
        const map = new Map();
        for (const c of customers) {
            map.set(c.id, c);
        }
        return map;
    }, [customers]);

    const itemsByOrder = useMemo(() => {
        const map = new Map();
        for (const item of orderItems) {
            const list = map.get(item.order_id) || [];
            list.push(item);
            map.set(item.order_id, list);
        }
        return map;
    }, [orderItems]);

    const dateFilterConfig = useMemo(
        () => ({
            periodType,
            dayValue,
            weekValue,
            monthValue,
            yearValue,
            rangeFrom,
            rangeTo,
        }),
        [periodType, dayValue, weekValue, monthValue, yearValue, rangeFrom, rangeTo]
    );

    const filteredOrders = useMemo(() => {
        return orders.filter((order) => {
            const dateStr = getDateOnly(order.order_date || order.created_at);
            if (!matchesDateFilter(dateStr, dateFilterConfig)) return false;

            const matchesStatus =
                selectedStatus === "TODOS" ||
                String(order.status || "").toLowerCase() === selectedStatus.toLowerCase();
            if (!matchesStatus) return false;

            if (selectedBrand === "TODAS") return true;

            const orderLineItems = itemsByOrder.get(order.id) || [];
            return orderLineItems.some((li) => {
                const prod = productMap.get(li.product_id);
                const bName = prod?.brands?.name || prod?.brand_name || "";
                return bName === selectedBrand;
            });
        });
    }, [orders, dateFilterConfig, selectedStatus, selectedBrand, itemsByOrder, productMap]);

    const metrics = useMemo(() => {
        const isCancelled = (st) =>
            isNonRevenueOrderStatus(st) ||
            ["cancelada", "devuelto", "devuelta", "anulado"].includes(
                String(st || "").trim().toLowerCase()
            );
        const isInventoryPurchase = (cat) =>
            ["inventario / mercancía", "inventario", "compra inventario", "mercancía"].includes(
                String(cat || "").trim().toLowerCase()
            );

        let grossSales = 0;
        let netSales = 0;
        let totalDiscounts = 0;
        let discountedOrdersCount = 0;
        let returnedOrCancelledCount = 0;
        let returnedOrCancelledAmount = 0;
        let validOrdersCount = 0;
        let unitsSold = 0;
        let missingCostUnitsCount = 0;
        let cogsSold = 0;

        const statusCounts = new Map();
        const customerSpend = new Map();
        const itemStats = new Map();
        const brandStats = new Map();
        const timelineSeries = new Map();
        const joinedRows = [];

        const bucketKeyForDate = (dateStr) => {
            if (!dateStr) return "Sin fecha";
            if (periodType === "DAY" || periodType === "WEEK" || periodType === "MONTH") {
                return dateStr;
            }
            return dateStr.slice(0, 7);
        };

        for (const order of filteredOrders) {
            const st = order.status || "Sin estado";
            statusCounts.set(st, (statusCounts.get(st) ?? 0) + 1);

            const amount = Number(order.total_amount ?? 0);
            const orderNet = Number(order.net_amount ?? order.total_amount ?? 0);
            const discount = parseDiscountAmount(order);
            const dateStr = getDateOnly(order.order_date || order.created_at);
            const bucketKey = bucketKeyForDate(dateStr);

            if (!timelineSeries.has(bucketKey)) {
                timelineSeries.set(bucketKey, {
                    label: bucketKey,
                    ventasNetas: 0,
                    gastos: 0,
                });
            }

            if (isCancelled(st)) {
                returnedOrCancelledCount += 1;
                returnedOrCancelledAmount += amount;
                continue;
            }

            validOrdersCount += 1;
            grossSales += amount + discount;
            netSales += orderNet;
            if (discount > 0) {
                totalDiscounts += discount;
                discountedOrdersCount += 1;
            }

            timelineSeries.get(bucketKey).ventasNetas += orderNet;

            const custId = order.customer_id;
            const custObj = order.customers || customerMap.get(custId);
            const custName = custObj?.full_name || "Cliente sin nombre";
            const custKey = custId || custName;

            const prevCust = customerSpend.get(custKey) || {
                id: custId || null,
                name: custName,
                city: custObj?.city || custObj?.phone || "—",
                ordersCount: 0,
                totalSpent: 0,
            };
            prevCust.ordersCount += 1;
            prevCust.totalSpent += orderNet;
            customerSpend.set(custKey, prevCust);

            const lineItems = itemsByOrder.get(order.id) || [];
            const rawLinesSubtotal = lineItems.reduce((sum, li) => {
                const prod = li.products || productMap.get(li.product_id);
                const qty = Number(li.quantity ?? 0);
                const rawLinePrice = Number(li.unit_price ?? 0);
                const unitPrice =
                    rawLinePrice > 0 ? rawLinePrice : Number(prod?.unit_price ?? 0);
                return sum + qty * unitPrice;
            }, 0);

            for (const li of lineItems) {
                const prod = li.products || productMap.get(li.product_id);
                const qty = Number(li.quantity ?? 0);
                const rawLinePrice = Number(li.unit_price ?? 0);
                const fallbackProdPrice = Number(prod?.unit_price ?? 0);
                const effectiveUnitPrice =
                    rawLinePrice > 0 ? rawLinePrice : fallbackProdPrice;
                const lineSubtotal = qty * effectiveUnitPrice;
                const lineNetShare =
                    rawLinesSubtotal > 0
                        ? (lineSubtotal / rawLinesSubtotal) * orderNet
                        : lineItems.length > 0
                            ? orderNet / lineItems.length
                            : orderNet;
                const rawLineCost = Number(li.unit_cost ?? 0);
                const fallbackProdCost = Number(prod?.unit_cost ?? 0);
                const unitCost = rawLineCost > 0 ? rawLineCost : fallbackProdCost;
                const brandName = prod?.brands?.name || prod?.brand_name || "Sin marca";
                const itemName = prod
                    ? `${prod.name}${prod.variant_name ? ` (${prod.variant_name})` : ""}`
                    : `Producto #${String(li.product_id || "").slice(0, 6)}`;

                if (selectedBrand !== "TODAS" && brandName !== selectedBrand) continue;

                if (unitCost <= 0 && qty > 0) {
                    missingCostUnitsCount += qty;
                }

                unitsSold += qty;
                cogsSold += qty * unitCost;

                const prevItem = itemStats.get(itemName) || {
                    name: itemName,
                    brand: brandName,
                    units: 0,
                    netSales: 0,
                    productIds: new Set(),
                };
                prevItem.units += qty;
                prevItem.netSales += lineNetShare;
                const productId = li.product_id || prod?.id;
                if (productId) prevItem.productIds.add(productId);
                itemStats.set(itemName, prevItem);

                const prevBrand = brandStats.get(brandName) || {
                    name: brandName,
                    units: 0,
                    netSales: 0,
                };
                prevBrand.units += qty;
                prevBrand.netSales += lineNetShare;
                brandStats.set(brandName, prevBrand);

                joinedRows.push({
                    id: li.id || `${order.id}-${li.product_id}`,
                    orderId: order.id,
                    customerId: custId || null,
                    productId: li.product_id || prod?.id || null,
                    date: dateStr || "—",
                    orderNumber: order.wc_order_number || String(order.id || "").slice(0, 8),
                    customerName: custName,
                    brandName,
                    productName: itemName,
                    qty,
                    netValue: lineNetShare > 0 ? lineNetShare : orderNet,
                    status: st,
                });
            }
        }

        const filteredExpenses = expenses.filter((e) =>
            matchesDateFilter(e.expense_date || e.created_at, dateFilterConfig)
        );
        const totalExpenses = filteredExpenses.reduce(
            (acc, e) => acc + Number(e.amount ?? 0),
            0
        );
        const totalInventoryPurchases = filteredExpenses
            .filter((e) => isInventoryPurchase(e.category))
            .reduce((acc, e) => acc + Number(e.amount ?? 0), 0);
        const totalOperatingExpenses = filteredExpenses
            .filter((e) => !isInventoryPurchase(e.category))
            .reduce((acc, e) => acc + Number(e.amount ?? 0), 0);

        for (const e of filteredExpenses) {
            const dateStr = getDateOnly(e.expense_date || e.created_at);
            const bucketKey = bucketKeyForDate(dateStr);
            if (!timelineSeries.has(bucketKey)) {
                timelineSeries.set(bucketKey, {
                    label: bucketKey,
                    ventasNetas: 0,
                    gastos: 0,
                });
            }
            timelineSeries.get(bucketKey).gastos += Number(e.amount ?? 0);
        }

        const filteredInflows = cashInflows.filter((inf) =>
            matchesDateFilter(inf.inflow_date || inf.created_at, dateFilterConfig)
        );
        const totalInflows = filteredInflows.reduce(
            (acc, inf) => acc + Number(inf.amount ?? 0),
            0
        );

        const avgTicket = validOrdersCount > 0 ? netSales / validOrdersCount : 0;
        const grossProfitEst = netSales - cogsSold;
        const operatingProfitEst = grossProfitEst - totalOperatingExpenses;
        const discountRatePct =
            grossSales > 0 ? (totalDiscounts / grossSales) * 100 : 0;

        const topItems = Array.from(itemStats.values())
            .map(({ productIds, ...item }) => ({
                ...item,
                productIds: Array.from(productIds),
                productId: productIds.size === 1 ? productIds.values().next().value : null,
            }))
            .sort((a, b) => b.netSales - a.netSales || b.units - a.units)
            .slice(0, 10);

        const topBrands = Array.from(brandStats.values()).sort(
            (a, b) => b.netSales - a.netSales || b.units - a.units
        );

        const topCustomers = Array.from(customerSpend.values()).sort(
            (a, b) => b.totalSpent - a.totalSpent || b.ordersCount - a.ordersCount
        );

        const recurringCustomersCount = topCustomers.filter(
            (c) => c.ordersCount >= 2
        ).length;

        const chartData = Array.from(timelineSeries.values())
            .filter((row) => row.label !== "Sin fecha")
            .sort((a, b) => a.label.localeCompare(b.label))
            .slice(-14);

        const activeProducts = products.filter((p) => p.active !== false);

        const outOfStockProducts = activeProducts.filter(
            (p) => Number(p.stock_qty ?? 0) === 0
        );
        const lowStockProducts = activeProducts.filter((p) => {
            const q = Number(p.stock_qty ?? 0);
            return q > 0 && q <= 3;
        });
        const pendingPayoutOrders = orders.filter(
            (o) =>
                !isCancelled(o.status) &&
                String(o.payout_status || "").toLowerCase() === "por cobrar"
        );
        const missingPricingWithStock = activeProducts.filter(
            (p) =>
                Number(p.stock_qty ?? 0) > 0 &&
                (Number(p.unit_price ?? 0) <= 0 || Number(p.unit_cost ?? 0) <= 0)
        );
        const zeroStockNoPriceProducts = activeProducts.filter(
            (p) =>
                Number(p.stock_qty ?? 0) === 0 &&
                (Number(p.unit_price ?? 0) <= 0 || Number(p.unit_cost ?? 0) <= 0)
        );

        const missingUnitPriceProducts = activeProducts.filter(
            (p) => Number(p.unit_price ?? 0) <= 0
        );
        const missingUnitCostProducts = activeProducts.filter(
            (p) => Number(p.unit_cost ?? 0) <= 0
        );
        const negativeOrZeroMarginProducts = activeProducts.filter((p) => {
            const cost = Number(p.unit_cost ?? 0);
            const price = Number(p.unit_price ?? 0);
            return price > 0 && cost >= price;
        });

        const nameCounts = activeProducts.reduce((acc, p) => {
            const key = String(p.name ?? "").trim().toLowerCase();
            if (key) {
                acc.set(key, (acc.get(key) ?? 0) + 1);
            }
            return acc;
        }, new Map());

        const duplicateNameProducts = activeProducts.filter((p) => {
            const key = String(p.name ?? "").trim().toLowerCase();
            return Boolean(key) && (nameCounts.get(key) ?? 0) > 1;
        });

        return {
            totalOrders: filteredOrders.length,
            validOrdersCount,
            statusBreakdown: Array.from(statusCounts.entries()),
            grossSales,
            netSales,
            avgTicket,
            unitsSold,
            missingCostUnitsCount,
            returnedOrCancelledCount,
            returnedOrCancelledAmount,
            totalDiscounts,
            discountedOrdersCount,
            discountRatePct,
            totalExpenses,
            totalOperatingExpenses,
            totalInventoryPurchases,
            totalInflows,
            grossProfitEst,
            operatingProfitEst,
            recurringCustomersCount,
            topItems,
            topBrands,
            topCustomers,
            chartData,
            joinedRows: joinedRows.slice(0, 20),
            alerts: {
                outOfStockCount: outOfStockProducts.length,
                lowStockCount: lowStockProducts.length,
                pendingPayoutCount: pendingPayoutOrders.length,
                pendingPayoutAmount: pendingPayoutOrders.reduce(
                    (acc, o) => acc + Number(o.net_amount ?? o.total_amount ?? 0),
                    0
                ),
                missingPricingWithStockCount: missingPricingWithStock.length,
                zeroStockNoPriceCount: zeroStockNoPriceProducts.length,
                consistencyAlerts: {
                    missingUnitPriceCount: missingUnitPriceProducts.length,
                    missingUnitCostCount: missingUnitCostProducts.length,
                    duplicateNameCount: duplicateNameProducts.length,
                    badMarginCount: negativeOrZeroMarginProducts.length,
                },
            },
        };
    }, [
        filteredOrders,
        orders,
        itemsByOrder,
        productMap,
        customerMap,
        selectedBrand,
        dateFilterConfig,
        periodType,
        expenses,
        cashInflows,
        products,
    ]);

    const handleDragStart = (sectionId) => {
        setDraggedSection(sectionId);
    };

    const handleDragOver = (e, targetId) => {
        e.preventDefault();
        if (draggedSection && draggedSection !== targetId) {
            setDragOverSection(targetId);
        }
    };

    const handleDrop = (e, targetId) => {
        e.preventDefault();
        if (!draggedSection || draggedSection === targetId) {
            setDraggedSection(null);
            setDragOverSection(null);
            return;
        }
        setSectionOrder((prev) => {
            const next = [...prev];
            const fromIdx = next.indexOf(draggedSection);
            const toIdx = next.indexOf(targetId);
            if (fromIdx === -1 || toIdx === -1) return prev;
            next.splice(fromIdx, 1);
            next.splice(toIdx, 0, draggedSection);
            return next;
        });
        setDraggedSection(null);
        setDragOverSection(null);
    };

    const handleDragEnd = () => {
        setDraggedSection(null);
        setDragOverSection(null);
    };

    const toggleSection = (key) => {
        setVisibleSections((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    const resetLayout = () => {
        setSectionOrder(DEFAULT_SECTION_ORDER);
        setVisibleSections({
            kpis: true,
            discounts: true,
            alerts: true,
            charts: true,
            rankings: true,
            joins: true,
        });
        setChartTypes({ timeline: "bar", brands: "bar" });
    };

    const renderSectionContent = (sectionId) => {
        switch (sectionId) {
            case "kpis":
                return <DashboardMainKpis metrics={metrics} />;
            case "discounts":
                return <DashboardDiscountsAndProfitKpis metrics={metrics} />;
            case "alerts":
                return (
                    <DashboardAlertsSection
                        alerts={metrics.alerts}
                        onNavigateTab={onNavigateTab}
                        onSelectConsistencyAlert={onSelectConsistencyAlert}
                    />
                );
            case "charts":
                return (
                    <DashboardChartsSection
                        chartData={metrics.chartData}
                        topBrands={metrics.topBrands}
                        chartTypes={chartTypes}
                        setChartTypes={setChartTypes}
                    />
                );
            case "rankings":
                return (
                    <DashboardRankingsSection
                        topItems={metrics.topItems}
                        topCustomers={metrics.topCustomers}
                        onOpenProduct={onOpenProduct}
                        onOpenCustomer={onOpenCustomer}
                    />
                );
            case "joins":
                return (
                    <DashboardJoinsAndUtilsSection
                        joinedRows={metrics.joinedRows}
                        todayISO={todayISO}
                        onOpenProduct={onOpenProduct}
                        onOpenCustomer={onOpenCustomer}
                        onOpenOrder={onOpenOrder}
                    />
                );
            default:
                return null;
        }
    };

    return (
        <div className="space-y-6" data-component="dashboard-page">
            <DashboardFiltersBar
                periodType={periodType}
                setPeriodType={setPeriodType}
                dayValue={dayValue}
                setDayValue={setDayValue}
                weekValue={weekValue}
                setWeekValue={setWeekValue}
                monthValue={monthValue}
                setMonthValue={setMonthValue}
                yearValue={yearValue}
                setYearValue={setYearValue}
                rangeFrom={rangeFrom}
                setRangeFrom={setRangeFrom}
                rangeTo={rangeTo}
                setRangeTo={setRangeTo}
                availableYears={availableYears}
                selectedBrand={selectedBrand}
                setSelectedBrand={setSelectedBrand}
                availableBrands={availableBrands}
                selectedStatus={selectedStatus}
                setSelectedStatus={setSelectedStatus}
                editMode={editMode}
                setEditMode={setEditMode}
                visibleSections={visibleSections}
                toggleSection={toggleSection}
                resetLayout={resetLayout}
                loading={loading}
                onRefresh={loadDashboardData}
            />

            {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800" data-role="page-error">
                    {error}
                </div>
            )}

            <div className="space-y-6" data-role="dashboard-sections">
                {sectionOrder.map((sectionId) => {
                    if (!visibleSections[sectionId]) return null;
                    const isDragOver = dragOverSection === sectionId;

                    return (
                        <div
                            key={sectionId}
                            data-section={sectionId}
                            draggable={editMode}
                            onDragStart={() => handleDragStart(sectionId)}
                            onDragOver={(e) => handleDragOver(e, sectionId)}
                            onDrop={(e) => handleDrop(e, sectionId)}
                            onDragEnd={handleDragEnd}
                            className={`transition-all rounded-2xl ${isDragOver
                                ? "ring-2 ring-[#a86d43] ring-offset-2 bg-[#e2c6bc]/15"
                                : ""
                                }`}
                        >
                            {editMode && (
                                <div className="mb-2 flex items-center justify-between rounded-xl border border-dashed border-[#a86d43] bg-[#ffffff] px-3 py-1.5 text-xs text-[#733a22] cursor-grab active:cursor-grabbing">
                                    <span className="inline-flex items-center gap-2 font-semibold">
                                        <GripVertical className="w-4 h-4 text-[#a86d43]" />
                                        Arrastrar bloque: {SECTION_LABELS[sectionId]}
                                    </span>
                                    <span className="text-[11px] text-[#733a22]/75">
                                        Suelta sobre otra sección para mover
                                    </span>
                                </div>
                            )}

                            <Suspense
                                fallback={
                                    <div
                                        className="grid min-h-64 place-items-center rounded-2xl border border-[#e2c6bc] bg-white text-sm text-[#733a22]"
                                        role="status"
                                    >
                                        Cargando gráficos...
                                    </div>
                                }
                            >
                                {renderSectionContent(sectionId)}
                            </Suspense>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}