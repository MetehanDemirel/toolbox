import { lazy, Suspense } from 'react';
import type { ToolProps } from '@/lib/types';

// Each tab is its own chunk; the older single-purpose PDF tools live on here as tabs.
const Edit = lazy(() => import('./Edit'));
const Organize = lazy(() => import('./Organize'));
const Sign = lazy(() => import('./Sign'));
const Stamp = lazy(() => import('./Stamp'));
const Forms = lazy(() => import('./Forms'));

export default function PdfCraft(props: ToolProps) {
  const s = props.section ?? 'edit';
  const C = s === 'organize' || s === 'split' ? Organize : s === 'sign' ? Sign : s === 'numbers' || s === 'watermark' || s === 'header' ? Stamp : s === 'fill' || s === 'redact' ? Forms : Edit;
  return (
    <Suspense fallback={null}>
      <C {...props} />
    </Suspense>
  );
}
