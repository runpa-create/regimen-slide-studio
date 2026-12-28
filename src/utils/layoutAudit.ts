import type { RegimenDeck, RegimenSlide, SlideKind } from '../types/regimen';
import type { RegimenCategory, RegimenRecord } from '../services/regimenRepository';

export type LayoutSeverity = 'high' | 'medium';

export interface EmptySlideIssue {
  key: string;
  recordId: string;
  protocolNumber: string;
  regimenName: string;
  slideIndex: number;
  slideId: string;
  slideKind: SlideKind;
  slideTitle: string;
  reason: string;
  previewText: string;
}

export interface LayoutAuditIssue {
  key: string;
  recordId: string;
  protocolNumber: string;
  regimenName: string;
  category: RegimenCategory;
  slideIndex: number;
  slideId: string;
  slideKind: SlideKind;
  slideTitle: string;
  estHeightPx: number;
  availHeightPx: number;
  overflowPct: number;
  severity: LayoutSeverity;
  reason: string;
  recommendedFontScale: number;
  canEnableCompact: boolean;
  canEnableDense: boolean;
  hasManualScale: boolean;
}

export interface LayoutAuditSummary {
  totalRegimens: number;
  totalSlides: number;
  affectedRegimenCount: number;
  highCount: number;
  mediumCount: number;
  issues: LayoutAuditIssue[];
  emptySlides: EmptySlideIssue[];
}

export const SLIDE_KIND_LABELS: Record<SlideKind, string> = {
  regimen_overview: 'レジメン概要',
  infusion_schedule: '点滴スケジュール',
  criteria_list: '基準リスト',
  badge_tables: 'バッジ付き表',
  flowchart_guide: 'フローチャート',
  adverse_event_table: '有害事象基準表',
  notes_and_table: '注記＋表',
  dose_matrix: '減量段階表',
  info_notice: '注意事項・計算式',
};

function stripTags(s: string | undefined): string {
  return (s ?? '').replace(/\{(?:red|blue|blue-u|green|u):([^}]+)\}/g, '$1');
}

function estLines(text: string | undefined, charsPerLine: number): number {
  const clean = stripTags(text);
  if (!clean.trim()) return 1;
  const cpl = Math.max(4, charsPerLine);
  return clean
    .split('\n')
    .reduce((sum, ln) => sum + Math.max(1, Math.ceil(ln.length / cpl)), 0);
}

/**
 * Estimates whether a slide's unscaled natural height exceeds the 4:3 / 16:9 slide body height.
 * Runs in <50ms across 1,300+ slides to surface high-density slides for review or batch tuning.
 */
export function inspectSlideLayout(
  slide: RegimenSlide,
  aspectRatio: '4:3' | '16:9' = '4:3'
): {
  estHeightPx: number;
  availHeightPx: number;
  reason: string;
  canEnableCompact: boolean;
  canEnableDense: boolean;
} {
  const availHeightPx = aspectRatio === '16:9' ? 548 : 566;
  const widthFactor = aspectRatio === '16:9' ? 1.32 : 1;
  let estHeightPx = 320;
  let reason = '';
  let canEnableCompact = false;
  let canEnableDense = false;

  switch (slide.kind) {
    case 'notes_and_table': {
      const colCount = Math.max(slide.columns.length, 1);
      const widths =
        slide.colWidthsPct && slide.colWidthsPct.length === colCount
          ? slide.colWidthsPct
          : Array(colCount).fill(100 / colCount);
      const noteLines = slide.notes.reduce(
        (s, n) => s + estLines(n, Math.round(44 * widthFactor)),
        0
      );
      let tableLines = 0;
      let maxCellChars = 0;
      for (const r of slide.rows) {
        let rl = 1;
        r.cells.forEach((cell, ci) => {
          const clean = stripTags(cell);
          maxCellChars = Math.max(maxCellChars, clean.length);
          const cpl = Math.max(5, Math.round(44 * widthFactor * (widths[ci] / 100)));
          rl = Math.max(rl, estLines(clean, cpl));
        });
        tableLines += rl;
      }
      const hdrLines = Math.max(
        1,
        ...slide.columns.map((c, ci) =>
          estLines(c, Math.max(5, Math.round(44 * widthFactor * (widths[ci] / 100))))
        )
      );
      // Account for our content-aware micro/ultra/dense CSS tiers
      const linePx = tableLines >= 22 || slide.rows.length >= 10 ? 18 : tableLines >= 14 ? 20 : 24;
      const padPx = tableLines >= 22 ? 10 : tableLines >= 14 ? 12 : 18;
      estHeightPx =
        noteLines * (linePx + 3) +
        (hdrLines + tableLines) * linePx +
        (slide.rows.length + 1) * padPx +
        24;
      if (estHeightPx > availHeightPx) {
        reason = `${slide.rows.length}行・推定${tableLines}行（最大セル${maxCellChars}文字）`;
      }
      break;
    }

    case 'adverse_event_table': {
      const dense = Boolean(slide.dense);
      const linePx = dense ? 20 : 27;
      const padPx = dense ? 13 : 21;
      const cplBase = Math.round((dense ? 52 : 38) * widthFactor);
      let totLines = 0;
      let totRows = 0;
      for (const sec of slide.sections) {
        totLines += 1.4;
        const hasSub = Boolean(sec.hasSubConditionCol);
        const wPcts = sec.colWidthsPct ?? (hasSub ? [22, 22, 56] : [28, 72]);
        for (const r of sec.rows) {
          totRows += 1;
          const l1 = estLines(r.gradeOrCondition, Math.round((cplBase * wPcts[0]) / 100));
          const l2 = hasSub
            ? estLines(r.subCondition, Math.round((cplBase * wPcts[1]) / 100))
            : 0;
          const la = estLines(
            r.action,
            Math.round((cplBase * wPcts[wPcts.length - 1]) / 100)
          );
          totLines += Math.max(l1, l2, la);
        }
      }
      estHeightPx = totLines * linePx + totRows * padPx + slide.sections.length * 28;
      if (estHeightPx > availHeightPx) {
        canEnableDense = !dense;
        reason = `${slide.sections.length}区分・${totRows}行・推定${Math.round(totLines)}行${
          dense ? '' : '（dense未設定）'
        }`;
      }
      break;
    }

    case 'criteria_list': {
      const compact = Boolean(slide.compact);
      const linePx = compact ? 25 : 32;
      const gapPx = compact ? 7 : 11;
      const cpl = Math.round((compact ? 46 : 38) * widthFactor);
      let totH = slide.intro ? 38 : 0;
      let subCount = 0;
      for (const it of slide.items) {
        totH += estLines(it.text, cpl) * linePx + gapPx;
        const subs = it.subCriteria?.length ?? 0;
        subCount += subs;
        totH += subs * (compact ? 22 : 27);
      }
      estHeightPx = totH;
      if (estHeightPx > availHeightPx) {
        canEnableCompact = !compact;
        reason = `${slide.items.length}項目${subCount ? `＋検査値${subCount}行` : ''}${
          compact ? '' : '（compact未設定）'
        }`;
      }
      break;
    }

    case 'badge_tables': {
      let totH = 0;
      let totRows = 0;
      for (const sec of slide.sections) {
        totH += 52 + 42;
        const wPcts = sec.colWidthsPct ?? [40, 60];
        for (const r of sec.rows) {
          totRows += 1;
          const rl = Math.max(
            1,
            ...r.map((cell, ci) =>
              estLines(
                cell,
                Math.max(6, Math.round(42 * widthFactor * ((wPcts[ci] ?? 50) / 100)))
              )
            )
          );
          totH += rl * 25 + 18;
        }
        totH += 16;
      }
      estHeightPx = totH;
      if (estHeightPx > availHeightPx) {
        reason = `${slide.sections.length}セクション・計${totRows}行`;
      }
      break;
    }

    case 'info_notice': {
      let totH = slide.footerRef ? 30 : 0;
      for (const blk of slide.blocks) {
        const lines =
          estLines(blk.body, Math.round(42 * widthFactor)) + (blk.heading ? 1.2 : 0);
        const pad = blk.style && blk.style !== 'plain' ? 30 : 14;
        totH += lines * 26 + pad + 16;
      }
      estHeightPx = totH;
      if (estHeightPx > availHeightPx) {
        reason = `${slide.blocks.length}ブロック・長文テキスト`;
      }
      break;
    }

    case 'dose_matrix': {
      estHeightPx =
        64 +
        slide.rows.length * 64 +
        (slide.unitLabel ? 36 : 0) +
        (slide.footnote ? 40 : 0);
      if (estHeightPx > availHeightPx) {
        reason = `${slide.rows.length}段階表`;
      }
      break;
    }

    case 'infusion_schedule': {
      const stepH = slide.steps.reduce((s, st) => {
        if (st.type === 'single') {
          return s + Math.max(46, st.box.lines.length * 24 + 18) + 22;
        }
        const lh = st.leftBoxes.reduce((a, b) => a + b.lines.length * 24 + 18, 0);
        const rh = st.rightBoxes.reduce((a, b) => a + b.lines.length * 24 + 18, 0);
        return s + Math.max(lh, rh) + 28;
      }, 0);
      estHeightPx = (slide.topCallout ? 44 : 0) + stepH + (slide.oralInstruction ? 46 : 0);
      if (estHeightPx > availHeightPx) {
        reason = `${slide.steps.length}ステップ（${
          slide.layoutMode === 'main_side' ? 'メイン/側管' : '点滴フロー'
        }）`;
      }
      break;
    }

    case 'regimen_overview': {
      const totalDrugs = slide.groups.reduce((s, g) => s + g.drugs.length, 0);
      estHeightPx =
        totalDrugs * 42 +
        slide.groups.length * 24 +
        (slide.subNote ? 42 : 0) +
        (slide.scheduleRows.length + 1) * 46 +
        (slide.footerNote ? 46 : 0);
      if (estHeightPx > availHeightPx) {
        reason = `${totalDrugs}薬剤・${slide.scheduleRows.length}スケジュール行`;
      }
      break;
    }

    default:
      break;
  }

  return {
    estHeightPx: Math.round(estHeightPx),
    availHeightPx,
    reason,
    canEnableCompact,
    canEnableDense,
  };
}

export function detectEmptyOrStubSlide(
  slide: RegimenSlide
): { isEmpty: boolean; reason: string; previewText: string } {
  const raw = JSON.stringify(slide);
  if (raw.includes('ココをクリック') && raw.length < 380) {
    return {
      isEmpty: true,
      reason: '旧PPTリンク用ダミー（「ココをクリック」のみ）',
      previewText: '投与管理の詳細 / ココをクリック',
    };
  }
  if (raw.includes('元プロトコールでは適正使用ガイドの図表画像')) {
    return {
      isEmpty: true,
      reason: '画像抜けプレースホルダー',
      previewText: slide.title,
    };
  }

  let bodyText = '';
  let isStructEmpty = false;
  switch (slide.kind) {
    case 'criteria_list':
      bodyText = [
        slide.intro ?? '',
        ...slide.items.map(
          (it) =>
            it.text +
            (it.subCriteria ?? []).map((sc) => sc.label + sc.value).join('')
        ),
      ]
        .join('')
        .trim();
      isStructEmpty = slide.items.length === 0;
      break;
    case 'info_notice':
      bodyText = slide.blocks
        .map((b) => (b.heading ?? '') + (b.body ?? ''))
        .join('')
        .trim();
      isStructEmpty = slide.blocks.length === 0;
      break;
    case 'notes_and_table':
      bodyText = [
        ...slide.notes,
        ...slide.rows.flatMap((r) => r.cells),
      ]
        .join('')
        .trim();
      isStructEmpty = slide.rows.length === 0;
      break;
    case 'adverse_event_table':
      bodyText = slide.sections
        .flatMap((sec) => [
          sec.sectionTitle,
          ...sec.rows.map((r) => r.gradeOrCondition + r.action),
        ])
        .join('')
        .trim();
      isStructEmpty =
        slide.sections.length === 0 ||
        slide.sections.every((sec) => sec.rows.length === 0);
      break;
    case 'badge_tables':
      bodyText = slide.sections
        .flatMap((sec) => [sec.badgeLabel, ...sec.rows.flat()])
        .join('')
        .trim();
      isStructEmpty =
        slide.sections.length === 0 ||
        slide.sections.every((sec) => sec.rows.length === 0);
      break;
    case 'dose_matrix':
      bodyText = slide.rows.flat().join('').trim();
      isStructEmpty = slide.rows.length === 0;
      break;
    case 'flowchart_guide':
      if (slide.mode === 'image' && !slide.imageDataUrl) {
        return {
          isEmpty: true,
          reason: '図版画像が未登録',
          previewText: slide.diagramTitle ?? slide.title,
        };
      }
      return { isEmpty: false, reason: '', previewText: '' };
    case 'regimen_overview':
    case 'infusion_schedule':
      return { isEmpty: false, reason: '', previewText: '' };
  }

  const clean = stripTags(bodyText);
  if (isStructEmpty || clean.length === 0) {
    return {
      isEmpty: true,
      reason: '本文・表が空のスライド',
      previewText: clean.slice(0, 40) || '（空）',
    };
  }
  if (
    clean.length < 30 &&
    (clean.includes('＜') || clean.includes('<') || clean.includes('下記'))
  ) {
    return {
      isEmpty: true,
      reason: '見出しのみ（元画像・表の欠落疑い）',
      previewText: clean,
    };
  }
  return { isEmpty: false, reason: '', previewText: '' };
}

export function auditAllRegimensLayout(
  records: RegimenRecord[]
): LayoutAuditSummary {
  let totalSlides = 0;
  const issues: LayoutAuditIssue[] = [];
  const emptySlides: EmptySlideIssue[] = [];
  const affectedRegimens = new Set<string>();

  for (const rec of records) {
    const ratio = rec.deck.theme?.aspectRatio ?? '4:3';
    const slides = rec.deck.slides ?? [];
    totalSlides += slides.length;

    slides.forEach((slide, idx) => {
      const emptyCheck = detectEmptyOrStubSlide(slide);
      if (emptyCheck.isEmpty) {
        emptySlides.push({
          key: `empty::${rec.id}::${slide.id}::${idx}`,
          recordId: rec.id,
          protocolNumber: rec.protocolNumber,
          regimenName: rec.regimenName,
          slideIndex: idx,
          slideId: slide.id,
          slideKind: slide.kind,
          slideTitle: slide.title || `スライド ${idx + 1}`,
          reason: emptyCheck.reason,
          previewText: emptyCheck.previewText,
        });
      }

      const res = inspectSlideLayout(slide, ratio);
      const effScale =
        typeof slide.fontScale === 'number' && Number.isFinite(slide.fontScale)
          ? slide.fontScale
          : 1;
      // Approximate quadratic height reduction when manual scale is already applied
      const scaledHeight = res.estHeightPx * effScale * Math.sqrt(effScale);
      if (scaledHeight > res.availHeightPx * 1.03) {
        const overflowPct = Math.round(
          ((scaledHeight - res.availHeightPx) / res.availHeightPx) * 100
        );
        const severity: LayoutSeverity = overflowPct >= 30 ? 'high' : 'medium';
        // Quadratic approximation for recommended fontScale: s^1.5 ≈ avail / est
        const idealScale = Math.pow(
          res.availHeightPx / Math.max(res.estHeightPx, 1),
          0.66
        );
        const recommendedFontScale = Math.max(
          0.55,
          Math.min(0.95, Math.floor(idealScale * 20) / 20)
        );
        affectedRegimens.add(rec.id);
        issues.push({
          key: `${rec.id}::${slide.id}::${idx}`,
          recordId: rec.id,
          protocolNumber: rec.protocolNumber,
          regimenName: rec.regimenName,
          category: rec.category,
          slideIndex: idx,
          slideId: slide.id,
          slideKind: slide.kind,
          slideTitle: slide.title || `スライド ${idx + 1}`,
          estHeightPx: res.estHeightPx,
          availHeightPx: res.availHeightPx,
          overflowPct,
          severity,
          reason: res.reason || '情報量過多',
          recommendedFontScale,
          canEnableCompact: res.canEnableCompact,
          canEnableDense: res.canEnableDense,
          hasManualScale: typeof slide.fontScale === 'number',
        });
      }
    });
  }

  issues.sort((a, b) => b.overflowPct - a.overflowPct);

  return {
    totalRegimens: records.length,
    totalSlides,
    affectedRegimenCount: affectedRegimens.size,
    highCount: issues.filter((i) => i.severity === 'high').length,
    mediumCount: issues.filter((i) => i.severity === 'medium').length,
    issues,
    emptySlides,
  };
}

/**
 * Returns an optimized clone of a deck where flagged slides get compact/dense enabled
 * (and fontScale set for extreme density slides if requested).
 */
export function applyLayoutOptimizationToDeck(
  deck: RegimenDeck,
  targetSlideIndices: Set<number>,
  issuesByIndex: Map<number, LayoutAuditIssue>
): { nextDeck: RegimenDeck; changedCount: number } {
  let changedCount = 0;
  const nextSlides = deck.slides.map((slide, idx) => {
    if (!targetSlideIndices.has(idx)) return slide;
    const issue = issuesByIndex.get(idx);
    if (!issue) return slide;

    const cloned = structuredClone(slide);
    let touched = false;

    if (cloned.kind === 'criteria_list' && !cloned.compact) {
      cloned.compact = true;
      touched = true;
    }
    if (cloned.kind === 'adverse_event_table' && !cloned.dense) {
      cloned.dense = true;
      touched = true;
    }
    // For slides still needing tighter scaling in PPTX/HTML, persist recommended fontScale
    if (
      issue.overflowPct >= 25 &&
      (cloned.fontScale === undefined || cloned.fontScale > issue.recommendedFontScale)
    ) {
      cloned.fontScale = issue.recommendedFontScale;
      touched = true;
    }

    if (touched) changedCount += 1;
    return cloned;
  });

  return {
    nextDeck: { ...deck, slides: nextSlides },
    changedCount,
  };
}
