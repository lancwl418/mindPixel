class SpriteSheet {
  constructor(image, frameWidth, frameHeight, animations) {
    this.image = image;
    this.frameWidth = frameWidth;
    this.frameHeight = frameHeight;
    this.animations = animations;
  }

  getFrame(animationName, frameIndex) {
    const anim = this.animations[animationName];
    if (!anim) return { sx: 0, sy: 0, sw: this.frameWidth, sh: this.frameHeight };
    const frame = frameIndex % anim.frames;
    return {
      sx: frame * this.frameWidth,
      sy: anim.row * this.frameHeight,
      sw: this.frameWidth,
      sh: this.frameHeight,
    };
  }
}

function loadSpriteSheet(src, frameWidth, frameHeight, animations) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(new SpriteSheet(img, frameWidth, frameHeight, animations));
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Generate a placeholder sprite sheet as a canvas-backed image.
 * Each character gets a distinct color. Frames are 16x16.
 * Row 0: idle (4 frames), Row 1: walking (4 frames), Row 2: sitting (2 frames + 2 empty)
 */
function generatePlaceholderSheet(color, accentColor) {
  const fw = 16;
  const fh = 16;
  const cols = 4;
  const rows = 3;
  const canvas = document.createElement('canvas');
  canvas.width = fw * cols;
  canvas.height = fh * rows;
  const ctx = canvas.getContext('2d');

  function drawCharacter(col, row, bodyOffsetY, legSpread, isSitting) {
    const ox = col * fw;
    const oy = row * fh;

    // Body
    ctx.fillStyle = color;
    const bodyH = isSitting ? 6 : 8;
    const bodyY = isSitting ? oy + 6 : oy + bodyOffsetY;
    ctx.fillRect(ox + 5, bodyY, 6, bodyH);

    // Head
    ctx.fillStyle = accentColor;
    ctx.fillRect(ox + 6, oy + Math.max(0, bodyOffsetY - 3), 4, 3);

    // Legs
    if (!isSitting) {
      ctx.fillStyle = color;
      ctx.fillRect(ox + 5 - legSpread, oy + bodyOffsetY + bodyH, 2, 3);
      ctx.fillRect(ox + 9 + legSpread, oy + bodyOffsetY + bodyH, 2, 3);
    } else {
      // Sitting legs extend forward
      ctx.fillStyle = color;
      ctx.fillRect(ox + 4, oy + 12, 8, 2);
    }
  }

  // Row 0: idle — gentle bobbing
  for (let f = 0; f < 4; f++) {
    const bob = f % 2 === 0 ? 4 : 5;
    drawCharacter(f, 0, bob, 0, false);
  }

  // Row 1: walking — leg animation
  const legFrames = [1, 0, -1, 0];
  for (let f = 0; f < 4; f++) {
    drawCharacter(f, 1, 4, legFrames[f], false);
  }

  // Row 2: sitting
  for (let f = 0; f < 2; f++) {
    drawCharacter(f, 2, 0, 0, true);
  }

  const img = new Image();
  img.src = canvas.toDataURL();

  const animations = {
    idle: { row: 0, frames: 4 },
    walking: { row: 1, frames: 4 },
    sitting: { row: 2, frames: 2 },
  };

  return new SpriteSheet(img, fw, fh, animations);
}
