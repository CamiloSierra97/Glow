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
  { search = "", selectedBrand = "TODAS", onlyOutOfStock = false, issueFilter = "ALL" } = {},
) {
  const query = search.trim().toLowerCase();
  const nameCounts = new Map();
  for (const product of products) {
    const key = String(product.name ?? "")
      .trim()
      .toLowerCase();
    if (key) nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }

  return products.filter((product) => {
    const brandLabel = getBrandLabel(product);
    const name = (product.name ?? "").toLowerCase();
    const variant = (product.variant_name ?? "").toLowerCase();
    const sku = (product.sku ?? "").toLowerCase();
    const cost = Number(product.unit_cost ?? 0);
    const price = Number(product.unit_price ?? 0);

    const matchesBrand = selectedBrand === "TODAS" || brandLabel === selectedBrand;
    const matchesSearch =
      !query ||
      name.includes(query) ||
      variant.includes(query) ||
      sku.includes(query) ||
      brandLabel.toLowerCase().includes(query);
    const matchesStock = !onlyOutOfStock || Number(product.stock_qty ?? 0) === 0;

    let matchesIssue = true;
    if (issueFilter === "missing_price") matchesIssue = price <= 0;
    else if (issueFilter === "missing_cost") matchesIssue = cost <= 0;
    else if (issueFilter === "duplicate_name") {
      const key = String(product.name ?? "")
        .trim()
        .toLowerCase();
      matchesIssue = Boolean(key) && (nameCounts.get(key) ?? 0) > 1;
    } else if (issueFilter === "bad_margin") {
      matchesIssue = price > 0 && cost >= price;
    }

    return matchesBrand && matchesSearch && matchesStock && matchesIssue;
  });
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
