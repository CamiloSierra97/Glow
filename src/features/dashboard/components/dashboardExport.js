import * as XLSX from "xlsx";

function sanitizeSheetName(name) {
  return String(name)
    .replace(/[\\/?*[\]:]/g, "_")
    .slice(0, 31);
}

function normalizeRows(rows) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return [{ nota: "Sin registros" }];
  }
  return rows.map((row) => {
    const out = {};
    for (const [key, val] of Object.entries(row || {})) {
      if (val instanceof Date) {
        out[key] = val.toISOString();
      } else if (val && typeof val === "object") {
        out[key] = JSON.stringify(val);
      } else {
        out[key] = val ?? "";
      }
    }
    return out;
  });
}

export function exportFullDatabaseWorkbook({
  orders = [],
  orderItems = [],
  customers = [],
  products = [],
  expenses = [],
  cashInflows = [],
  filenamePrefix = "glow-backup",
} = {}) {
  const wb = XLSX.utils.book_new();
  const exportedAt = new Date().toISOString();
  const stamp = exportedAt.slice(0, 10);

  const sheets = [
    [
      "Resumen",
      [
        {
          tabla: "Pedidos",
          registros: orders.length,
          exportado_en: exportedAt,
        },
        {
          tabla: "Items_Pedido",
          registros: orderItems.length,
          exportado_en: exportedAt,
        },
        {
          tabla: "Clientes",
          registros: customers.length,
          exportado_en: exportedAt,
        },
        {
          tabla: "Productos",
          registros: products.length,
          exportado_en: exportedAt,
        },
        {
          tabla: "Gastos",
          registros: expenses.length,
          exportado_en: exportedAt,
        },
        {
          tabla: "Entradas_Caja",
          registros: cashInflows.length,
          exportado_en: exportedAt,
        },
      ],
    ],
    ["Pedidos", orders],
    ["Items_Pedido", orderItems],
    ["Clientes", customers],
    ["Productos", products],
    ["Gastos", expenses],
    ["Entradas_Caja", cashInflows],
  ];

  for (const [title, rows] of sheets) {
    const ws = XLSX.utils.json_to_sheet(normalizeRows(rows));
    XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName(title));
  }

  XLSX.writeFile(wb, `${filenamePrefix}-${stamp}.xlsx`);
}
