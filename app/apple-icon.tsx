import { ImageResponse } from 'next/og';
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';
export default function AppleIcon() {
  return new ImageResponse(
    <svg viewBox="0 0 220 220" width="180" height="180">
      <rect width="220" height="220" fill="#1C1F24" /><rect x="58" y="40" width="104" height="140" rx="14" fill="#FFFFFF" /><path d="M116 40V116L131 102L146 116V40Z" fill="#D0452F" />
    </svg>,
    size,
  );
}
