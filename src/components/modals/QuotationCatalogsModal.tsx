import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { quotationCatalogItemIds, downloadCatalogBlob } from "@/lib/catalogs";
import { CatalogPdfViewer } from "./CatalogPdfViewer";
import { useToast } from "@/hooks/use-toast";

export function QuotationCatalogsModal({ quotation, onClose }: { quotation: any; onClose: () => void }) {
  const ids = quotationCatalogItemIds(quotation || {});
  const [viewing, setViewing] = useState<any>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const { toast } = useToast();
  const { data: catalogs = [], isLoading, error } = useQuery({
    queryKey: ['quotation-catalogs', ids], enabled: !!quotation,
    queryFn: async () => {
      if (!ids.length) return [];
      const all = [];
      let offset = 0;
      while (true) {
        const { data, error } = await supabase.from('technical_datasheets')
          .select('id,file_name,file_path,inventory_item_id,inventory_items(name)')
          .in('inventory_item_id', ids).order('id').range(offset, offset + 99);
        if (error) throw error;
        if (!data.length) break;
        all.push(...data); offset += data.length;
      }
      return all;
    },
  });
  async function download(catalog: typeof catalogs[number]) {
    setDownloading(catalog.id);
    try {
      const { data, error } = await supabase.storage.from('datasheets').download(catalog.file_path);
      if (error) throw error;
      downloadCatalogBlob(data, catalog.file_name);
    } catch (e: any) { toast({ title: 'Error', description: e.message, variant: 'destructive' }); }
    finally { setDownloading(null); }
  }
  return <>
    <Dialog open={!!quotation} onOpenChange={open => !open && onClose()}>
      <DialogContent className="max-w-2xl" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>Quotation Catalogs — {quotation?.quotation_number}</DialogTitle></DialogHeader>
        {isLoading ? <p role="status">Loading catalogs...</p> : error ? <p role="alert">Failed to load catalogs: {error.message}</p> : !catalogs.length ? <p>No catalogs linked to this quotation's items.</p> :
          <div className="max-h-[65vh] overflow-auto space-y-3">{catalogs.map(catalog => <div key={catalog.id} className="border rounded-md p-3 space-y-2">
            <p className="font-medium">{catalog.file_name}</p><p className="text-sm text-muted-foreground">{catalog.inventory_items?.name}</p>
            <div className="flex gap-2"><Button variant="outline" onClick={() => setViewing(catalog)}>Preview catalog</Button>
              <Button disabled={!!downloading} onClick={() => download(catalog)}>{downloading === catalog.id ? 'Downloading...' : 'Download catalog'}</Button></div>
          </div>)}</div>}
      </DialogContent>
    </Dialog>
    <CatalogPdfViewer catalog={viewing} onClose={() => setViewing(null)} />
  </>;
}