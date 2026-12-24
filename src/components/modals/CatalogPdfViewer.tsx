import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { downloadCatalogBlob } from "@/lib/catalogs";
import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export function CatalogPdfViewer({ catalog, onClose }: {
  catalog: { file_path: string; file_name: string } | null;
  onClose: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pdf, setPdf] = useState<pdfjs.PDFDocumentProxy | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!catalog) return;
    let disposed = false;
    let task: pdfjs.PDFDocumentLoadingTask | undefined;
    setLoading(true); setError(""); setPdf(null); setBlob(null); setPage(1);
    (async () => {
      const { data, error } = await supabase.storage.from('datasheets').download(catalog.file_path);
      if (error) throw error;
      if (disposed) return;
      setBlob(data);
      task = pdfjs.getDocument({ data: new Uint8Array(await data.arrayBuffer()), isEvalSupported: false });
      const document = await task.promise;
      if (!disposed) setPdf(document);
    })().catch(e => { if (!disposed) { setError(e.message || 'Failed to open catalog'); setLoading(false); } });
    return () => { disposed = true; void task?.destroy(); };
  }, [catalog]);

  useEffect(() => {
    if (!pdf) return;
    let disposed = false;
    let render: pdfjs.RenderTask | undefined;
    setLoading(true);
    pdf.getPage(page).then(async pdfPage => {
      if (disposed || !canvas.current) return;
      const viewport = pdfPage.getViewport({ scale: 1.5 });
      const target = canvas.current;
      target.width = viewport.width; target.height = viewport.height;
      render = pdfPage.render({ canvas: target, viewport });
      await render.promise;
      if (!disposed) setLoading(false);
    }).catch(e => { if (!disposed) { setError(e.message); setLoading(false); } });
    return () => { disposed = true; render?.cancel(); };
  }, [pdf, page]);

  return <Dialog open={!!catalog} onOpenChange={open => !open && onClose()}>
    <DialogContent className="max-w-5xl w-[95vw] h-[90vh] flex flex-col" aria-describedby={undefined}>
      <DialogHeader className="pr-6"><DialogTitle>{catalog?.file_name}</DialogTitle></DialogHeader>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" disabled={!pdf || page === 1 || loading} onClick={() => setPage(p => p - 1)}>Previous page</Button>
        <span aria-live="polite">Page {page} of {pdf?.numPages || '…'}</span>
        <Button variant="outline" disabled={!pdf || page === pdf.numPages || loading} onClick={() => setPage(p => p + 1)}>Next page</Button>
        <Button className="ml-auto" disabled={!blob} onClick={() => blob && downloadCatalogBlob(blob, catalog!.file_name)}>Download</Button>
      </div>
      <div className="flex-1 overflow-auto bg-muted rounded-md p-2">
        {loading && <p role="status">Loading catalog...</p>}
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <canvas ref={canvas} aria-label={`Catalog page ${page}`} className="max-w-full h-auto mx-auto bg-white" style={{ display: error ? 'none' : undefined }} />
      </div>
    </DialogContent>
  </Dialog>;
}