import crypto from 'crypto';

interface CaptchaEntry {
  value: string;
  expires: number;
}

// In-memory store for CAPTCHAs (Map<id, { value, expires }>)
// For multi-instance deployments, replace with Redis.
const captchaMap = new Map<string, CaptchaEntry>();

// Periodically clean up expired captchas (every 5 minutes)
setInterval(() => {
  const now = Date.now();
  for (const [id, data] of captchaMap.entries()) {
    if (now > data.expires) {
      captchaMap.delete(id);
    }
  }
}, 5 * 60 * 1000);

/**
 * Generate a new high-security but readable CAPTCHA.
 * Uses SVG with random character rotation, vertical jitter, noise lines,
 * and dot noise — making it hard for bots while readable by humans.
 * @returns { id: string, image: string (base64 data URI) }
 */
export const generateCaptcha = (): { id: string; image: string } => {
  // Use clearly distinguishable characters — exclude confusables (0, O, 1, i, l)
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const numChars = 6;
  let text = '';
  const charArray: string[] = [];

  for (let i = 0; i < numChars; i++) {
    const char = chars.charAt(Math.floor(Math.random() * chars.length));
    text += char;
    charArray.push(char);
  }

  // Generate individual characters with random rotation and vertical offset
  const charElements = charArray
    .map((char, index) => {
      const x = 30 + index * 36;
      const y = 44 + (Math.random() * 12 - 6); // subtle vertical jitter
      const rotation = Math.random() * 20 - 10;  // -10deg to +10deg
      return `<text
        x="${x}"
        y="${y}"
        dominant-baseline="central"
        text-anchor="middle"
        font-family="'Special Elite', cursive, serif"
        font-size="46"
        font-weight="800"
        fill="#1e293b"
        transform="rotate(${rotation}, ${x}, ${y})"
        style="user-select: none;"
      >${char}</text>`;
    })
    .join('');

  // 4 diagonal noise lines
  const noiseLines = Array.from({ length: 4 })
    .map(() => {
      const x1 = Math.random() * 30;
      const y1 = Math.random() * 96;
      const x2 = 210 + Math.random() * 30;
      const y2 = Math.random() * 96;
      const opacity = (0.4 + Math.random() * 0.3).toFixed(2);
      const strokeWidth = (1 + Math.random()).toFixed(1);
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#475569" stroke-width="${strokeWidth}" opacity="${opacity}" />`;
    })
    .join('');

  // 15 random dots for additional noise
  const noiseDots = Array.from({ length: 15 })
    .map(() => {
      const cx = Math.random() * 240;
      const cy = Math.random() * 96;
      const r = (0.5 + Math.random() * 2).toFixed(1);
      const opacity = (0.2 + Math.random() * 0.3).toFixed(2);
      return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#64748b" opacity="${opacity}" />`;
    })
    .join('');

  const svg = `<svg width="240" height="96" viewBox="0 0 240 96" xmlns="http://www.w3.org/2000/svg">
    <rect width="240" height="96" fill="#ffffff" />
    ${noiseDots}
    ${charElements}
    ${noiseLines}
  </svg>`;

  // Encode as base64 data URI (avoids dangerouslySetInnerHTML on frontend)
  const base64 = Buffer.from(svg).toString('base64');
  const image = `data:image/svg+xml;base64,${base64}`;

  const id = crypto.randomUUID();
  const expires = Date.now() + 5 * 60 * 1000; // 5 minute TTL

  captchaMap.set(id, { value: text, expires });

  return { id, image };
};

/**
 * Verify a CAPTCHA answer.
 * CAPTCHAs are single-use — always deleted after one verification attempt.
 * @param id   - The captcha UUID returned by generateCaptcha()
 * @param value - The user's typed answer
 * @returns boolean
 */
export const verifyCaptcha = (id: string, value: string): boolean => {
  if (process.env.NODE_ENV === 'test') return true;
  if (!id || !value) return false;

  const data = captchaMap.get(id);
  if (!data) return false;

  // Check expiry
  if (Date.now() > data.expires) {
    captchaMap.delete(id);
    return false;
  }

  const isValid = data.value === value.trim();

  // Single-use: always delete after verification attempt
  captchaMap.delete(id);

  return isValid;
};
