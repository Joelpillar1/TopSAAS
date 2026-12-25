import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react';
import {
  loadDirectorySubmissionOrder,
  updateDirectorySubmissionOrderStatus,
  type DirectorySubmissionOrder,
} from '../utils/db';
import { navigateTo } from '../utils/nav';
import { playSound } from '../utils/sound';

interface DirectorySubmissionSuccessPageProps {
  soundEnabled: boolean;
}

const planLabel = (order: DirectorySubmissionOrder): string => {
  if (order.totalCents >= 5900 || order.directoryCount >= 50) return 'Growth · 50 directories';
  if (order.totalCents >= 3900 || order.directoryCount >= 30) return 'Starter · 30 directories';
  return `${order.directoryCount} directories`;
};

export const DirectorySubmissionSuccessPage: React.FC<DirectorySubmissionSuccessPageProps> = ({
  soundEnabled,
}) => {
  const [order, setOrder] = useState<DirectorySubmissionOrder | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Order confirmed · Directory Submission · TopSAAS';
    return () => {
      document.title = prevTitle;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    playSound('success', soundEnabled);
    const orderId = new URLSearchParams(window.location.search).get('order');
    (async () => {
      if (orderId) {
        // Whop returns here only after a successful payment, so mark the order paid.
        await updateDirectorySubmissionOrderStatus(orderId, 'paid');
        const loaded = await loadDirectorySubmissionOrder(orderId);
        if (alive) setOrder(loaded);
      }
      if (alive) setChecking(false);
    })();
    return () => {
      alive = false;
    };
  }, [soundEnabled]);

  const goToSubmission = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    navigateTo('/directory-submission');
  };

  return (
    <main className="font-submission mx-auto w-full max-w-3xl flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
      <div className="mx-auto mt-6 max-w-lg rounded-2xl border border-neutral-200 bg-surface p-6 text-center shadow-2xs sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50">
          <CheckCircle2 className="h-6 w-6 text-emerald-600" />
        </div>
        <h1 className="mt-4 text-xl font-black tracking-tight text-neutral-950 sm:text-2xl">
          Payment received
        </h1>
        <p className="mt-2 text-[13px] font-medium leading-relaxed text-neutral-600">
          Your directory submission order is confirmed. We start on your submissions within 48 business hours and
          email you as your listings go live.
        </p>

        {checking ? (
          <p className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-neutral-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Confirming your order...</span>
          </p>
        ) : order ? (
          <div className="mt-5 space-y-1.5 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-left text-[12px] font-medium text-neutral-600">
            <div className="flex justify-between gap-3">
              <span>Product</span>
              <span className="font-bold text-neutral-900">{order.productName || order.productUrl}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span>Plan</span>
              <span className="font-bold text-neutral-900">{planLabel(order)}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span>Email</span>
              <span className="font-bold text-neutral-900 break-all">{order.email}</span>
            </div>
            <div className="flex justify-between gap-3 border-t border-neutral-200 pt-1.5">
              <span className="font-bold text-neutral-900">Total paid</span>
              <span className="font-mono-num font-black text-neutral-950">
                ${(order.totalCents / 100).toFixed(0)}
              </span>
            </div>
          </div>
        ) : null}

        <a
          href="/directory-submission"
          onClick={goToSubmission}
          className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-ink-950 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-ink-800 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to directory submission</span>
        </a>
      </div>
    </main>
  );
};
