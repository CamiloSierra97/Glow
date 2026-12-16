export function getBrandLabel(product) {
  return product?.brands?.name ?? product?.brand_name ?? product?.brand ?? "Sin marca";
}

export function buildInventoryBrandTabs(products = []) {
  const counts = new Map();
  for (const product of products) {
    const label = getBrandLabel(product);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }

  const sorted = Array.from(counts.entries())
    .sort(([a], [b]) => a.localeCompare(b, "es"))
    .map(([name, count]) => ({ name, count }));

  return [{ name: "TODAS", count: products.length }, ...sorted];
}

export function filterInventoryProducts(
  products = [],
  {
    search = "",
    selectedBrand = "TODAS",
    stockFilter = "ALL",
    lowStockThreshold = 5,
    issueFilter = "ALL",
    sortBy = "name_asc",
  } = {},
) {
  const normalize = (value) =>
    String(value ?? "")
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase();
  const query = normalize(search.trim());
  const threshold = Math.max(1, Number(lowStockThreshold) || 1);
  const nameCounts = new Map();
  for (const product of products) {
    const key = normalize(product.name).trim();
    if (key) nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }

  const filtered = products.filter((product) => {
    const brandLabel = getBrandLabel(product);
    const name = normalize(product.name);
    const variant = normalize(product.variant_name);
    const sku = normalize(product.sku);
    const normalizedBrand = normalize(brandLabel);
    const cost = Number(product.unit_cost ?? 0);
    const price = Number(product.unit_price ?? 0);
    const stock = Number(product.stock_qty ?? 0);

    const matchesBrand = selectedBrand === "TODAS" || brandLabel === selectedBrand;
    const matchesSearch =
      !query ||
      name.includes(query) ||
      variant.includes(query) ||
      sku.includes(query) ||
      normalizedBrand.includes(query);
    const matchesStock =
      stockFilter === "in_stock"
        ? stock > 0
        : stockFilter === "low_stock"
          ? stock > 0 && stock <= threshold
          : stockFilter === "out_of_stock"
            ? stock === 0
            : true;

    let matchesIssue = true;
    if (issueFilter === "missing_price") matchesIssue = price <= 0;
    else if (issueFilter === "missing_cost") matchesIssue = cost <= 0;
    else if (issueFilter === "duplicate_name") {
      const key = normalize(product.name).trim();
      matchesIssue = Boolean(key) && (nameCounts.get(key) ?? 0) > 1;
    } else if (issueFilter === "bad_margin") {
      matchesIssue = price > 0 && cost >= price;
    }

    return matchesBrand && matchesSearch && matchesStock && matchesIssue;
  });

  const compareName = (a, b) =>
    String(a.name ?? "")
      .trim()
      .localeCompare(String(b.name ?? "").trim(), "es", {
        numeric: true,
        sensitivity: "base",
      });
  const comparators = {
    name_asc: compareName,
    name_desc: (a, b) => compareName(b, a),
    stock_asc: (a, b) => Number(a.stock_qty ?? 0) - Number(b.stock_qty ?? 0) || compareName(a, b),
    stock_desc: (a, b) => Number(b.stock_qty ?? 0) - Number(a.stock_qty ?? 0) || compareName(a, b),
    price_asc: (a, b) => Number(a.unit_price ?? 0) - Number(b.unit_price ?? 0) || compareName(a, b),
    price_desc: (a, b) =>
      Number(b.unit_price ?? 0) - Number(a.unit_price ?? 0) || compareName(a, b),
  };

  return filtered.sort(comparators[sortBy] ?? compareName);
}

export function calculateInventoryKpis(products = []) {
  const kpis = products.reduce(
    (totals, product) => {
      const quantity = Number(product.stock_qty ?? 0);
      const cost = Number(product.unit_cost ?? 0);
      const price = Number(product.unit_price ?? 0);

      totals.units += quantity;
      totals.investment += quantity * cost;
      totals.potentialSale += quantity * price;
      totals.profit += quantity * (price - cost);
      if (quantity === 0) totals.outOfStock += 1;
      return totals;
    },
    { units: 0, investment: 0, potentialSale: 0, profit: 0, outOfStock: 0 },
  );

  return {
    ...kpis,
    costMarkupPct: kpis.investment > 0 ? (kpis.profit / kpis.investment) * 100 : 0,
  };
}

export function calculateInventoryProductMetrics(product) {
  const quantity = Number(product.stock_qty ?? 0);
  const cost = Number(product.unit_cost ?? 0);
  const price = Number(product.unit_price ?? 0);
  const unitProfit = price - cost;
  const totalInvestment = quantity * cost;
  const totalStockProfit = unitProfit * quantity;

  return {
    quantity,
    cost,
    price,
    unitProfit,
    totalInvestment,
    totalStockProfit,
    unitMarkupPct: cost > 0 ? (unitProfit / cost) * 100 : 0,
    totalMarkupPct: totalInvestment > 0 ? (totalStockProfit / totalInvestment) * 100 : 0,
  };
}

export function calculateInventoryProductPreview(productForm) {
  const quantity = Number(productForm.stock_qty || 0);
  const cost = Number(productForm.unit_cost || 0);
  const price = Number(productForm.unit_price || 0);
  const unitProfit = price - cost;

  return {
    unitProfit,
    totalInv: quantity * cost,
    totalProfit: unitProfit * quantity,
    unitMarkupPct: cost > 0 ? (unitProfit / cost) * 100 : 0,
  };
}
