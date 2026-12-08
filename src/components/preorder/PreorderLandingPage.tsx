'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  Gamepad2,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import {
  CATALOG_RECONCILIATION,
  PRETTYPIGGIE_PRODUCTS,
} from '@/data/boutiqueData';
import {
  PREORDER_ADDON_PRODUCTS,
  PREORDER_BUNDLES,
  PREORDER_FAQS,
  PreorderBundleTierId,
  VIBE_SHADE_PRESETS,
  VibePresetId,
  buildDefaultShadeSelections,
} from '@/data/preorderBundles';
import {
  DEFAULT_MOBILE_CAPABILITY,
  detectDeviceCapability,
} from '@/lib/deviceCapability';
import {
  isProductPurchasable,
  sanitizePersistedCart,
} from '@/lib/purchaseGuard';
import {
  PENDING_SHOPIFY_CART_STORAGE_KEY,
  checkPendingCheckoutCompleted,
} from '@/lib/shopify';
import {
  SavedGamePromo,
  captureFacebookAttributionFromUrl,
  clearSavedGamePromo,
  loadActiveGamePromo,
  parseGamePromoFromUrlSearch,
  saveGamePromoLocally,
  validatePromoCodeWithServer,
} from '@/lib/gamePromoClient';
import {
  BoutiqueProduct,
  CartItem,
  DeviceCapabilityProfile,
  LegalPolicyTab,
  ProductShade,
} from '@/types/boutique';
import {
  MakeoverPersonalityId,
  getMakeoverPersonality,
} from '@/lib/makeoverStyles';
import {
  CharacterParameters,
  decodePiggieShareToken,
} from '@/pretty-piggie/character/CharacterParameters';
import {
  PiggieStyleExtras,
  decodeStyleExtrasToken,
} from '@/pretty-piggie/character/StyleExtras';
import { trackPiggieEvent } from '@/pretty-piggie/analytics/PiggieEvents';
import { LegalComplianceModal } from '@/components/ui/LegalComplianceModal';
import { ShoppingBagDrawer } from '@/components/ui/ShoppingBagDrawer';
import {
  FallingMakeupArtCanvas,
  FallingMakeupCanvasHandle,
} from './FallingMakeupArtCanvas';
import { PreorderBundleStudio } from './PreorderBundleStudio';
import { PreorderHeroStage } from './PreorderHeroStage';
import {
  PreorderVipModal,
  SavedVipReservation,
} from './PreorderVipModal';
import { SensorySwatchShowcase } from './SensorySwatchShowcase';
import { UnifiedPreorderMakeoverSection } from './UnifiedPreorderMakeoverSection';
import { VipDropEmailStrip } from './VipDropEmailStrip';

const CART_STORAGE_KEY = 'prettypiggie_boutique_cart_v1';
const VIP_STORAGE_KEY = 'prettypiggie_preorder_vip_v1';

export function PreorderLandingPage() {
  const scrollRootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<FallingMakeupCanvasHandle | null>(null);
  const lastScrollTopRef = useRef<number>(0);
  const isCartHydratedRef = useRef<boolean>(false);

  const [capability, setCapability] = useState<DeviceCapabilityProfile>(
    DEFAULT_MOBILE_CAPABILITY
  );
  const [isMotionPaused, setIsMotionPaused] = useState<boolean>(false);
  const [selectedTierId, setSelectedTierId] = useState<PreorderBundleTierId>(
    'signature-glam-vault'
  );
  const [activePresetId, setActivePresetId] = useState<VibePresetId | null>(
    'soft-rose-glow'
  );
  const [shadeSelections, setShadeSelections] = useState<Record<string, string>>(
    () => buildDefaultShadeSelections('soft-rose-glow')
  );
  const [selectedAddonHandles, setSelectedAddonHandles] = useState<string[]>(
    []
  );
  const [highlightedProductHandle, setHighlightedProductHandle] = useState<
    string | null
  >(null);

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [activeBagBundleTierId, setActiveBagBundleTierId] = useState<
    PreorderBundleTierId | null
  >(null);
  const [isBagOpen, setIsBagOpen] = useState<boolean>(false);
  const [isVipModalOpen, setIsVipModalOpen] = useState<boolean>(false);
  const [savedVip, setSavedVip] = useState<SavedVipReservation | null>(null);
  const [isLegalOpen, setIsLegalOpen] = useState<boolean>(false);
  const [activeLegalTab, setActiveLegalTab] =
    useState<LegalPolicyTab>('shipping');

  const [openFaqId, setOpenFaqId] = useState<string | null>(
    PREORDER_FAQS[0].id
  );
  const [showStickyMobileBar, setShowStickyMobileBar] =
    useState<boolean>(false);
  const [showVipRecoveryPill, setShowVipRecoveryPill] =
    useState<boolean>(false);
  const [vipRecoveryDismissed, setVipRecoveryDismissed] =
    useState<boolean>(false);
  const [matchToast, setMatchToast] = useState<string | null>(null);
  const [challengeBanner, setChallengeBanner] = useState<{
    headline: string;
    personalityName?: string;
  } | null>(null);
  const [incomingChallengePersonality, setIncomingChallengePersonality] =
    useState<MakeoverPersonalityId | null>(null);
  const [incomingSharedAvatarParams, setIncomingSharedAvatarParams] =
    useState<CharacterParameters | null>(null);
  const [incomingSharedAvatarExtras, setIncomingSharedAvatarExtras] =
    useState<PiggieStyleExtras | null>(null);
  const [activeGamePromo, setActiveGamePromo] =
    useState<SavedGamePromo | null>(null);
  const [gamePromoBannerDismissed, setGamePromoBannerDismissed] =
    useState<boolean>(false);

  const activeTier =
    PREORDER_BUNDLES.find((b) => b.id === selectedTierId) ??
    PREORDER_BUNDLES[1];

  // 1. Detect device capabilities & responsive breakpoints
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const profile = detectDeviceCapability();
      setCapability(profile);
    });
    const onResize = () => {
      setCapability(detectDeviceCapability());
    };
    window.addEventListener('resize', onResize);
    return () => {
      cancelled = true;
      window.removeEventListener('resize', onResize);
    };
  }, []);

  // 1b. Parse incoming viral Challenge Links (/?challenge=... or /?c=...) & Vault returns (/?vault=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const sp = new URLSearchParams(window.location.search);
      const rawChallenge = sp.get('challenge');
      const rawToken = sp.get('c');
      const rawExtras = sp.get('x');
      const rawRef = sp.get('ref');
      const rawVault = sp.get('vault');
      const rawVibe = sp.get('vibe');

      captureFacebookAttributionFromUrl(window.location.search);

      // Hydrate incoming Pretty Piggies Game promo code (?promo=PPGAME5-XXXXXX&pt=...) or saved local promo
      const urlPromo = parseGamePromoFromUrlSearch(window.location.search);
      if (urlPromo) {
        void validatePromoCodeWithServer(
          urlPromo.code,
          urlPromo.promoToken
        ).then((res) => {
          if (cancelled || !res.valid) return;
          saveGamePromoLocally(res.promo);
          setActiveGamePromo(res.promo);
          setGamePromoBannerDismissed(false);
        });
      } else {
        const stored = loadActiveGamePromo();
        if (stored) {
          setActiveGamePromo(stored);
        }
      }

      const profile = detectDeviceCapability();
      const validRef =
        rawRef && /^ref_[a-z0-9]{4,12}$/.test(rawRef) ? rawRef : undefined;

      if (rawChallenge) {
        const matched = getMakeoverPersonality(rawChallenge);
        if (matched) {
          setIncomingChallengePersonality(matched.id);
          setChallengeBanner({
            headline: `You've Been Challenged to Try ${matched.name}!`,
            personalityName: matched.name,
          });
          trackPiggieEvent(
            'referral_link_opened',
            { deviceTier: profile.tier, isMobile: profile.isMobile },
            {
              source: 'shared-link',
              ...(validRef ? { refCode: validRef } : {}),
            }
          );
          setTimeout(() => {
            document
              .getElementById('makeover-studio')
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 220);
        }
      } else if (rawToken) {
        const decoded = decodePiggieShareToken(rawToken);
        if (decoded.valid && decoded.params) {
          setIncomingSharedAvatarParams(decoded.params);
          const decodedExtras = decodeStyleExtrasToken(
            rawExtras,
            decoded.params.collectionId
          );
          if (decodedExtras) {
            setIncomingSharedAvatarExtras(decodedExtras);
          }
          setChallengeBanner({
            headline: "You've Been Challenged! See Your Friend's Pretty Piggie",
          });
          trackPiggieEvent(
            'referral_link_opened',
            { deviceTier: profile.tier, isMobile: profile.isMobile },
            {
              source: 'shared-link',
              collectionId: decoded.params.collectionId,
              ...(validRef ? { refCode: validRef } : {}),
            }
          );
          setTimeout(() => {
            document
              .getElementById('makeover-studio')
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 220);
        }
      }

      if (
        rawVault === 'glow-trio' ||
        rawVault === 'signature-glam-vault' ||
        rawVault === 'vip-atelier-box'
      ) {
        setSelectedTierId(rawVault);
      }
      if (
        rawVibe === 'soft-rose-glow' ||
        rawVibe === 'warm-honey-bronze' ||
        rawVibe === 'editorial-24k-glam'
      ) {
        setActivePresetId(rawVibe);
        setShadeSelections((prev) => ({
          ...prev,
          ...buildDefaultShadeSelections(rawVibe),
        }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // 2. Hydrate shared boutique cart + saved VIP reservation pass
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const rawCart = window.localStorage.getItem(CART_STORAGE_KEY);
        if (rawCart) {
          const parsed = JSON.parse(rawCart) as unknown;
          const { items: sanitized, evictedCount } =
            sanitizePersistedCart(parsed);
          setCartItems(sanitized);
          if (evictedCount > 0) {
            window.localStorage.setItem(
              CART_STORAGE_KEY,
              JSON.stringify(sanitized)
            );
          }
        }
        const rawVip = window.localStorage.getItem(VIP_STORAGE_KEY);
        if (rawVip) {
          const parsedVip = JSON.parse(rawVip) as SavedVipReservation;
          if (parsedVip?.reservationCode && parsedVip?.email) {
            setSavedVip(parsedVip);
          }
        }
      } catch {
        // Ignore storage restrictions
      } finally {
        isCartHydratedRef.current = true;
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isCartHydratedRef.current) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage errors
    }
  }, [cartItems]);

  // 3. Auto-clear bag when shopper returns from a completed live Shopify checkout
  useEffect(() => {
    let active = true;
    const verifyPending = async () => {
      try {
        const pendingCartId = window.sessionStorage.getItem(
          PENDING_SHOPIFY_CART_STORAGE_KEY
        );
        if (!pendingCartId) return;
        const completed = await checkPendingCheckoutCompleted(pendingCartId);
        if (completed && active) {
          setCartItems([]);
          setActiveBagBundleTierId(null);
          setActiveGamePromo(null);
          clearSavedGamePromo();
          window.localStorage.setItem(CART_STORAGE_KEY, '[]');
          window.sessionStorage.removeItem(PENDING_SHOPIFY_CART_STORAGE_KEY);
        }
      } catch {
        // Ignore
      }
    };
    verifyPending();
    window.addEventListener('pageshow', verifyPending);
    return () => {
      active = false;
      window.removeEventListener('pageshow', verifyPending);
    };
  }, []);

  // 4. GSAP Hero Entrance & ScrollTrigger Choreography scoped to scroll container
  useEffect(() => {
    const scroller = scrollRootRef.current;
    if (!scroller || capability.prefersReducedMotion) return;

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      // Keep above-the-fold Hero at full opacity for instant LCP; animate graceful lift only
      gsap.from('.hero-stagger', {
        y: 14,
        duration: 0.62,
        stagger: 0.06,
        ease: 'power3.out',
        clearProps: 'transform',
      });

      const sections = gsap.utils.toArray<HTMLElement>('.reveal-section');
      sections.forEach((section) => {
        gsap.from(section, {
          y: 22,
          opacity: 0,
          duration: 0.68,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: section,
            scroller,
            start: 'top 88%',
            once: true,
          },
        });
      });
    }, scroller);

    return () => {
      ctx.revert();
    };
  }, [capability.prefersReducedMotion]);

  // 5. Scroll listener for canvas wind impulse + sticky mobile preorder bar + floating VIP pill
  useEffect(() => {
    const scroller = scrollRootRef.current;
    if (!scroller) return;

    const handleScroll = () => {
      const top = scroller.scrollTop;
      const delta = top - lastScrollTopRef.current;
      lastScrollTopRef.current = top;

      canvasRef.current?.pushScrollImpulse(delta);
      const distanceFromBottom =
        scroller.scrollHeight - (top + scroller.clientHeight);
      setShowStickyMobileBar(top > 420);
      setShowVipRecoveryPill(top > 1850 && distanceFromBottom > 260);
    };

    scroller.addEventListener('scroll', handleScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', handleScroll);
  }, []);

  // 6. Keyboard Escape support
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isLegalOpen) setIsLegalOpen(false);
        else if (isVipModalOpen) setIsVipModalOpen(false);
        else if (isBagOpen) setIsBagOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isLegalOpen, isVipModalOpen, isBagOpen]);

  const triggerGlamBurst = useCallback(
    (clientX: number, clientY: number, hex?: string) => {
      canvasRef.current?.triggerGlamBurst(clientX, clientY, hex);
    },
    []
  );

  const scrollToSection = useCallback((sectionId: string) => {
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleApplyVibePreset = useCallback((presetId: VibePresetId) => {
    const preset = VIBE_SHADE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(presetId);
    setShadeSelections((prev) => ({
      ...prev,
      ...buildDefaultShadeSelections(presetId),
    }));
  }, []);

  const handleSelectProductShade = useCallback(
    (productHandle: string, shade: ProductShade) => {
      setActivePresetId(null);
      setShadeSelections((prev) => ({
        ...prev,
        [productHandle]: shade.id,
      }));
    },
    []
  );

  const handleToggleAddon = useCallback((productHandle: string) => {
    setSelectedAddonHandles((prev) =>
      prev.includes(productHandle)
        ? prev.filter((h) => h !== productHandle)
        : [...prev, productHandle]
    );
  }, []);

  const handleJumpToBundleWithProduct = useCallback((productHandle: string) => {
    // Select the lowest tier containing this product so the shopper immediately sees it customizable
    const matchingTier =
      PREORDER_BUNDLES.find((b) => b.productHandles.includes(productHandle)) ??
      PREORDER_BUNDLES[2];
    setSelectedTierId(matchingTier.id);
    setHighlightedProductHandle(productHandle);
    setTimeout(() => {
      const el = document.getElementById('shade-customizer');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    setTimeout(() => {
      setHighlightedProductHandle((curr) =>
        curr === productHandle ? null : curr
      );
    }, 3200);
  }, []);

  const handleAddSingleProductToBag = useCallback(
    (product: BoutiqueProduct, shade: ProductShade, quantity = 1) => {
      const authoritative = PRETTYPIGGIE_PRODUCTS.find(
        (p) => p.id === product.id
      );
      if (!authoritative || !isProductPurchasable(authoritative, shade)) return;
      const key = `${authoritative.id}::${shade.id}`;
      setCartItems((prev) => {
        const existing = prev.find((i) => i.key === key);
        if (existing) {
          return prev.map((i) =>
            i.key === key
              ? { ...i, quantity: Math.min(99, i.quantity + quantity) }
              : i
          );
        }
        return [
          ...prev,
          {
            key,
            productId: authoritative.id,
            productHandle: authoritative.handle,
            sku: shade.sku || authoritative.sku,
            title: authoritative.title,
            category: authoritative.category,
            modelType: authoritative.modelType,
            shadeId: shade.id,
            shadeName: shade.name,
            shadeHex: shade.hex,
            finish: shade.finish,
            price: authoritative.price,
            primaryImage: authoritative.primaryImage,
            quantity: Math.max(1, Math.min(99, quantity)),
            shopifyVariantId: shade.shopifyVariantId,
          },
        ];
      });
    },
    []
  );

  // Load customized Preorder Bundle + Add-Ons cleanly into the Bag Drawer (preserving existing unrelated bag items!)
  const handlePreorderBundleNow = useCallback(
    (
      overrideTierId?: PreorderBundleTierId,
      overrideShadeSelections?: Record<string, string>
    ) => {
      const targetTier =
        (overrideTierId
          ? PREORDER_BUNDLES.find((b) => b.id === overrideTierId)
          : null) ?? activeTier;
      const effectiveShades = overrideShadeSelections ?? shadeSelections;
      const allBundleHandles = new Set(
        PREORDER_BUNDLES.flatMap((b) => b.productHandles)
      );

      const bundleItems: CartItem[] = [];
      for (const product of targetTier.products) {
        const chosenShadeId = effectiveShades[product.handle];
        const shade =
          product.shades.find((s) => s.id === chosenShadeId) ??
          product.shades[0];
        if (!shade || !isProductPurchasable(product, shade)) continue;
        bundleItems.push({
          key: `${product.id}::${shade.id}`,
          productId: product.id,
          productHandle: product.handle,
          sku: shade.sku || product.sku,
          title: product.title,
          category: product.category,
          modelType: product.modelType,
          shadeId: shade.id,
          shadeName: shade.name,
          shadeHex: shade.hex,
          finish: shade.finish,
          price: product.price,
          primaryImage: product.primaryImage,
          quantity: 1,
          shopifyVariantId: shade.shopifyVariantId,
        });
      }

      for (const addonHandle of selectedAddonHandles) {
        const addon = PREORDER_ADDON_PRODUCTS.find(
          (p) => p.handle === addonHandle
        );
        const shade = addon?.shades[0];
        if (!addon || !shade || !isProductPurchasable(addon, shade)) continue;
        if (bundleItems.some((c) => c.productHandle === addon.handle)) continue;
        bundleItems.push({
          key: `${addon.id}::${shade.id}`,
          productId: addon.id,
          productHandle: addon.handle,
          sku: shade.sku || addon.sku,
          title: addon.title,
          category: addon.category,
          modelType: addon.modelType,
          shadeId: shade.id,
          shadeName: shade.name,
          shadeHex: shade.hex,
          finish: shade.finish,
          price: addon.price,
          primaryImage: addon.primaryImage,
          quantity: 1,
          shopifyVariantId: shade.shopifyVariantId,
        });
      }

      // Preserve any previously added solo boosters not overwritten by the bundle
      setCartItems((prev) => {
        const preservedExtras = prev.filter(
          (item) =>
            !allBundleHandles.has(item.productHandle) &&
            !bundleItems.some((n) => n.productHandle === item.productHandle)
        );
        return [...bundleItems, ...preservedExtras];
      });
      setSelectedTierId(targetTier.id);
      setActiveBagBundleTierId(targetTier.id);
      setIsBagOpen(true);
    },
    [activeTier, shadeSelections, selectedAddonHandles]
  );

  // 1-Click Bag Drawer Tier Upgrade (Glow Trio 10% -> Signature 15% -> VIP 20%)
  const handleUpgradeBagBundleTier = useCallback(
    (targetTierId: PreorderBundleTierId) => {
      const targetTier = PREORDER_BUNDLES.find((b) => b.id === targetTierId);
      if (!targetTier) return;
      setCartItems((prev) => {
        const next = [...prev];
        for (const product of targetTier.products) {
          if (next.some((c) => c.productHandle === product.handle)) continue;
          const chosenShadeId = shadeSelections[product.handle];
          const shade =
            product.shades.find((s) => s.id === chosenShadeId) ??
            product.shades[0];
          if (!shade || !isProductPurchasable(product, shade)) continue;
          next.push({
            key: `${product.id}::${shade.id}`,
            productId: product.id,
            productHandle: product.handle,
            sku: shade.sku || product.sku,
            title: product.title,
            category: product.category,
            modelType: product.modelType,
            shadeId: shade.id,
            shadeName: shade.name,
            shadeHex: shade.hex,
            finish: shade.finish,
            price: product.price,
            primaryImage: product.primaryImage,
            quantity: 1,
            shopifyVariantId: shade.shopifyVariantId,
          });
        }
        return next;
      });
      setSelectedTierId(targetTier.id);
      setActiveBagBundleTierId(targetTier.id);
    },
    [shadeSelections]
  );

  const handleUpdateQuantity = useCallback((key: string, quantity: number) => {
    if (quantity <= 0) {
      setCartItems((prev) => prev.filter((item) => item.key !== key));
      return;
    }
    setCartItems((prev) =>
      prev.flatMap((item) => {
        if (item.key !== key) return [item];
        const authoritative = PRETTYPIGGIE_PRODUCTS.find(
          (p) => p.id === item.productId
        );
        if (!isProductPurchasable(authoritative)) return [];
        return [{ ...item, quantity: Math.min(99, quantity) }];
      })
    );
  }, []);

  const handleRemoveItem = useCallback((key: string) => {
    setCartItems((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const handleClearCart = useCallback(() => {
    setCartItems([]);
    setActiveBagBundleTierId(null);
  }, []);

  const handleSavedVipReservation = useCallback(
    (reservation: SavedVipReservation) => {
      setSavedVip(reservation);
      try {
        window.localStorage.setItem(
          VIP_STORAGE_KEY,
          JSON.stringify(reservation)
        );
      } catch {
        // Ignore storage restrictions
      }
    },
    []
  );

  const handleMatchAvatarToVault = useCallback(
    (
      tierId: PreorderBundleTierId,
      presetId: VibePresetId,
      collectionName: string,
      customShadeMap?: Record<string, string>,
      openBagImmediately = false
    ) => {
      const mergedShades = customShadeMap
        ? { ...buildDefaultShadeSelections(presetId), ...customShadeMap }
        : buildDefaultShadeSelections(presetId);
      setSelectedTierId(tierId);
      setActivePresetId(customShadeMap ? null : presetId);
      setShadeSelections((prev) => ({
        ...prev,
        ...mergedShades,
      }));
      const msg = openBagImmediately
        ? `${collectionName} shades added to your Preorder Bag!`
        : `${collectionName} matched to your Preorder Vault shades!`;
      setMatchToast(msg);
      setTimeout(() => {
        setMatchToast((curr) => (curr === msg ? null : curr));
      }, 3600);
      if (openBagImmediately) {
        handlePreorderBundleNow(tierId, mergedShades);
      } else {
        setTimeout(() => {
          const el = document.getElementById('shade-customizer');
          el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      }
    },
    [handlePreorderBundleNow]
  );

  const handleOpenLegal = useCallback((tab: LegalPolicyTab) => {
    setActiveLegalTab(tab);
    setIsLegalOpen(true);
  }, []);

  const handleApplyGamePromo = useCallback((promo: SavedGamePromo) => {
    saveGamePromoLocally(promo);
    setActiveGamePromo(promo);
    setGamePromoBannerDismissed(false);
  }, []);

  const handleRemoveGamePromo = useCallback(() => {
    clearSavedGamePromo();
    setActiveGamePromo(null);
  }, []);

  const totalBagCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const selectedAddonsTotal = PREORDER_ADDON_PRODUCTS.filter((p) =>
    selectedAddonHandles.includes(p.handle)
  ).reduce((sum, p) => sum + p.price, 0);
  const activeVaultTotal = Number(
    (activeTier.preorderPrice + selectedAddonsTotal).toFixed(2)
  );

  return (
    <div
      id="preorder-scroll-root"
      ref={scrollRootRef}
      className="atelier-porcelain-bg piggie-scrollbar relative h-[100dvh] w-full overflow-y-auto overflow-x-hidden text-piggie-950"
    >
      {/* Interactive 60fps 2D Falling Makeup Art & Sparkle Physics Layer */}
      <FallingMakeupArtCanvas
        ref={canvasRef}
        isPaused={isMotionPaused}
        prefersReducedMotion={capability.prefersReducedMotion}
        performanceTier={capability.tier}
      />

      {/* Incoming Pretty Piggies Game Promo Reward Banner (?promo= or localStorage) */}
      {activeGamePromo && !gamePromoBannerDismissed && (
        <div
          role="region"
          aria-label="Pretty Piggies game reward banner"
          className="relative z-30 border-b border-rosegold/70 bg-gradient-to-r from-[#260B15] via-[#6B1D3B] to-[#3B1020] px-3 py-2 text-white shadow-md sm:px-6"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <Tag className="h-4 w-4 shrink-0 text-rosegold-champagne" />
              <p className="truncate text-xs font-bold sm:text-sm">
                Pretty Piggies Game Reward Active:{' '}
                <strong className="text-rosegold-champagne">
                  {activeGamePromo.discountPercent}% OFF
                </strong>{' '}
                with code{' '}
                <code className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-white">
                  {activeGamePromo.code}
                </code>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsBagOpen(true)}
                className="min-h-[34px] rounded-full bg-gradient-to-r from-piggie-400 to-rosegold-champagne px-3 text-[11px] font-extrabold text-piggie-950 shadow-sm transition hover:brightness-105 active:scale-95"
              >
                Use in Bag →
              </button>
              <button
                type="button"
                aria-label="Dismiss game reward banner"
                onClick={() => setGamePromoBannerDismissed(true)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Incoming Viral Friend Challenge Welcome Banner (/?challenge= or /?c=) */}
      {challengeBanner && (
        <div
          role="region"
          aria-label="Pretty Piggie friend challenge banner"
          className="relative z-30 border-b border-rosegold/60 bg-gradient-to-r from-piggie-950 via-[#5A1830] to-piggie-900 px-3 py-2.5 text-white shadow-md sm:px-6"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-rosegold-champagne" />
              <p className="truncate text-xs font-extrabold sm:text-sm">
                {challengeBanner.headline}{' '}
                <span className="hidden font-medium text-piggie-200 md:inline">
                  Make yours free &amp; unlock up to 20% off Batch #1 Vaults.
                </span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollToSection('makeover-studio')}
                className="min-h-[36px] rounded-full bg-gradient-to-r from-piggie-400 to-rosegold-champagne px-3.5 text-[11px] font-extrabold text-piggie-950 shadow-sm transition hover:brightness-105 active:scale-95"
              >
                Accept Challenge →
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('bundle-studio')}
                className="hidden min-h-[36px] rounded-full border border-white/30 bg-white/10 px-3 text-[11px] font-bold text-white transition hover:bg-white/20 sm:inline-flex sm:items-center"
              >
                Shop Vaults
              </button>
              <button
                type="button"
                aria-label="Dismiss challenge banner"
                onClick={() => setChallengeBanner(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1. Sticky Luxury Header, Photorealistic Hero Stage & Infinite Marquee */}
      <PreorderHeroStage
        bagCount={totalBagCount}
        onOpenBag={() => setIsBagOpen(true)}
        onScrollToSection={scrollToSection}
        onGlamBurst={triggerGlamBurst}
      />

      <main className="relative z-20">
        {/* 2. High-Conversion 3-Tier Preorder Bundle Studio + Shade Customizer (Elevated to Section #2!) */}
        <PreorderBundleStudio
          selectedTierId={selectedTierId}
          activePresetId={activePresetId}
          shadeSelections={shadeSelections}
          selectedAddonHandles={selectedAddonHandles}
          highlightedProductHandle={highlightedProductHandle}
          onSelectTier={setSelectedTierId}
          onApplyVibePreset={handleApplyVibePreset}
          onSelectProductShade={handleSelectProductShade}
          onToggleAddon={handleToggleAddon}
          onPreorderNow={handlePreorderBundleNow}
          onOpenVipModal={() => setIsVipModalOpen(true)}
          onJumpToMakeoverStudio={() => scrollToSection('makeover-studio')}
          onGlamBurst={triggerGlamBurst}
        />

        {/* 3. Viral Pretty Piggie Makeover Studio & Personalized Magazine Cover Hub (Elevated to Section #3!) */}
        <UnifiedPreorderMakeoverSection
          supportsWebGL={capability.supportsWebGL}
          prefersReducedMotion={capability.prefersReducedMotion}
          dpr={capability.dpr}
          initialChallengePersonality={incomingChallengePersonality}
          initialSharedAvatarParams={incomingSharedAvatarParams}
          initialSharedAvatarExtras={incomingSharedAvatarExtras}
          onMatchLookToVault={handleMatchAvatarToVault}
          onGlamBurst={triggerGlamBurst}
        />

        {/* 3b. Compact Pretty Piggies: The Game Discovery Banner (Mobile & Desktop Mid-Page Entry Without Cluttering Header) */}
        <section
          aria-label="Pretty Piggies: The Game"
          className="reveal-section relative z-20 mx-auto max-w-7xl px-4 pb-6 sm:px-6 sm:pb-10 md:px-8"
        >
          <div className="relative overflow-hidden rounded-[1.75rem] border border-rosegold/70 bg-gradient-to-r from-[#260B15] via-[#4A1829] to-[#260B15] p-4 text-white shadow-luxury-glass sm:px-6 sm:py-5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-piggie-400/20 blur-3xl"
            />
            <div className="relative flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="h-16 w-24 shrink-0 overflow-hidden rounded-2xl border border-rosegold/70 bg-piggie-900 shadow-md sm:h-20 sm:w-32">
                  <img
                    src="/game/pretty-piggies-game-og.jpg"
                    alt="Pretty Piggies: The Game"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-[0.15em] text-rosegold-champagne ring-1 ring-white/15">
                    <Gamepad2 className="h-3 w-3 shrink-0" />
                    <span>Pretty Piggies: The Game • 45s Arcade</span>
                  </span>
                  <h3 className="mt-1 font-serif text-lg font-bold leading-snug text-white sm:text-xl">
                    Catch Falling Makeup. Win Unique % Off Codes.
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-piggie-200">
                    Repel luxury cosmetics up &amp; over into the bag, pop 24K Sparkle Orbs, and score 1,500+ for 3%–8% off.
                  </p>
                </div>
              </div>

              <Link
                href="/game"
                className="btn-luxury-sheen inline-flex min-h-[46px] w-full shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-piggie-400 via-piggie-300 to-rosegold-champagne px-5 py-2.5 text-xs font-extrabold text-piggie-950 shadow-rose-glow transition hover:brightness-105 active:scale-[0.98] sm:w-auto sm:px-6 sm:text-sm"
              >
                <span>Play Pretty Piggies</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </Link>
            </div>
          </div>
        </section>

        {/* 4. Real Studio Textures, Interactive 1:1 Flatlay Hotspots & Full Verified INCI Proof */}
        <SensorySwatchShowcase
          onJumpToBundleWithProduct={handleJumpToBundleWithProduct}
          onGlamBurst={triggerGlamBurst}
        />

        {/* 5. Objection-Crushing FAQ Accordion */}
        <section
          id="preorder-faq"
          className="reveal-section mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14 md:px-8"
        >
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-piggie-200 bg-white/95 px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-piggie-700">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>Transparent Answers</span>
            </span>
            <h2 className="mt-3 font-serif text-2xl font-bold text-piggie-950 sm:text-3xl lg:text-4xl">
              Batch #1 Preorder Questions
            </h2>
          </div>

          <div className="mt-6 space-y-2.5 sm:mt-8">
            {PREORDER_FAQS.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div
                  key={faq.id}
                  className="overflow-hidden rounded-2xl border border-piggie-200/90 bg-white/95 shadow-sm backdrop-blur-md"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setOpenFaqId((curr) => (curr === faq.id ? null : faq.id))
                    }
                    className="flex min-h-[56px] w-full items-center justify-between gap-4 px-5 py-3.5 text-left text-sm font-bold text-piggie-950 transition hover:bg-piggie-50/70 sm:text-[15px]"
                  >
                    <span>{faq.question}</span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-piggie-600" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-piggie-600" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="border-t border-piggie-100 px-5 py-4 text-xs leading-relaxed text-piggie-800 sm:text-sm">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 6. Final High-Intent Preorder Closing Banner */}
        <section className="reveal-section mx-auto max-w-6xl px-4 pb-12 pt-4 sm:px-6 md:px-8">
          <div className="relative overflow-hidden rounded-[2rem] border border-rosegold/60 bg-gradient-to-br from-piggie-950 via-[#471427] to-piggie-900 px-6 py-10 text-center text-white shadow-luxury-glass sm:px-10 sm:py-14">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-rosegold-champagne ring-1 ring-white/20">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Batch #1 Founders Allocation</span>
            </span>
            <h2 className="mx-auto mt-3 max-w-2xl font-serif text-2xl font-bold leading-tight sm:text-4xl">
              Lock In Your {activeTier.name.replace(/^The\s+/i, '')} Before
              Batch #1 Closes
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-xs leading-relaxed text-piggie-200 sm:text-sm">
              Save {activeTier.discountPercent}% with code{' '}
              <code className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[11px] font-bold text-rosegold-champagne">
                {activeTier.discountCode}
              </code>{' '}
              plus Free U.S. Express Shipping automatically unlocked at checkout.
            </p>
            <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={(e) => {
                  triggerGlamBurst(e.clientX, e.clientY, '#DF648F');
                  handlePreorderBundleNow();
                }}
                className="btn-luxury-sheen flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-piggie-400 via-piggie-300 to-rosegold-champagne px-7 py-3.5 text-sm font-extrabold text-piggie-950 shadow-rose-glow transition hover:brightness-105 active:scale-[0.98] sm:w-auto"
              >
                <span>
                  Preorder {activeTier.shortName} — ${activeVaultTotal.toFixed(2)}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsVipModalOpen(true)}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full border border-white/30 bg-white/10 px-6 py-3 text-xs font-bold text-white transition hover:bg-white/20 sm:w-auto sm:text-sm"
              >
                <BookmarkCheck className="h-4 w-4 text-rosegold-champagne" />
                <span>Reserve VIP Early Access Free</span>
              </button>
            </div>
          </div>
        </section>

        {/* 7. Compliant Batch #1 VIP Drop-List Email Capture Strip (Resend + CAN-SPAM / CCPA / CASL) */}
        <VipDropEmailStrip
          onOpenLegalTab={handleOpenLegal}
          onGlamBurst={triggerGlamBurst}
        />
      </main>

      {/* Luxury Compliance Footer (extra mobile bottom clearance for sticky thumb-zone bar) */}
      <footer className="relative z-20 border-t border-piggie-200/80 bg-white/90 px-4 pb-28 pt-10 backdrop-blur-xl sm:px-6 md:px-8 md:pb-12">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 md:flex-row">
          <div className="flex items-center gap-3">
            <img
              src="/brand/prettypiggie-logo.png"
              alt="Pretty Piggie Makeup"
              className="h-11 w-11 rounded-full border border-piggie-200 bg-white object-contain p-0.5 shadow-sm"
            />
            <div>
              <p className="font-serif text-base font-bold text-piggie-950">
                Pretty Piggie Makeup
              </p>
              <p className="text-[11px] text-piggie-700">
                U.S. Launch Scope (50 States &amp; D.C.) •{' '}
                {CATALOG_RECONCILIATION.verifiedInStock} Verified In-Stock Icons
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-semibold text-piggie-800">
            {[
              ['bundle-studio', 'Preorder Vaults'],
              ['shade-customizer', 'Customize Shades'],
              ['makeover-studio', 'Free Magazine Cover'],
              ['sensory-showcase', 'Textures & INCI'],
              ['preorder-faq', 'FAQ'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => scrollToSection(id)}
                className="py-1 hover:text-piggie-950 hover:underline"
              >
                {label}
              </button>
            ))}
            <a
              href="/game"
              className="inline-flex items-center gap-1 rounded-full border border-rosegold/70 bg-rosegold-light/40 px-2.5 py-1 text-[11px] font-extrabold text-piggie-950 transition hover:bg-rosegold-light/70"
            >
              <Gamepad2 className="h-3 w-3 text-piggie-600" />
              <span>Play Game</span>
            </a>
            <button
              type="button"
              onClick={() => setIsMotionPaused((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-full border border-piggie-200 bg-piggie-50/70 px-2.5 py-1 text-[11px] font-bold text-piggie-800 hover:bg-piggie-100"
            >
              {isMotionPaused ? (
                <Play className="h-3 w-3 text-piggie-600" />
              ) : (
                <Pause className="h-3 w-3 text-piggie-600" />
              )}
              <span>{isMotionPaused ? 'Play Ambient Art' : 'Calm Ambient Art'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[11px] font-semibold text-piggie-700">
            {(
              [
                ['shipping', 'Shipping & Returns'],
                ['safety', 'Cosmetic Safety'],
                ['privacy', 'Privacy'],
                ['terms', 'Terms'],
                ['accessibility', 'Accessibility'],
              ] as Array<[LegalPolicyTab, string]>
            ).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                onClick={() => handleOpenLegal(tab)}
                className="min-h-[36px] px-1 underline-offset-2 hover:text-piggie-950 hover:underline"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </footer>

      {/* =====================================================================
          MOBILE STICKY THUMB-ZONE PREORDER BAR (Safe-Area Aware, <768px Only)
         ===================================================================== */}
      {showStickyMobileBar && !isBagOpen && !isVipModalOpen && !isLegalOpen && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-piggie-200/90 bg-white/95 px-3 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_rgba(38,11,21,0.14)] backdrop-blur-xl md:hidden">
          <div className="flex items-center justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-extrabold text-piggie-950">
                {activeTier.shortName} ({activeTier.discountPercent}% Off)
              </p>
              <div className="mt-0.5 flex items-center gap-1.5">
                <span className="text-sm font-extrabold tabular-nums text-piggie-700">
                  ${activeVaultTotal.toFixed(2)}
                </span>
                <span className="text-[10px] font-semibold text-emerald-700">
                  • Free U.S. Ship
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                triggerGlamBurst(e.clientX, e.clientY, '#DF648F');
                handlePreorderBundleNow();
              }}
              className="btn-luxury-sheen flex min-h-[46px] shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-piggie-950 via-piggie-800 to-piggie-700 px-4 text-xs font-extrabold text-white shadow-md active:scale-95"
            >
              <span>Preorder Vault</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Non-Intrusive Floating VIP Recovery Pill (Desktop Only, Bottom-Left Clearance) */}
      {showVipRecoveryPill &&
        !savedVip &&
        !vipRecoveryDismissed &&
        !isBagOpen &&
        !isVipModalOpen && (
          <div className="animate-toast-pop fixed bottom-5 left-5 z-40 hidden items-center gap-2 rounded-full border border-rosegold/70 bg-piggie-950/95 py-2 pl-4 pr-2 text-xs text-white shadow-luxury-glass backdrop-blur-xl xl:flex">
            <BookmarkCheck className="h-4 w-4 shrink-0 text-rosegold-champagne" />
            <button
              type="button"
              onClick={() => setIsVipModalOpen(true)}
              className="font-bold text-piggie-50 hover:text-white"
            >
              Save your shades &amp; {activeTier.discountPercent}% code free →
            </button>
            <button
              type="button"
              aria-label="Dismiss VIP reminder"
              onClick={() => setVipRecoveryDismissed(true)}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-piggie-200 hover:bg-white/20 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

      {/* Avatar-to-Vault Match Toast */}
      {matchToast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-pop fixed left-1/2 top-20 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-full border border-rosegold/70 bg-piggie-950/95 px-5 py-3 text-center text-xs font-bold text-white shadow-luxury-glass backdrop-blur-xl"
        >
          <span className="inline-flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-rosegold-champagne" />
            <span>{matchToast}</span>
          </span>
        </div>
      )}

      {/* Persistent Shopping Bag & Shopify Checkout Drawer */}
      <ShoppingBagDrawer
        isOpen={isBagOpen}
        items={cartItems}
        allProducts={PRETTYPIGGIE_PRODUCTS}
        activeBundleTierId={activeBagBundleTierId}
        activeGamePromo={activeGamePromo}
        mode="preorder"
        onClose={() => setIsBagOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onQuickAddToBag={(product, shade) =>
          handleAddSingleProductToBag(product, shade, 1)
        }
        onUpgradeBundleTier={handleUpgradeBagBundleTier}
        onApplyGamePromo={handleApplyGamePromo}
        onRemoveGamePromo={handleRemoveGamePromo}
        onSelectProduct={(product) => {
          setIsBagOpen(false);
          handleJumpToBundleWithProduct(product.handle);
        }}
        onClearCart={handleClearCart}
        onOpenLegal={handleOpenLegal}
      />

      {/* Hybrid VIP Early-Access Reservation Modal */}
      <PreorderVipModal
        isOpen={isVipModalOpen}
        activeTier={activeTier}
        shadeSelections={shadeSelections}
        savedReservation={savedVip}
        onClose={() => setIsVipModalOpen(false)}
        onSavedReservation={handleSavedVipReservation}
        onUpgradeToCheckout={handlePreorderBundleNow}
        onOpenLegalTab={handleOpenLegal}
        onGlamBurst={triggerGlamBurst}
      />

      {/* FDA / MoCRA Safety, Shipping, Privacy, Terms & Accessibility Modal */}
      <LegalComplianceModal
        isOpen={isLegalOpen}
        activeTab={activeLegalTab}
        onSelectTab={setActiveLegalTab}
        onClose={() => setIsLegalOpen(false)}
      />
    </div>
  );
}
