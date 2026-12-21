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

function createDraftRow(product, quantity = 1) {
  return {
    draft_id: `${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    product_id: product.id,
    label: formatProductLabel(product),
    brand_name: product?.brands?.name || product?.brand_name || "Sin marca",
    product_name: product?.name || "Producto",
    variant_name: product?.variant_name || null,
    quantity: Math.max(1, Number(quantity || 1)),
    unit_price: toFiniteNumber(product.unit_price, 0, {
      min: 0,
      field: "El precio unitario",
    }),
    unit_cost: toFiniteNumber(product.unit_cost, 0, {
      min: 0,
      field: "El costo unitario",
    }),
  };
}

function extractSubmissionError(err, fallback = "No se pudo guardar el pedido.") {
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
  const baseMessage =
    err?.response?.data?.message ||
    err?.message ||
    fallback;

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
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0] || "Transferencia");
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
    const q = String(customerInput || "").trim().toLowerCase();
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
      const existingIdx = prev.findIndex((row) => row.product_id === product.id);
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
        ? createDraftRow(product, 1)
        : {
          draft_id: `${item.product_id}-dup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          product_id: item.product_id,
          label: item.label,
          brand_name: item.brand_name || "Sin marca",
          product_name: item.product_name || item.label,
          variant_name: item.variant_name || null,
          quantity: 1,
          unit_price: item.unit_price,
          unit_cost: item.unit_cost,
        };

      setOrderItemsDraft((prev) => {
        const idx = prev.findIndex(
          (row) => (item.draft_id && row.draft_id === item.draft_id) || row === item,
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

      if ((Number.isFinite(stock) && stock <= 0) || otherRowsQty + normalizedQty > stock) {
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
            !(productIdOrRow.draft_id && row.draft_id === productIdOrRow.draft_id) &&
            row !== productIdOrRow,
        );
      }
      return prev.filter((row) => row.product_id !== productIdOrRow);
    });
  }, []);

  const itemsSubtotal = useMemo(
    () =>
      orderItemsDraft.reduce(
        (acc, row) => acc + Number(row.quantity || 0) * Number(row.unit_price || 0),
        0,
      ),
    [orderItemsDraft],
  );

  const effectiveTotal = useMemo(() => {
    if (totalOverride !== "" && Number.isFinite(Number(totalOverride))) {
      return Math.max(0, Number(totalOverride));
    }
    return itemsSubtotal;
  }, [totalOverride, itemsSubtotal]);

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
      setFormError("Selecciona un cliente existente o cambia a '+ Nuevo cliente'.");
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
        console.warn("[useOrderCreation] Pedido guardado, pero falló recargar lista:", refreshErr);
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
    totalOverride,
    setTotalOverride,
    itemsSubtotal,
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