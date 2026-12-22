export type AspectRatio = '4:3' | '16:9';

export type FontFamilyKey =
  | 'meiryo'
  | 'biz-udpgothic'
  | 'yu-gothic'
  | 'noto-sans-jp';

export interface DesignTheme {
  id: string;
  name: string;
  aspectRatio: AspectRatio;
  fontFamily: FontFamilyKey;
  protocolHeaderColor: string;
  titleColor: string;
  textColor: string;
  tableHeaderBg: string;
  calloutBg: string;
  badgeBorderColor: string;
  badgeTextColor: string;
  accentRed: string;
  accentBlue: string;
  accentGreen: string;
  borderColor: string;
  slideBg: string;
  titleSizePt: number;
  bodySizePt: number;
  headerPrefix: string;
  showProtocolNumber: boolean;
  showSlideNumbers: boolean;
  titleBrackets: boolean;
}

export interface DeckMetadata {
  protocolNumber: string;
  regimenName: string;
  cancerType?: string;
  sourceDocument?: string;
  cycleDays?: number;
  notes?: string;
}

export type SlideKind =
  | 'regimen_overview'
  | 'infusion_schedule'
  | 'criteria_list'
  | 'badge_tables'
  | 'flowchart_guide'
  | 'adverse_event_table'
  | 'notes_and_table'
  | 'dose_matrix';

export interface BaseSlide {
  id: string;
  kind: SlideKind;
  title: string;
  /** Optional suffix after 【title】, e.g. （FOLFIRI 療法 ①） */
  titleSuffix?: string;
  /** Optional high-visibility course badge, e.g. "1コース目", "2コース目以降", "3コース目以降" */
  courseBadge?: string;
  /** Override bracket formatting for slides without 【】 */
  hideTitleBrackets?: boolean;
  /** Optional slide-level protocol number override */
  protocolNumberOverride?: string;
}

/* ---------- 1. Regimen Overview (Slide 1) ---------- */
export interface RegimenDrugLine {
  name: string;
  dose: string;
  duration: string;
  route: string;
}

export interface RegimenDrugGroup {
  drugs: RegimenDrugLine[];
  dayLabel: string;
  showBrace?: boolean;
}

export interface CourseScheduleRow {
  label: string;
  marks: string[];
}

export interface RegimenOverviewSlide extends BaseSlide {
  kind: 'regimen_overview';
  groups: RegimenDrugGroup[];
  scheduleDays: string[];
  scheduleRows: CourseScheduleRow[];
  restLabel?: string;
  footerNote: string;
}

/* ---------- 2. Infusion Schedule Flowchart (Slide 2) ---------- */
export interface InfusionBox {
  lines: string[];
}

export type InfusionStep =
  | {
      type: 'single';
      box: InfusionBox;
    }
  | {
      type: 'parallel';
      connectorLabel?: string;
      leftBoxes: InfusionBox[];
      rightBoxes: InfusionBox[];
      rightHeaderNote?: string;
    };

export interface InfusionSideNote {
  text: string;
  tone?: 'default' | 'green' | 'red';
}

export interface InfusionScheduleSlide extends BaseSlide {
  kind: 'infusion_schedule';
  topCallout?: string;
  steps: InfusionStep[];
  sideNotes: InfusionSideNote[];
  bottomRightCallout?: string;
}

/* ---------- 3. Criteria List (Slides 3, 4, 13) ---------- */
export interface SubCriterion {
  label: string;
  value: string;
}

export interface CriteriaItem {
  number?: string;
  text: string;
  subCriteria?: SubCriterion[];
}

export interface CriteriaListSlide extends BaseSlide {
  kind: 'criteria_list';
  intro?: string;
  items: CriteriaItem[];
  compact?: boolean;
}

/* ---------- 4. Badge Tables (Slide 5) ---------- */
export interface BadgeTableSection {
  badgeLabel: string;
  columns: string[];
  colWidthsPct?: number[];
  rows: string[][];
}

export interface BadgeTablesSlide extends BaseSlide {
  kind: 'badge_tables';
  sections: BadgeTableSection[];
}

/* ---------- 5. Flowchart / Visual Guide (Slide 6) ---------- */
export interface FlowchartBranch {
  trigger: string;
  prompt?: string;
  outcomes: {
    label: string;
    tone: 'action' | 'neutral' | 'warn' | 'stop';
    detail?: string;
  }[];
}

export interface MiniTable {
  title: string;
  columns: string[];
  rows: string[][];
}

export interface ReferenceBox {
  title: string;
  lines: string[];
}

export interface FlowchartGuideSlide extends BaseSlide {
  kind: 'flowchart_guide';
  mode: 'structured' | 'image';
  /** Caption shown above diagram, e.g. 〔尿蛋白検査及び蛋白尿発現時の対処方法〕 */
  diagramTitle: string;
  /** Used when mode === 'image' */
  imageDataUrl?: string;
  imageCaption?: string;
  /** Used when mode === 'structured' */
  topBanner?: string;
  qualitativeBranches?: {
    condition: string;
    actionLabel?: string;
    actionTone?: 'action' | 'neutral' | 'stop';
    promptText?: string;
    subActions?: { label: string; tone: 'action' | 'neutral' }[];
    leadsToQuantitative?: boolean;
  }[];
  quantitativeBanner?: string;
  quantitativeDescription?: string;
  quantitativeOutcomes?: {
    condition: string;
    result: string;
    tone: 'action' | 'warn' | 'stop';
  }[];
  sideMiniTable?: MiniTable;
  bottomAlert?: string;
  referenceBox?: ReferenceBox;
}

/* ---------- 6. Adverse Event Reduction/Stop Table (Slides 7, 8, 9, 12) ---------- */
export interface AdverseEventRow {
  gradeOrCondition: string;
  subCondition?: string;
  action: string;
  /** Merge first column across N rows starting here (1 = no merge, 0 = covered by above) */
  firstColRowSpan?: number;
  /** Merge action column across N rows starting here (1 = no merge, 0 = covered by above) */
  actionColRowSpan?: number;
}

export interface AdverseEventSection {
  sectionTitle: string;
  hasSubConditionCol?: boolean;
  colWidthsPct?: number[];
  rows: AdverseEventRow[];
}

export interface AdverseEventTableSlide extends BaseSlide {
  kind: 'adverse_event_table';
  sections: AdverseEventSection[];
  dense?: boolean;
}

/* ---------- 7. Notes + Table (Slide 10) ---------- */
export interface TableRowWithSpan {
  cells: string[];
  rowSpans?: number[];
}

export interface NotesAndTableSlide extends BaseSlide {
  kind: 'notes_and_table';
  notes: string[];
  columns: string[];
  colWidthsPct?: number[];
  rows: TableRowWithSpan[];
}

/* ---------- 8. Dose Matrix Table (Slide 11) ---------- */
export interface DoseMatrixSlide extends BaseSlide {
  kind: 'dose_matrix';
  columns: string[];
  rows: string[][];
  unitLabel?: string;
  footnote?: string;
}

export type RegimenSlide =
  | RegimenOverviewSlide
  | InfusionScheduleSlide
  | CriteriaListSlide
  | BadgeTablesSlide
  | FlowchartGuideSlide
  | AdverseEventTableSlide
  | NotesAndTableSlide
  | DoseMatrixSlide;

export interface RegimenDeck {
  schemaVersion: '1.0';
  metadata: DeckMetadata;
  theme: DesignTheme;
  slides: RegimenSlide[];
}

export interface SlideTemplateMeta {
  kind: SlideKind;
  label: string;
  shortDesc: string;
  sampleRef: string;
}

export const SLIDE_TEMPLATES: SlideTemplateMeta[] = [
  {
    kind: 'regimen_overview',
    label: 'レジメン概要・コース表',
    shortDesc: '投与薬剤・用量・時間枠と1コースの投与スケジュール表',
    sampleRef: 'Slide 1',
  },
  {
    kind: 'infusion_schedule',
    label: '点滴スケジュール（フロー図）',
    shortDesc: '前投薬〜メイン薬剤（並列対応）〜フラッシュの点滴フロー図',
    sampleRef: 'Slide 2',
  },
  {
    kind: 'criteria_list',
    label: '基準リスト（適格・除外・中止）',
    shortDesc: '番号付きリスト＋検査値などのインデント対照項目',
    sampleRef: 'Slide 3, 4, 13',
  },
  {
    kind: 'badge_tables',
    label: '薬剤バッジ付き基準表',
    shortDesc: '青枠の薬剤ラベル＋水色ヘッダーの投与開始基準表',
    sampleRef: 'Slide 5',
  },
  {
    kind: 'flowchart_guide',
    label: '有害事象対処フロー／図版',
    shortDesc: '構造化フローチャート＋参考枠、または適正使用ガイド図版の貼付',
    sampleRef: 'Slide 6',
  },
  {
    kind: 'adverse_event_table',
    label: '有害事象 減量・中止基準表',
    shortDesc: '水色見出し帯＋セル結合対応の2〜3列詳細テーブル',
    sampleRef: 'Slide 7, 8, 9, 12',
  },
  {
    kind: 'notes_and_table',
    label: '補足説明＋基準表',
    shortDesc: '上部の箇条書き説明と下部の前投薬・対処テーブル',
    sampleRef: 'Slide 10',
  },
  {
    kind: 'dose_matrix',
    label: '減量段階マトリクス表',
    shortDesc: '初回・1段階・2段階減量の薬剤別用量一覧表と単位注記',
    sampleRef: 'Slide 11',
  },
];

export function createBlankSlide(kind: SlideKind): RegimenSlide {
  const id = `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  switch (kind) {
    case 'regimen_overview':
      return {
        id,
        kind,
        title: '新規レジメン療法',
        groups: [
          {
            dayLabel: 'day 1',
            showBrace: true,
            drugs: [
              { name: '薬剤A', dose: '100mg/m²', duration: '60 分', route: '点滴静注' },
              { name: '薬剤B', dose: '500mg/m²', duration: '30 分', route: '点滴静注' },
            ],
          },
        ],
        scheduleDays: ['1', '・・・', '21'],
        scheduleRows: [{ label: '薬剤A + B', marks: ['↓', '', ''] }],
        restLabel: '休薬',
        footerNote: '3週間（21日間）を1コースとし投与を繰り返す。',
      };
    case 'infusion_schedule':
      return {
        id,
        kind,
        title: '点滴スケジュール',
        topCallout: '◆{u:生理食塩液} {u:250mL} {u:でルートキープ}すること。',
        steps: [
          {
            type: 'single',
            box: { lines: ['前投薬（制吐剤・デキサメタゾン等）　（15 分）'] },
          },
          {
            type: 'single',
            box: {
              lines: [
                '薬剤A 100mg/m²　（60 分）',
                '{red:◆フィルター付き輸液セットを使用}',
              ],
            },
          },
          {
            type: 'single',
            box: { lines: ['生理食塩液 50mL　（フラッシュ用）'] },
          },
        ],
        sideNotes: [
          { text: '※ 投与後の支持療法・経口薬の指示を記載。', tone: 'default' },
        ],
        bottomRightCallout: '◆終了時は必ずルートキープ輸液でフラッシュをすること。',
      };
    case 'criteria_list':
      return {
        id,
        kind,
        title: '適格基準',
        items: [
          { number: '1.', text: '{green:対象疾患・病期}と診断されている症例' },
          { number: '2.', text: 'PS(ECOG) 0〜1 である症例' },
          {
            number: '3.',
            text: '主要臓器機能が保たれており、以下の基準を満たす症例',
            subCriteria: [
              { label: '好中球数', value: '1,500/μL 以上' },
              { label: '血小板数', value: '100,000/μL 以上' },
            ],
          },
        ],
      };
    case 'badge_tables':
      return {
        id,
        kind,
        title: '次コース投与開始基準',
        sections: [
          {
            badgeLabel: '薬剤A',
            columns: ['項目', '投与開始基準'],
            colWidthsPct: [38, 62],
            rows: [
              ['好中球数', '≧1,500/μL'],
              ['血小板数', '≧100,000/μL'],
              ['非血液毒性', 'Grade1 以下'],
            ],
          },
        ],
      };
    case 'flowchart_guide':
      return {
        id,
        kind,
        title: '有害事象対処フロー',
        hideTitleBrackets: true,
        mode: 'structured',
        diagramTitle: '〔有害事象発現時の対処フローチャート〕',
        topBanner: '初回評価・検査',
        qualitativeBranches: [
          { condition: 'Grade 1', actionLabel: '投与継続', actionTone: 'action' },
          {
            condition: 'Grade 2',
            promptText: '症状・経過を踏まえ投与可否を判断する',
            subActions: [
              { label: '投与継続', tone: 'action' },
              { label: '休薬・精査', tone: 'neutral' },
            ],
            leadsToQuantitative: true,
          },
          { condition: 'Grade 3 以上', leadsToQuantitative: true },
        ],
        quantitativeBanner: '詳細評価・再評価',
        quantitativeDescription: '回復状況に応じて再開・減量・中止を判断する',
        quantitativeOutcomes: [
          { condition: 'Grade 1 以下へ回復', result: '投与再開', tone: 'action' },
          { condition: '14日以内に回復', result: '1段階減量して再開', tone: 'warn' },
          { condition: '回復しない / 重篤', result: '投与中止', tone: 'stop' },
        ],
        bottomAlert: '投与期間中は定期的に検査・症状確認を実施してください。',
      };
    case 'adverse_event_table':
      return {
        id,
        kind,
        title: '減量・中止基準',
        sections: [
          {
            sectionTitle: '主な有害事象',
            colWidthsPct: [28, 72],
            rows: [
              {
                gradeOrCondition: 'Grade 2',
                action: '・Grade 1 以下に回復するまで{blue:休薬}し、同量で再開する。',
              },
              {
                gradeOrCondition: 'Grade 3',
                action: '・Grade 1 以下に回復するまで{blue:休薬}し、{blue:1段階減量}して再開する。',
              },
              {
                gradeOrCondition: 'Grade 4',
                action: '・投与を{blue:中止}する。',
              },
            ],
          },
        ],
      };
    case 'notes_and_table':
      return {
        id,
        kind,
        title: '前投薬・支持療法',
        notes: [
          '・投与前に必要な前投薬を必ず確認すること。',
          '・Infusion reaction 発現時は次回以降の前投薬を強化する。',
        ],
        columns: ['Grade', '発現回数', '次回投与以降の前投薬'],
        colWidthsPct: [18, 32, 50],
        rows: [
          { cells: ['1 又は 2', '1 回', '抗ヒスタミン剤'], rowSpans: [2, 1, 1] },
          { cells: ['', '2 回目以降', '抗ヒスタミン剤＋解熱鎮痛剤＋ステロイド'], rowSpans: [0, 1, 1] },
        ],
      };
    case 'dose_matrix':
      return {
        id,
        kind,
        title: '減量基準',
        titleSuffix: '（用量レベル表）',
        columns: ['減量段階', '薬剤A', '薬剤B'],
        rows: [
          ['初回投与量', '100', '500'],
          ['1 段階減量レベル', '80', '400'],
          ['2 段階減量レベル', '60', '300'],
        ],
        unitLabel: '(mg/m²)',
      };
  }
}
