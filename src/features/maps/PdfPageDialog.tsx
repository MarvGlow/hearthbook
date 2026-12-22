import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { Dialog } from '../../core/ui/Dialog';
import { toast } from '../../core/ui/toast';
import { openPdf, renderPdfPage, type PdfDocument } from './pdf';

const PREVIEW_SIDE = 900;

interface Props {
  file: File;
  onClose: () => void;
  onTake: (page: { canvas: HTMLCanvasElement; number: number }) => Promise<void>;
}

/** KA1: picks one page of a PDF, which becomes an image once. */
export function PdfPageDialog({ file, onClose, onTake }: Props) {
  const { t } = useTranslation();
  const [pdf, setPdf] = useState<PdfDocument | null>(null);
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1);
  const [typed, setTyped] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const preview = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let opened: PdfDocument | undefined;
    openPdf(file)
      .then((doc) => {
        opened = doc;
        if (cancelled) void doc.loadingTask.destroy();
        else setPdf(doc);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      void opened?.loadingTask.destroy();
    };
  }, [file]);

  useEffect(() => {
    if (!pdf) return;
    let cancelled = false;
    renderPdfPage(pdf, page, PREVIEW_SIDE)
      .then((canvas) => {
        if (cancelled) return;
        canvas.className = 'pdf-page__canvas';
        preview.current?.replaceChildren(canvas);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [pdf, page]);

  const count = pdf?.numPages ?? 1;
  const go = (next: number) => {
    setTyped(null);
    if (Number.isFinite(next)) setPage(Math.max(1, Math.min(count, Math.round(next))));
  };

  async function take() {
    if (!pdf || busy) return;
    setBusy(true);
    try {
      await onTake({ canvas: await renderPdfPage(pdf, page), number: page });
      onClose();
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error), 'error');
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('maps.pdfTitle')}
      wide
      actions={
        <>
          <button type="button" className="button" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="button" className="button button--primary" disabled={!pdf || busy || failed} onClick={() => void take()}>
            {busy ? t('maps.pdfWorking') : t('maps.pdfTake')}
          </button>
        </>
      }
    >
      <div className="stack">
        <p className="muted small">{t('maps.pdfHint')}</p>
        {failed && (
          <p className="warning" role="alert">
            {t('maps.pdfError')}
          </p>
        )}
        {!pdf && !failed && <p role="status">{t('maps.pdfLoading')}</p>}
        {pdf && (
          <>
            <div className="row">
              <button type="button" className="button" aria-label={t('maps.pdfPrevious')} title={t('maps.pdfPrevious')} disabled={page <= 1} onClick={() => go(page - 1)}>
                <Icon name="back" />
              </button>
              <label className="field field--inline">
                <span className="label">{t('maps.pdfPage')}</span>
                <input
                  className="input pdf-page__number"
                  type="number"
                  min={1}
                  max={count}
                  value={typed ?? page}
                  onChange={(event) => setTyped(event.target.value)}
                  onBlur={() => typed !== null && go(Number(typed || page))}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') go(Number(event.currentTarget.value || page));
                  }}
                />
              </label>
              <span className="muted">{t('maps.pdfOf', { count })}</span>
              <button type="button" className="button" aria-label={t('maps.pdfNext')} title={t('maps.pdfNext')} disabled={page >= count} onClick={() => go(page + 1)}>
                <Icon name="forward" />
              </button>
            </div>
            <div ref={preview} className="pdf-page" role="img" aria-label={t('maps.pdfPreview', { page })} />
          </>
        )}
      </div>
    </Dialog>
  );
}
