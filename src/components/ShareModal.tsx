import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { X, Copy, Check, Sparkles, Code2, Linkedin } from 'lucide-react';
import { Product } from '../types';
import { playSound } from '../utils/sound';
import { getProductSlug } from '../utils/slug';
import { BADGE_OPTIONS, BadgeVariant } from './EmbedBadgeModal';

interface ShareModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  soundEnabled: boolean;
}

type PostPreset = 'launch' | 'rally' | 'winner';
type SnippetFormat = 'html' | 'markdown';

const PRODUCTION_ORIGIN = 'https://www.topsaas.space';

const LAUNCH_KIT_BADGES: {
  id: BadgeVariant;
  label: string;
  altSuffix: string;
  src: string;
  fullUrl: string;
}[] = BADGE_OPTIONS.map((opt) => ({
  id: opt.id,
  label:
    opt.id === 'type1-blue'
      ? 'Find us · Blue'
      : opt.id === 'type1-light'
        ? 'Find us · Dark'
        : opt.id === 'type2-blue'
          ? 'Featured · Blue'
          : 'Featured · Dark',
  altSuffix: opt.id.startsWith('type1') ? 'Find us on TopSAAS' : 'Featured on TopSAAS',
  src: opt.src,
  fullUrl: opt.fullUrl,
}));

export const ShareModal: React.FC<ShareModalProps> = ({
  product,
  isOpen,
  onClose,
  soundEnabled,
}) => {
  const [preset, setPreset] = useState<PostPreset>('launch');
  const [postText, setPostText] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [copiedBadge, setCopiedBadge] = useState<boolean>(false);
  const [badgeVariant, setBadgeVariant] = useState<BadgeVariant>('type1-blue');
  const [badgeFormat, setBadgeFormat] = useState<SnippetFormat>('html');

  const slug = product ? getProductSlug(product) : '';
  const rank = product?.rank || 1;
  const isTopThree = rank >= 1 && rank <= 3;

  const productShareUrl = `${PRODUCTION_ORIGIN}/products/${encodeURIComponent(slug)}`;

  const generatePostCopy = useCallback((p: Product, url: string, mode: PostPreset) => {
    const upvotes = p.upvotes ?? 0;
    const currentRank = p.rank || 1;
    const upvoteStr = `${upvotes} ${upvotes === 1 ? 'upvote' : 'upvotes'}`;

    if (mode === 'winner') {
      return `🏆 ${p.name} is ranked #${currentRank} on TopSAAS (@Joelpillar1)!\n\n${p.tagline}\n\nThank you to everyone who supported the launch with ${upvoteStr}. Check it out here 👇\n${url}`;
    }

    if (mode === 'rally') {
      return `We're climbing the weekly leaderboard on TopSAAS (@Joelpillar1), currently #${currentRank} with ${upvoteStr}!\n\nIf you find ${p.name} useful, an upvote takes 2 seconds and helps more builders discover us 👇\n${url}`;
    }

    return `🚀 We're live on TopSAAS (@Joelpillar1)!\n\nMeet ${p.name}: ${p.tagline}\n\nCurrently #${currentRank} on the weekly leaderboard with ${upvoteStr}.\n\nCheck out our launch page and drop an upvote 👇\n${url}`;
  }, []);

  useEffect(() => {
    if (!product) return;
    const defaultPreset: PostPreset = product.rank && product.rank <= 3 ? 'winner' : 'launch';
    setPreset(defaultPreset);
    setPostText(generatePostCopy(product, productShareUrl, defaultPreset));
  }, [product, productShareUrl, generatePostCopy]);

  const selectedBadge = useMemo(
    () => LAUNCH_KIT_BADGES.find((b) => b.id === badgeVariant) || LAUNCH_KIT_BADGES[0],
    [badgeVariant]
  );

  const badgeEmbedCode = useMemo(() => {
    if (!product) return '';
    const safeName = product.name.replace(/"/g, '&quot;');
    const alt = `${safeName} - ${selectedBadge.altSuffix}`;
    const href = `${productShareUrl}?ref=badge`;
    if (badgeFormat === 'markdown') {
      return `[![${alt}](${selectedBadge.fullUrl})](${href})`;
    }
    return `<a href="${href}" target="_blank" rel="noopener"><img src="${selectedBadge.fullUrl}" alt="${alt}" width="200" height="49" /></a>`;
  }, [product, selectedBadge, productShareUrl, badgeFormat]);

  if (!isOpen || !product) return null;

  const handleSelectPreset = (nextPreset: PostPreset) => {
    playSound('click', soundEnabled);
    setPreset(nextPreset);
    setPostText(generatePostCopy(product, productShareUrl, nextPreset));
  };

  const handleShareOnX = () => {
    playSound('click', soundEnabled);
    const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(postText)}`;
    window.open(tweetUrl, '_blank', 'noopener,noreferrer');
  };

  const handleShareOnLinkedIn = () => {
    playSound('click', soundEnabled);
    const linkedInUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(productShareUrl)}`;
    window.open(linkedInUrl, '_blank', 'noopener,noreferrer');
  };

  const handleCopyLaunchLink = async () => {
    try {
      await navigator.clipboard.writeText(productShareUrl);
    } catch {
      // ignore clipboard errors
    }
    setCopiedLink(true);
    playSound('click', soundEnabled);
    setTimeout(() => setCopiedLink(false), 2200);
  };

  const handleCopyBadgeCode = async () => {
    try {
      await navigator.clipboard.writeText(badgeEmbedCode);
    } catch {
      // ignore clipboard errors
    }
    setCopiedBadge(true);
    playSound('click', soundEnabled);
    setTimeout(() => setCopiedBadge(false), 2200);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm overflow-y-auto font-sans"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-[520px] max-h-[92vh] overflow-y-auto rounded-2xl border border-neutral-200 bg-surface shadow-2xl p-5 sm:p-6 text-neutral-900 animate-in fade-in zoom-in-95 duration-150 my-auto">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-xl p-2 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 transition-colors cursor-pointer border border-transparent hover:border-neutral-200"
          aria-label="Close launch kit modal"
        >
          <X className="h-4 w-4" />
        </button>

        {/* TopSAAS Brand Eyebrow */}
        <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase text-blue-gradient mb-1 select-none">
          <Sparkles className="h-3 w-3" />
          <span>Founder Launch Kit</span>
        </div>

        {/* Heading */}
        <h3 className="text-xl sm:text-2xl font-black text-neutral-950 tracking-tight pr-8">
          Share {product.name}
        </h3>

        {/* Subtitle */}
        <p className="text-xs sm:text-[13px] text-neutral-500 mt-1 mb-4 leading-normal">
          Rally upvotes on X and LinkedIn, or embed your official TopSAAS badge to bring visitors back to your launch page. Tagging @Joelpillar1 notifies us for reposts.
        </p>

        {/* Preset Switcher + Label */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <label htmlFor="announcement-post-input" className="text-xs font-bold text-neutral-800">
            Announcement copy
          </label>
          <div className="inline-flex items-center gap-1 rounded-lg bg-neutral-100 p-0.5">
            {isTopThree && (
              <button
                type="button"
                onClick={() => handleSelectPreset('winner')}
                className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  preset === 'winner'
                    ? 'bg-surface text-neutral-950 shadow-2xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Top {rank} Win
              </button>
            )}
            <button
              type="button"
              onClick={() => handleSelectPreset('launch')}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                preset === 'launch'
                  ? 'bg-surface text-neutral-950 shadow-2xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Launch Post
            </button>
            <button
              type="button"
              onClick={() => handleSelectPreset('rally')}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                preset === 'rally'
                  ? 'bg-surface text-neutral-950 shadow-2xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Rally Upvotes
            </button>
          </div>
        </div>

        {/* Editable Announcement Text Box */}
        <div className="rounded-xl border border-neutral-200 bg-neutral-50/80 p-3.5 focus-within:border-blue-500 focus-within:bg-surface focus-within:ring-2 focus-within:ring-blue-100 transition-all">
          <textarea
            id="announcement-post-input"
            value={postText}
            onChange={(e) => setPostText(e.target.value)}
            rows={5}
            className="w-full resize-none bg-transparent text-xs sm:text-[13px] leading-relaxed text-neutral-900 focus:outline-hidden font-normal"
            placeholder="Write your announcement post..."
          />
        </div>

        {/* Social Share Actions: X, LinkedIn, Copy Link */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-3.5">
          <button
            type="button"
            onClick={handleShareOnX}
            className="btn-primary w-full py-2.5 px-3.5 rounded-xl text-xs sm:text-[13px] font-bold shadow-xs cursor-pointer min-h-[42px]"
          >
            <span className="font-mono text-sm font-black">𝕏</span>
            <span>Share on X</span>
          </button>

          <button
            type="button"
            onClick={handleShareOnLinkedIn}
            className="btn-secondary w-full py-2.5 px-3.5 rounded-xl border border-neutral-200 bg-surface text-neutral-800 hover:bg-neutral-50 hover:border-neutral-300 text-xs sm:text-[13px] font-bold shadow-2xs cursor-pointer transition-colors min-h-[42px]"
          >
            <Linkedin className="h-3.5 w-3.5 text-blue-600" />
            <span>LinkedIn</span>
          </button>

          <button
            type="button"
            onClick={handleCopyLaunchLink}
            className="btn-secondary w-full py-2.5 px-3.5 rounded-xl border border-neutral-200 bg-surface text-neutral-800 hover:bg-neutral-50 hover:border-neutral-300 text-xs sm:text-[13px] font-bold shadow-2xs cursor-pointer transition-colors min-h-[42px]"
          >
            {copiedLink ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600 stroke-[2.5]" />
                <span className="text-emerald-700">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-neutral-500" />
                <span>Copy Link</span>
              </>
            )}
          </button>
        </div>

        {/* Official Embed Badge Picker */}
        <div className="mt-5 pt-4 border-t border-neutral-200">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-1.5">
              <Code2 className="h-3.5 w-3.5 text-neutral-500" />
              <span className="text-xs font-bold text-neutral-900">Official embed badge</span>
            </div>

            <div className="inline-flex items-center rounded-lg bg-neutral-100 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => {
                  playSound('click', soundEnabled);
                  setBadgeFormat('html');
                }}
                className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${
                  badgeFormat === 'html'
                    ? 'bg-surface text-neutral-950 shadow-2xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                HTML
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound('click', soundEnabled);
                  setBadgeFormat('markdown');
                }}
                className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${
                  badgeFormat === 'markdown'
                    ? 'bg-surface text-neutral-950 shadow-2xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Markdown
              </button>
            </div>
          </div>

          {/* 4 Official TopSAAS PNG Badges */}
          <div className="grid grid-cols-2 gap-2">
            {LAUNCH_KIT_BADGES.map((badge) => {
              const isSelected = badgeVariant === badge.id;
              return (
                <button
                  key={badge.id}
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    setBadgeVariant(badge.id);
                    setCopiedBadge(false);
                  }}
                  className={`relative flex flex-col items-center justify-center gap-1.5 rounded-xl border p-2.5 sm:p-3 transition-all cursor-pointer ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/40 ring-1 ring-blue-600/20'
                      : 'border-neutral-200 bg-neutral-100/60 hover:border-neutral-300 hover:bg-neutral-100'
                  }`}
                >
                  {isSelected && (
                    <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-blue-600 text-white">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  )}
                  <img
                    src={badge.src}
                    alt={badge.label}
                    width={160}
                    height={39}
                    className="h-8 sm:h-9 w-auto max-w-full object-contain select-none"
                    draggable={false}
                  />
                  <span className="text-[10px] font-semibold text-neutral-600">
                    {badge.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Compact Snippet + Copy */}
          <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50/90 px-3 py-2">
            <code className="text-[11px] font-mono text-neutral-600 truncate select-all">
              {badgeEmbedCode}
            </code>
            <button
              type="button"
              onClick={handleCopyBadgeCode}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-neutral-200 bg-surface px-3 py-1.5 text-[11px] font-bold text-neutral-800 hover:bg-neutral-100 transition-colors cursor-pointer shrink-0"
            >
              {copiedBadge ? (
                <>
                  <Check className="h-3 w-3 text-emerald-600 stroke-[2.5]" />
                  <span className="text-emerald-700">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3 text-neutral-500" />
                  <span>{badgeFormat === 'html' ? 'Copy HTML' : 'Copy MD'}</span>
                </>
              )}
            </button>
          </div>
          <p className="mt-2 text-[11px] text-neutral-500">
            Paste in your footer, hero, or README to link visitors to your TopSAAS listing and qualify for fast-track launches.
          </p>
        </div>
      </div>
    </div>
  );
};
