export function roundStockQty(quantity: number): number {
  if (!Number.isFinite(quantity)) return 0;
  return Math.round(quantity * 10_000) / 10_000;
}

export function normalizeUnitEquals(unitEquals?: number | null): number {
  if (typeof unitEquals !== "number" || !Number.isFinite(unitEquals) || unitEquals <= 0) {
    return 1;
  }
  return roundStockQty(unitEquals);
}

export function unitsToStockQty(units: number, unitEquals?: number | null): number {
  if (!Number.isFinite(units)) return 0;
  return roundStockQty(units * normalizeUnitEquals(unitEquals));
}

export function stockQtyToUnits(stockQty: number, unitEquals?: number | null): number {
  if (!Number.isFinite(stockQty)) return 0;
  return roundStockQty(stockQty / normalizeUnitEquals(unitEquals));
}

export function costPerOutputUnitCents(costCents: number, unitEquals?: number | null): number {
  if (!Number.isFinite(costCents) || costCents <= 0) return 0;
  return Math.round(costCents / normalizeUnitEquals(unitEquals));
}

export function nextStock(current: number, type: "IN" | "OUT" | "ADJUST", quantity: number) {
  if (type === "IN") return roundStockQty(current + quantity);
  if (type === "OUT") return roundStockQty(current - quantity);
  return roundStockQty(quantity);
}

export function effectiveMinStock(minStock: number) {
  return minStock > 0 ? minStock : 2;
}

export function isLowStock(stock: number, minStock: number) {
  return stock <= effectiveMinStock(minStock);
}

export function stockUnitLabel(unit: string, plural = false) {
  if (unit === "ml") return "ml";
  if (unit === "g") return "g";
  if (unit === "app") return plural ? "aplicações" : "aplicação";
  return plural ? "unidades" : "unidade";
}

export function formatStockNumber(quantity: number): string {
  const rounded = roundStockQty(quantity);
  return Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

export function formatStockQty(quantity: number, unit = "un") {
  const rounded = roundStockQty(quantity);
  const value = formatStockNumber(rounded);
  const plural = Math.abs(rounded) !== 1;
  if (unit === "un") return `${value} ${plural ? "unidades" : "unidade"}`;
  if (unit === "app") return `${value} ${plural ? "aplicações" : "aplicação"}`;
  return `${value} ${stockUnitLabel(unit)}`;
}

export function formatEquivalentUnits(stockQty: number, unitEquals?: number | null): string {
  const units = stockQtyToUnits(stockQty, unitEquals);
  const value = formatStockNumber(units);
  const plural = Math.abs(units) !== 1;
  return `${value} ${plural ? "unidades" : "unidade"}`;
}
