import PptxGenJS from 'pptxgenjs';
import type {
  AdverseEventTableSlide,
  BadgeTablesSlide,
  CriteriaListSlide,
  DesignTheme,
  DoseMatrixSlide,
  FlowchartGuideSlide,
  InfoNoticeSlide,
  InfusionScheduleSlide,
  NotesAndTableSlide,
  RegimenDeck,
  RegimenOverviewSlide,
  RegimenSlide,
} from '../types/regimen';
import { getFontMeta } from '../data/themes';
import { parseRichText, resolveRunHex, stripHexHash } from './richText';
import { downloadBlob } from './compat';

type PptxTextItem = PptxGenJS.TextProps;
type PptxTableCell = PptxGenJS.TableCell;

function toRichTextProps(
  text: string,
  theme: DesignTheme,
  opts: {
    fontSize: number;
    fontFace: string;
    bold?: boolean;
    defaultColor?: string;
    align?: 'left' | 'center' | 'right';
  }
): PptxTextItem[] {
  const lines = text.split('\n');
  const out: PptxTextItem[] = [];
  lines.forEach((line, lineIdx) => {
    const runs = parseRichText(line);
    if (runs.length === 0) {
      out.push({
        text: '',
        options: {
          fontSize: opts.fontSize,
          fontFace: opts.fontFace,
          bold: opts.bold,
          color: stripHexHash(opts.defaultColor ?? theme.textColor),
          breakLine: lineIdx < lines.length - 1,
        },
      });
      return;
    }
    runs.forEach((run, ri) => {
      const isLastInLine = ri === runs.length - 1;
      const hex = resolveRunHex(run, theme, opts.defaultColor);
      out.push({
        text: run.text,
        options: {
          fontSize: opts.fontSize,
          fontFace: opts.fontFace,
          bold: run.bold ?? opts.bold ?? false,
          underline: run.underline ? { style: 'sng' } : undefined,
          color: stripHexHash(hex),
          align: opts.align,
          breakLine: isLastInLine && lineIdx < lines.length - 1,
        },
      });
    });
  });
  return out;
}

export async function exportDeckToPptx(deck: RegimenDeck): Promise<void> {
  const pptx = new PptxGenJS();
  const { theme, metadata, slides } = deck;
  const fontFace = getFontMeta(theme.fontFamily).pptx;

  const isWide = theme.aspectRatio === '16:9';
  pptx.layout = isWide ? 'LAYOUT_16x9' : 'LAYOUT_4x3';
  pptx.author = 'Regimen Slide Studio';
  pptx.title = `${theme.headerPrefix}${metadata.protocolNumber} ${metadata.regimenName}`;

  const W = isWide ? 13.333 : 10.0;
  const H = 7.5;
  const M = 0.36;
  const CW = W - M * 2;

  slides.forEach((slideData, idx) => {
    const slide = pptx.addSlide();
    slide.background = { color: stripHexHash(theme.slideBg) };

    const protocolNo =
      slideData.protocolNumberOverride ?? metadata.protocolNumber;

    const badgeW = slideData.courseBadge
      ? Math.min(4.2, Math.max(1.6, slideData.courseBadge.length * 0.22 + 0.45))
      : 0;

    // 1. Top-left protocol header + optional top-right course badge
    if (theme.showProtocolNumber) {
      slide.addText(`${theme.headerPrefix}${protocolNo}`, {
        x: 0.28,
        y: 0.14,
        w: slideData.courseBadge ? Math.max(2.6, CW - badgeW - 0.15) : CW,
        h: 0.34,
        fontSize: 17,
        fontFace,
        bold: true,
        color: stripHexHash(theme.protocolHeaderColor),
        margin: 0,
      });
    }

    if (slideData.courseBadge) {
      const badgeX = W - M - badgeW;
      slide.addShape('roundRect', {
        x: badgeX,
        y: 0.12,
        w: badgeW,
        h: 0.36,
        rectRadius: 0.08,
        fill: { color: stripHexHash(theme.tableHeaderBg) },
        line: { color: stripHexHash(theme.protocolHeaderColor), pt: 1.75 },
      });
      slide.addText(slideData.courseBadge, {
        x: badgeX + 0.04,
        y: 0.12,
        w: badgeW - 0.08,
        h: 0.36,
        fontSize: 13.5,
        fontFace,
        bold: true,
        align: 'center',
        valign: 'middle',
        color: stripHexHash(theme.protocolHeaderColor),
        margin: 0,
        fit: 'shrink',
      });
    }

    // 2. Main title (except flowchart slide that shows diagramTitle)
    const showMainTitle =
      slideData.kind !== 'flowchart_guide' || !slideData.diagramTitle;
    let bodyY = 0.56;

    if (showMainTitle) {
      const formattedTitle =
        slideData.hideTitleBrackets || !theme.titleBrackets
          ? `${slideData.title}${slideData.titleSuffix ?? ''}`
          : `【${slideData.title}】${
              slideData.titleSuffix ? `　${slideData.titleSuffix}` : ''
            }`;

      slide.addText(formattedTitle, {
        x: 0.44,
        y: 0.48,
        w: CW - 0.16,
        h: 0.52,
        fontSize: theme.titleSizePt,
        fontFace,
        bold: true,
        color: stripHexHash(theme.titleColor),
        margin: 0,
        fit: 'shrink',
      });
      bodyY = 1.08;
    }

    const bodyH = H - bodyY - 0.28;

    // 3. Render slide body by kind
    switch (slideData.kind) {
      case 'regimen_overview':
        renderRegimenOverview(slide, slideData, theme, fontFace, M, bodyY, CW, bodyH);
        break;
      case 'infusion_schedule':
        renderInfusionSchedule(slide, slideData, theme, fontFace, M, bodyY, CW, bodyH);
        break;
      case 'criteria_list':
        renderCriteriaList(slide, slideData, theme, fontFace, M, bodyY, CW, bodyH);
        break;
      case 'badge_tables':
        renderBadgeTables(slide, slideData, theme, fontFace, M, bodyY, CW, bodyH);
        break;
      case 'flowchart_guide':
        renderFlowchartGuide(slide, slideData, theme, fontFace, M, bodyY, CW, bodyH);
        break;
      case 'adverse_event_table':
        renderAdverseEventTable(slide, slideData, theme, fontFace, M, bodyY, CW, bodyH);
        break;
      case 'notes_and_table':
        renderNotesAndTable(slide, slideData, theme, fontFace, M, bodyY, CW, bodyH);
        break;
      case 'dose_matrix':
        renderDoseMatrix(slide, slideData, theme, fontFace, M, bodyY, CW, bodyH);
        break;
      case 'info_notice':
        renderInfoNotice(slide, slideData, theme, fontFace, M, bodyY, CW, bodyH);
        break;
    }

    // 4. Optional slide number
    if (theme.showSlideNumbers) {
      slide.addText(`${idx + 1} / ${slides.length}`, {
        x: W - 1.2,
        y: H - 0.3,
        w: 0.9,
        h: 0.22,
        fontSize: 10,
        fontFace,
        align: 'right',
        color: '64748B',
        margin: 0,
      });
    }
  });

  const safeName = `${metadata.protocolNumber || 'protocol'}_${
    metadata.regimenName || 'regimen'
  }`.replace(/[\\/:*?"<>|\s]+/g, '_');

  const rawOutput = await pptx.write({ outputType: 'blob' });
  const pptxBlob =
    rawOutput instanceof Blob
      ? rawOutput
      : new Blob([rawOutput as BlobPart], {
          type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        });
  downloadBlob(pptxBlob, `${safeName}.pptx`);
}

/* ==================== 1. Regimen Overview ==================== */
function renderRegimenOverview(
  slide: PptxGenJS.Slide,
  data: RegimenOverviewSlide,
  theme: DesignTheme,
  fontFace: string,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const borderHex = stripHexHash(theme.borderColor);
  const totalDrugs = data.groups.reduce((acc, g) => acc + g.drugs.length, 0);
  const hasManySchedRows = data.scheduleRows.length >= 3;
  const isUltra = totalDrugs >= 5 && (Boolean(data.subNote) || hasManySchedRows);
  const isDense = isUltra || totalDrugs >= 4 || data.groups.length >= 3 || hasManySchedRows;
  const footerReserve = data.footerNote ? 0.5 : 0.08;
  const subNoteLines = data.subNote
    ? data.subNote
        .split('\n')
        .reduce((s, ln) => s + Math.max(1, Math.ceil(ln.length / 46)), 0)
    : 0;
  const subNoteH = data.subNote ? Math.max(0.28, subNoteLines * 0.24 + 0.08) : 0;
  const subNoteReserve = data.subNote ? subNoteH + 0.22 : 0.18;
  const schedRowH = isUltra ? 0.42 : isDense ? 0.48 : 0.54;
  const schedEstH = 0.44 + data.scheduleRows.length * schedRowH;
  const maxAvailFrameH = Math.max(
    1.55,
    h - footerReserve - subNoteReserve - schedEstH - 0.18
  );
  // Keep 1-2 drug frames balanced instead of stretching to 3.35in of empty whitespace
  const naturalFrameH = Math.max(
    1.55,
    totalDrugs * (isUltra ? 0.48 : isDense ? 0.56 : 0.72) +
      Math.max(0, data.groups.length - 1) * 0.2 +
      0.75
  );
  const frameH = Math.min(3.3, maxAvailFrameH, naturalFrameH);

  // Outer frame
  slide.addShape('rect', {
    x,
    y,
    w,
    h: frameH,
    fill: { color: stripHexHash(theme.slideBg) },
    line: { color: borderHex, pt: 2 },
  });

  const drugFs = isUltra ? 12.5 : isDense ? 14 : 16.5;
  const dayFs = isUltra ? 13 : isDense ? 14.5 : 17;
  const maxDayLen = Math.max(...data.groups.map((g) => g.dayLabel.length), 5);
  const groupDayColW = Math.min(1.48, Math.max(1.0, maxDayLen * 0.1 + 0.36));
  let curY = y + 0.1;
  const usableH = frameH - 0.2;

  data.groups.forEach((group, gi) => {
    const groupH = (usableH * Math.max(group.drugs.length, 1)) / Math.max(totalDrugs, 1);
    if (gi > 0) {
      slide.addShape('line', {
        x: x + 0.14,
        y: curY - 0.04,
        w: w - 0.28,
        h: 0,
        line: { color: borderHex, pt: 1.75, dashType: 'dash' },
      });
    }

    const tableW = w - groupDayColW - 0.42;
    const rows: PptxGenJS.TableRow[] = [];

    // Compute consecutive name merge spans
    const spans = group.drugs.map(() => 1);
    for (let i = 0; i < group.drugs.length; i++) {
      if (spans[i] === 0) continue;
      let s = 1;
      while (
        i + s < group.drugs.length &&
        group.drugs[i + s].name === group.drugs[i].name
      ) {
        spans[i + s] = 0;
        s++;
      }
      spans[i] = s;
    }

    group.drugs.forEach((drug, di) => {
      const row: PptxTableCell[] = [];
      if (spans[di] > 0) {
        row.push({
          text: toRichTextProps(drug.name, theme, {
            fontSize: drugFs,
            fontFace,
            bold: true,
            align: 'center',
          }),
          options: {
            rowspan: spans[di] > 1 ? spans[di] : undefined,
            align: 'center',
            valign: 'middle',
          },
        });
      }
      row.push({
        text: toRichTextProps(drug.dose, theme, {
          fontSize: drugFs,
          fontFace,
          bold: true,
          align: 'center',
        }),
        options: {
          align: 'center',
          valign: 'middle',
        },
      });
      const hasRoute = Boolean(drug.route && drug.route.trim());
      row.push({
        text: toRichTextProps(drug.duration, theme, {
          fontSize: drug.duration.includes('\n') ? Math.max(12.5, drugFs - 2) : drugFs,
          fontFace,
          bold: true,
          align: 'center',
        }),
        options: {
          colspan: hasRoute ? 1 : 2,
          align: 'center',
          valign: 'middle',
        },
      });
      if (hasRoute) {
        row.push({
          text: toRichTextProps(drug.route, theme, {
            fontSize: drugFs,
            fontFace,
            bold: true,
            align: 'center',
          }),
          options: {
            align: 'center',
            valign: 'middle',
          },
        });
      }
      rows.push(row);
    });

    slide.addTable(rows, {
      x: x + 0.1,
      y: curY,
      w: tableW,
      h: groupH - 0.08,
      colW: [tableW * 0.33, tableW * 0.21, tableW * 0.27, tableW * 0.19],
      border: { type: 'none' },
      margin: [2, 4, 2, 4],
    });

    if (group.showBrace && group.drugs.length > 1) {
      slide.addShape('rightBrace', {
        x: x + tableW + 0.12,
        y: curY + 0.04,
        w: 0.2,
        h: groupH - 0.16,
        line: { color: borderHex, pt: 1.75 },
      });
    }

    slide.addText(
      toRichTextProps(group.dayLabel, theme, {
        fontSize: dayFs,
        fontFace,
        bold: true,
        align: 'center',
      }),
      {
        x: x + tableW + 0.34,
        y: curY,
        w: groupDayColW,
        h: groupH - 0.08,
        align: 'center',
        valign: 'middle',
        margin: 0,
        fit: 'shrink',
      }
    );

    curY += groupH;
  });

  // Optional sub-note below drug frame (e.g. Calvert式 / 体重減量注記)
  let schedY = y + frameH + 0.24;
  if (data.subNote) {
    slide.addText(
      toRichTextProps(data.subNote, theme, {
        fontSize: subNoteLines >= 2 ? 12.5 : 13.5,
        fontFace,
        bold: true,
        defaultColor: theme.accentBlue,
      }),
      {
        x: x + 0.08,
        y: y + frameH + 0.08,
        w: w - 0.16,
        h: subNoteH,
        margin: 0,
        valign: 'top',
      }
    );
    schedY = y + frameH + 0.08 + subNoteH + 0.16;
  }

  // Lower course schedule table (supports single-day, multi-day step-up, and oral continuous bars)
  const schedW = w - 0.4;
  const schedX = x + 0.2;
  const dayCount = data.scheduleDays.length;
  const manyDays = dayCount >= 5;
  const schedFs = manyDays ? 14 : 17;
  const labelW = schedW * (manyDays ? 0.24 : 0.3);
  const dayColW = (schedW - labelW) / Math.max(dayCount, 1);
  const colW = [labelW, ...Array(dayCount).fill(dayColW)];

  const hasOralBars = data.scheduleRows.some(
    (r) => r.oralBars && r.oralBars.length > 0
  );

  // Compute trailing empty rest columns cleanly (only when not using oralBars)
  let restStartIdx = -1;
  if (!hasOralBars && data.restLabel && data.restLabel.trim() && dayCount >= 2) {
    let lastMarkedCol = -1;
    for (let c = 0; c < dayCount; c++) {
      if (data.scheduleRows.some((r) => Boolean(r.marks[c] && r.marks[c].trim()))) {
        lastMarkedCol = c;
      }
    }
    if (lastMarkedCol + 1 >= 1 && lastMarkedCol + 1 < dayCount) {
      restStartIdx = lastMarkedCol + 1;
    }
  }
  const restColSpan = restStartIdx >= 0 ? dayCount - restStartIdx : 0;

  const thickLine: PptxGenJS.BorderProps = { pt: 1.8, color: borderHex };
  const noLine: PptxGenJS.BorderProps = { type: 'none' };
  const b4 = (
    t: PptxGenJS.BorderProps,
    r: PptxGenJS.BorderProps,
    b: PptxGenJS.BorderProps,
    l: PptxGenJS.BorderProps
  ): [
    PptxGenJS.BorderProps,
    PptxGenJS.BorderProps,
    PptxGenJS.BorderProps,
    PptxGenJS.BorderProps,
  ] => [t, r, b, l];

  const schedRows: PptxGenJS.TableRow[] = [];
  // Header row
  schedRows.push([
    {
      text: 'day',
      options: {
        bold: true,
        fontSize: schedFs,
        fontFace,
        align: 'center',
        valign: 'middle',
        border: b4(noLine, thickLine, thickLine, noLine),
      },
    },
    ...data.scheduleDays.map((d) => ({
      text: d,
      options: {
        bold: true,
        fontSize: schedFs,
        fontFace,
        align: 'center' as const,
        valign: 'middle' as const,
        border: b4(noLine, noLine, thickLine, noLine),
      },
    })),
  ]);

  data.scheduleRows.forEach((row, ri) => {
    const isLast = ri === data.scheduleRows.length - 1;
    const bottomB = isLast ? thickLine : noLine;
    const cells: PptxTableCell[] = [
      {
        text: row.label,
        options: {
          bold: true,
          fontSize: schedFs,
          fontFace,
          align: 'center',
          valign: 'middle',
          border: b4(noLine, thickLine, bottomB, noLine),
        },
      },
    ];

    if (row.oralBars && row.oralBars.length > 0) {
      const sorted = [...row.oralBars].sort((a, b) => a.startCol - b.startCol);
      let col = 0;
      while (col < dayCount) {
        const bar = sorted.find((b) => b.startCol === col);
        if (bar) {
          const span = Math.min(bar.span, dayCount - col);
          const tone = bar.tone ?? 'oral';
          const fillHex =
            tone === 'oral'
              ? 'FFFFCC'
              : tone === 'cyan'
              ? stripHexHash(theme.tableHeaderBg)
              : undefined;
          const barBorder =
            tone === 'rest'
              ? b4(noLine, noLine, bottomB, noLine)
              : b4(
                  { pt: 0.9, color: '94A3B8' },
                  { pt: 0.9, color: '94A3B8' },
                  isLast ? thickLine : { pt: 0.9, color: '94A3B8' },
                  { pt: 0.9, color: '94A3B8' }
                );
          cells.push({
            text: toRichTextProps(bar.label, theme, {
              fontSize: 14.5,
              fontFace,
              bold: true,
              align: 'center',
            }),
            options: {
              colspan: span > 1 ? span : undefined,
              align: 'center',
              valign: 'middle',
              fill: fillHex ? { color: fillHex } : undefined,
              border: barBorder,
            },
          });
          col += span;
        } else {
          const mark = row.marks[col] ?? '';
          cells.push({
            text: toRichTextProps(mark, theme, {
              fontSize: schedFs,
              fontFace,
              bold: true,
              align: 'center',
            }),
            options: {
              align: 'center',
              valign: 'middle',
              border: b4(noLine, noLine, bottomB, noLine),
            },
          });
          col += 1;
        }
      }
    } else if (hasOralBars && data.restLabel && data.restLabel.trim()) {
      let lastMark = -1;
      for (let c = 0; c < dayCount; c++) {
        if (row.marks[c] && row.marks[c].trim()) lastMark = c;
      }
      const rowRestStart = lastMark >= 0 && lastMark + 1 < dayCount ? lastMark + 1 : -1;
      const rowRestSpan = rowRestStart >= 0 ? dayCount - rowRestStart : 0;
      data.scheduleDays.forEach((_, di) => {
        if (rowRestStart >= 0 && di >= rowRestStart) {
          if (di === rowRestStart) {
            cells.push({
              text: data.restLabel ?? '',
              options: {
                colspan: rowRestSpan,
                bold: true,
                fontSize: manyDays ? 14 : 16,
                fontFace,
                align: 'center',
                valign: 'middle',
                border: b4(noLine, noLine, bottomB, noLine),
              },
            });
          }
          return;
        }
        const mark = row.marks[di] ?? '';
        cells.push({
          text: toRichTextProps(mark, theme, {
            fontSize: mark.includes('\n') ? Math.max(11.5, schedFs - 1.5) : schedFs,
            fontFace,
            bold: true,
            align: 'center',
          }),
          options: {
            align: 'center',
            valign: 'middle',
            border: b4(noLine, noLine, bottomB, noLine),
          },
        });
      });
    } else {
      data.scheduleDays.forEach((_, di) => {
        if (restStartIdx >= 0 && di >= restStartIdx) {
          if (ri === 0 && di === restStartIdx) {
            cells.push({
              text: data.restLabel ?? '',
              options: {
                rowspan: data.scheduleRows.length,
                colspan: restColSpan,
                bold: true,
                fontSize: manyDays ? 15 : 18,
                fontFace,
                align: 'center',
                valign: 'middle',
                border: b4(noLine, noLine, thickLine, noLine),
              },
            });
          }
          return;
        }

        const mark = row.marks[di] ?? '';
        cells.push({
          text: toRichTextProps(mark, theme, {
            fontSize: mark.includes('\n') ? Math.max(12, schedFs - 1.5) : schedFs,
            fontFace,
            bold: true,
            align: 'center',
          }),
          options: {
            align: 'center',
            valign: 'middle',
            border: b4(noLine, noLine, bottomB, noLine),
          },
        });
      });
    }

    schedRows.push(cells);
  });

  slide.addTable(schedRows, {
    x: schedX,
    y: schedY,
    w: schedW,
    colW,
    rowH: [0.44, ...data.scheduleRows.map(() => schedRowH)],
    margin: [3, 4, 3, 4],
  });

  // Footer note
  if (data.footerNote) {
    slide.addText(
      toRichTextProps(data.footerNote, theme, {
        fontSize: isUltra ? 13.5 : isDense ? 15 : 17.5,
        fontFace,
        bold: true,
      }),
      {
        x,
        y: y + h - 0.42,
        w,
        h: 0.44,
        margin: 0,
        fit: 'shrink',
      }
    );
  }
}

/* ==================== 2. Infusion Schedule ==================== */
function renderInfusionSchedule(
  slide: PptxGenJS.Slide,
  data: InfusionScheduleSlide,
  theme: DesignTheme,
  fontFace: string,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const borderHex = stripHexHash(theme.borderColor);
  const calloutHex = stripHexHash(theme.calloutBg);
  const headerBgHex = stripHexHash(theme.tableHeaderBg);

  const drawRpBox = (
    bx: number,
    by: number,
    bw: number,
    bh: number,
    box: { lines: string[]; tone?: 'default' | 'alert' | 'cyan' },
    fontSize: number
  ) => {
    const tone = box.tone ?? 'default';
    const fillHex =
      tone === 'alert' ? 'FFFF66' : tone === 'cyan' ? headerBgHex : 'FFFFFF';
    const defColor = tone === 'alert' ? theme.accentRed : theme.textColor;
    slide.addShape('rect', {
      x: bx,
      y: by,
      w: bw,
      h: bh,
      fill: { color: fillHex },
      line: { color: borderHex, pt: 1.75 },
    });
    slide.addText(
      toRichTextProps(box.lines.join('\n'), theme, {
        fontSize,
        fontFace,
        bold: true,
        defaultColor: defColor,
      }),
      { x: bx + 0.08, y: by + 0.03, w: bw - 0.16, h: bh - 0.06, margin: 0, valign: 'middle' }
    );
  };

  /* ---------- Inpatient Main/Side 2-Route Mode (CDDP Hydration etc.) ---------- */
  if (data.layoutMode === 'main_side') {
    let curY = y;
    const mainW = w * 0.35;
    const sideX = x + mainW + 0.25;
    const sideW = w - mainW - 0.25;

    // Top oral premed + side notes
    if (data.oralPremed || data.sideNotes.length > 0) {
      if (data.oralPremed) {
        slide.addShape('rect', {
          x,
          y: curY,
          w: w * 0.45,
          h: 0.52,
          fill: { color: 'FFFFFF' },
          line: { color: borderHex, pt: 1.2 },
        });
        slide.addText(
          toRichTextProps(data.oralPremed, theme, { fontSize: 10.5, fontFace, bold: true }),
          { x: x + 0.08, y: curY + 0.03, w: w * 0.45 - 0.16, h: 0.46, margin: 0, valign: 'middle' }
        );
      }
      if (data.sideNotes[0]) {
        const n = data.sideNotes[0];
        const nx = x + w * 0.48;
        const nw = w * 0.52;
        const isCyan = n.tone === 'cyan';
        const isAlert = n.tone === 'alert';
        if (isCyan || isAlert) {
          slide.addShape('rect', {
            x: nx,
            y: curY,
            w: nw,
            h: 0.52,
            fill: { color: isAlert ? 'FFFF66' : headerBgHex },
            line: { color: borderHex, pt: 1 },
          });
        }
        slide.addText(
          toRichTextProps(n.text, theme, {
            fontSize: 10.5,
            fontFace,
            bold: true,
            defaultColor: isAlert ? theme.accentRed : theme.textColor,
          }),
          { x: nx + 0.08, y: curY + 0.03, w: nw - 0.16, h: 0.46, margin: 0, valign: 'middle' }
        );
      }
      curY += 0.62;
    }

    // Column headers: メイン / 側管
    const mainTitle = `${data.mainInfusion?.label || 'メイン'}${
      data.mainInfusion?.timeLabel ? `　${data.mainInfusion.timeLabel}` : ''
    }`;
    slide.addText(mainTitle, {
      x,
      y: curY,
      w: mainW,
      h: 0.3,
      fontSize: 13.5,
      fontFace,
      bold: true,
      align: 'center',
      color: stripHexHash(theme.textColor),
      margin: 0,
    });
    const sideTitle = `側管${data.sideTimeLabel ? `　${data.sideTimeLabel}` : ''}`;
    slide.addText(sideTitle, {
      x: sideX,
      y: curY,
      w: sideW,
      h: 0.3,
      fontSize: 13.5,
      fontFace,
      bold: true,
      align: 'center',
      color: stripHexHash(theme.textColor),
      margin: 0,
    });
    curY += 0.34;

    // Left main box
    drawRpBox(
      x,
      curY,
      mainW,
      0.85,
      { lines: data.mainInfusion?.lines ?? ['ソルデム 3A　1,000mL'] },
      12.5
    );

    // Right side-tube Rp chain (auto-scaled to fit)
    const availH = y + h - curY - (data.footerNote || data.bottomRightCallout ? 0.52 : 0.06);
    const singleSteps = data.steps.filter((s) => s.type === 'single');
    const arrowH = singleSteps.length >= 6 ? 0.13 : 0.18;
    const totalArrowH = Math.max(0, singleSteps.length - 1) * arrowH;
    const eachBoxH = Math.min(
      0.66,
      Math.max(0.36, (availH - totalArrowH) / Math.max(singleSteps.length, 1))
    );
    const sideFs = singleSteps.length >= 7 ? 10 : singleSteps.length >= 5 ? 11 : 12;

    let sy = curY;
    singleSteps.forEach((step, idx) => {
      if (step.type !== 'single') return;
      drawRpBox(sideX, sy, sideW, eachBoxH, step.box, sideFs);
      sy += eachBoxH;
      if (idx < singleSteps.length - 1) {
        slide.addShape('line', {
          x: sideX + sideW * 0.5,
          y: sy,
          w: 0,
          h: arrowH,
          line: { color: borderHex, pt: 1.8, endArrowType: 'triangle' },
        });
        sy += arrowH;
      }
    });

    if (data.footerNote) {
      slide.addText(
        toRichTextProps(data.footerNote, theme, { fontSize: 11, fontFace, bold: true }),
        { x, y: y + h - 0.38, w, h: 0.36, margin: 0, valign: 'middle' }
      );
    }
    return;
  }

  /* ---------- Standard Outpatient / Parallel Mode ---------- */
  const stripInlineTags = (s: string) =>
    s.replace(/\{(?:red|blue|blue-u|green|u):([^}]+)\}/g, '$1');

  const countWrappedLines = (text: string, charsPerLine: number) =>
    stripInlineTags(text)
      .split('\n')
      .reduce((sum, ln) => sum + Math.max(1, Math.ceil(ln.length / charsPerLine)), 0);

  const hasParallelStep = data.steps.some((s) => s.type === 'parallel');
  const leftW = w * 0.47;
  const pLeftW = w * 0.43;
  const pRightX = x + w * 0.55;
  const pRightW = w * 0.45;
  const rightNotesX = x + w * 0.51;
  const rightNotesW = w * 0.49;

  const baseLineH = 0.24;
  const baseBoxPad = 0.16;
  const baseArrowH = 0.22;

  const topCalloutW = w * 0.49;
  const topCalloutLines = data.topCallout
    ? countWrappedLines(data.topCallout, 23)
    : 0;
  const topCalloutH = data.topCallout
    ? Math.max(0.4, topCalloutLines * 0.23 + 0.12)
    : 0;
  const topGap = data.topCallout ? 0.1 : 0;
  const oralInstH = data.oralInstruction ? 0.46 : 0;

  const estimateBoxH = (lines: string[], charsPerLine: number) => {
    const wrapped = lines.reduce(
      (sum, ln) => sum + countWrappedLines(ln, charsPerLine),
      0
    );
    return Math.max(0.44, wrapped * baseLineH + baseBoxPad);
  };

  const stepNaturalHeights = data.steps.map((step, idx) => {
    const isLast = idx === data.steps.length - 1;
    if (step.type === 'single') {
      const chars = isLast && hasParallelStep ? 27 : 22;
      return estimateBoxH(step.box.lines, chars);
    }
    const leftH =
      step.leftBoxes.reduce((s, b) => s + estimateBoxH(b.lines, 20), 0) +
      Math.max(0, step.leftBoxes.length - 1) * (baseArrowH * 0.8);
    const rightH =
      step.rightBoxes.reduce((s, b) => s + estimateBoxH(b.lines, 21), 0) +
      Math.max(0, step.rightBoxes.length - 1) * (baseArrowH * 0.8);
    return Math.max(leftH, rightH);
  });

  // Estimate right-column natural height (oralPremed + sideNotes + sideTable + bottomRightCallout)
  const oralPremedH = data.oralPremed
    ? Math.max(0.48, countWrappedLines(data.oralPremed, 23) * 0.22 + 0.14)
    : 0;
  const sideNoteHeights = data.sideNotes.map((n) =>
    Math.max(0.42, countWrappedLines(n.text, 23) * 0.22 + 0.16)
  );
  const sideTableH = data.sideTable
    ? (data.sideTable.title ? 0.28 : 0) +
      (data.sideTable.rows.length + 1) * 0.34 +
      0.16
    : 0;
  const bottomCalloutLines = data.bottomRightCallout
    ? countWrappedLines(data.bottomRightCallout, 22)
    : 0;
  const bottomCalloutNatH = data.bottomRightCallout
    ? Math.max(0.46, bottomCalloutLines * 0.24 + 0.16)
    : 0;

  const totalArrows = Math.max(0, data.steps.length - 1);
  const leftNaturalTotal =
    topCalloutH +
    topGap +
    oralInstH +
    stepNaturalHeights.reduce((a, b) => a + b, 0) +
    totalArrows * baseArrowH;

  const rightNaturalTotal =
    (data.oralPremed ? oralPremedH + 0.14 : 0.2) +
    sideNoteHeights.reduce((a, b) => a + b + 0.14, 0) +
    sideTableH +
    (data.bottomRightCallout ? bottomCalloutNatH + 0.16 : 0);

  const naturalTotal = Math.max(leftNaturalTotal, rightNaturalTotal);
  const scale = naturalTotal > h ? Math.max(0.58, (h - 0.06) / naturalTotal) : 1;
  const fs = Math.max(9.5, Number((11.5 * scale).toFixed(1)));
  const arrowH = Math.max(0.14, baseArrowH * scale);

  let curY = y;

  // Top callout (stays cleanly within left column width so it never touches right column)
  if (data.topCallout) {
    const cH = Math.max(0.36, topCalloutH * scale);
    slide.addShape('rect', {
      x,
      y: curY,
      w: topCalloutW,
      h: cH,
      fill: { color: calloutHex },
      line: { type: 'none' },
    });
    slide.addText(
      toRichTextProps(data.topCallout, theme, {
        fontSize: Math.max(10, fs + 0.3),
        fontFace,
        bold: true,
      }),
      {
        x: x + 0.08,
        y: curY + 0.02,
        w: topCalloutW - 0.16,
        h: cH - 0.04,
        margin: 0,
        valign: 'middle',
      }
    );
    curY += cH + topGap * scale;
  }

  // Right-side column: oralPremed + sideNotes + optional BSA sideTable
  let noteY = y;
  if (data.oralPremed) {
    const opH = oralPremedH * scale;
    slide.addShape('rect', {
      x: rightNotesX,
      y: noteY,
      w: rightNotesW,
      h: opH,
      fill: { color: 'FFFFFF' },
      line: { color: borderHex, pt: 1.2 },
    });
    slide.addText(
      toRichTextProps(data.oralPremed, theme, {
        fontSize: Math.max(9.5, fs - 0.5),
        fontFace,
        bold: true,
      }),
      {
        x: rightNotesX + 0.08,
        y: noteY + 0.03,
        w: rightNotesW - 0.16,
        h: opH - 0.06,
        margin: 0,
        valign: 'middle',
      }
    );
    noteY += opH + 0.14 * scale;
  } else {
    noteY = y + 0.2 * scale;
  }

  data.sideNotes.forEach((note, ni) => {
    const isCyan = note.tone === 'cyan';
    const isAlert = note.tone === 'alert';
    const toneColor =
      note.tone === 'green'
        ? theme.accentGreen
        : note.tone === 'red' || isAlert
        ? theme.accentRed
        : theme.textColor;
    const nh = sideNoteHeights[ni] * scale;
    if (isCyan || isAlert) {
      slide.addShape('rect', {
        x: rightNotesX,
        y: noteY,
        w: rightNotesW,
        h: nh,
        fill: { color: isAlert ? 'FFFF66' : headerBgHex },
        line: { color: borderHex, pt: 1 },
      });
    }
    slide.addText(
      toRichTextProps(note.text, theme, {
        fontSize: Math.max(9.5, fs - 0.3),
        fontFace,
        bold: true,
        defaultColor: toneColor,
      }),
      {
        x: rightNotesX + (isCyan || isAlert ? 0.08 : 0),
        y: noteY + 0.03,
        w: rightNotesW - (isCyan || isAlert ? 0.16 : 0),
        h: nh - 0.06,
        margin: 0,
        valign: isCyan || isAlert ? 'middle' : 'top',
      }
    );
    noteY += nh + 0.14 * scale;
  });

  if (data.sideTable) {
    if (data.sideTable.title) {
      slide.addText(data.sideTable.title, {
        x: rightNotesX,
        y: noteY,
        w: rightNotesW,
        h: 0.24,
        fontSize: 10.5,
        fontFace,
        bold: true,
        margin: 0,
      });
      noteY += 0.26;
    }
    const stRows: PptxGenJS.TableRow[] = [
      data.sideTable.columns.map((c) => ({
        text: c,
        options: {
          bold: true,
          fontSize: 10,
          fontFace,
          align: 'center' as const,
          valign: 'middle' as const,
          fill: { color: headerBgHex },
        },
      })),
      ...data.sideTable.rows.map((r) =>
        r.map((cell) => ({
          text: cell,
          options: {
            bold: true,
            fontSize: 10,
            fontFace,
            align: 'center' as const,
            valign: 'middle' as const,
            fill: { color: 'FFFFFF' },
          },
        }))
      ),
    ];
    slide.addTable(stRows, {
      x: rightNotesX,
      y: noteY,
      w: rightNotesW,
      colW: Array(data.sideTable.columns.length).fill(
        rightNotesW / Math.max(data.sideTable.columns.length, 1)
      ),
      border: { pt: 0.9, color: borderHex },
      margin: [3, 4, 3, 4],
    });
    noteY += (data.sideTable.rows.length + 1) * 0.34 + 0.14;
  }

  // Render every Rp step in exact order with arrows between EVERY Rp
  let finalStepY = curY;
  let finalStepH = 0;

  data.steps.forEach((step, idx) => {
    const isLast = idx === data.steps.length - 1;
    const stepH = stepNaturalHeights[idx] * scale;

    if (step.type === 'single') {
      // Only widen the final box (e.g. 46h pump) when there is a parallel step AND it sits clearly below right-side notes
      const canWidenFinal =
        isLast && hasParallelStep && curY >= noteY - 0.04;
      const boxW = canWidenFinal ? w * 0.54 : leftW;

      drawRpBox(x, curY, boxW, stepH, step.box, fs);
      if (isLast) {
        finalStepY = curY;
        finalStepH = stepH;
      }

      curY += stepH;

      if (!isLast) {
        slide.addShape('line', {
          x: x + leftW * 0.48,
          y: curY,
          w: 0,
          h: arrowH,
          line: { color: borderHex, pt: 2, endArrowType: 'triangle' },
        });
        curY += arrowH;
      }
      return;
    }

    // Parallel Rp step
    if (step.rightHeaderNote) {
      slide.addText(step.rightHeaderNote, {
        x: pRightX,
        y: Math.max(y, curY - 0.34 * scale),
        w: pRightW,
        h: 0.3 * scale,
        fontSize: Math.max(10.5, fs + 1),
        fontFace,
        bold: true,
        color: stripHexHash(theme.accentGreen),
        margin: 0,
      });
    }

    const subArrowH = Math.max(0.12, arrowH * 0.75);

    let lY = curY;
    step.leftBoxes.forEach((box, bi) => {
      if (bi > 0) {
        slide.addShape('line', {
          x: x + pLeftW * 0.48,
          y: lY,
          w: 0,
          h: subArrowH,
          line: { color: borderHex, pt: 1.8, endArrowType: 'triangle' },
        });
        lY += subArrowH;
      }
      const bH = estimateBoxH(box.lines, 20) * scale;
      drawRpBox(x, lY, pLeftW, bH, box, fs);
      lY += bH;
    });

    const firstLeftH = estimateBoxH(step.leftBoxes[0]?.lines ?? [''], 20) * scale;
    slide.addText(step.connectorLabel ?? '並列', {
      x: x + pLeftW + 0.04,
      y: curY + firstLeftH * 0.1,
      w: pRightX - (x + pLeftW) - 0.08,
      h: 0.28 * scale,
      fontSize: Math.max(10.5, fs + 0.8),
      fontFace,
      bold: true,
      align: 'center',
      margin: 0,
    });
    slide.addShape('line', {
      x: x + pLeftW,
      y: curY + firstLeftH * 0.55,
      w: pRightX - (x + pLeftW),
      h: 0,
      line: { color: borderHex, pt: 2 },
    });

    let rY = curY;
    let lastRightMidY = curY + firstLeftH * 0.5;
    step.rightBoxes.forEach((box, bi) => {
      if (bi > 0) {
        slide.addShape('line', {
          x: pRightX + pRightW * 0.5,
          y: rY,
          w: 0,
          h: subArrowH,
          line: { color: borderHex, pt: 1.8, endArrowType: 'triangle' },
        });
        rY += subArrowH;
      }
      const bH = estimateBoxH(box.lines, 21) * scale;
      drawRpBox(pRightX, rY, pRightW, bH, box, fs);
      lastRightMidY = rY + bH / 2;
      rY += bH;
    });

    const nextY = Math.max(lY, rY) + (isLast ? 0 : arrowH);
    const stemX = x + pLeftW * 0.48;

    if (!isLast) {
      slide.addShape('line', {
        x: stemX,
        y: lY,
        w: 0,
        h: Math.max(0.14, nextY - lY),
        line: { color: borderHex, pt: 2.25, endArrowType: 'triangle' },
      });
      const mergeLineY = Math.min(nextY - 0.08, Math.max(lY + 0.08, lastRightMidY));
      slide.addShape('line', {
        x: stemX,
        y: mergeLineY,
        w: pRightX - stemX,
        h: 0,
        line: { color: borderHex, pt: 2, beginArrowType: 'triangle' },
      });
    }

    if (isLast) {
      finalStepY = curY;
      finalStepH = Math.max(lY, rY) - curY;
    }
    noteY = Math.max(noteY, rY + 0.14 * scale);
    curY = nextY;
  });

  // Bottom-right flush callout: ALWAYS placed below right-column sideNotes so it NEVER overlaps them!
  if (data.bottomRightCallout) {
    const canWidenFinal =
      hasParallelStep && finalStepY >= noteY - 0.04;
    const cX = canWidenFinal ? x + w * 0.54 + 0.16 : rightNotesX;
    const cW = canWidenFinal ? w - w * 0.54 - 0.16 : rightNotesW;
    const cH = Math.max(0.46, bottomCalloutNatH * scale);
    const alignedWithFinal =
      finalStepH > 0 ? finalStepY + Math.max(0, (finalStepH - cH) / 2) : noteY;
    const cY = Math.min(
      y + h - cH - 0.02,
      Math.max(noteY + 0.06, alignedWithFinal)
    );
    slide.addShape('rect', {
      x: cX,
      y: cY,
      w: cW,
      h: cH,
      fill: { color: calloutHex },
      line: { type: 'none' },
    });
    slide.addText(
      toRichTextProps(data.bottomRightCallout, theme, {
        fontSize: Math.max(10, fs + 0.3),
        fontFace,
        bold: true,
      }),
      {
        x: cX + 0.08,
        y: cY + 0.03,
        w: cW - 0.16,
        h: cH - 0.06,
        margin: 0,
        valign: 'middle',
      }
    );
  }

  if (data.oralInstruction) {
    slide.addShape('rect', {
      x,
      y: Math.min(curY + 0.12, y + h - 0.44),
      w: w * 0.62,
      h: 0.4,
      fill: { color: 'FFFFCC' },
      line: { color: borderHex, pt: 1.2 },
    });
    slide.addText(
      toRichTextProps(data.oralInstruction, theme, { fontSize: 11.5, fontFace, bold: true }),
      {
        x: x + 0.1,
        y: Math.min(curY + 0.14, y + h - 0.42),
        w: w * 0.62 - 0.2,
        h: 0.36,
        margin: 0,
        valign: 'middle',
      }
    );
  }
}

/* ==================== 3. Criteria List ==================== */
function renderCriteriaList(
  slide: PptxGenJS.Slide,
  data: CriteriaListSlide,
  theme: DesignTheme,
  fontFace: string,
  x: number,
  y: number,
  w: number,
  h: number
) {
  let curY = y;
  const stripTags = (s: string) =>
    s.replace(/\{(?:red|blue|blue-u|green|u):([^}]+)\}/g, '$1');
  const baseFs = data.compact ? 12.5 : 13.8;
  const cpl = data.compact ? 48 : 42;
  const introH = data.intro ? 0.42 : 0;
  const totalLines = data.items.reduce((sum, it) => {
    const tLines = stripTags(it.text)
      .split('\n')
      .reduce((s, l) => s + Math.max(1, Math.ceil(l.length / cpl)), 0);
    const subLines = (it.subCriteria?.length ?? 0) * 0.92;
    return sum + tLines + subLines + 0.18;
  }, 0);
  const estH = introH + totalLines * (baseFs / 72) * 1.55;
  const autoScale = estH > h ? Math.max(0.62, (h - 0.08) / estH) : 1;
  const userScale = data.fontScale ?? 1;
  const finalScale = Math.min(autoScale, userScale);
  const fs = Math.max(8.5, Number((baseFs * finalScale).toFixed(1)));

  if (data.intro) {
    slide.addText(
      toRichTextProps(data.intro, theme, {
        fontSize: Math.max(10, Number((14.5 * finalScale).toFixed(1))),
        fontFace,
        bold: true,
      }),
      { x: x + 0.1, y: curY, w: w - 0.2, h: 0.36 * finalScale, margin: 0 }
    );
    curY += 0.42 * finalScale;
  }

  const rows: PptxGenJS.TableRow[] = [];
  data.items.forEach((item, idx) => {
    const numStr = item.number ?? `${idx + 1}.`;
    rows.push([
      {
        text: numStr,
        options: {
          bold: true,
          fontSize: fs,
          fontFace,
          valign: 'top',
          color: stripHexHash(theme.textColor),
        },
      },
      {
        text: toRichTextProps(item.text, theme, {
          fontSize: fs,
          fontFace,
          bold: true,
        }),
        options: { valign: 'top' },
      },
    ]);

    if (item.subCriteria && item.subCriteria.length > 0) {
      item.subCriteria.forEach((sub) => {
        rows.push([
          { text: '', options: {} },
          {
            text: [
              {
                text: `　　${sub.label}　：　`,
                options: {
                  fontSize: fs - 1.2,
                  fontFace,
                  bold: true,
                  color: stripHexHash(theme.textColor),
                },
              },
              ...toRichTextProps(sub.value, theme, {
                fontSize: fs - 1.2,
                fontFace,
                bold: true,
              }),
            ],
            options: { valign: 'top' },
          },
        ]);
      });
    }
  });

  slide.addTable(rows, {
    x: x + 0.08,
    y: curY,
    w: w - 0.16,
    colW: [0.46, w - 0.62],
    border: { type: 'none' },
    margin: data.compact ? [2, 2, 2, 2] : [3, 2, 3, 2],
  });
}

/* ==================== 4. Badge Tables ==================== */
function renderBadgeTables(
  slide: PptxGenJS.Slide,
  data: BadgeTablesSlide,
  theme: DesignTheme,
  fontFace: string,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const stripTags = (s: string) =>
    s.replace(/\{(?:red|blue|blue-u|green|u):([^}]+)\}/g, '$1');
  const borderHex = stripHexHash(theme.borderColor);
  const headerBg = stripHexHash(theme.tableHeaderBg);
  const badgeHex = stripHexHash(theme.badgeBorderColor);

  const secNatHeights = data.sections.map((sec) => {
    const colPcts = sec.colWidthsPct ?? [40, 60];
    const rowsH = sec.rows.reduce((sum, r) => {
      const mx = r.reduce((m, cell, ci) => {
        const pct = colPcts[ci] ?? 50;
        const cpl = Math.max(8, Math.round(44 * (pct / 100)));
        const ln = stripTags(cell)
          .split('\n')
          .reduce((s, l) => s + Math.max(1, Math.ceil(l.length / cpl)), 0);
        return Math.max(m, ln);
      }, 1);
      return sum + mx * 0.28 + 0.18;
    }, 0);
    return 0.54 + 0.42 + rowsH + 0.24;
  });
  const natTotal = secNatHeights.reduce((a, b) => a + b, 0);
  const autoScale = natTotal > h ? Math.max(0.55, (h - 0.06) / natTotal) : 1;
  const s = Math.min(autoScale, data.fontScale ?? 1);
  const cellFs = Math.max(8.5, Number((14.5 * s).toFixed(1)));
  const badgeFs = Math.max(10.5, Number((17.5 * s).toFixed(1)));
  const badgeH = Math.max(0.3, 0.46 * s);
  const padV = Math.max(2, Math.round(6 * s));

  let curY = y + 0.04;

  data.sections.forEach((sec, si) => {
    // Blue-bordered badge (auto-widened so longer labels never wrap outside the border)
    const badgeW = Math.min(
      w * 0.65,
      Math.max(1.85, sec.badgeLabel.length * (0.27 * s) + 0.48)
    );
    slide.addShape('rect', {
      x,
      y: curY,
      w: badgeW,
      h: badgeH,
      fill: { color: 'FFFFFF' },
      line: { color: badgeHex, pt: 2 },
    });
    slide.addText(sec.badgeLabel, {
      x: x + 0.08,
      y: curY,
      w: badgeW - 0.16,
      h: badgeH,
      fontSize: badgeFs,
      fontFace,
      bold: true,
      align: 'center',
      valign: 'middle',
      color: stripHexHash(theme.badgeTextColor),
      margin: 0,
      fit: 'shrink',
    });
    curY += badgeH + 0.08 * s;

    const colPcts = sec.colWidthsPct ?? [40, 60];
    const colW = colPcts.map((p) => (w * p) / 100);

    const rows: PptxGenJS.TableRow[] = [
      sec.columns.map((c) => ({
        text: c,
        options: {
          bold: true,
          fontSize: cellFs,
          fontFace,
          align: 'center',
          valign: 'middle',
          fill: { color: headerBg },
          color: stripHexHash(theme.textColor),
        },
      })),
      ...sec.rows.map((r) =>
        r.map((cell, ci) => ({
          text: toRichTextProps(cell, theme, {
            fontSize: cellFs,
            fontFace,
            bold: true,
            align: ci === 0 ? 'center' : 'left',
          }),
          options: {
            align: ci === 0 ? ('center' as const) : ('left' as const),
            valign: 'middle' as const,
          },
        }))
      ),
    ];

    slide.addTable(rows, {
      x,
      y: curY,
      w,
      colW,
      border: { pt: 1, color: borderHex },
      margin: [padV, 8, padV, 8],
    });

    curY += (secNatHeights[si] - 0.54) * s;
  });
}

/* ==================== 5. Flowchart Guide (Slide 6) ==================== */
function renderFlowchartGuide(
  slide: PptxGenJS.Slide,
  data: FlowchartGuideSlide,
  theme: DesignTheme,
  fontFace: string,
  x: number,
  y: number,
  w: number,
  h: number
) {
  let curY = y;
  if (data.diagramTitle) {
    slide.addText(data.diagramTitle, {
      x,
      y: curY - 0.08,
      w,
      h: 0.34,
      fontSize: 14,
      fontFace,
      bold: true,
      align: 'center',
      color: stripHexHash(theme.textColor),
      margin: 0,
    });
    curY += 0.32;
  }

  if (data.mode === 'image' && data.imageDataUrl) {
    const imgH = data.referenceBox ? h - 1.7 : h - 0.5;
    slide.addImage({
      data: data.imageDataUrl,
      x: x + 0.2,
      y: curY,
      w: w - 0.4,
      h: imgH,
      sizing: { type: 'contain', w: w - 0.4, h: imgH },
    });
    if (data.referenceBox) {
      renderReferenceBoxPptx(slide, data.referenceBox, theme, fontFace, x + 0.35, curY + imgH + 0.14, w - 0.7);
    }
    return;
  }

  // Structured clinical decision flowchart card
  const cardX = x + 0.35;
  const cardW = w - 0.7;
  const cardH = data.referenceBox ? 4.82 : 5.9;
  const rust = 'C84B24';
  const slate = '3D4F5F';

  slide.addShape('roundRect', {
    x: cardX,
    y: curY,
    w: cardW,
    h: cardH,
    rectRadius: 0.04,
    fill: { color: 'F4F2EA' },
    line: { type: 'none' },
  });

  // Top dark banner
  if (data.topBanner) {
    slide.addShape('rect', {
      x: cardX + 0.18,
      y: curY + 0.12,
      w: cardW - 0.36,
      h: 0.28,
      fill: { color: slate },
      line: { type: 'none' },
    });
    slide.addText(data.topBanner, {
      x: cardX + 0.18,
      y: curY + 0.12,
      w: cardW - 0.36,
      h: 0.28,
      fontSize: 11,
      fontFace,
      bold: true,
      align: 'center',
      valign: 'middle',
      color: 'FFFFFF',
      margin: 0,
    });
  }

  // 3 qualitative branches
  const branches = data.qualitativeBranches ?? [];
  const colPositions = [
    { cx: cardX + cardW * 0.15, cw: 1.3 },
    { cx: cardX + cardW * 0.54, cw: 3.4 },
    { cx: cardX + cardW * 0.87, cw: 1.3 },
  ];

  branches.slice(0, 3).forEach((br, idx) => {
    const pos = colPositions[idx];
    const pillW = 1.25;
    slide.addShape('rect', {
      x: pos.cx - pillW / 2,
      y: curY + 0.48,
      w: pillW,
      h: 0.32,
      fill: { color: 'FFFFFF' },
      line: { color: slate, pt: 1.5 },
    });
    slide.addText(br.condition, {
      x: pos.cx - pillW / 2,
      y: curY + 0.48,
      w: pillW,
      h: 0.32,
      fontSize: 11,
      fontFace,
      bold: true,
      align: 'center',
      valign: 'middle',
      margin: 0,
    });

    if (br.actionLabel) {
      slide.addShape('line', {
        x: pos.cx,
        y: curY + 0.8,
        w: 0,
        h: 0.22,
        line: { color: slate, pt: 2.5, endArrowType: 'triangle' },
      });
      slide.addShape('rect', {
        x: pos.cx - 0.65,
        y: curY + 1.04,
        w: 1.3,
        h: 0.32,
        fill: { color: rust },
        line: { type: 'none' },
      });
      slide.addText(br.actionLabel, {
        x: pos.cx - 0.65,
        y: curY + 1.04,
        w: 1.3,
        h: 0.32,
        fontSize: 10.5,
        fontFace,
        bold: true,
        align: 'center',
        valign: 'middle',
        color: 'FFFFFF',
        margin: 0,
      });
    } else if (br.promptText) {
      slide.addShape('line', {
        x: pos.cx,
        y: curY + 0.8,
        w: 0,
        h: 0.16,
        line: { color: slate, pt: 2, endArrowType: 'triangle' },
      });
      slide.addShape('rect', {
        x: pos.cx - pos.cw / 2,
        y: curY + 0.98,
        w: pos.cw,
        h: 0.52,
        fill: { color: 'FFFFFF' },
        line: { color: '94A3B8', pt: 1 },
      });
      slide.addText(br.promptText, {
        x: pos.cx - pos.cw / 2 + 0.06,
        y: curY + 1.0,
        w: pos.cw - 0.12,
        h: 0.48,
        fontSize: 9.5,
        fontFace,
        bold: true,
        align: 'center',
        valign: 'middle',
        color: rust,
        margin: 0,
      });

      const subs = br.subActions ?? [];
      subs.slice(0, 2).forEach((sa, si) => {
        const sx = si === 0 ? pos.cx - 0.88 : pos.cx + 0.88;
        slide.addShape('line', {
          x: sx,
          y: curY + 1.5,
          w: 0,
          h: 0.18,
          line: { color: slate, pt: 2, endArrowType: 'triangle' },
        });
        slide.addShape('rect', {
          x: sx - 0.68,
          y: curY + 1.7,
          w: 1.36,
          h: 0.28,
          fill: { color: sa.tone === 'action' ? rust : 'FFFFFF' },
          line: sa.tone === 'action' ? { type: 'none' } : { color: slate, pt: 1.2 },
        });
        slide.addText(sa.label, {
          x: sx - 0.68,
          y: curY + 1.7,
          w: 1.36,
          h: 0.28,
          fontSize: 9.5,
          fontFace,
          bold: true,
          align: 'center',
          valign: 'middle',
          color: sa.tone === 'action' ? 'FFFFFF' : '1E293B',
          margin: 0,
        });
        slide.addShape('line', {
          x: sx,
          y: curY + 1.98,
          w: 0,
          h: 0.2,
          line: { color: slate, pt: 2, endArrowType: 'triangle' },
        });
      });
    } else if (br.leadsToQuantitative) {
      slide.addShape('line', {
        x: pos.cx,
        y: curY + 0.8,
        w: 0,
        h: 1.38,
        line: { color: slate, pt: 3, endArrowType: 'triangle' },
      });
    }
  });

  // Left mini reduction table
  const lowerY = curY + 2.22;
  if (data.sideMiniTable) {
    const mtX = cardX + 0.18;
    const mtW = cardW * 0.28;
    slide.addText(data.sideMiniTable.title, {
      x: mtX,
      y: lowerY - 0.24,
      w: mtW,
      h: 0.22,
      fontSize: 9.5,
      fontFace,
      bold: true,
      align: 'center',
      margin: 0,
    });
    const mRows: PptxGenJS.TableRow[] = [
      data.sideMiniTable.columns.map((c) => ({
        text: c,
        options: {
          bold: true,
          fontSize: 9,
          fontFace,
          align: 'center',
          valign: 'middle',
          fill: { color: rust },
          color: 'FFFFFF',
        },
      })),
      ...data.sideMiniTable.rows.map((r) =>
        r.map((cell) => ({
          text: cell,
          options: {
            bold: true,
            fontSize: 9.5,
            fontFace,
            align: 'center' as const,
            valign: 'middle' as const,
            fill: { color: 'FFFFFF' },
          },
        }))
      ),
    ];
    slide.addTable(mRows, {
      x: mtX,
      y: lowerY,
      w: mtW,
      colW: [mtW * 0.52, mtW * 0.48],
      border: { pt: 0.75, color: '334155' },
      margin: [3, 3, 3, 3],
    });
  }

  // Right quantitative flow
  const qX = cardX + cardW * 0.32;
  const qW = cardW * 0.65;
  if (data.quantitativeBanner) {
    slide.addShape('rect', {
      x: qX,
      y: lowerY,
      w: qW,
      h: 0.26,
      fill: { color: slate },
      line: { type: 'none' },
    });
    slide.addText(data.quantitativeBanner, {
      x: qX,
      y: lowerY,
      w: qW,
      h: 0.26,
      fontSize: 10.5,
      fontFace,
      bold: true,
      align: 'center',
      valign: 'middle',
      color: 'FFFFFF',
      margin: 0,
    });
  }

  if (data.quantitativeDescription) {
    slide.addShape('rect', {
      x: qX,
      y: lowerY + 0.3,
      w: qW,
      h: 0.42,
      fill: { color: 'FFFFFF' },
      line: { color: '94A3B8', pt: 1 },
    });
    slide.addText(data.quantitativeDescription, {
      x: qX + 0.08,
      y: lowerY + 0.32,
      w: qW - 0.16,
      h: 0.38,
      fontSize: 9,
      fontFace,
      bold: true,
      align: 'center',
      valign: 'middle',
      color: '334155',
      margin: 0,
    });
  }

  const outcomes = data.quantitativeOutcomes ?? [];
  const gap = 0.16;
  const oW = (qW - gap * Math.max(outcomes.length - 1, 0)) / Math.max(outcomes.length, 1);
  outcomes.forEach((out, oi) => {
    const ox = qX + oi * (oW + gap);
    slide.addShape('rect', {
      x: ox,
      y: lowerY + 0.84,
      w: oW,
      h: 0.56,
      fill: { color: 'FFFFFF' },
      line: { color: slate, pt: 1.5 },
    });
    slide.addText(out.condition, {
      x: ox + 0.04,
      y: lowerY + 0.86,
      w: oW - 0.08,
      h: 0.52,
      fontSize: 9.5,
      fontFace,
      bold: true,
      align: 'center',
      valign: 'middle',
      margin: 0,
    });

    slide.addShape('line', {
      x: ox + oW / 2,
      y: lowerY + 1.4,
      w: 0,
      h: 0.2,
      line: { color: slate, pt: 2, endArrowType: 'triangle' },
    });

    const isAction = out.tone === 'action';
    const isWarn = out.tone === 'warn';
    slide.addShape('rect', {
      x: ox,
      y: lowerY + 1.62,
      w: oW,
      h: 0.54,
      fill: { color: isAction ? rust : isWarn ? 'FFFFFF' : 'E2E8F0' },
      line: isAction
        ? { type: 'none' }
        : { color: isWarn ? rust : slate, pt: 1.5 },
    });
    slide.addText(out.result, {
      x: ox + 0.04,
      y: lowerY + 1.64,
      w: oW - 0.08,
      h: 0.5,
      fontSize: 9,
      fontFace,
      bold: true,
      align: 'center',
      valign: 'middle',
      color: isAction ? 'FFFFFF' : '1E293B',
      margin: 0,
    });
  });

  if (data.bottomAlert) {
    slide.addText(data.bottomAlert, {
      x: cardX + 0.16,
      y: curY + cardH - 0.36,
      w: cardW - 0.32,
      h: 0.3,
      fontSize: 12.5,
      fontFace,
      bold: true,
      align: 'center',
      color: rust,
      margin: 0,
    });
  }

  if (data.referenceBox) {
    renderReferenceBoxPptx(
      slide,
      data.referenceBox,
      theme,
      fontFace,
      cardX,
      curY + cardH + 0.14,
      cardW
    );
  }
}

function renderReferenceBoxPptx(
  slide: PptxGenJS.Slide,
  refBox: NonNullable<FlowchartGuideSlide['referenceBox']>,
  theme: DesignTheme,
  fontFace: string,
  x: number,
  y: number,
  w: number
) {
  slide.addShape('rect', {
    x,
    y,
    w,
    h: 1.32,
    fill: { color: 'F4F2EA' },
    line: { type: 'none' },
  });
  slide.addShape('rect', {
    x: x + 0.16,
    y: y + 0.1,
    w: w - 0.32,
    h: 0.26,
    fill: { color: 'F4F2EA' },
    line: { color: '64748B', pt: 0.75, dashType: 'dash' },
  });
  slide.addText(refBox.title, {
    x: x + 0.22,
    y: y + 0.1,
    w: w - 0.44,
    h: 0.26,
    fontSize: 9.5,
    fontFace,
    bold: true,
    valign: 'middle',
    color: '334155',
    margin: 0,
  });
  slide.addText(
    toRichTextProps(refBox.lines.join('\n'), theme, {
      fontSize: 9,
      fontFace,
      defaultColor: '#334155',
    }),
    { x: x + 0.18, y: y + 0.4, w: w - 0.36, h: 0.86, margin: 0, valign: 'top' }
  );
}

/* ==================== 6. Adverse Event Table ==================== */
function renderAdverseEventTable(
  slide: PptxGenJS.Slide,
  data: AdverseEventTableSlide,
  theme: DesignTheme,
  fontFace: string,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const stripTags = (s: string) =>
    s.replace(/\{(?:red|blue|blue-u|green|u):([^}]+)\}/g, '$1');
  const borderHex = stripHexHash(theme.borderColor);
  const headerBg = stripHexHash(theme.tableHeaderBg);
  const baseFs = data.dense ? 10.5 : 14;
  const baseHeaderFs = data.dense ? 12 : 14.5;

  // Estimate natural height across all stacked sections using real wrapped lines
  const secEstH = data.sections.map((sec) => {
    const hasSub = Boolean(sec.hasSubConditionCol);
    const widthsPct = sec.colWidthsPct ?? (hasSub ? [22, 22, 56] : [28, 72]);
    const cplBase = Math.round((w * 72) / (baseFs * 1.15));
    const rowsH = sec.rows.reduce((sum, r) => {
      const l1 = stripTags(r.gradeOrCondition)
        .split('\n')
        .reduce((a, l) => a + Math.max(1, Math.ceil(l.length / Math.max(6, Math.round(cplBase * widthsPct[0] / 100)))), 0);
      const l2 = hasSub
        ? stripTags(r.subCondition ?? '')
            .split('\n')
            .reduce((a, l) => a + Math.max(1, Math.ceil(l.length / Math.max(6, Math.round(cplBase * widthsPct[1] / 100)))), 0)
        : 0;
      const la = stripTags(r.action)
        .split('\n')
        .reduce((a, l) => a + Math.max(1, Math.ceil(l.length / Math.max(10, Math.round(cplBase * widthsPct[widthsPct.length - 1] / 100)))), 0);
      const maxL = Math.max(1, l1, l2, la);
      return sum + maxL * ((baseFs / 72) * 1.42) + (data.dense ? 0.14 : 0.22);
    }, 0);
    return 0.34 + rowsH + 0.1;
  });

  const natTotal = secEstH.reduce((a, b) => a + b, 0);
  const autoScale = natTotal > h ? Math.max(0.55, (h - 0.06) / natTotal) : 1;
  const s = Math.min(autoScale, data.fontScale ?? 1);
  const fs = Math.max(7.5, Number((baseFs * s).toFixed(1)));
  const headerFs = Math.max(8.5, Number((baseHeaderFs * s).toFixed(1)));
  const padV = Math.max(2, Math.round((data.dense ? 4 : 8) * s));
  const padH = Math.max(4, Math.round((data.dense ? 6 : 10) * s));

  let curY = y;

  data.sections.forEach((sec, si) => {
    const hasSub = Boolean(sec.hasSubConditionCol);
    const totalCols = hasSub ? 3 : 2;
    const widthsPct = sec.colWidthsPct ?? (hasSub ? [22, 22, 56] : [28, 72]);
    const colW = widthsPct.map((p) => (w * p) / 100);

    const rows: PptxGenJS.TableRow[] = [
      [
        {
          text: sec.sectionTitle,
          options: {
            colspan: totalCols,
            bold: true,
            fontSize: headerFs,
            fontFace,
            align: 'left',
            valign: 'middle',
            fill: { color: headerBg },
            color: stripHexHash(theme.textColor),
          },
        },
      ],
    ];

    sec.rows.forEach((row) => {
      const firstSpan = row.firstColRowSpan ?? 1;
      const actionSpan = row.actionColRowSpan ?? 1;
      const mergeFirstTwo =
        hasSub && (!row.subCondition || row.subCondition.trim() === '');

      const cells: PptxTableCell[] = [];
      if (firstSpan > 0) {
        cells.push({
          text: toRichTextProps(row.gradeOrCondition, theme, {
            fontSize: fs,
            fontFace,
            bold: true,
          }),
          options: {
            rowspan: firstSpan > 1 ? firstSpan : undefined,
            colspan: mergeFirstTwo ? 2 : 1,
            valign: 'top',
          },
        });
      }
      if (hasSub && !mergeFirstTwo) {
        cells.push({
          text: toRichTextProps(row.subCondition ?? '', theme, {
            fontSize: fs,
            fontFace,
            bold: true,
          }),
          options: { valign: 'top' },
        });
      }
      if (actionSpan > 0) {
        cells.push({
          text: toRichTextProps(row.action, theme, {
            fontSize: fs,
            fontFace,
            bold: true,
          }),
          options: {
            rowspan: actionSpan > 1 ? actionSpan : undefined,
            valign: 'top',
          },
        });
      }
      rows.push(cells);
    });

    slide.addTable(rows, {
      x,
      y: curY,
      w,
      colW,
      border: { pt: 1, color: borderHex },
      margin: [padV, padH, padV, padH],
    });

    curY += secEstH[si] * s;
  });
}

/* ==================== 7. Notes & Table ==================== */
function renderNotesAndTable(
  slide: PptxGenJS.Slide,
  data: NotesAndTableSlide,
  theme: DesignTheme,
  fontFace: string,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const stripTags = (s: string) =>
    s.replace(/\{(?:red|blue|blue-u|green|u):([^}]+)\}/g, '$1');
  const borderHex = stripHexHash(theme.borderColor);
  const headerBg = stripHexHash(theme.tableHeaderBg);

  const colCount = Math.max(data.columns.length, 1);
  const colW =
    data.colWidthsPct && data.colWidthsPct.length === colCount
      ? data.colWidthsPct.map((p) => (w * p) / 100)
      : Array(colCount).fill(w / colCount);

  const estimateTableHeightAtFs = (testFs: number, padVIn: number) => {
    const hdrLines = data.columns.reduce((mx, c, ci) => {
      const cpl = Math.max(4, Math.floor((colW[ci] * 72) / (testFs * 1.15)));
      const ln = stripTags(c)
        .split('\n')
        .reduce((s, l) => s + Math.max(1, Math.ceil(l.length / cpl)), 0);
      return Math.max(mx, ln);
    }, 1);
    const bodyH = data.rows.reduce((sum, r) => {
      const rowMax = r.cells.reduce((mx, cell, ci) => {
        const span = r.rowSpans?.[ci] ?? 1;
        if (span === 0) return mx;
        const cpl = Math.max(4, Math.floor((colW[ci] * 72) / (testFs * 1.12)));
        const ln = stripTags(cell)
          .split('\n')
          .reduce((s, l) => s + Math.max(1, Math.ceil(l.length / cpl)), 0);
        return Math.max(mx, ln);
      }, 1);
      return sum + rowMax * ((testFs / 72) * 1.38) + padVIn * 2;
    }, 0);
    return hdrLines * ((testFs / 72) * 1.38) + padVIn * 2 + bodyH;
  };

  const hasNotes = data.notes.some((n) => n.trim().length > 0);
  const notesText = data.notes.join('\n');

  // Choose the largest readable font size in [7.5, 14.5] so notes + full table fit inside h
  let chosenFs = 14.5;
  let chosenNoteFs = 14.5;
  let chosenPadPt = 7;
  let chosenNotesH = 0;

  const candidates = [14.5, 13, 12, 11, 10, 9.2, 8.5, 7.8];
  for (const cand of candidates) {
    const padPt = cand >= 13 ? 7 : cand >= 11 ? 5 : cand >= 9.2 ? 4 : 3;
    const nFs = Math.min(14.5, cand + 0.5);
    const nLines = hasNotes
      ? stripTags(notesText)
          .split('\n')
          .reduce(
            (s, l) =>
              s + Math.max(1, Math.ceil(l.length / Math.max(24, Math.floor((w * 72) / (nFs * 1.12))))),
            0
          )
      : 0;
    const nH = hasNotes ? nLines * ((nFs / 72) * 1.42) + 0.14 : 0;
    const gap = hasNotes ? (cand >= 12 ? 0.16 : 0.1) : 0;
    const tblH = estimateTableHeightAtFs(cand, padPt / 72);
    chosenFs = cand;
    chosenNoteFs = nFs;
    chosenPadPt = padPt;
    chosenNotesH = nH;
    if (nH + gap + tblH <= h - 0.06) break;
  }

  if (data.fontScale && data.fontScale < 1) {
    chosenFs = Math.max(7.5, Number((chosenFs * data.fontScale).toFixed(1)));
    chosenNoteFs = Math.max(8, Number((chosenNoteFs * data.fontScale).toFixed(1)));
  }

  let tableY = y;
  if (hasNotes) {
    slide.addText(
      toRichTextProps(notesText, theme, {
        fontSize: chosenNoteFs,
        fontFace,
        bold: true,
      }),
      {
        x: x + 0.08,
        y: y + 0.02,
        w: w - 0.16,
        h: chosenNotesH,
        margin: 0,
        valign: 'top',
      }
    );
    tableY = y + chosenNotesH + (chosenFs >= 12 ? 0.14 : 0.08);
  }

  const rows: PptxGenJS.TableRow[] = [
    data.columns.map((c) => ({
      text: c,
      options: {
        bold: true,
        fontSize: chosenFs,
        fontFace,
        align: 'center',
        valign: 'middle',
        fill: { color: headerBg },
        color: stripHexHash(theme.textColor),
      },
    })),
    ...data.rows.map((r) => {
      const cells: PptxTableCell[] = [];
      r.cells.forEach((cell, ci) => {
        const span = r.rowSpans?.[ci] ?? 1;
        if (span === 0) return;
        cells.push({
          text: toRichTextProps(cell, theme, {
            fontSize: chosenFs,
            fontFace,
            bold: true,
            align: ci === 0 ? 'center' : 'left',
          }),
          options: {
            rowspan: span > 1 ? span : undefined,
            align: ci === 0 ? 'center' : 'left',
            valign: 'middle',
          },
        });
      });
      return cells;
    }),
  ];

  slide.addTable(rows, {
    x,
    y: tableY,
    w,
    colW,
    border: { pt: 1, color: borderHex },
    margin: [chosenPadPt, chosenPadPt + 2, chosenPadPt, chosenPadPt + 2],
  });
}

/* ==================== 8. Dose Matrix ==================== */
function renderDoseMatrix(
  slide: PptxGenJS.Slide,
  data: DoseMatrixSlide,
  theme: DesignTheme,
  fontFace: string,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const borderHex = stripHexHash(theme.borderColor);
  const colCount = data.columns.length;
  const colW = Array(colCount).fill(w / Math.max(colCount, 1));

  const footerReserve = (data.unitLabel ? 0.4 : 0) + (data.footnote ? 0.44 : 0) + 0.22;
  const availTableH = Math.max(1.8, h - footerReserve);
  const estCellLines = (txt: string, colWIn: number, testFs: number) => {
    const cpl = Math.max(5, Math.floor((colWIn * 72) / (testFs * 1.15)));
    return txt
      .split('\n')
      .reduce((sum, ln) => sum + Math.max(1, Math.ceil(ln.length / cpl)), 0);
  };
  const baseFs = data.rows.length >= 6 ? 13.5 : 15.5;
  const baseRowH = [
    Math.max(0.54, ...data.columns.map((c, ci) => estCellLines(c, colW[ci], baseFs) * 0.28 + 0.24)),
    ...data.rows.map((r) =>
      Math.max(0.5, ...r.map((c, ci) => estCellLines(c, colW[ci], baseFs) * 0.28 + 0.22))
    ),
  ];
  const natH = baseRowH.reduce((a, b) => a + b, 0);
  const s = Math.min(
    natH > availTableH ? Math.max(0.52, availTableH / natH) : 1,
    data.fontScale ?? 1
  );
  const rowH = baseRowH.map((r) => Number((r * s).toFixed(2)));
  const totalH = rowH.reduce((a, b) => a + b, 0);
  const hdrFs = Math.max(9.5, Number((baseFs * s).toFixed(1)));
  const cellFs = Math.max(9.5, Number(((baseFs + 0.5) * s).toFixed(1)));

  const rows: PptxGenJS.TableRow[] = [
    data.columns.map((c) => ({
      text: c,
      options: {
        bold: true,
        fontSize: hdrFs,
        fontFace,
        align: 'center',
        valign: 'middle',
        fill: { color: 'FFFFFF' },
        color: stripHexHash(theme.textColor),
      },
    })),
    ...data.rows.map((r) =>
      r.map((cell) => ({
        text: cell,
        options: {
          bold: true,
          fontSize: cellFs,
          fontFace,
          align: 'center' as const,
          valign: 'middle' as const,
          fill: { color: 'FFFFFF' },
          color: stripHexHash(theme.textColor),
        },
      }))
    ),
  ];

  slide.addTable(rows, {
    x,
    y: y + 0.16,
    w,
    colW,
    rowH,
    border: { pt: 1, color: borderHex },
    margin: [Math.max(3, Math.round(8 * s)), 6, Math.max(3, Math.round(8 * s)), 6],
  });

  let nextY = y + 0.16 + totalH + 0.12;
  if (data.unitLabel) {
    slide.addText(data.unitLabel, {
      x,
      y: nextY,
      w,
      h: 0.34,
      fontSize: Math.max(11, Number((16 * s).toFixed(1))),
      fontFace,
      bold: true,
      align: 'right',
      color: stripHexHash(theme.textColor),
      margin: 0,
    });
    nextY += 0.36;
  }

  if (data.footnote) {
    slide.addText(
      toRichTextProps(data.footnote, theme, {
        fontSize: Math.max(10, Number((13.5 * s).toFixed(1))),
        fontFace,
        bold: true,
      }),
      {
        x,
        y: nextY,
        w,
        h: 0.42,
        margin: 0,
        valign: 'top',
      }
    );
  }
}

/* ==================== 9. Info / Formula / Notice ==================== */
function renderInfoNotice(
  slide: PptxGenJS.Slide,
  data: InfoNoticeSlide,
  theme: DesignTheme,
  fontFace: string,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const borderHex = stripHexHash(theme.borderColor);
  const headerBgHex = stripHexHash(theme.tableHeaderBg);
  const protoHex = stripHexHash(theme.protocolHeaderColor);

  const stripTags = (s: string) =>
    s.replace(/\{(?:red|blue|blue-u|green|u):([^}]+)\}/g, '$1');

  const blockSpecs = data.blocks.map((blk) => {
    const style = blk.style ?? 'plain';
    const bodyLines = stripTags(blk.body)
      .split('\n')
      .reduce((s, l) => s + Math.max(1, Math.ceil(l.length / 42)), 0);
    const headingLines = blk.heading ? 1.15 : 0;
    const pad = style === 'plain' ? 0.12 : 0.26;
    const natH = Math.max(0.55, (bodyLines + headingLines) * 0.27 + pad);
    return { blk, style, natH };
  });

  const footerH = data.footerRef ? 0.36 : 0.04;
  const availH = h - footerH - 0.08;
  const baseGap = 0.2;
  const natTotal =
    blockSpecs.reduce((s, b) => s + b.natH, 0) +
    Math.max(0, blockSpecs.length - 1) * baseGap;

  const scale = natTotal > availH ? Math.max(0.7, availH / natTotal) : 1;
  const gap = Math.max(0.12, baseGap * scale);
  const headingFs = Math.max(12, Number((14.5 * scale).toFixed(1)));
  const bodyFs = Math.max(11, Number((13.5 * scale).toFixed(1)));

  let curY = y + 0.06;
  blockSpecs.forEach(({ blk, style, natH }) => {
    const blkH = natH * scale;

    if (style === 'formula' || style === 'callout' || style === 'alert') {
      slide.addShape('roundRect', {
        x: x + 0.08,
        y: curY,
        w: w - 0.16,
        h: blkH,
        rectRadius: 0.04,
        fill: {
          color:
            style === 'alert'
              ? 'FFFF66'
              : style === 'callout'
              ? headerBgHex
              : 'F8FAFC',
        },
        line: {
          color: style === 'callout' ? protoHex : borderHex,
          pt: 1.5,
        },
      });
    }

    const runs: PptxTextItem[] = [];
    if (blk.heading) {
      runs.push({
        text: blk.heading,
        options: {
          fontSize: headingFs,
          fontFace,
          bold: true,
          color: stripHexHash(style === 'alert' ? theme.accentRed : theme.textColor),
          breakLine: true,
        },
      });
    }
    runs.push(
      ...toRichTextProps(blk.body, theme, {
        fontSize: bodyFs,
        fontFace,
        bold: true,
        defaultColor: style === 'alert' ? theme.accentRed : theme.textColor,
      })
    );

    slide.addText(runs, {
      x: x + (style === 'plain' ? 0.12 : 0.24),
      y: curY + (style === 'plain' ? 0.04 : 0.1),
      w: w - (style === 'plain' ? 0.24 : 0.48),
      h: blkH - (style === 'plain' ? 0.08 : 0.2),
      margin: 0,
      valign: style === 'plain' ? 'top' : 'middle',
    });

    curY += blkH + gap;
  });

  if (data.footerRef) {
    slide.addText(
      toRichTextProps(data.footerRef, theme, {
        fontSize: 11.5,
        fontFace,
        defaultColor: '#475569',
        align: 'right',
      }),
      { x, y: y + h - 0.32, w, h: 0.3, align: 'right', margin: 0 }
    );
  }
}

export function validateDeckJson(raw: unknown): RegimenDeck {
  if (!raw || typeof raw !== 'object') {
    throw new Error('JSONのルートはオブジェクトである必要があります。');
  }
  const obj = raw as Partial<RegimenDeck>;
  if (!obj.metadata || !Array.isArray(obj.slides) || obj.slides.length === 0) {
    throw new Error('metadata と 1枚以上の slides が必要です。');
  }
  return obj as RegimenDeck;
}

export function getSlidePreviewLabel(slide: RegimenSlide): string {
  const base = slide.titleSuffix
    ? `${slide.title}${slide.titleSuffix}`
    : slide.title;
  return slide.courseBadge ? `[${slide.courseBadge}] ${base}` : base;
}
