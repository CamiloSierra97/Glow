import { useCallback, useMemo, useState } from "react";
import { createOrderWithItems } from "../../../services/ordersService";
import { createCustomer } from "../../../services/customersService";
import { toFiniteNumber } from "../../../services/dataValidation";
import {
  CHANNELS,
  EMPTY_LABEL,
  PAYMENT_METHODS,
  formatProductLabel,
} from "../orderUtils";

function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function toEditableCustomerValue(value) {
  const text = String(value ?? "").trim();
  return text.toLowerCase() === EMPTY_LABEL.toLowerCase() ? "" : text;
}

function createDraftRow(product, quantity = 1, overrides = {}) {
  return {
    draft_id: `${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    product_id: product.id,
    label: formatProductLabel(product),
    brand_name: product?.brands?.name || product?.brand_name || "Sin marca",
    product_name: product?.name || "Producto",
    variant_name: product?.variant_name || null,
    kit_name: overrides.kit_name || null,
    quantity: Math.max(1, Number(quantity || 1)),
    unit_price: toFiniteNumber(
      overrides.unit_price !== undefined
        ? overrides.unit_price
        : product.unit_price,
      0,
      { min: 0, field: "El precio unitario" },
    ),
    unit_cost: toFiniteNumber(
      overrides.unit_cost !== undefined
        ? overrides.unit_cost
        : product.unit_cost,
      0,
      { min: 0, field: "El costo unitario" },
    ),
  };
}

function extractSubmissionError(
  err,
  fallback = "No se pudo guardar el pedido.",
) {
  const details =
    err?.details ||
    err?.response?.data?.details ||
    err?.cause?.response?.data?.details ||
    "";
  const hint =
    err?.hint ||
    err?.response?.data?.hint ||
    err?.cause?.response?.data?.hint ||
    "";
  const baseMessage = err?.response?.data?.message || err?.message || fallback;

  const extras = [details, hint].filter(Boolean).join(" — ");
  return extras ? `${baseMessage} (${extras})` : baseMessage;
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
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [customerMode, setCustomerMode] = useState("search");
  const [customerInput, setCustomerInput] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerDoc, setNewCustomerDoc] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newCustomerEmail, setNewCustomerEmail] = useState("");
  const [customerCity, setCustomerCity] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [customerLocation, setCustomerLocation] = useState(null);
  const [orderDate, setOrderDate] = useState(getTodayIsoDate);
  const [channel, setChannel] = useState(CHANNELS[0] || "WhatsApp");
  const [status, setStatus] = useState("Pagado");
  const [paymentMethod, setPaymentMethod] = useState(
    PAYMENT_METHODS[0] || "Transferencia",
  );
  const [shippingCost, setShippingCost] = useState("");
  const [shippingCostActual, setShippingCostActual] = useState("");
  const [discountType, setDiscountType] = useState("amount"); // "amount" | "percent"
  const [discountInput, setDiscountInput] = useState("");
  const [totalOverride, setTotalOverride] = useState("");
  const [notes, setNotes] = useState("");
  const [orderItemsDraft, setOrderItemsDraft] = useState([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [createdOrderReceipt, setCreatedOrderReceipt] = useState(null);
  const [lastPreselectedId, setLastPreselectedId] = useState(
    preselectedCustomer?.id ?? null,
  );

  if (preselectedCustomer?.id && preselectedCustomer.id !== lastPreselectedId) {
    setLastPreselectedId(preselectedCustomer.id);
    setCustomerMode("search");
    setSelectedCustomer(preselectedCustomer);
    setCustomerInput(preselectedCustomer.full_name || "");
    setCustomerCity(toEditableCustomerValue(preselectedCustomer.city));
    setCustomerAddress(toEditableCustomerValue(preselectedCustomer.address));
    setCustomerLocation(null);
    setIsCreateOpen(true);
  }

  const matchingCustomers = useMemo(() => {
    const q = String(customerInput || "")
      .trim()
      .toLowerCase();
    const list = Array.isArray(customers) ? customers : [];
    if (!q) return list.slice(0, 8);

    return list
      .filter((customer) =>
        [
          customer.full_name,
          customer.document_id,
          customer.phone,
          customer.email,
          customer.city,
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(q)),
      )
      .slice(0, 8);
  }, [customers, customerInput]);

  const getProductStock = useCallback(
    (productId) => {
      const product = products.find((p) => p.id === productId);
      return product ? Math.max(0, Number(product.stock_qty ?? 0)) : Infinity;
    },
    [products],
  );

  const handleAddItem = useCallback(() => {
    setFormError("");
    if (!selectedProductId) {
      setFormError("Selecciona un producto antes de agregar.");
      return;
    }

    const product = products.find((p) => p.id === selectedProductId);
    if (!product) {
      setFormError("No se encontró el producto seleccionado.");
      return;
    }

    const qty = Math.max(1, Math.floor(Number(itemQty || 1)));
    const stock = Math.max(0, Number(product.stock_qty ?? 0));
    const currentInDraft = orderItemsDraft
      .filter((row) => row.product_id === product.id)
      .reduce((acc, row) => acc + Number(row.quantity || 0), 0);

    if (stock <= 0) {
      setFormError(
        `No hay stock disponible de ${formatProductLabel(product)} (Stock: 0).`,
      );
      return;
    }

    if (currentInDraft + qty > stock) {
      setFormError(
        `Solo hay ${stock} unidad(es) disponibles de ${formatProductLabel(product)}.`,
      );
      return;
    }

    setOrderItemsDraft((prev) => {
      const existingIdx = prev.findIndex(
        (row) => row.product_id === product.id && !row.kit_name,
      );
      if (existingIdx !== -1) {
        return prev.map((row, idx) =>
          idx === existingIdx
            ? { ...row, quantity: Number(row.quantity || 0) + qty }
            : row,
        );
      }
      return [...prev, createDraftRow(product, qty)];
    });

    setItemQty(1);
  }, [selectedProductId, products, itemQty, orderItemsDraft, setItemQty]);

  const handleAddKitDraft = useCallback(
    ({ kitName = "Kit / Promo", entries = [], bundlePrice = null }) => {
      setFormError("");
      const cleanEntries = entries
        .map((e) => ({
          product_id: e.product_id,
          quantity: Math.max(1, Math.floor(Number(e.quantity || 1))),
        }))
        .filter((e) => e.product_id);

      if (cleanEntries.length === 0) {
        setFormError("Selecciona al menos un componente para el kit.");
        return;
      }

      const requiredByProduct = new Map();
      for (const e of cleanEntries) {
        requiredByProduct.set(
          e.product_id,
          (requiredByProduct.get(e.product_id) || 0) + e.quantity,
        );
      }

      for (const [productId, neededQty] of requiredByProduct.entries()) {
        const product = products.find((p) => p.id === productId);
        const stock = Math.max(0, Number(product?.stock_qty ?? 0));
        const inDraft = orderItemsDraft
          .filter((r) => r.product_id === productId)
          .reduce((acc, r) => acc + Number(r.quantity || 0), 0);
        if (!product || stock <= 0 || inDraft + neededQty > stock) {
          setFormError(
            `Stock insuficiente para ${product ? formatProductLabel(product) : "un componente"} (disponible: ${stock}, solicitado en borrador: ${inDraft + neededQty}).`,
          );
          return;
        }
      }

      const catalogSubtotal = cleanEntries.reduce((sum, e) => {
        const prod = products.find((p) => p.id === e.product_id);
        return sum + Number(prod?.unit_price || 0) * e.quantity;
      }, 0);

      const hasBundlePrice =
        bundlePrice !== "" &&
        bundlePrice !== null &&
        bundlePrice !== undefined &&
        Number.isFinite(Number(bundlePrice)) &&
        Number(bundlePrice) >= 0;

      const ratio =
        hasBundlePrice && catalogSubtotal > 0
          ? Number(bundlePrice) / catalogSubtotal
          : 1;

      const labelPrefix = String(kitName || "Kit").trim() || "Kit";
      const newRows = cleanEntries.map((e) => {
        const prod = products.find((p) => p.id === e.product_id);
        const basePrice = Number(prod?.unit_price || 0);
        const proratedPrice = Math.round(basePrice * ratio);
        const row = createDraftRow(prod, e.quantity, {
          kit_name: labelPrefix,
          unit_price: proratedPrice,
        });
        return {
          ...row,
          label: `[${labelPrefix}] ${row.label}`,
        };
      });

      setOrderItemsDraft((prev) => [...prev, ...newRows]);
    },
    [products, orderItemsDraft],
  );

  const handleDuplicateItem = useCallback(
    (item) => {
      setFormError("");
      if (!item?.product_id) return;

      const product = products.find((p) => p.id === item.product_id);
      const stock = getProductStock(item.product_id);
      const totalInDraft = orderItemsDraft
        .filter((row) => row.product_id === item.product_id)
        .reduce((acc, row) => acc + Number(row.quantity || 0), 0);

      if ((Number.isFinite(stock) && stock <= 0) || totalInDraft + 1 > stock) {
        setFormError(
          stock <= 0
            ? `No puedes duplicar ${item.label}: no tiene stock disponible (Stock: 0).`
            : `No puedes duplicar: ya alcanzaste el stock disponible (${stock}) de ${item.label}.`,
        );
        return;
      }

      const clone = product
        ? createDraftRow(product, 1, {
            kit_name: item.kit_name || null,
            unit_price: item.unit_price,
            unit_cost: item.unit_cost,
          })
        : {
            draft_id: `${item.product_id}-dup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            product_id: item.product_id,
            label: item.label,
            brand_name: item.brand_name || "Sin marca",
            product_name: item.product_name || item.label,
            variant_name: item.variant_name || null,
            kit_name: item.kit_name || null,
            quantity: 1,
            unit_price: item.unit_price,
            unit_cost: item.unit_cost,
          };

      setOrderItemsDraft((prev) => {
        const idx = prev.findIndex(
          (row) =>
            (item.draft_id && row.draft_id === item.draft_id) || row === item,
        );
        if (idx === -1) return [...prev, clone];
        return [...prev.slice(0, idx + 1), clone, ...prev.slice(idx + 1)];
      });
    },
    [products, getProductStock, orderItemsDraft],
  );

  const handleUpdateItemQty = useCallback(
    (item, nextQty) => {
      setFormError("");
      const normalizedQty = Math.max(1, Math.floor(Number(nextQty || 1)));
      const stock = getProductStock(item.product_id);

      const otherRowsQty = orderItemsDraft
        .filter(
          (row) =>
            row.product_id === item.product_id &&
            !(item.draft_id && row.draft_id === item.draft_id) &&
            row !== item,
        )
        .reduce((acc, row) => acc + Number(row.quantity || 0), 0);

      if (
        (Number.isFinite(stock) && stock <= 0) ||
        otherRowsQty + normalizedQty > stock
      ) {
        setFormError(
          stock <= 0
            ? `No puedes actualizar la cantidad de ${item.label}: no tiene stock disponible (Stock: 0).`
            : `Stock máximo disponible para ${item.label}: ${stock} unidad(es).`,
        );
        return;
      }

      setOrderItemsDraft((prev) =>
        prev.map((row) => {
          const isTarget =
            (item.draft_id && row.draft_id === item.draft_id) || row === item;
          return isTarget ? { ...row, quantity: normalizedQty } : row;
        }),
      );
    },
    [getProductStock, orderItemsDraft],
  );

  const handleRemoveItem = useCallback((productIdOrRow) => {
    setOrderItemsDraft((prev) => {
      if (typeof productIdOrRow === "object" && productIdOrRow !== null) {
        return prev.filter(
          (row) =>
            !(
              productIdOrRow.draft_id &&
              row.draft_id === productIdOrRow.draft_id
            ) && row !== productIdOrRow,
        );
      }
      return prev.filter((row) => row.product_id !== productIdOrRow);
    });
  }, []);

  const itemsSubtotal = useMemo(
    () =>
      orderItemsDraft.reduce(
        (acc, row) =>
          acc + Number(row.quantity || 0) * Number(row.unit_price || 0),
        0,
      ),
    [orderItemsDraft],
  );

  const shippingCharged = useMemo(() => {
    if (shippingCost === "" || !Number.isFinite(Number(shippingCost))) return 0;
    return Math.max(0, Number(shippingCost));
  }, [shippingCost]);

  const shippingActual = useMemo(() => {
    if (
      shippingCostActual === "" ||
      !Number.isFinite(Number(shippingCostActual))
    )
      return 0;
    return Math.max(0, Number(shippingCostActual));
  }, [shippingCostActual]);

  const discountAmount = useMemo(() => {
    if (discountInput === "" || !Number.isFinite(Number(discountInput)))
      return 0;
    const raw = Math.max(0, Number(discountInput));
    if (discountType === "percent") {
      return Math.round((itemsSubtotal * Math.min(raw, 100)) / 100);
    }
    return Math.min(raw, itemsSubtotal);
  }, [discountInput, discountType, itemsSubtotal]);

  const calculatedTotal = useMemo(
    () => Math.max(0, itemsSubtotal - discountAmount + shippingCharged),
    [itemsSubtotal, discountAmount, shippingCharged],
  );

  const effectiveTotal = useMemo(() => {
    if (totalOverride !== "" && Number.isFinite(Number(totalOverride))) {
      return Math.max(0, Number(totalOverride));
    }
    return calculatedTotal;
  }, [totalOverride, calculatedTotal]);

  const draftFinancials = useMemo(() => {
    const gross = Math.max(0, Number(effectiveTotal || 0));
    const fee = 0;
    const net = Math.max(0, gross - fee);
    const isImmediate =
      paymentMethod === "Efectivo" || paymentMethod === "Transferencia";

    return {
      gateway_fee: fee,
      net_amount: net,
      payout_status: isImmediate ? "Recibido" : "Por cobrar",
      expected_payout_date: isImmediate ? orderDate : "",
    };
  }, [effectiveTotal, paymentMethod, orderDate]);

  const clearOrderReceipt = useCallback(() => {
    setCreatedOrderReceipt(null);
  }, []);

  const resetForm = useCallback(() => {
    setCustomerMode("search");
    setCustomerInput("");
    setSelectedCustomer(null);
    setNewCustomerName("");
    setNewCustomerDoc("");
    setNewCustomerPhone("");
    setNewCustomerEmail("");
    setCustomerCity("");
    setCustomerAddress("");
    setCustomerLocation(null);
    setSelectedProductId("");
    setItemQty(1);
    setOrderDate(getTodayIsoDate());
    setChannel(CHANNELS[0] || "WhatsApp");
    setStatus("Pagado");
    setPaymentMethod(PAYMENT_METHODS[0] || "Transferencia");
    setShippingCost("");
    setShippingCostActual("");
    setDiscountType("amount");
    setDiscountInput("");
    setTotalOverride("");
    setNotes("");
    setOrderItemsDraft([]);
    setFormError("");
  }, [setSelectedProductId, setItemQty]);

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    setFormError("");

    if (orderItemsDraft.length === 0) {
      setFormError("Agrega al menos un producto al pedido.");
      return;
    }

    if (customerMode === "new" && !newCustomerName.trim()) {
      setFormError("Ingresa el nombre completo del nuevo cliente.");
      return;
    }

    if (customerMode !== "new" && !selectedCustomer?.id) {
      setFormError(
        "Selecciona un cliente existente o cambia a '+ Nuevo cliente'.",
      );
      return;
    }

    const consolidatedMap = new Map();
    for (const row of orderItemsDraft) {
      const current = consolidatedMap.get(row.product_id);
      if (current) {
        current.quantity += Number(row.quantity || 1);
      } else {
        consolidatedMap.set(row.product_id, {
          product_id: row.product_id,
          label: row.label,
          quantity: Number(row.quantity || 1),
          unit_price: Number(row.unit_price || 0),
          unit_cost: Number(row.unit_cost || 0),
        });
      }
    }
    const consolidatedItems = Array.from(consolidatedMap.values());

    const cleanCity = customerCity.trim() || null;
    const cleanAddress = customerAddress.trim() || null;
    const autoNotes =
      notes.trim() ||
      consolidatedItems.map((i) => `${i.quantity}× ${i.label}`).join(", ");

    setSaving(true);
    try {
      let resolvedCustomer = selectedCustomer;

      if (customerMode === "new") {
        resolvedCustomer = await createCustomer({
          full_name: newCustomerName.trim(),
          document_id: newCustomerDoc.trim() || null,
          phone: newCustomerPhone.trim() || null,
          email: newCustomerEmail.trim() || null,
          city: cleanCity,
          address: cleanAddress,
        });
      }

      const orderPayload = {
        customer_id: resolvedCustomer.id,
        order_date: orderDate,
        channel,
        status,
        payment_method: paymentMethod,
        shipping_cost: shippingCharged,
        shipping_cost_actual: shippingActual,
        discount_amount: discountAmount,
        total_amount: effectiveTotal,
        notes: autoNotes,
      };

      const orderItems = consolidatedItems.map(
        ({ product_id, quantity, unit_price, unit_cost }) => ({
          product_id,
          quantity,
          unit_price,
          unit_cost,
        }),
      );

      const created = await createOrderWithItems(orderPayload, orderItems);

      setCreatedOrderReceipt({
        id: created?.id ?? created?.order_id ?? null,
        order_date: orderDate,
        payment_method: paymentMethod,
        customer_name: resolvedCustomer.full_name,
        customer_phone: resolvedCustomer.phone,
        customer_city: cleanCity || resolvedCustomer.city,
        subtotal_items: itemsSubtotal,
        discount_amount: discountAmount,
        shipping_cost: shippingCharged,
        shipping_cost_actual: shippingActual,
        total_amount: effectiveTotal,
        items: consolidatedItems.map((i) => ({
          label: i.label,
          quantity: i.quantity,
          subtotal: i.quantity * i.unit_price,
        })),
      });

      resetForm();
      setIsCreateOpen(false);

      try {
        await loadData();
      } catch (refreshErr) {
        console.warn(
          "[useOrderCreation] Pedido guardado, pero falló recargar lista:",
          refreshErr,
        );
      }
    } catch (err) {
      setFormError(extractSubmissionError(err));
    } finally {
      setSaving(false);
    }
  };

  return {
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
    handleAddKitDraft,
    orderItemsDraft,
    setOrderItemsDraft,
    handleDuplicateItem,
    handleUpdateItemQty,
    handleRemoveItem,
    orderDate,
    setOrderDate,
    channel,
    setChannel,
    status,
    setStatus,
    paymentMethod,
    setPaymentMethod,
    shippingCost,
    setShippingCost,
    shippingCostActual,
    setShippingCostActual,
    discountType,
    setDiscountType,
    discountInput,
    setDiscountInput,
    discountAmount,
    shippingCharged,
    shippingActual,
    totalOverride,
    setTotalOverride,
    itemsSubtotal,
    calculatedTotal,
    draftFinancials,
    effectiveTotal,
    saving,
    notes,
    setNotes,
    createdOrderReceipt,
    clearOrderReceipt,
    resetForm,
  };
}
