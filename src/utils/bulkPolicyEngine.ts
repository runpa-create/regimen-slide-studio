import type { DesignTheme, RegimenDeck, RegimenSlide, SlideKind } from '../types/regimen';
import type { RegimenCategory, RegimenRecord, RegimenStatus } from '../services/regimenRepository';

export type PolicyRuleType = 'text_replace' | 'callout_sync' | 'theme_sync';

export interface PolicyFilterScope {
  category: 'all' | RegimenCategory;
  status: 'all' | RegimenStatus;
  slideKind: 'all' | SlideKind;
  excludeKeyword?: string;
  /** Optional parent regimen ID to scope to a parent + all its derived combination regimens */
  familyParentId?: string;
}

export interface TextReplaceRule {
  findText: string;
  replaceText: string;
  useRegex: boolean;
}

export interface CalloutSyncRule {
  updateTopCallout: boolean;
  topCalloutValue: string;
  updateBottomCallout: boolean;
  bottomCalloutValue: string;
  onlyIfExisting: boolean;
}

export interface DiffSnippet {
  slideIndex: number;
  slideTitle: string;
  before: string;
  after: string;
}

export interface RegimenDryRunItem {
  record: RegimenRecord;
  matchCount: number;
  snippets: DiffSnippet[];
  nextDeck: RegimenDeck;
}

export interface PolicyPreset {
  id: string;
  label: string;
  desc: string;
  ruleType: PolicyRuleType;
  textRule?: TextReplaceRule;
  calloutRule?: CalloutSyncRule;
  slideKind?: 'all' | SlideKind;
  suggestedNote: string;
}

export const HOSPITAL_BULK_POLICY_PRESETS: PolicyPreset[] = [
  {
    id: 'emend-to-aprepitant',
    label: 'イメンド → アプレピタント統一',
    desc: '先発品表記「イメンド」を一般名「アプレピタント」へ全レジメン一括置換',
    ruleType: 'text_replace',
    textRule: { findText: 'イメンド', replaceText: 'アプレピタント', useRegex: false },
    slideKind: 'all',
    suggestedNote: '院内採用薬変更：イメンドをアプレピタント表記へ一括統一',
  },
  {
    id: 'aloxi-to-palonosetron',
    label: 'アロキシ → パロノセトロン統一',
    desc: '先発品「アロキシ点滴静注用バッグ」等を「パロノセトロン点滴静注バッグ」へ統一',
    ruleType: 'text_replace',
    textRule: {
      findText: 'アロキシ点滴静注(?:用)?バッグ',
      replaceText: 'パロノセトロン点滴静注バッグ',
      useRegex: true,
    },
    slideKind: 'infusion_schedule',
    suggestedNote: '院内採用薬変更：アロキシをパロノセトロン後発品表記へ一括統一',
  },
  {
    id: 'filter-wording',
    label: 'フィルタ表記統一（フィルター付き）',
    desc: '「フィルタ付き」「フィルタｰ付き」の表記揺れを「フィルター付き」へ統一',
    ruleType: 'text_replace',
    textRule: {
      findText: 'フィルタ[ｰ]?付き',
      replaceText: 'フィルター付き',
      useRegex: true,
    },
    slideKind: 'infusion_schedule',
    suggestedNote: '表記統一：インラインフィルター表記を「フィルター付き」へ統一',
  },
  {
    id: 'route-keep-100',
    label: 'ルートキープ生食量変更（250mL → 100mL）',
    desc: '点滴スケジュールのルートキープ輸液量を 250mL から 100mL へ一括改訂',
    ruleType: 'text_replace',
    textRule: {
      findText: '(?<pre>生理食塩液(?:\\}|\\s|\\{u:)*)250mL(?<post>(?:\\}|\\s|\\{u:)*でルートキープ)',
      replaceText: '$<pre>100mL$<post>',
      useRegex: true,
    },
    slideKind: 'infusion_schedule',
    suggestedNote: '院内ルートキープ規定改訂：生食250mL → 100mLへ変更',
  },
  {
    id: 'callout-standardize',
    label: '終了時フラッシュ帯を一括統一',
    desc: '点滴スケジュールの下部フラッシュ指示帯を最新院内定型文へ統一',
    ruleType: 'callout_sync',
    calloutRule: {
      updateTopCallout: false,
      topCalloutValue: '◆{u:生理食塩液} {u:250mL} {u:でルートキープ}すること。',
      updateBottomCallout: true,
      bottomCalloutValue: '◆終了時は必ずルートキープ輸液でフラッシュをすること。',
      onlyIfExisting: true,
    },
    slideKind: 'infusion_schedule',
    suggestedNote: '院内規定改訂：終了時フラッシュ帯の定型文を統一',
  },
  {
    id: 'calvert-typo-fix',
    label: '誤字修正：血性Cr → 血清クレアチニン',
    desc: 'Calvert式スライド内の「血性クレアチニン」誤記を「血清クレアチニン」へ一括修正',
    ruleType: 'text_replace',
    textRule: {
      findText: '血性クレアチニン',
      replaceText: '血清クレアチニン',
      useRegex: false,
    },
    slideKind: 'all',
    suggestedNote: '誤記修正：Calvert式スライド「血性クレアチニン」→「血清クレアチニン」一括訂正',
  },
  {
    id: 'famotidine-fix',
    label: '誤記修正：ファモチジン1A（50mg）/ファモシジン',
    desc: '前投薬ファモチジンの規格誤記（50mg→20mg）および「ファモシジン」誤字を一括訂正',
    ruleType: 'text_replace',
    textRule: {
      findText: '(?:ファモチジン\\s*1A\\s*[（(]50mg[）)]|ファモシジン\\s*1A\\s*[（(](?:50|20)mg[）)])',
      replaceText: 'ファモチジン 1A（20mg）',
      useRegex: true,
    },
    slideKind: 'infusion_schedule',
    suggestedNote: '安全監査訂正：前投薬ファモチジン1A規格誤記（50mg→20mg）および表記誤字を一括修正',
  },
  {
    id: 'bev-to-generic',
    label: 'アバスチン → ベバシズマブ統一',
    desc: 'バイオシミラー採用等に合わせ「アバスチン」表記を一般名「ベバシズマブ」へ統一',
    ruleType: 'text_replace',
    textRule: {
      findText: 'アバスチン',
      replaceText: 'ベバシズマブ',
      useRegex: false,
    },
    slideKind: 'all',
    suggestedNote: '院内採用薬変更：アバスチンをベバシズマブ表記へ一括統一',
  },
  {
    id: 'keytruda-to-generic',
    label: 'キイトルーダ → ペムブロリズマブ統一',
    desc: '製品名「キイトルーダ」を一般名「ペムブロリズマブ」へ一括統一',
    ruleType: 'text_replace',
    textRule: {
      findText: 'キイトルーダ',
      replaceText: 'ペムブロリズマブ',
      useRegex: false,
    },
    slideKind: 'all',
    suggestedNote: '表記統一：キイトルーダを一般名ペムブロリズマブへ一括統一',
  },
  {
    id: 'halfwidth-ptx-fix',
    label: '半角カタカナ修正：ﾊﾟｸﾘﾀｷｾﾙ → パクリタキセル',
    desc: '旧PPT由来の半角カタカナ薬剤名を全角へ一括統一',
    ruleType: 'text_replace',
    textRule: {
      findText: 'ﾊﾟｸﾘﾀｷｾﾙ',
      replaceText: 'パクリタキセル',
      useRegex: false,
    },
    slideKind: 'all',
    suggestedNote: '表記統一：半角カタカナ「ﾊﾟｸﾘﾀｷｾﾙ」を全角へ修正',
  },
];

// Keys inside slide JSON that represent structural metadata and must NEVER be text-replaced
const PROTECTED_KEYS = new Set([
  'id',
  'kind',
  'type',
  'tone',
  'mode',
  'style',
  'layoutMode',
  'imageDataUrl',
  'schemaVersion',
  'aspectRatio',
  'fontFamily',
]);

function matchesScope(rec: RegimenRecord, scope: PolicyFilterScope): boolean {
  if (scope.familyParentId) {
    if (rec.id !== scope.familyParentId && rec.parentRegimenId !== scope.familyParentId) {
      return false;
    }
  }
  if (scope.category !== 'all' && rec.category !== scope.category) return false;
  if (scope.status !== 'all' && rec.status !== scope.status) return false;
  const ex = scope.excludeKeyword?.trim();
  if (ex) {
    const lowerEx = ex.toLowerCase();
    const hay = `${rec.protocolNumber} ${rec.regimenName} ${rec.cancerType}`.toLowerCase();
    if (hay.includes(lowerEx)) return false;
  }
  return true;
}

function buildReplacer(rule: TextReplaceRule): ((input: string) => string) | null {
  if (!rule.findText) return null;
  if (rule.useRegex) {
    try {
      const re = new RegExp(rule.findText, 'g');
      return (input: string) => input.replace(re, rule.replaceText);
    } catch {
      return null;
    }
  }
  return (input: string) => input.split(rule.findText).join(rule.replaceText);
}

function walkAndReplace(
  node: unknown,
  replacer: (s: string) => string,
  slideIndex: number,
  slideTitle: string,
  snippets: DiffSnippet[]
): { value: unknown; changes: number } {
  if (typeof node === 'string') {
    const next = replacer(node);
    if (next !== node) {
      if (snippets.length < 12) {
        snippets.push({
          slideIndex,
          slideTitle,
          before: node.length > 90 ? `${node.slice(0, 90)}…` : node,
          after: next.length > 90 ? `${next.slice(0, 90)}…` : next,
        });
      }
      return { value: next, changes: 1 };
    }
    return { value: node, changes: 0 };
  }

  if (Array.isArray(node)) {
    let total = 0;
    const nextArr = node.map((item) => {
      const res = walkAndReplace(item, replacer, slideIndex, slideTitle, snippets);
      total += res.changes;
      return res.value;
    });
    return { value: nextArr, changes: total };
  }

  if (node && typeof node === 'object') {
    let total = 0;
    const nextObj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if (PROTECTED_KEYS.has(k)) {
        nextObj[k] = v;
      } else {
        const res = walkAndReplace(v, replacer, slideIndex, slideTitle, snippets);
        total += res.changes;
        nextObj[k] = res.value;
      }
    }
    return { value: nextObj, changes: total };
  }

  return { value: node, changes: 0 };
}

export function previewTextReplacePolicy(
  records: RegimenRecord[],
  scope: PolicyFilterScope,
  rule: TextReplaceRule
): RegimenDryRunItem[] {
  const replacer = buildReplacer(rule);
  if (!replacer) return [];

  const results: RegimenDryRunItem[] = [];
  for (const rec of records) {
    if (!matchesScope(rec, scope)) continue;
    const cloned = structuredClone(rec.deck);
    let totalChanges = 0;
    const snippets: DiffSnippet[] = [];

    cloned.slides = cloned.slides.map((sl, idx) => {
      if (scope.slideKind !== 'all' && sl.kind !== scope.slideKind) return sl;
      const res = walkAndReplace(sl, replacer, idx + 1, sl.title, snippets);
      totalChanges += res.changes;
      return res.value as RegimenSlide;
    });

    if (totalChanges > 0) {
      results.push({
        record: rec,
        matchCount: totalChanges,
        snippets,
        nextDeck: cloned,
      });
    }
  }
  return results;
}

export function previewCalloutSyncPolicy(
  records: RegimenRecord[],
  scope: PolicyFilterScope,
  rule: CalloutSyncRule
): RegimenDryRunItem[] {
  if (!rule.updateTopCallout && !rule.updateBottomCallout) return [];
  const results: RegimenDryRunItem[] = [];

  for (const rec of records) {
    if (!matchesScope(rec, scope)) continue;
    const cloned = structuredClone(rec.deck);
    let changes = 0;
    const snippets: DiffSnippet[] = [];

    cloned.slides = cloned.slides.map((sl, idx) => {
      if (sl.kind !== 'infusion_schedule') return sl;
      const nextSl = { ...sl };
      if (rule.updateTopCallout && nextSl.layoutMode !== 'main_side') {
        const hasExisting = Boolean(nextSl.topCallout && nextSl.topCallout.trim());
        if ((!rule.onlyIfExisting || hasExisting) && nextSl.topCallout !== rule.topCalloutValue) {
          snippets.push({
            slideIndex: idx + 1,
            slideTitle: sl.title,
            before: nextSl.topCallout || '(なし)',
            after: rule.topCalloutValue,
          });
          nextSl.topCallout = rule.topCalloutValue;
          changes += 1;
        }
      }
      if (rule.updateBottomCallout) {
        const hasExisting = Boolean(
          nextSl.bottomRightCallout && nextSl.bottomRightCallout.trim()
        );
        if (
          (!rule.onlyIfExisting || hasExisting) &&
          nextSl.bottomRightCallout !== rule.bottomCalloutValue
        ) {
          snippets.push({
            slideIndex: idx + 1,
            slideTitle: sl.title,
            before: nextSl.bottomRightCallout || '(なし)',
            after: rule.bottomCalloutValue,
          });
          nextSl.bottomRightCallout = rule.bottomCalloutValue;
          changes += 1;
        }
      }
      return nextSl;
    });

    if (changes > 0) {
      results.push({
        record: rec,
        matchCount: changes,
        snippets,
        nextDeck: cloned,
      });
    }
  }
  return results;
}

export function previewThemeSyncPolicy(
  records: RegimenRecord[],
  scope: PolicyFilterScope,
  targetTheme: DesignTheme
): RegimenDryRunItem[] {
  const results: RegimenDryRunItem[] = [];
  const targetJson = JSON.stringify(targetTheme);

  for (const rec of records) {
    if (!matchesScope(rec, scope)) continue;
    if (JSON.stringify(rec.deck.theme) === targetJson) continue;
    const cloned = structuredClone(rec.deck);
    cloned.theme = structuredClone(targetTheme);
    results.push({
      record: rec,
      matchCount: 1,
      snippets: [
        {
          slideIndex: 0,
          slideTitle: '全体デザインテーマ',
          before: `${rec.deck.theme.name} (${rec.deck.theme.aspectRatio} / ${rec.deck.theme.fontFamily})`,
          after: `${targetTheme.name} (${targetTheme.aspectRatio} / ${targetTheme.fontFamily})`,
        },
      ],
      nextDeck: cloned,
    });
  }
  return results;
}
