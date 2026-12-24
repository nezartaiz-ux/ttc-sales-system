export function quotationCatalogItemIds(quotation: { quotation_items?: { inventory_item_id?: string }[] }) {
  return [...new Set((quotation.quotation_items || []).map(item => item.inventory_item_id).filter((id): id is string => !!id))];
}

export function downloadCatalogBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = /\.pdf$/i.test(name) ? name : `${name}.pdf`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}