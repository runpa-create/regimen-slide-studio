import type { DesignTheme, FontFamilyKey } from '../types/regimen';

export const FONT_FAMILY_OPTIONS: {
  key: FontFamilyKey;
  label: string;
  css: string;
  pptx: string;
}[] = [
  {
    key: 'meiryo',
    label: 'メイリオ / 標準ゴシック（推奨）',
    css: '"Meiryo", "BIZ UDPGothic", "Noto Sans JP", "Hiragino Kaku Gothic ProN", sans-serif',
    pptx: 'Meiryo',
  },
  {
    key: 'ms-pgothic',
    label: 'ＭＳ Ｐゴシック（院内既存103件の標準書体）',
    css: '"MS PGothic", "ＭＳ Ｐゴシック", "Meiryo", sans-serif',
    pptx: 'ＭＳ Ｐゴシック',
  },
  {
    key: 'biz-udpgothic',
    label: 'BIZ UDPゴシック（医療・帳票向けUD書体）',
    css: '"BIZ UDPGothic", "Meiryo", "Noto Sans JP", sans-serif',
    pptx: 'BIZ UDPGothic',
  },
  {
    key: 'yu-gothic',
    label: '游ゴシック（モダン標準）',
    css: '"Yu Gothic", "YuGothic", "Noto Sans JP", sans-serif',
    pptx: 'Yu Gothic',
  },
  {
    key: 'noto-sans-jp',
    label: 'Noto Sans JP（Web・PDF向け）',
    css: '"Noto Sans JP", "Meiryo", sans-serif',
    pptx: 'Noto Sans JP',
  },
];

export function getFontMeta(key: FontFamilyKey) {
  return FONT_FAMILY_OPTIONS.find((f) => f.key === key) ?? FONT_FAMILY_OPTIONS[0];
}

export const THEME_PRESETS: DesignTheme[] = [
  {
    id: 'hospital-standard',
    name: '標準プロトコール（院内103件準拠）',
    aspectRatio: '4:3',
    fontFamily: 'meiryo',
    protocolHeaderColor: '#008B8B',
    titleColor: '#111111',
    textColor: '#111111',
    tableHeaderBg: '#CCFFFF',
    calloutBg: '#C0FFB7',
    badgeBorderColor: '#1E3AF0',
    badgeTextColor: '#1E3AF0',
    accentRed: '#DC2626',
    accentBlue: '#1D4ED8',
    accentGreen: '#15803D',
    borderColor: '#222222',
    slideBg: '#FFFFFF',
    titleSizePt: 26,
    bodySizePt: 14,
    headerPrefix: 'プロトコール No.',
    showProtocolNumber: true,
    showSlideNumbers: false,
    titleBrackets: true,
  },
  {
    id: 'modern-clinical-blue',
    name: 'クリーン医療ブルー（視認性重視）',
    aspectRatio: '4:3',
    fontFamily: 'biz-udpgothic',
    protocolHeaderColor: '#0369A1',
    titleColor: '#0F172A',
    textColor: '#1E293B',
    tableHeaderBg: '#E0F2FE',
    calloutBg: '#DCFCE7',
    badgeBorderColor: '#0284C7',
    badgeTextColor: '#0369A1',
    accentRed: '#B91C1C',
    accentBlue: '#1D4ED8',
    accentGreen: '#15803D',
    borderColor: '#334155',
    slideBg: '#FFFFFF',
    titleSizePt: 25,
    bodySizePt: 14,
    headerPrefix: 'プロトコール No.',
    showProtocolNumber: true,
    showSlideNumbers: true,
    titleBrackets: true,
  },
  {
    id: 'print-contrast',
    name: '印刷・モノクロ配慮（高コントラスト）',
    aspectRatio: '4:3',
    fontFamily: 'biz-udpgothic',
    protocolHeaderColor: '#1F2937',
    titleColor: '#000000',
    textColor: '#111111',
    tableHeaderBg: '#E5E7EB',
    calloutBg: '#F3F4F6',
    badgeBorderColor: '#111827',
    badgeTextColor: '#111827',
    accentRed: '#991B1B',
    accentBlue: '#1E3A8A',
    accentGreen: '#14532D',
    borderColor: '#111111',
    slideBg: '#FFFFFF',
    titleSizePt: 25,
    bodySizePt: 14,
    headerPrefix: 'プロトコール No.',
    showProtocolNumber: true,
    showSlideNumbers: true,
    titleBrackets: true,
  },
];
