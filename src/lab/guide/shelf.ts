// 只在链接里存器材名，保留选择顺序，便于还原互斥挂件。
export function shelfLink(items: string[]) {
  return (
    '#diy/equipment/' + items.map((name) => encodeURIComponent(name)).join(',')
  );
}
export function readShelf(route: string, available: Set<string>) {
  const [page, section, encoded, ...extra] = route.split('/');
  if (
    page !== 'diy' ||
    section !== 'equipment' ||
    !encoded ||
    extra.length ||
    encoded.length > 65536
  ) {
    return;
  }
  try {
    const names = encoded.split(',').map((item) => decodeURIComponent(item));
    if (
      names.length <= available.size &&
      new Set(names).size === names.length &&
      names.every((name) => available.has(name))
    ) {
      return names;
    }
  } catch {
    // 收到截断或无法解码的地址时保留原选择。
  }
}

export interface ShelfPlan {
  name: string;
  items: string[];
}

export function parsePlans(raw: string): ShelfPlan[] {
  try {
    const data: unknown = JSON.parse(raw);
    if (Array.isArray(data)) {
      return data.filter(
        (row): row is ShelfPlan =>
          row &&
          typeof row.name === 'string' &&
          row.name.trim().length > 0 &&
          row.name.length <= 40 &&
          Array.isArray(row.items) &&
          row.items.length > 0 &&
          row.items.every(
            (item: unknown) => typeof item === 'string' && item.length <= 100,
          ) &&
          new Set(row.items).size === row.items.length,
      );
    }
  } catch {
    // 本机记录损坏时仍可继续使用器材库。
  }
  return [];
}
