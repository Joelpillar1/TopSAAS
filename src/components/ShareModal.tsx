import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { X, Copy, Check, Sparkles, Code2, Linkedin } from 'lucide-react';
import { Product } from '../types';
import { playSound } from '../utils/sound';
import { getProductSlug } from '../utils/slug';
import { BadgeStyle, BadgeTheme, generateBadgeDataUrl } from '../utils/badgeSvg';

interface ShareModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  soundEnabled: boolean;
}

type PostPreset = 'launch' | 'rally' | 'winner';

const PRODUCTION_ORIGIN = 'https://www.topsaas.space';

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
  const [badgeTheme, setBadgeTheme] = useState<BadgeTheme>('light');
  const [badgeStyle, setBadgeStyle] = useState<BadgeStyle>('featured');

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
    setBadgeStyle(product.rank && product.rank <= 3 ? 'winner' : 'featured');
  }, [product, productShareUrl, generatePostCopy]);

  const badgePreviewUrl = useMemo(() => {
    if (!product) return '';
    return generateBadgeDataUrl(product, { style: badgeStyle, theme: badgeTheme });
  }, [product, badgeStyle, badgeTheme]);

  const badgeEmbedHtml = useMemo(() => {
    if (!product) return '';
    const rankQuery = badgeStyle === 'winner' || badgeStyle === 'rank' ? `&rank=${rank}` : '';
    const badgeImgUrl = `${PRODUCTION_ORIGIN}/api/badge/${encodeURIComponent(slug)}?style=${badgeStyle}&theme=${badgeTheme}${rankQuery}`;
    const width = badgeStyle === 'winner' ? 268 : 250;
    const alt =
      badgeStyle === 'winner'
        ? `${product.name} - #${rank} Product of the Week on TopSAAS`
        : `${product.name} - Featured on TopSAAS`;
    return `<a href="${productShareUrl}?ref=badge" target="_blank" rel="noopener"><img src="${badgeImgUrl}" alt="${alt}" width="${width}" height="54" /></a>`;
  }, [product, slug, rank, badgeStyle, badgeTheme, productShareUrl]);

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

  const handleCopyBadgeHtml = async () => {
    try {
      await navigator.clipboard.writeText(badgeEmbedHtml);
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
          Rally upvotes on X and LinkedIn, or embed your live TopSAAS badge to bring visitors back to your launch page. Tagging @Joelpillar1 notifies us for reposts.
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

        {/* Live Embed Badge Strip */}
        <div className="mt-5 pt-4 border-t border-neutral-200">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-1.5">
              <Code2 className="h-3.5 w-3.5 text-neutral-500" />
              <span className="text-xs font-bold text-neutral-900">Live embed badge</span>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="inline-flex items-center rounded-lg bg-neutral-100 p-0.5 text-[11px] font-semibold">
                {isTopThree && (
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click', soundEnabled);
                      setBadgeStyle('winner');
                    }}
                    className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${
                      badgeStyle === 'winner'
                        ? 'bg-surface text-neutral-950 shadow-2xs'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    Winner
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    setBadgeStyle('featured');
                  }}
                  className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${
                    badgeStyle === 'featured'
                      ? 'bg-surface text-neutral-950 shadow-2xs'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  Featured
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    setBadgeStyle('rank');
                  }}
                  className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${
                    badgeStyle === 'rank'
                      ? 'bg-surface text-neutral-950 shadow-2xs'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  Rank #{rank}
                </button>
              </div>

              <div className="inline-flex items-center rounded-lg bg-neutral-100 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    setBadgeTheme('light');
                  }}
                  className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${
                    badgeTheme === 'light'
                      ? 'bg-surface text-neutral-950 shadow-2xs'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click', soundEnabled);
                    setBadgeTheme('dark');
                  }}
                  className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${
                    badgeTheme === 'dark'
                      ? 'bg-surface text-neutral-950 shadow-2xs'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  Dark
                </button>
              </div>
            </div>
          </div>

          <div
            className={`flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-neutral-200 p-3.5 transition-colors ${
              badgeTheme === 'dark' ? 'bg-neutral-950' : 'bg-neutral-50'
            }`}
          >
            <img
              src={badgePreviewUrl}
              alt={`TopSAAS badge for ${product.name}`}
              width={badgeStyle === 'winner' ? 238 : 222}
              height={48}
              className="h-12 w-auto select-none"
            />
            <button
              type="button"
              onClick={handleCopyBadgeHtml}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer shrink-0 border ${
                badgeTheme === 'dark'
                  ? 'border-white/15 bg-white/10 text-white hover:bg-white/15'
                  : 'border-neutral-200 bg-surface text-neutral-800 hover:bg-neutral-100'
              }`}
            >
              {copiedBadge ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500 stroke-[2.5]" />
                  <span>HTML Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 opacity-70" />
                  <span>Copy HTML</span>
                </>
              )}
            </button>
          </div>
          <p className="mt-2 text-[11px] text-neutral-500">
            Paste in your footer or hero to drive traffic back to your listing and qualify for fast-track launches.
          </p>
        </div>
      </div>
    </div>
  );
};
