/**
 * Client-side 1080×1080 Facebook Feed / Social Score Card PNG generator &
 * Facebook share link builder for Pretty Piggies: The Game.
 *
 * SECURITY / PRIVACY NOTE:
 * Never prints the player's private single-use promo code onto public share
 * cards or Facebook share URLs so friends cannot steal the player's code!
 */

export interface GameScoreCardInput {
  score: number;
  itemsCaught: number;
  maxCombo: number;
  tierLabel?: string | null;
  discountPercent?: number | null;
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function buildFacebookGameShareUrl(
  score: number,
  itemsCaught: number,
  origin?: string
): { gameUrl: string; fbShareUrl: string; caption: string } {
  const base =
    origin ||
    (typeof window !== 'undefined'
      ? window.location.origin
      : 'https://prettypiggie.com');
  const cleanScore = Math.max(0, Math.round(score));
  const cleanCaught = Math.max(0, Math.round(itemsCaught));
  const gameUrl = `${base}/game?challenge_score=${cleanScore}&utm_source=facebook_share&utm_medium=social&utm_campaign=pretty_piggies_game`;
  const caption = `I bagged ${cleanCaught} luxury cosmetics and scored ${cleanScore} pts in Pretty Piggies: The Game! 💄🐷 Can you beat my score and unlock real Pretty Piggie makeup discounts? Play free: ${gameUrl} #PrettyPiggie #PrettyPiggiesTheGame`;
  const fbShareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    gameUrl
  )}&quote=${encodeURIComponent(caption)}`;
  return { gameUrl, fbShareUrl, caption };
}

/**
 * Composes a 1080×1080 branded luxury Pretty Piggies: The Game score poster PNG
 * 100% locally in the browser canvas.
 */
export async function renderGameScoreCardPng(
  input: GameScoreCardInput
): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;

  const size = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const [logoImg, dollImg] = await Promise.all([
    loadImageSafe('/brand/prettypiggie-logo.png'),
    loadImageSafe('/brand/makeover-studio/master-pretty-piggie-reference.png'),
  ]);

  // 1. Signature blush porcelain & rose-gold atelier background
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#FFF7FA');
  bg.addColorStop(0.5, '#FCEBF0');
  bg.addColorStop(1, '#F8E3D8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const glowA = ctx.createRadialGradient(210, 180, 20, 210, 180, 420);
  glowA.addColorStop(0, 'rgba(244, 182, 203, 0.55)');
  glowA.addColorStop(1, 'rgba(244, 182, 203, 0)');
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, size, size);

  const glowB = ctx.createRadialGradient(860, 820, 20, 860, 820, 420);
  glowB.addColorStop(0, 'rgba(229, 169, 153, 0.55)');
  glowB.addColorStop(1, 'rgba(229, 169, 153, 0)');
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, size, size);

  // 2. Ornate double rose-gold editorial frame
  ctx.strokeStyle = '#E5A999';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(36, 36, size - 72, size - 72, 46);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(200, 70, 115, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(54, 54, size - 108, size - 108, 36);
  ctx.stroke();

  // 3. Top Header Crest + Brand Title
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(540, 134, 48, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#E5A999';
    ctx.stroke();
    ctx.clip();
    ctx.drawImage(logoImg, 496, 90, 88, 88);
    ctx.restore();
  }

  ctx.fillStyle = '#7C2845';
  ctx.font = '800 22px "Avenir Next", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PRETTY PIGGIE MAKEUP PRESENTS', 540, 218);

  ctx.fillStyle = '#260B15';
  ctx.font = '700 62px "Bodoni MT", Didot, Georgia, serif';
  ctx.fillText('Pretty Piggies: The Game', 540, 286);

  // 4. Center Doll Medallion + Hero Score Card
  const cardX = 110;
  const cardY = 330;
  const cardW = 860;
  const cardH = 470;
  const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  cardGrad.addColorStop(0, '#260B15');
  cardGrad.addColorStop(0.55, '#4A1829');
  cardGrad.addColorStop(1, '#260B15');
  ctx.save();
  ctx.shadowColor = 'rgba(74, 24, 41, 0.28)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = cardGrad;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 42);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#E5A999';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 42);
  ctx.stroke();

  // Doll portrait circle on left inside hero card
  if (dollImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(285, 565, 132, 0, Math.PI * 2);
    ctx.fillStyle = '#FCEBF0';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#F5DDC4';
    ctx.stroke();
    ctx.clip();
    ctx.drawImage(dollImg, 153, 433, 264, 264);
    ctx.restore();
  }

  // Right stats stack
  const rightCenterX = 680;
  ctx.fillStyle = '#F5DDC4';
  ctx.font = '800 22px "Avenir Next", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FINAL GLAM SCORE', rightCenterX, 430);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 112px "Bodoni MT", Didot, Georgia, serif';
  ctx.fillText(String(Math.round(input.score)), rightCenterX, 540);

  ctx.fillStyle = '#F9D5E1';
  ctx.font = '700 26px "Avenir Next", "Segoe UI", sans-serif';
  ctx.fillText(
    `${input.itemsCaught} Bagged  •  ×${Math.max(1, input.maxCombo)} Best Combo`,
    rightCenterX,
    604
  );

  // Reward Unlocked Pill (tier label only — keeps unique promo code private!)
  const badgeText =
    input.discountPercent && input.tierLabel
      ? `UNLOCKED ${input.discountPercent}% OFF REAL MAKEUP • ${input.tierLabel.toUpperCase()}`
      : 'CAN YOU BEAT MY PRETTY PIGGIE SCORE?';

  ctx.fillStyle = 'rgba(245, 221, 196, 0.18)';
  ctx.strokeStyle = '#F5DDC4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(455, 650, 450, 62, 31);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFF8FA';
  ctx.font = '800 18px "Avenir Next", "Segoe UI", sans-serif';
  ctx.fillText(badgeText, rightCenterX, 688);

  // 5. Bottom Viral Challenge Footer
  ctx.fillStyle = '#4A1829';
  ctx.font = '700 32px "Bodoni MT", Didot, Georgia, serif';
  ctx.fillText('Catch Makeup • Win Unique Discounts • Make Your Doll', 540, 886);

  ctx.fillStyle = '#C84673';
  ctx.font = '800 30px "Avenir Next", "Segoe UI", sans-serif';
  ctx.fillText('Play Free at PrettyPiggie.com/game', 540, 948);

  ctx.fillStyle = '#7C2845';
  ctx.font = '700 20px "Avenir Next", "Segoe UI", sans-serif';
  ctx.fillText('#PrettyPiggie   •   #PrettyPiggiesTheGame   •   #MyPrettyPiggie', 540, 996);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 0.94);
  });
}

export function downloadScoreCardBlob(blob: Blob, score: number): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `pretty-piggies-game-${Math.round(score)}.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}
