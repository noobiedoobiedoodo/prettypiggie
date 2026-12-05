import { PiggiePersonaProfile } from './StyleExtras';

export type MagazineCoverTemplateId =
  | 'vogue-atelier'
  | 'y2k-pop-icon'
  | 'holo-collector'
  | 'minimal-editorial';

export type PiggieZodiacId =
  | 'none'
  | 'aries'
  | 'taurus'
  | 'gemini'
  | 'cancer'
  | 'leo'
  | 'virgo'
  | 'libra'
  | 'scorpio'
  | 'sagittarius'
  | 'capricorn'
  | 'aquarius'
  | 'pisces';

export type PiggieBeautyEraId =
  | 'none'
  | 'parisian-it-girl'
  | 'nyc-runway'
  | 'la-clean-girl'
  | 'tokyo-kawaii'
  | 'miami-glow'
  | 'y2k-pop-star'
  | 'coquette-muse'
  | 'soft-life-ceo';

/**
 * Strictly browser-local Magazine Cover personalization state.
 * NEVER sent to any server, NEVER stored remotely, NEVER encoded in share URLs.
 */
export interface MagazineCoverConfig {
  templateId: MagazineCoverTemplateId;
  displayName: string;
  coverHeadline: string;
  zodiacId: PiggieZodiacId;
  beautyEraId: PiggieBeautyEraId;
  issueNumber: string;
}

export const MAGAZINE_COVER_TEMPLATES: ReadonlyArray<{
  id: MagazineCoverTemplateId;
  label: string;
  tagline: string;
  accentHex: string;
}> = [
  {
    id: 'vogue-atelier',
    label: 'Vogue Atelier',
    tagline: 'Giant serif masthead behind crown + editorial coverlines',
    accentHex: '#260B15',
  },
  {
    id: 'y2k-pop-icon',
    label: 'Y2K Pop Mag',
    tagline: 'Chrome-pink 2000s pop cover + starburst sticker callouts',
    accentHex: '#E0488B',
  },
  {
    id: 'holo-collector',
    label: 'Holo Collector',
    tagline: 'Iridescent foil trading card + Glam Stat Bars',
    accentHex: '#C97B63',
  },
  {
    id: 'minimal-editorial',
    label: 'Minimal Muse',
    tagline: 'Porcelain gallery mat + clean Bodoni typography',
    accentHex: '#8E4B63',
  },
] as const;

export const VIRAL_COVER_HEADLINE_PRESETS: readonly string[] = [
  'CEO of Soft Life & Lip Gloss',
  'Main Character Energy Only',
  'Too Glam to Give a Damn',
  'Born to Sparkle, Built to Slay',
  'Certified Pretty Piggie It-Girl',
  'Unbothered. Moisturized. Thriving.',
  'Serving 24K Velvet Realness',
  'Pretty, Iconic & Unstoppable',
] as const;

export const PIGGIE_ZODIAC_OPTIONS: ReadonlyArray<{
  id: PiggieZodiacId;
  label: string;
  symbol: string;
  coverBlurb: string;
}> = [
  { id: 'none', label: 'No Sign', symbol: '✦', coverBlurb: '' },
  { id: 'aries', label: 'Aries', symbol: '♈', coverBlurb: 'Bold Fire-Sign Glam Rules' },
  { id: 'taurus', label: 'Taurus', symbol: '♉', coverBlurb: 'Luxury Velvet & Soft Life' },
  { id: 'gemini', label: 'Gemini', symbol: '♊', coverBlurb: 'Two Moods, Double The Gloss' },
  { id: 'cancer', label: 'Cancer', symbol: '♋', coverBlurb: 'Dreamy Pearl & Dewy Glow' },
  { id: 'leo', label: 'Leo', symbol: '♌', coverBlurb: '24K Spotlight Queen Energy' },
  { id: 'virgo', label: 'Virgo', symbol: '♍', coverBlurb: 'Clean-Girl Precision Chic' },
  { id: 'libra', label: 'Libra', symbol: '♎', coverBlurb: 'Effortless Parisian Romance' },
  { id: 'scorpio', label: 'Scorpio', symbol: '♏', coverBlurb: 'Magnetic Velvet Siren Era' },
  { id: 'sagittarius', label: 'Sagittarius', symbol: '♐', coverBlurb: 'Jet-Set Glow Everywhere' },
  { id: 'capricorn', label: 'Capricorn', symbol: '♑', coverBlurb: 'Boss Babe Couture Standard' },
  { id: 'aquarius', label: 'Aquarius', symbol: '♒', coverBlurb: 'Electric Trendsetter Icon' },
  { id: 'pisces', label: 'Pisces', symbol: '♓', coverBlurb: 'Iridescent Fairy-Glam Muse' },
] as const;

export const PIGGIE_BEAUTY_ERA_OPTIONS: ReadonlyArray<{
  id: PiggieBeautyEraId;
  label: string;
  shortTag: string;
  coverStory: string;
}> = [
  { id: 'none', label: 'Signature Era', shortTag: 'ATELIER EDIT', coverStory: 'The 5-Minute Velvet Ritual' },
  { id: 'parisian-it-girl', label: 'Parisian It-Girl', shortTag: 'PARIS EDITION', coverStory: 'Rose Satin & Café Chic' },
  { id: 'nyc-runway', label: 'NYC Runway', shortTag: 'NEW YORK ISSUE', coverStory: 'Front-Row Editorial Glam' },
  { id: 'la-clean-girl', label: 'LA Clean Girl', shortTag: 'BEVERLY HILLS', coverStory: 'Glass-Skin Golden Hour' },
  { id: 'tokyo-kawaii', label: 'Tokyo Kawaii', shortTag: 'TOKYO EDITION', coverStory: 'Sparkle Blush & Glossy Pop' },
  { id: 'miami-glow', label: 'Miami Glow', shortTag: 'MIAMI EDITION', coverStory: '24K Sun-Kissed Bronzed Aura' },
  { id: 'y2k-pop-star', label: 'Y2K Pop Star', shortTag: 'Y2K SPECIAL', coverStory: 'Lip Gloss, Rhinestones & Fame' },
  { id: 'coquette-muse', label: 'Coquette Muse', shortTag: 'COQUETTE ISSUE', coverStory: 'Silk Ribbons & Pearl Blush' },
  { id: 'soft-life-ceo', label: 'Soft Life CEO', shortTag: 'VIP FOUNDERS', coverStory: 'Luxury Beauty, Zero Stress' },
] as const;

export function createDefaultMagazineCoverConfig(): MagazineCoverConfig {
  return {
    templateId: 'vogue-atelier',
    displayName: '',
    coverHeadline: VIRAL_COVER_HEADLINE_PRESETS[0],
    zodiacId: 'none',
    beautyEraId: 'parisian-it-girl',
    issueNumber: '001',
  };
}

export function sanitizeLocalCoverText(raw: string, maxLen: number): string {
  return (raw || '')
    .replace(/[\r\n\t<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeIssueNumber(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '').slice(0, 3);
  if (!digits) return '001';
  return digits.padStart(3, '0');
}

export interface ResolvedMagazineCoverCopy {
  starringName: string;
  headline: string;
  editionBadge: string;
  leftFeatureLabel: string;
  leftFeatureText: string;
  rightFeatureLabel: string;
  rightFeatureText: string;
  issueLabel: string;
}

export function resolveMagazineCoverCopy(
  config: MagazineCoverConfig,
  persona: PiggiePersonaProfile,
  collectionName: string
): ResolvedMagazineCoverCopy {
  const cleanName = sanitizeLocalCoverText(config.displayName, 24);
  const cleanHeadline =
    sanitizeLocalCoverText(config.coverHeadline, 36) ||
    VIRAL_COVER_HEADLINE_PRESETS[0];
  const issueNum = sanitizeIssueNumber(config.issueNumber);

  const zodiac = PIGGIE_ZODIAC_OPTIONS.find((z) => z.id === config.zodiacId);
  const era = PIGGIE_BEAUTY_ERA_OPTIONS.find((e) => e.id === config.beautyEraId);

  const starringName = cleanName
    ? cleanName.toUpperCase()
    : persona.title;

  const editionBadge =
    zodiac && zodiac.id !== 'none'
      ? `${zodiac.symbol} ${zodiac.label.toUpperCase()} EDITION`
      : era && era.id !== 'none'
      ? era.shortTag
      : 'COLLECTOR EDITION';

  const leftFeatureLabel =
    zodiac && zodiac.id !== 'none'
      ? `${zodiac.label.toUpperCase()} ${zodiac.symbol}`
      : 'EXCLUSIVE';
  const leftFeatureText =
    zodiac && zodiac.id !== 'none'
      ? zodiac.coverBlurb
      : cleanName
      ? `Inside ${cleanName}'s Glow Ritual`
      : `Inside The ${collectionName} Edit`;

  const rightFeatureLabel =
    era && era.id !== 'none' ? era.label.toUpperCase() : 'BEAUTY REPORT';
  const rightFeatureText =
    era && era.id !== 'none' ? era.coverStory : persona.auraLabel;

  return {
    starringName,
    headline: cleanHeadline,
    editionBadge,
    leftFeatureLabel,
    leftFeatureText,
    rightFeatureLabel,
    rightFeatureText,
    issueLabel: `ISSUE Nº ${issueNum} • PRICELESS`,
  };
}
