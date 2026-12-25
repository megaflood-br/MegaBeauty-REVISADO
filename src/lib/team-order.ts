export type DropPosition = "before" | "after";

/**
 * Computes a new ordered array of IDs when moving `draggedId` relative to `targetId`.
 * Returns `null` if no movement occurs or if either ID is missing.
 */
export function reorderIdsByDrop(
  ids: readonly string[],
  draggedId: string,
  targetId: string,
  position: DropPosition,
): string[] | null {
  if (!draggedId || !targetId || draggedId === targetId) return null;
  const fromIndex = ids.indexOf(draggedId);
  const rawTargetIndex = ids.indexOf(targetId);
  if (fromIndex < 0 || rawTargetIndex < 0) return null;

  const withoutDragged = ids.filter((id) => id !== draggedId);
  const targetIndexAfterRemoval = withoutDragged.indexOf(targetId);
  if (targetIndexAfterRemoval < 0) return null;

  const insertAt = position === "after" ? targetIndexAfterRemoval + 1 : targetIndexAfterRemoval;
  const next = [
    ...withoutDragged.slice(0, insertAt),
    draggedId,
    ...withoutDragged.slice(insertAt),
  ];

  if (next.every((id, idx) => id === ids[idx])) return null;
  return next;
}

/**
 * Moves a single ID one step up (-1) or down (+1).
 * Returns `null` if out of bounds or ID not found.
 */
export function moveIdByStep(
  ids: readonly string[],
  id: string,
  delta: -1 | 1,
): string[] | null {
  const index = ids.indexOf(id);
  if (index < 0) return null;
  const targetIndex = index + delta;
  if (targetIndex < 0 || targetIndex >= ids.length) return null;
  const next = [...ids];
  const [moved] = next.splice(index, 1);
  next.splice(targetIndex, 0, moved);
  return next;
}

/**
 * Normalizes a tenant-scoped professional ordering request by keeping only valid
 * tenant IDs in their requested order and appending any remaining tenant IDs
 * in their current fallback order.
 */
export function resolveTenantProfessionalOrder(
  requestedIds: readonly string[],
  existingTenantIds: readonly string[],
): string[] {
  const validSet = new Set(existingTenantIds);
  const seen = new Set<string>();
  const resolved: string[] = [];

  for (const raw of requestedIds) {
    const id = typeof raw === "string" ? raw.trim() : "";
    if (!id || !validSet.has(id) || seen.has(id)) continue;
    seen.add(id);
    resolved.push(id);
  }

  for (const id of existingTenantIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    resolved.push(id);
  }

  return resolved;
}
