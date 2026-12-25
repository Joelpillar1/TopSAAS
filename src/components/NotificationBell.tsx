import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell, CheckCheck, Clock, Rocket, Sparkles, TrendingUp, AlertCircle, Settings2, MessageSquare, Trophy, Hourglass } from 'lucide-react';
import { User } from '@supabase/supabase-js';
import type { Product, Sponsor, WebsiteSubmission } from '../types';
import { supabase } from '../utils/supabase';
import { getWeekByNumber, getWeekNumber } from '../utils/weeks';

export type NotificationTargetTab = 'overview' | 'live' | 'pending' | 'profile';

export interface NotificationItem {
  id: string;
  kind: 'approved' | 'pending' | 'rejected' | 'milestone' | 'sponsor' | 'comment' | 'rank' | 'ending';
  title: string;
  body: string;
  timestamp: number;
  targetTab: NotificationTargetTab;
}

interface NotificationBellProps {
  user: User | null | undefined;
  products?: Product[];
  submissions?: WebsiteSubmission[];
  sponsors?: Sponsor[];
  onOpenProfileTab?: (tab: NotificationTargetTab) => void;
  /** 'bottom-right' for top header, 'top-left' for bottom of SideNavRail */
  placement?: 'bottom-right' | 'top-left';
  buttonClassName?: string;
}

function formatRelativeTime(ts: number): string {
  if (!ts || !Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString();
}

export const NotificationBell: React.FC<NotificationBellProps> = ({
  user,
  products = [],
  submissions = [],
  sponsors = [],
  onOpenProfileTab,
  placement = 'bottom-right',
  buttonClassName,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [popoverStyle, setPopoverStyle] = useState<React.CSSProperties>({});
  const [ownerComments, setOwnerComments] = useState<Array<{
    id: string;
    product_id: string;
    user_name: string | null;
    user_email: string | null;
    content: string;
    created_at: string;
  }>>([]);

  useEffect(() => {
    if (!user) {
      setOwnerComments([]);
      return;
    }
    const userEmail = user.email?.trim().toLowerCase() || '';
    const ownedProductIds = products
      .filter(
        (p) =>
          p.submittedBy === user.id ||
          (Boolean(userEmail) && p.sponsorContactEmail?.trim().toLowerCase() === userEmail)
      )
      .map((p) => p.id);

    if (ownedProductIds.length === 0) {
      setOwnerComments([]);
      return;
    }

    let cancelled = false;
    Promise.resolve(
      supabase
        .from('comments')
        .select('id, product_id, user_name, user_email, content, created_at')
        .in('product_id', ownedProductIds)
        .order('created_at', { ascending: false })
        .limit(15)
    )
      .then(({ data }) => {
        if (cancelled || !data) return;
        setOwnerComments(
          data.filter(
            (c) => !userEmail || c.user_email?.trim().toLowerCase() !== userEmail
          )
        );
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [user, products]);

  const storageKey = user ? `topsaas_read_notifications_${user.id}` : '';
  const [readIds, setReadIds] = useState<string[]>(() => {
    if (!storageKey) return [];
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (!storageKey) {
      setReadIds([]);
      return;
    }
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setReadIds(Array.isArray(parsed) ? parsed : []);
    } catch {
      setReadIds([]);
    }
  }, [storageKey]);

  useEffect(() => {
    if (!open) return;
    const updatePosition = () => {
      const btn = containerRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const width = Math.min(320, window.innerWidth - 24);
      if (placement === 'top-left') {
        const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
        const bottom = Math.max(12, window.innerHeight - rect.top + 8);
        setPopoverStyle({
          position: 'fixed',
          left: `${left}px`,
          bottom: `${bottom}px`,
          width: `${width}px`,
          zIndex: 9999,
        });
      } else {
        const right = Math.max(12, window.innerWidth - rect.right);
        const top = Math.max(12, rect.bottom + 8);
        setPopoverStyle({
          position: 'fixed',
          right: `${right}px`,
          top: `${top}px`,
          width: `${width}px`,
          zIndex: 9999,
        });
      }
    };

    updatePosition();

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        !containerRef.current?.contains(target) &&
        !popoverRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, placement]);

  const notifications = useMemo<NotificationItem[]>(() => {
    if (!user) return [];
    const items: NotificationItem[] = [];
    const userEmail = user.email?.trim().toLowerCase() || '';

    const isOwnerSub = (s: WebsiteSubmission) =>
      s.submittedBy === user.id ||
      (Boolean(userEmail) && s.backerEmail?.trim().toLowerCase() === userEmail);

    for (const sub of submissions) {
      if (!isOwnerSub(sub)) continue;
      const ts = Number(sub.createdAt) || Date.now();
      if (sub.status === 'approved') {
        items.push({
          id: `sub_approved_${sub.id}`,
          kind: 'approved',
          title: 'Launch approved',
          body: `${sub.name} is approved${sub.scheduledLaunchWeek ? ` for Week ${sub.scheduledLaunchWeek}` : ''}.`,
          timestamp: ts,
          targetTab: 'live',
        });
      } else if (sub.status === 'rejected') {
        items.push({
          id: `sub_rejected_${sub.id}`,
          kind: 'rejected',
          title: 'Submission needs attention',
          body: `${sub.name} was not approved. Review your listing details.`,
          timestamp: ts,
          targetTab: 'pending',
        });
      } else {
        items.push({
          id: `sub_pending_${sub.id}`,
          kind: 'pending',
          title: 'Submission in review',
          body: `${sub.name} is queued for review.`,
          timestamp: ts,
          targetTab: 'pending',
        });
      }
    }

    const milestones = [500, 250, 200, 150, 100, 75, 50, 25, 20, 15, 10, 5, 1];
    const now = Date.now();
    const currentWeekNumber = getWeekNumber(now);
    const currentWeek = getWeekByNumber(currentWeekNumber);
    const hoursLeftInWeek = Math.ceil((currentWeek.end - now) / 3600000);
    const productById = new Map(products.map((p) => [p.id, p]));

    const currentWeekBoard = products
      .filter((p) => !p.isSponsorOnly && (p.scheduledLaunchWeek ?? getWeekNumber(p.createdAt)) === currentWeekNumber)
      .sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));

    for (const prod of products) {
      const isOwnerProd =
        prod.submittedBy === user.id ||
        (Boolean(userEmail) && prod.sponsorContactEmail?.trim().toLowerCase() === userEmail);
      if (!isOwnerProd) continue;

      const prodWeek = prod.scheduledLaunchWeek ?? getWeekNumber(prod.createdAt);

      // 1. Launch week kickoff
      if (prod.scheduledLaunchWeek === currentWeekNumber) {
        items.push({
          id: `launch_live_W${currentWeekNumber}_${prod.id}`,
          kind: 'approved',
          title: `Week ${currentWeekNumber} launch is live!`,
          body: `${prod.name} is live on this week's leaderboard. Share it to climb!`,
          timestamp: currentWeek.start,
          targetTab: 'live',
        });
      }

      // 3. Rank milestone (Top 3 / #1)
      if (prodWeek === currentWeekNumber) {
        const weekRank = currentWeekBoard.findIndex((p) => p.id === prod.id) + 1;
        if (weekRank >= 1 && weekRank <= 3) {
          items.push({
            id: `rank_W${currentWeekNumber}_${prod.id}_${weekRank === 1 ? 1 : 3}`,
            kind: 'rank',
            title: weekRank === 1 ? `#1 in Week ${currentWeekNumber}!` : `Top 3 (#${weekRank}) in Week ${currentWeekNumber}`,
            body: `${prod.name} is currently ranked #${weekRank} on this week's leaderboard.`,
            timestamp: now,
            targetTab: 'live',
          });
        }

        // 4. Final 24h push
        if (hoursLeftInWeek > 0 && hoursLeftInWeek <= 24) {
          items.push({
            id: `ending_W${currentWeekNumber}_${prod.id}`,
            kind: 'ending',
            title: `${hoursLeftInWeek}h left in Week ${currentWeekNumber}`,
            body: `${prod.name} is in the final stretch—share your link before week close.`,
            timestamp: now,
            targetTab: 'live',
          });
        }
      }

      const hit = milestones.find((m) => prod.upvotes >= m);
      if (hit) {
        items.push({
          id: `milestone_${prod.id}_${hit}`,
          kind: 'milestone',
          title: hit === 1 ? 'First upvote received!' : `${hit}+ upvotes reached`,
          body:
            hit === 1
              ? `${prod.name} just got its first community upvote.`
              : `${prod.name} has crossed ${hit} community upvotes.`,
          timestamp: Number(prod.createdAt) || Date.now(),
          targetTab: 'live',
        });
      }
    }

    // 2. New comments on owned products
    for (const c of ownerComments) {
      const prod = productById.get(c.product_id);
      if (!prod) continue;
      const author = c.user_name || 'Someone';
      const snippet = c.content.length > 70 ? `${c.content.slice(0, 67)}...` : c.content;
      items.push({
        id: `comment_${c.id}`,
        kind: 'comment',
        title: `New comment on ${prod.name}`,
        body: `${author}: "${snippet}"`,
        timestamp: new Date(c.created_at).getTime() || now,
        targetTab: 'live',
      });
    }

    for (const sp of sponsors) {
      if (!userEmail || sp.contactEmail?.trim().toLowerCase() !== userEmail) continue;
      if (sp.status !== 'active') continue;
      const msLeft = (sp.expiresAt || 0) - now;
      if (msLeft > 0 && msLeft <= 48 * 3600 * 1000) {
        items.push({
          id: `sponsor_expiring_${sp.id}`,
          kind: 'sponsor',
          title: 'Sponsor spot expiring soon',
          body: `${sp.name} sponsor placement expires in under 48 hours.`,
          timestamp: sp.createdAt || now,
          targetTab: 'overview',
        });
      } else {
        items.push({
          id: `sponsor_live_${sp.id}`,
          kind: 'sponsor',
          title: 'Sponsor spot live',
          body: `${sp.name} is actively featured in the sponsor rail.`,
          timestamp: sp.createdAt || now,
          targetTab: 'overview',
        });
      }
    }

    return items.sort((a, b) => b.timestamp - a.timestamp).slice(0, 12);
  }, [user, products, submissions, sponsors, ownerComments]);

  if (!user) return null;

  const readSet = new Set(readIds);
  const unreadCount = notifications.filter((n) => !readSet.has(n.id)).length;

  const persistReadIds = (next: string[]) => {
    setReadIds(next);
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch { }
    }
  };

  const handleMarkAllRead = () => {
    const allIds = Array.from(new Set([...readIds, ...notifications.map((n) => n.id)]));
    persistReadIds(allIds);
  };

  const handleClickItem = (item: NotificationItem) => {
    if (!readSet.has(item.id)) {
      persistReadIds([...readIds, item.id]);
    }
    setOpen(false);
    onOpenProfileTab?.(item.targetTab);
  };

  const iconForKind = (kind: NotificationItem['kind']) => {
    switch (kind) {
      case 'approved':
        return <Rocket className="h-3.5 w-3.5 text-emerald-600" />;
      case 'milestone':
        return <TrendingUp className="h-3.5 w-3.5 text-blue-600" />;
      case 'rank':
        return <Trophy className="h-3.5 w-3.5 text-amber-500" />;
      case 'comment':
        return <MessageSquare className="h-3.5 w-3.5 text-indigo-600" />;
      case 'ending':
        return <Hourglass className="h-3.5 w-3.5 text-orange-600" />;
      case 'sponsor':
        return <Sparkles className="h-3.5 w-3.5 text-amber-600" />;
      case 'rejected':
        return <AlertCircle className="h-3.5 w-3.5 text-red-600" />;
      default:
        return <Clock className="h-3.5 w-3.5 text-neutral-500" />;
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        aria-expanded={open}
        aria-haspopup="dialog"
        className={
          buttonClassName ||
          'relative flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 bg-surface text-neutral-600 shadow-2xs transition-all hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-950 cursor-pointer'
        }
        title="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9.5px] font-black leading-none text-white ring-2 ring-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Notifications"
            data-notification-popover="true"
            style={popoverStyle}
            className="overflow-hidden rounded-2xl border border-neutral-200 bg-surface shadow-2xl animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between border-b border-neutral-100 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-neutral-950">Notifications</span>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-neutral-100 px-1.5 py-0.5 text-[10px] font-bold text-neutral-700">
                    {unreadCount} new
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-500 hover:text-neutral-950 cursor-pointer"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-neutral-100">
              {notifications.length === 0 ? (
                <div className="px-4 py-7 text-center">
                  <Bell className="mx-auto h-5 w-5 text-neutral-300 mb-1.5" />
                  <p className="text-xs font-bold text-neutral-700">You&apos;re all caught up</p>
                  <p className="mt-0.5 text-[11px] text-neutral-500">
                    Updates on your launches, upvotes, and sponsor spots will appear here.
                  </p>
                </div>
              ) : (
                notifications.map((item) => {
                  const isUnread = !readSet.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleClickItem(item)}
                      className={`flex w-full items-start gap-2.5 px-4 py-2.5 text-left transition-colors hover:bg-neutral-50 cursor-pointer ${
                        isUnread ? 'bg-blue-50/40' : 'bg-surface'
                      }`}
                    >
                      <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-surface">
                        {iconForKind(item.kind)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-bold text-neutral-900">{item.title}</span>
                          <span className="shrink-0 text-[10px] font-medium text-neutral-400">
                            {formatRelativeTime(item.timestamp)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-neutral-600 leading-snug">{item.body}</p>
                      </div>
                      {isUnread && <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />}
                    </button>
                  );
                })
              )}
            </div>

            <div className="border-t border-neutral-100 bg-neutral-50/70 px-4 py-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenProfileTab?.('profile');
                }}
                className="flex w-full items-center justify-center gap-1.5 text-[11px] font-bold text-neutral-600 hover:text-neutral-950 cursor-pointer"
              >
                <Settings2 className="h-3.5 w-3.5" />
                <span>Notification &amp; email preferences</span>
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
