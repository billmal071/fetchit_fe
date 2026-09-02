'use client';

import { useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { OrderProgress } from '@/app/components/dashboard/shopper/order-progress';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { useDeleteReceipt, useShopperOrder, useUploadReceipt } from '@/hooks/use-shopper';
import { isUploadConfigured, uploadFile } from '@/lib/uploads';

/**
 * Receipt upload (PRD §18).
 *
 * `POST /shopper/orders/:id/receipts` registers an already-hosted URL, mirroring
 * the handyman documents endpoint — so the file goes to storage first, through
 * the same `lib/uploads` seam.
 */
export default function OrderReceiptPage() {
  const params = useParams<{ orderId: string }>();
  const orderId = params?.orderId ?? '';
  const router = useRouter();

  const orderQuery = useShopperOrder(orderId);
  const uploadReceipt = useUploadReceipt();
  const deleteReceipt = useDeleteReceipt();

  const [merchant, setMerchant] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const receipts = orderQuery.data?.receipts ?? [];

  const handlePick = () => {
    if (!isUploadConfigured()) {
      toast.info('File uploads aren’t available yet', {
        description:
          'Set NEXT_PUBLIC_UPLOAD_URL — the API stores a receipt URL but has no upload endpoint.',
      });
      return;
    }
    fileInputRef.current?.click();
  };

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error('Receipt must be less than 10MB');
      return;
    }

    setIsUploading(true);
    try {
      const fileUrl = await uploadFile(file);
      await uploadReceipt.mutateAsync({
        orderId,
        data: { fileUrl, fileName: file.name, merchant: merchant.trim() || undefined },
      });
      toast.success('Receipt uploaded');
      setMerchant('');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not upload the receipt');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="w-full">
      <button
        onClick={() => router.push(`/shopper/orders/${orderId}/shopping`)}
        className="mb-4 flex items-center text-sm font-medium text-subtle transition-colors hover:text-brand"
      >
        <ArrowLeft className="mr-1.5 h-4 w-4" />
        Back to checklist
      </button>

      <div className="flex flex-col gap-5 sm:gap-6">
        <SurfaceCard title="Receipts">
          <OrderProgress
            orderId={orderId}
            state={orderQuery.data?.state}
            currentSegment="receipt"
          />
          <p className="font-ui text-xs text-body">
            Upload one or more clear receipts. Capture the merchant or market where
            applicable — settlement compares these against the approved purchase amounts.
          </p>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex flex-1 flex-col gap-1.5">
              <span className="font-ui text-[11px] font-medium text-subtle">
                Merchant / market (optional)
              </span>
              <Input
                value={merchant}
                onChange={(event) => setMerchant(event.target.value)}
                className="h-10"
                placeholder="e.g. Mile 12 Market"
              />
            </label>
            <Button
              onClick={handlePick}
              disabled={isUploading}
              className="bg-brand hover:bg-brand-hover"
            >
              {isUploading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-2 h-4 w-4" />
              )}
              Upload receipt
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf"
              className="hidden"
              onChange={handleFile}
            />
          </div>
        </SurfaceCard>

        <SurfaceCard title="Uploaded" flush>
          <div className="p-4 sm:p-5">
            <QueryState
              isLoading={orderQuery.isLoading}
              isError={orderQuery.isError}
              error={orderQuery.error}
              isEmpty={receipts.length === 0}
              emptyMessage="No receipts uploaded yet."
              onRetry={() => orderQuery.refetch()}
              skeletonRows={2}
              skeletonHeight="h-16"
            >
              <div className="flex flex-col gap-2">
                {receipts.map((receipt) => (
                  <div
                    key={receipt.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-hairline bg-surface-subtle p-3"
                  >
                    <div className="min-w-0">
                      <a
                        href={receipt.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-ui block truncate text-sm font-medium text-brand underline underline-offset-4"
                      >
                        {receipt.fileName ?? 'Receipt'}
                      </a>
                      <p className="font-ui text-[11px] text-subtle">
                        {receipt.merchant ?? 'No merchant recorded'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        deleteReceipt.mutate(
                          { orderId, receiptId: receipt.id },
                          {
                            onSuccess: () => toast.success('Receipt removed'),
                            onError: (error) =>
                              toast.error(error.message || 'Could not remove the receipt'),
                          }
                        )
                      }
                      disabled={deleteReceipt.isPending}
                      aria-label="Remove receipt"
                      className="shrink-0 rounded-full p-2 text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </QueryState>
          </div>
        </SurfaceCard>

        <div className="flex justify-end">
          <Button
            onClick={() => router.push(`/shopper/orders/${orderId}/summary`)}
            variant="outline"
          >
            Continue to summary
          </Button>
        </div>
      </div>
    </div>
  );
}
