import {
  CharacterParameters,
  PiggieCollectionId,
} from './CharacterParameters';
import { ExtractedFacialFeatures } from '../tracking/FaceLandmarkProcessor';

export type PiggieExpressionId =
  | 'sweet-smile'
  | 'flirty-wink'
  | 'kissy-pout'
  | 'boss-smirk'
  | 'starry-gasp'
  | 'cheeky-glam';

export type PiggieOutfitId =
  | 'pink-fur-boa'
  | 'diamond-choker'
  | 'pearl-blazer'
  | 'rose-corset'
  | 'champagne-silk'
  | 'plush-hoodie';

export type PiggieBackdropId =
  | 'parisian-spotlight'
  | 'diamond-runway'
  | 'y2k-heart-halo'
  | 'golden-palace'
  | 'velvet-neon'
  | 'rose-cloud-dream';

export type PiggieHairHighlightId =
  | 'natural-gloss'
  | 'rose-tips'
  | 'platinum-money-piece'
  | 'caramel-balayage'
  | 'lavender-prism'
  | 'gold-tinsel';

export type PiggieExtendedHairstyleId =
  | 'none'
  | 'curtain-blowout'
  | 'bubble-braids'
  | 'half-up-bow'
  | 'goddess-braids'
  | 'slick-clean-bun'
  | 'butterfly-layers'
  | 'half-up-pony'
  | 'silky-straight';

export type PiggieEyewearId =
  | 'none'
  | 'cat-eye-rose'
  | 'clear-chic'
  | 'heart-tint'
  | 'pearl-chain'
  | 'diamond-rimless';

export type PiggieFaceFlairId =
  | 'euphoria-gems'
  | 'sun-freckles'
  | 'beauty-mark'
  | 'heart-blush'
  | 'nose-sparkle'
  | 'gold-hoops';

export type PiggieBrowShapeId =
  | 'soft-arch'
  | 'feathered-fluffy'
  | 'snatched-high'
  | 'straight-editorial'
  | 'thin-90s'
  | 'slit-baddie';

export type PiggieNosePiercingId =
  | 'none'
  | 'gold-hoop'
  | 'diamond-stud'
  | 'rose-septum'
  | 'double-stud'
  | 'heart-tip';

export type PiggieEyeGlamId =
  | 'classic-cat'
  | 'fox-siren'
  | 'double-wing'
  | 'smoky-halo'
  | 'pastel-cloud'
  | 'dolly-doe';

export type PiggieLipFinishId =
  | 'mirror-gloss'
  | 'ombre-liner'
  | 'glitter-glaze'
  | 'velvet-matte'
  | 'juicy-tint'
  | 'shimmer-24k';

export type PiggieBlushStyleId =
  | 'soft-cloud'
  | 'sunburnt-bridge'
  | 'draped-runway'
  | 'glass-glazed'
  | 'bronzed-sculpt'
  | 'kawaii-apple';

export type PiggieHandPropId =
  | 'none'
  | 'piggie-compact'
  | 'lipstick-wand'
  | 'pink-boba'
  | 'peace-nails'
  | 'rose-bouquet'
  | 'sparkle-wand';

export type PiggieExtraBlingId =
  | 'none'
  | 'rosegold-headphones'
  | 'angel-halo'
  | 'butterfly-clips'
  | 'silk-headscarf'
  | 'layered-chains'
  | 'pearl-strand';

export interface PiggieStyleExtras {
  expressionId: PiggieExpressionId;
  outfitId: PiggieOutfitId;
  backdropId: PiggieBackdropId;
  hairHighlightId: PiggieHairHighlightId;
  extendedHairstyleId: PiggieExtendedHairstyleId;
  eyewearId: PiggieEyewearId;
  faceFlair: PiggieFaceFlairId[];
  browShapeId: PiggieBrowShapeId;
  nosePiercingId: PiggieNosePiercingId;
  eyeGlamId: PiggieEyeGlamId;
  lipFinishId: PiggieLipFinishId;
  blushStyleId: PiggieBlushStyleId;
  handPropId: PiggieHandPropId;
  extraBlingId: PiggieExtraBlingId;
}

export const PIGGIE_EXPRESSION_OPTIONS: ReadonlyArray<{
  id: PiggieExpressionId;
  label: string;
  emoji: string;
}> = [
  { id: 'sweet-smile', label: 'Radiant Smile', emoji: '✨' },
  { id: 'flirty-wink', label: 'Flirty Wink', emoji: '😉' },
  { id: 'kissy-pout', label: 'Kissy Pout', emoji: '💋' },
  { id: 'boss-smirk', label: 'Boss Smirk', emoji: '💅' },
  { id: 'starry-gasp', label: 'Starry-Eyed', emoji: '🤩' },
  { id: 'cheeky-glam', label: 'Cheeky Glam', emoji: '😜' },
] as const;

export const PIGGIE_OUTFIT_OPTIONS: ReadonlyArray<{
  id: PiggieOutfitId;
  label: string;
  swatchHex: string;
}> = [
  { id: 'pink-fur-boa', label: 'Pink Fur Boa', swatchHex: '#F48EB3' },
  { id: 'diamond-choker', label: 'Diamond Choker', swatchHex: '#C84673' },
  { id: 'pearl-blazer', label: 'Pearl Blazer', swatchHex: '#F7E7DF' },
  { id: 'rose-corset', label: 'Velvet Corset', swatchHex: '#7C1E3F' },
  { id: 'champagne-silk', label: 'Champagne Silk', swatchHex: '#E8C5B0' },
  { id: 'plush-hoodie', label: 'Plush Hoodie', swatchHex: '#E99AB8' },
] as const;

export const PIGGIE_BACKDROP_OPTIONS: ReadonlyArray<{
  id: PiggieBackdropId;
  label: string;
  previewHex: string;
}> = [
  { id: 'parisian-spotlight', label: 'Paris Spotlight', previewHex: '#F6BFD2' },
  { id: 'diamond-runway', label: 'Diamond Runway', previewHex: '#591A36' },
  { id: 'y2k-heart-halo', label: 'Y2K Heart Halo', previewHex: '#F3B6EB' },
  { id: 'golden-palace', label: 'Golden Palace', previewHex: '#E7BA96' },
  { id: 'velvet-neon', label: 'Velvet Disco', previewHex: '#7A256E' },
  { id: 'rose-cloud-dream', label: 'Rose Clouds', previewHex: '#FDE4EE' },
] as const;

export const PIGGIE_HAIR_HIGHLIGHT_OPTIONS: ReadonlyArray<{
  id: PiggieHairHighlightId;
  label: string;
  accentHex: string;
}> = [
  { id: 'natural-gloss', label: 'Silk Gloss', accentHex: '#FFFFFF' },
  { id: 'rose-tips', label: 'Rose Ombré', accentHex: '#EC76A5' },
  { id: 'platinum-money-piece', label: 'Money-Piece', accentHex: '#F8F1E7' },
  { id: 'caramel-balayage', label: 'Caramel Glow', accentHex: '#D89E68' },
  { id: 'lavender-prism', label: 'Lavender Prism', accentHex: '#C6A3FF' },
  { id: 'gold-tinsel', label: '24K Tinsel', accentHex: '#F7D27A' },
] as const;

export const PIGGIE_EXTENDED_HAIRSTYLE_OPTIONS: ReadonlyArray<{
  id: PiggieExtendedHairstyleId;
  label: string;
}> = [
  { id: 'none', label: 'Core Style' },
  { id: 'curtain-blowout', label: '90s Blowout' },
  { id: 'butterfly-layers', label: 'Butterfly Layers' },
  { id: 'bubble-braids', label: 'Bubble Braids' },
  { id: 'slick-clean-bun', label: 'Clean Girl Bun' },
  { id: 'half-up-pony', label: 'Half-Up Pony' },
  { id: 'half-up-bow', label: 'Half-Up Couture' },
  { id: 'silky-straight', label: 'Glass Straight' },
  { id: 'goddess-braids', label: 'Goddess Braids' },
] as const;

export const PIGGIE_EYEWEAR_OPTIONS: ReadonlyArray<{
  id: PiggieEyewearId;
  label: string;
}> = [
  { id: 'none', label: 'No Eyewear' },
  { id: 'cat-eye-rose', label: 'Cat-Eye Rosé' },
  { id: 'heart-tint', label: 'Y2K Heart Tint' },
  { id: 'clear-chic', label: 'Clear Chic' },
  { id: 'pearl-chain', label: 'Pearl-Chain' },
  { id: 'diamond-rimless', label: 'Diamond Rimless' },
] as const;

export const PIGGIE_FACE_FLAIR_OPTIONS: ReadonlyArray<{
  id: PiggieFaceFlairId;
  label: string;
}> = [
  { id: 'euphoria-gems', label: 'Euphoria Gems' },
  { id: 'sun-freckles', label: 'Sun Freckles' },
  { id: 'beauty-mark', label: 'Beauty Mark' },
  { id: 'heart-blush', label: 'Heart Blush' },
  { id: 'nose-sparkle', label: 'Snout Sparkle' },
  { id: 'gold-hoops', label: 'Gold Hoops' },
] as const;

export const PIGGIE_BROW_SHAPE_OPTIONS: ReadonlyArray<{
  id: PiggieBrowShapeId;
  label: string;
}> = [
  { id: 'soft-arch', label: 'Soft Arch' },
  { id: 'feathered-fluffy', label: 'Fluffy Feathered' },
  { id: 'snatched-high', label: 'Snatched Arch' },
  { id: 'straight-editorial', label: 'Editorial Straight' },
  { id: 'thin-90s', label: '90s Runway Thin' },
  { id: 'slit-baddie', label: 'Slit Brow Baddie' },
] as const;

export const PIGGIE_NOSE_PIERCING_OPTIONS: ReadonlyArray<{
  id: PiggieNosePiercingId;
  label: string;
}> = [
  { id: 'none', label: 'Clean Classic' },
  { id: 'gold-hoop', label: 'Gold Nose Hoop' },
  { id: 'diamond-stud', label: 'Diamond Stud' },
  { id: 'rose-septum', label: 'Rose Septum' },
  { id: 'double-stud', label: 'Double Studs' },
  { id: 'heart-tip', label: 'Heart Snout Tip' },
] as const;

export const PIGGIE_EYE_GLAM_OPTIONS: ReadonlyArray<{
  id: PiggieEyeGlamId;
  label: string;
}> = [
  { id: 'classic-cat', label: 'Classic Cat-Eye' },
  { id: 'fox-siren', label: 'Fox-Eye Siren' },
  { id: 'double-wing', label: 'Double Graphic' },
  { id: 'smoky-halo', label: 'Smoky Halo' },
  { id: 'pastel-cloud', label: 'Pastel Cloud' },
  { id: 'dolly-doe', label: 'Dolly Doe-Eye' },
] as const;

export const PIGGIE_LIP_FINISH_OPTIONS: ReadonlyArray<{
  id: PiggieLipFinishId;
  label: string;
}> = [
  { id: 'mirror-gloss', label: 'Mirror Gloss' },
  { id: 'ombre-liner', label: '90s Ombré Liner' },
  { id: 'glitter-glaze', label: 'Glitter Glaze' },
  { id: 'velvet-matte', label: 'Velvet Matte' },
  { id: 'juicy-tint', label: 'Juicy Jelly' },
  { id: 'shimmer-24k', label: '24K Shimmer' },
] as const;

export const PIGGIE_BLUSH_STYLE_OPTIONS: ReadonlyArray<{
  id: PiggieBlushStyleId;
  label: string;
}> = [
  { id: 'soft-cloud', label: 'Soft Cloud' },
  { id: 'sunburnt-bridge', label: 'Sunburnt Bridge' },
  { id: 'draped-runway', label: 'High Draped' },
  { id: 'glass-glazed', label: 'Glass Glazed' },
  { id: 'bronzed-sculpt', label: '24K Bronzed' },
  { id: 'kawaii-apple', label: 'Kawaii Apple' },
] as const;

export const PIGGIE_HAND_PROP_OPTIONS: ReadonlyArray<{
  id: PiggieHandPropId;
  label: string;
  emoji: string;
}> = [
  { id: 'none', label: 'No Prop', emoji: '✨' },
  { id: 'piggie-compact', label: 'Piggie Compact', emoji: '🪞' },
  { id: 'lipstick-wand', label: 'Velvet Lipstick', emoji: '💄' },
  { id: 'pink-boba', label: 'Pink Iced Boba', emoji: '🧋' },
  { id: 'peace-nails', label: 'Glam Peace Sign', emoji: '✌️' },
  { id: 'rose-bouquet', label: 'Couture Rose', emoji: '🌹' },
  { id: 'sparkle-wand', label: 'Crystal Wand', emoji: '🪄' },
] as const;

export const PIGGIE_EXTRA_BLING_OPTIONS: ReadonlyArray<{
  id: PiggieExtraBlingId;
  label: string;
}> = [
  { id: 'none', label: 'None' },
  { id: 'rosegold-headphones', label: 'Rose Headphones' },
  { id: 'angel-halo', label: 'Angel Halo' },
  { id: 'butterfly-clips', label: 'Butterfly Clips' },
  { id: 'silk-headscarf', label: 'Silk Headscarf' },
  { id: 'layered-chains', label: 'Layered Chains' },
  { id: 'pearl-strand', label: 'Pearl Strand' },
] as const;

export function createDefaultStyleExtras(
  collectionId: PiggieCollectionId = 'glam-piggie'
): PiggieStyleExtras {
  switch (collectionId) {
    case 'sweet-piggie':
      return {
        expressionId: 'sweet-smile',
        outfitId: 'champagne-silk',
        backdropId: 'rose-cloud-dream',
        hairHighlightId: 'natural-gloss',
        extendedHairstyleId: 'half-up-bow',
        eyewearId: 'none',
        faceFlair: ['sun-freckles', 'heart-blush', 'nose-sparkle'],
        browShapeId: 'feathered-fluffy',
        nosePiercingId: 'heart-tip',
        eyeGlamId: 'dolly-doe',
        lipFinishId: 'juicy-tint',
        blushStyleId: 'sunburnt-bridge',
        handPropId: 'pink-boba',
        extraBlingId: 'butterfly-clips',
      };
    case 'glitter-piggie':
      return {
        expressionId: 'kissy-pout',
        outfitId: 'pink-fur-boa',
        backdropId: 'y2k-heart-halo',
        hairHighlightId: 'gold-tinsel',
        extendedHairstyleId: 'bubble-braids',
        eyewearId: 'none',
        faceFlair: ['euphoria-gems', 'nose-sparkle', 'gold-hoops'],
        browShapeId: 'snatched-high',
        nosePiercingId: 'diamond-stud',
        eyeGlamId: 'double-wing',
        lipFinishId: 'glitter-glaze',
        blushStyleId: 'glass-glazed',
        handPropId: 'sparkle-wand',
        extraBlingId: 'angel-halo',
      };
    case 'royal-piggie':
      return {
        expressionId: 'boss-smirk',
        outfitId: 'pearl-blazer',
        backdropId: 'golden-palace',
        hairHighlightId: 'caramel-balayage',
        extendedHairstyleId: 'butterfly-layers',
        eyewearId: 'none',
        faceFlair: ['beauty-mark', 'gold-hoops', 'nose-sparkle'],
        browShapeId: 'soft-arch',
        nosePiercingId: 'none',
        eyeGlamId: 'smoky-halo',
        lipFinishId: 'shimmer-24k',
        blushStyleId: 'bronzed-sculpt',
        handPropId: 'rose-bouquet',
        extraBlingId: 'pearl-strand',
      };
    case 'fashion-piggie':
      return {
        expressionId: 'boss-smirk',
        outfitId: 'rose-corset',
        backdropId: 'velvet-neon',
        hairHighlightId: 'platinum-money-piece',
        extendedHairstyleId: 'slick-clean-bun',
        eyewearId: 'cat-eye-rose',
        faceFlair: ['beauty-mark', 'euphoria-gems'],
        browShapeId: 'straight-editorial',
        nosePiercingId: 'gold-hoop',
        eyeGlamId: 'fox-siren',
        lipFinishId: 'ombre-liner',
        blushStyleId: 'draped-runway',
        handPropId: 'lipstick-wand',
        extraBlingId: 'layered-chains',
      };
    case 'glam-piggie':
    default:
      return {
        expressionId: 'flirty-wink',
        outfitId: 'diamond-choker',
        backdropId: 'diamond-runway',
        hairHighlightId: 'rose-tips',
        extendedHairstyleId: 'curtain-blowout',
        eyewearId: 'none',
        faceFlair: ['euphoria-gems', 'gold-hoops', 'nose-sparkle'],
        browShapeId: 'snatched-high',
        nosePiercingId: 'diamond-stud',
        eyeGlamId: 'classic-cat',
        lipFinishId: 'ombre-liner',
        blushStyleId: 'soft-cloud',
        handPropId: 'piggie-compact',
        extraBlingId: 'none',
      };
  }
}

/**
 * Infers expressive face pose & flattering couture extras deterministically
 * from a customer's uploaded selfie (using MediaPipe ARKit-52 blendshapes when available).
 */
export function inferStyleExtrasFromSelfie(
  extraction: ExtractedFacialFeatures | null | undefined,
  collectionId: PiggieCollectionId
): PiggieStyleExtras {
  const base = createDefaultStyleExtras(collectionId);
  if (!extraction?.valid) return base;

  const b = extraction.blendshapes;
  const blinkL = b.eyeBlinkLeft || 0;
  const blinkR = b.eyeBlinkRight || 0;
  const maxBlink = Math.max(blinkL, blinkR);
  const minBlink = Math.min(blinkL, blinkR);
  const blinkDiff = Math.abs(blinkL - blinkR);
  const squintAvg = ((b.eyeSquintLeft || 0) + (b.eyeSquintRight || 0)) * 0.5;
  const pucker = (b.mouthPucker || 0) + (b.mouthFunnel || 0) * 0.5;
  const smileAvg = ((b.mouthSmileLeft || 0) + (b.mouthSmileRight || 0)) * 0.5;
  const smileAsym = Math.abs((b.mouthSmileLeft || 0) - (b.mouthSmileRight || 0));
  const jawOpen = b.jawOpen || 0;
  const browUp = b.browInnerUp || 0;

  // Require an intentional wink (one eye genuinely closed >0.62 while the other stays open <0.25)
  // so slight angled-head shadow never falsely closes an eye on open-eyed selfies!
  let expressionId: PiggieExpressionId = 'sweet-smile';
  if (maxBlink > 0.62 && minBlink < 0.25 && blinkDiff > 0.42) {
    expressionId = 'flirty-wink';
  } else if (pucker > 0.26) {
    expressionId = 'kissy-pout';
  } else if (jawOpen > 0.3 || browUp > 0.42) {
    expressionId = 'starry-gasp';
  } else if (
    smileAsym > 0.18 ||
    (extraction.smileIntensity < 0.28 && squintAvg > 0.18)
  ) {
    expressionId = 'boss-smirk';
  } else if (smileAvg > 0.32 || extraction.smileIntensity > 0.58) {
    expressionId = 'sweet-smile';
  } else {
    expressionId = 'cheeky-glam';
  }

  const browShapeId: PiggieBrowShapeId =
    extraction.browArchRatio > 0.036
      ? 'snatched-high'
      : extraction.browArchRatio < 0.017
      ? 'straight-editorial'
      : 'feathered-fluffy';

  // Match eye shape / glam liner silhouette to selfie eye tilt & roundness
  const eyeGlamId: PiggieEyeGlamId =
    extraction.canthalTiltRad > 0.085 && extraction.eyeAspectRatio < 0.33
      ? 'fox-siren'
      : extraction.eyeAspectRatio > 0.35
      ? 'dolly-doe'
      : base.eyeGlamId;

  return {
    ...base,
    expressionId,
    browShapeId,
    eyeGlamId,
    eyewearId: 'none',
    extendedHairstyleId: 'none',
  };
}

export function randomizeStyleExtras(
  collectionId: PiggieCollectionId
): PiggieStyleExtras {
  const pick = <T,>(arr: readonly T[]): T =>
    arr[Math.floor(Math.random() * arr.length)];
  const base = createDefaultStyleExtras(collectionId);
  const flairPool: PiggieFaceFlairId[] = [
    'euphoria-gems',
    'sun-freckles',
    'beauty-mark',
    'heart-blush',
    'nose-sparkle',
    'gold-hoops',
  ];
  const pickedFlair = flairPool.filter((_, idx) =>
    idx === 4 ? Math.random() > 0.35 : Math.random() > 0.6
  );
  if (pickedFlair.length === 0) pickedFlair.push('nose-sparkle', 'gold-hoops');

  return {
    expressionId: pick(PIGGIE_EXPRESSION_OPTIONS).id,
    outfitId: pick(PIGGIE_OUTFIT_OPTIONS).id,
    backdropId: pick(PIGGIE_BACKDROP_OPTIONS).id,
    hairHighlightId: pick(PIGGIE_HAIR_HIGHLIGHT_OPTIONS).id,
    extendedHairstyleId:
      Math.random() > 0.35
        ? pick(PIGGIE_EXTENDED_HAIRSTYLE_OPTIONS).id
        : 'none',
    eyewearId:
      Math.random() > 0.68 ? pick(PIGGIE_EYEWEAR_OPTIONS).id : base.eyewearId,
    faceFlair: pickedFlair,
    browShapeId: pick(PIGGIE_BROW_SHAPE_OPTIONS).id,
    nosePiercingId:
      Math.random() > 0.4 ? pick(PIGGIE_NOSE_PIERCING_OPTIONS).id : 'none',
    eyeGlamId: pick(PIGGIE_EYE_GLAM_OPTIONS).id,
    lipFinishId: pick(PIGGIE_LIP_FINISH_OPTIONS).id,
    blushStyleId: pick(PIGGIE_BLUSH_STYLE_OPTIONS).id,
    handPropId:
      Math.random() > 0.25 ? pick(PIGGIE_HAND_PROP_OPTIONS).id : 'none',
    extraBlingId:
      Math.random() > 0.45 ? pick(PIGGIE_EXTRA_BLING_OPTIONS).id : 'none',
  };
}

export interface PiggiePersonaProfile {
  title: string;
  auraLabel: string;
  glamScore: string;
  vibeTags: [string, string, string];
  stats: {
    glam: number;
    radiance: number;
    mainCharacter: number;
  };
}

/**
 * Deterministic collectible persona badge + Holographic Stat Bars (100% zero PII).
 */
export function computePiggiePersona(
  params: CharacterParameters,
  extras: PiggieStyleExtras
): PiggiePersonaProfile {
  const outfitLabel =
    PIGGIE_OUTFIT_OPTIONS.find((o) => o.id === extras.outfitId)?.label ??
    'Couture Look';
  const exprLabel =
    PIGGIE_EXPRESSION_OPTIONS.find((e) => e.id === extras.expressionId)?.label ??
    'Radiant Smile';
  const propObj = PIGGIE_HAND_PROP_OPTIONS.find(
    (p) => p.id === extras.handPropId
  );
  const backdropLabel =
    PIGGIE_BACKDROP_OPTIONS.find((b) => b.id === extras.backdropId)?.label ??
    'Paris Spotlight';

  let title = 'MAIN CHARACTER GLAM';
  let auraLabel = 'Rose-Gold Spotlight Aura';

  if (extras.outfitId === 'pink-fur-boa' || params.collectionId === 'glitter-piggie') {
    title = 'THE 24K VELVET DIVA';
    auraLabel = 'Champagne Prism Aura';
  } else if (
    params.accessoryId === 'royal-crown' ||
    params.collectionId === 'royal-piggie'
  ) {
    title = 'CERTIFIED ROYAL ICON';
    auraLabel = 'Gilded Palace Aura';
  } else if (
    extras.eyewearId !== 'none' ||
    params.collectionId === 'fashion-piggie'
  ) {
    title = 'PARISIAN RUNWAY MUSE';
    auraLabel = 'Front-Row Editorial Aura';
  } else if (params.collectionId === 'sweet-piggie') {
    title = 'SUGAR PEARL IT-GIRL';
    auraLabel = 'Petal Cloud Glow Aura';
  } else if (extras.expressionId === 'flirty-wink') {
    title = 'HEARTBREAKER GLAM';
    auraLabel = 'Diamond Spotlight Aura';
  } else if (extras.expressionId === 'kissy-pout') {
    title = 'COUTURE KISS ICON';
    auraLabel = 'Velvet Gloss Aura';
  }

  const flairCount = extras.faceFlair.length;
  // Deterministic 1-of-15 collectible rarity & stat spread from full trait signature
  const traitSig = [
    params.collectionId,
    params.skinToneId,
    params.hairColorId,
    params.hairstyleId,
    params.accessoryId,
    extras.expressionId,
    extras.outfitId,
    extras.backdropId,
    extras.extendedHairstyleId,
    extras.handPropId,
    extras.extraBlingId,
    extras.browShapeId,
    extras.nosePiercingId,
    extras.eyeGlamId,
    extras.lipFinishId,
    extras.blushStyleId,
    String(flairCount),
  ].join(':');
  let hash = 2166136261;
  for (let i = 0; i < traitSig.length; i += 1) {
    hash ^= traitSig.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }

  const glam = Math.min(99, 91 + (hash % 9));
  const radiance = Math.min(
    99,
    92 +
      ((hash >>> 4) % 6) +
      (extras.lipFinishId === 'glitter-glaze' ||
      extras.lipFinishId === 'mirror-gloss' ||
      extras.lipFinishId === 'shimmer-24k'
        ? 2
        : 0)
  );
  const mainCharacter = Math.min(
    100,
    94 +
      ((hash >>> 8) % 5) +
      (extras.handPropId !== 'none' ? 1 : 0) +
      (extras.extraBlingId !== 'none' ? 1 : 0)
  );
  const decimalTenth = (hash >>> 12) % 10;
  const overallBase = Math.min(
    99,
    Math.max(95, Math.round((glam + radiance + mainCharacter) / 3))
  );
  const rarityTiers = [
    'RARE COVER STAR',
    'ULTRA GLAM EDIT',
    'LIMITED ATELIER',
    '24K COLLECTOR',
    'VIP RUNWAY ICON',
  ];
  const rarityBadge = rarityTiers[(hash >>> 16) % rarityTiers.length];

  return {
    title,
    auraLabel,
    glamScore: `${overallBase}.${decimalTenth}% Iconic · ${rarityBadge}`,
    vibeTags: [
      exprLabel,
      outfitLabel,
      propObj && propObj.id !== 'none' ? propObj.label : backdropLabel,
    ],
    stats: {
      glam,
      radiance,
      mainCharacter,
    },
  };
}

// ============================================================================
// COMPACT ZERO-PII STYLE EXTRAS URL CODEC (&x=...) — v2 (15 bytes, magic 0x59)
// Backwards-compatible decoder also accepts legacy v1 (8 bytes, magic 0x58).
// STRICT ZERO PII: encodes enum indices + bitmask ONLY (never names or quotes).
// ============================================================================

const EXTRAS_MAGIC_V1 = 0x58; // 'X' (8 bytes)
const EXTRAS_MAGIC_V2 = 0x59; // 'Y' (15 bytes)

export function encodeStyleExtrasToken(extras: PiggieStyleExtras): string {
  const buf = new Uint8Array(15);
  buf[0] = EXTRAS_MAGIC_V2;
  buf[1] = Math.max(
    0,
    PIGGIE_EXPRESSION_OPTIONS.findIndex((o) => o.id === extras.expressionId)
  );
  buf[2] = Math.max(
    0,
    PIGGIE_OUTFIT_OPTIONS.findIndex((o) => o.id === extras.outfitId)
  );
  buf[3] = Math.max(
    0,
    PIGGIE_BACKDROP_OPTIONS.findIndex((o) => o.id === extras.backdropId)
  );
  buf[4] = Math.max(
    0,
    PIGGIE_HAIR_HIGHLIGHT_OPTIONS.findIndex(
      (o) => o.id === extras.hairHighlightId
    )
  );
  buf[5] = Math.max(
    0,
    PIGGIE_EXTENDED_HAIRSTYLE_OPTIONS.findIndex(
      (o) => o.id === extras.extendedHairstyleId
    )
  );
  buf[6] = Math.max(
    0,
    PIGGIE_EYEWEAR_OPTIONS.findIndex((o) => o.id === extras.eyewearId)
  );

  let mask = 0;
  PIGGIE_FACE_FLAIR_OPTIONS.forEach((opt, bit) => {
    if (extras.faceFlair.includes(opt.id)) {
      mask |= 1 << bit;
    }
  });
  buf[7] = mask;

  buf[8] = Math.max(
    0,
    PIGGIE_BROW_SHAPE_OPTIONS.findIndex((o) => o.id === extras.browShapeId)
  );
  buf[9] = Math.max(
    0,
    PIGGIE_NOSE_PIERCING_OPTIONS.findIndex(
      (o) => o.id === extras.nosePiercingId
    )
  );
  buf[10] = Math.max(
    0,
    PIGGIE_EYE_GLAM_OPTIONS.findIndex((o) => o.id === extras.eyeGlamId)
  );
  buf[11] = Math.max(
    0,
    PIGGIE_LIP_FINISH_OPTIONS.findIndex((o) => o.id === extras.lipFinishId)
  );
  buf[12] = Math.max(
    0,
    PIGGIE_BLUSH_STYLE_OPTIONS.findIndex((o) => o.id === extras.blushStyleId)
  );
  buf[13] = Math.max(
    0,
    PIGGIE_HAND_PROP_OPTIONS.findIndex((o) => o.id === extras.handPropId)
  );
  buf[14] = Math.max(
    0,
    PIGGIE_EXTRA_BLING_OPTIONS.findIndex((o) => o.id === extras.extraBlingId)
  );

  let bin = '';
  for (let i = 0; i < buf.length; i += 1) bin += String.fromCharCode(buf[i]);
  const b64 =
    typeof btoa === 'function'
      ? btoa(bin)
      : Buffer.from(buf).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function decodeStyleExtrasToken(
  raw: string | null | undefined,
  fallbackCollectionId: PiggieCollectionId = 'glam-piggie'
): PiggieStyleExtras | null {
  if (!raw || typeof raw !== 'string' || !/^[A-Za-z0-9_-]{8,32}$/.test(raw)) {
    return null;
  }
  const padded =
    raw.replace(/-/g, '+').replace(/_/g, '/') +
    '='.repeat((4 - (raw.length % 4)) % 4);
  try {
    let bytes: Uint8Array;
    if (typeof atob === 'function') {
      const bin = atob(padded);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    } else {
      bytes = new Uint8Array(Buffer.from(padded, 'base64'));
    }

    const isV1 = bytes.length === 8 && bytes[0] === EXTRAS_MAGIC_V1;
    const isV2 = bytes.length === 15 && bytes[0] === EXTRAS_MAGIC_V2;
    if (!isV1 && !isV2) return null;

    const defaults = createDefaultStyleExtras(fallbackCollectionId);
    const expr = PIGGIE_EXPRESSION_OPTIONS[bytes[1]];
    const outfit = PIGGIE_OUTFIT_OPTIONS[bytes[2]];
    const backdrop = PIGGIE_BACKDROP_OPTIONS[bytes[3]];
    const highlight = PIGGIE_HAIR_HIGHLIGHT_OPTIONS[bytes[4]];
    const extHair = PIGGIE_EXTENDED_HAIRSTYLE_OPTIONS[bytes[5]];
    const eyewear = PIGGIE_EYEWEAR_OPTIONS[bytes[6]];
    if (!expr || !outfit || !backdrop || !highlight || !extHair || !eyewear) {
      return defaults;
    }

    const mask = bytes[7];
    const faceFlair: PiggieFaceFlairId[] = [];
    PIGGIE_FACE_FLAIR_OPTIONS.forEach((opt, bit) => {
      if ((mask & (1 << bit)) !== 0) faceFlair.push(opt.id);
    });

    if (isV1) {
      return {
        ...defaults,
        expressionId: expr.id,
        outfitId: outfit.id,
        backdropId: backdrop.id,
        hairHighlightId: highlight.id,
        extendedHairstyleId: extHair.id,
        eyewearId: eyewear.id,
        faceFlair,
      };
    }

    const brow = PIGGIE_BROW_SHAPE_OPTIONS[bytes[8]] ?? PIGGIE_BROW_SHAPE_OPTIONS[0];
    const nose = PIGGIE_NOSE_PIERCING_OPTIONS[bytes[9]] ?? PIGGIE_NOSE_PIERCING_OPTIONS[0];
    const eyeGlam = PIGGIE_EYE_GLAM_OPTIONS[bytes[10]] ?? PIGGIE_EYE_GLAM_OPTIONS[0];
    const lipFinish = PIGGIE_LIP_FINISH_OPTIONS[bytes[11]] ?? PIGGIE_LIP_FINISH_OPTIONS[0];
    const blushStyle = PIGGIE_BLUSH_STYLE_OPTIONS[bytes[12]] ?? PIGGIE_BLUSH_STYLE_OPTIONS[0];
    const handProp = PIGGIE_HAND_PROP_OPTIONS[bytes[13]] ?? PIGGIE_HAND_PROP_OPTIONS[0];
    const extraBling = PIGGIE_EXTRA_BLING_OPTIONS[bytes[14]] ?? PIGGIE_EXTRA_BLING_OPTIONS[0];

    return {
      expressionId: expr.id,
      outfitId: outfit.id,
      backdropId: backdrop.id,
      hairHighlightId: highlight.id,
      extendedHairstyleId: extHair.id,
      eyewearId: eyewear.id,
      faceFlair,
      browShapeId: brow.id,
      nosePiercingId: nose.id,
      eyeGlamId: eyeGlam.id,
      lipFinishId: lipFinish.id,
      blushStyleId: blushStyle.id,
      handPropId: handProp.id,
      extraBlingId: extraBling.id,
    };
  } catch {
    return null;
  }
}
