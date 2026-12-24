import type {
  AdverseEventTableSlide,
  CriteriaListSlide,
  InfusionMiniTable,
  InfusionScheduleSlide,
  InfusionSideNote,
  InfusionStep,
  RegimenDeck,
  RegimenOverviewSlide,
  RegimenSlide,
} from '../types/regimen';
import { HOSPITAL_SLIDE_PRESETS } from '../data/hospitalStandards';
import type { RegimenRecord } from '../services/regimenRepository';

export type CombinationModuleCategory =
  | 'anti_vegf'
  | 'ici'
  | 'anti_egfr'
  | 'oral_tki'
  | 'oral_chemo'
  | 'her2_adc'
  | 'cytotoxic'
  | 'other';

export const COMBINATION_CATEGORY_META: Record<
  CombinationModuleCategory,
  { label: string; color: string; bg: string }
> = {
  anti_vegf: { label: '抗VEGF抗体', color: '#047857', bg: '#d1fae5' },
  ici: { label: '免疫チェックポイント阻害薬', color: '#1d4ed8', bg: '#dbeafe' },
  anti_egfr: { label: '抗EGFR抗体', color: '#7c3aed', bg: '#ede9fe' },
  oral_tki: { label: '経口分子標的薬', color: '#b45309', bg: '#fef3c7' },
  oral_chemo: { label: '経口抗がん剤', color: '#c2410c', bg: '#ffedd5' },
  her2_adc: { label: 'HER2 / ADC製剤', color: '#be185d', bg: '#fce7f3' },
  cytotoxic: { label: '殺細胞性抗がん剤', color: '#334155', bg: '#f1f5f9' },
  other: { label: 'その他・新薬', color: '#475569', bg: '#e2e8f0' },
};

export type ExtraSlidePresetKey =
  | 'bev-criteria'
  | 'ici-footer'
  | 'ici-irae-table'
  | 'egfr-skin-ir'
  | 'oral-tki-reduction'
  | 'calvert-formula'
  | 'ptx-notice'
  | 'doxil-notice';

export const EXTRA_SLIDE_PRESET_LABELS: Record<ExtraSlidePresetKey, string> = {
  'bev-criteria': '抗VEGF：尿蛋白・高血圧 投与可否基準表',
  'ici-irae-table': 'ICI：irAE 休薬・中止基準サマリー表',
  'ici-footer': 'ICI：院内定型【副作用出現時の対処法】',
  'egfr-skin-ir': '抗EGFR：皮膚障害・IR 対処基準表',
  'oral-tki-reduction': '経口分子標的薬：休薬・減量・中止基準表',
  'calvert-formula': 'カルボプラチン計算式（Calvert/Jelliffe式）',
  'ptx-notice': 'パクリタキセル投与時の注意事項（0.22μm）',
  'doxil-notice': 'ドキシルの使用上の注意事項（フィルター禁止）',
};

export interface CombinationDrugModule {
  id: string;
  moduleKey: string;
  isBuiltIn?: boolean;
  name: string;
  drugName: string;
  shortName: string;
  category: CombinationModuleCategory;
  description: string;
  dose: string;
  duration: string;
  route: '点滴静注' | '内服' | '皮下注' | '筋注';
  dayLabel: string;
  diluent: string;
  insertPosition: 'start' | 'after_premed' | 'end' | 'oral_only';
  namePosition: 'prefix' | 'suffix';
  filterRule: 'required' | 'prohibited' | 'none';
  needsFlush: boolean;
  premedAddition?: string;
  sideNotes: InfusionSideNote[];
  oralBarLabel?: string;
  oralRestLabel?: string;
  oralInstruction?: string;
  sideTable?: InfusionMiniTable;
  extraSlideKeys: ExtraSlidePresetKey[];
  eligibilityHints: string[];
  exclusionHints: string[];
  isActive?: boolean;
  updatedAt?: string;
}

export interface SafetyAlert {
  level: 'danger' | 'warn' | 'info';
  title: string;
  detail: string;
}

export interface BuildCombinationOptions {
  baseRecord: RegimenRecord;
  module: CombinationDrugModule;
  newProtocolNumber: string;
  newRegimenName: string;
  newCancerType: string;
  overrideDose?: string;
  overrideDuration?: string;
  overrideDayLabel?: string;
  overridePosition?: 'start' | 'after_premed' | 'end' | 'oral_only';
  splitDaySchedule?: boolean;
  appendCriteriaHints?: boolean;
  includeExtraSlides?: boolean;
  upgradeRouteKeepTo250?: boolean;
}

const uid = (prefix = 'combo') =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

/**
 * 院内103プロトコール（protoA 65件＋protoF 38件）の実績から構築した標準併用薬剤モジュール
 */
export const BUILTIN_COMBINATION_MODULES: CombinationDrugModule[] = [
  {
    id: 'builtin-bev-15',
    moduleKey: 'bev-15',
    isBuiltIn: true,
    name: 'アバスチン（ベバシズマブ）15mg/kg（3週毎）',
    drugName: 'アバスチン',
    shortName: 'アバスチン',
    category: 'anti_vegf',
    description: '卵巣癌・子宮頸癌・肺癌等の3週毎TC/DC/GEM併用標準（初回90→60→30分）',
    dose: '15mg/kg',
    duration: '初回：90分\n2回目：60分\n3回目以降：30分',
    route: '点滴静注',
    dayLabel: 'day 1',
    diluent: '生理食塩液 100mL',
    insertPosition: 'end',
    namePosition: 'suffix',
    filterRule: 'none',
    needsFlush: true,
    sideNotes: [
      {
        text: '※アバスチンの投与時間は、初回の認容性が良好であれば 2 回目は 60 分、3 回目以降は 30 分に短縮が可能。',
        tone: 'green',
      },
    ],
    extraSlideKeys: ['bev-criteria'],
    eligibilityHints: [
      '尿蛋白が試験紙法 1+ 以下（2+ 以上は 24 時間蓄尿または UPCR < 2g/日）であること',
      '血圧がコントロールされていること（降圧薬併用可）',
    ],
    exclusionHints: [
      'コントロール不能な高血圧、血栓塞栓症・消化管穿孔・重篤な出血の既往を有する症例',
      '大手術後 28 日以内、または創傷治癒遅延のある症例',
    ],
  },
  {
    id: 'builtin-bev-5',
    moduleKey: 'bev-5',
    isBuiltIn: true,
    name: 'アバスチン（ベバシズマブ）5mg/kg（2週毎）',
    drugName: 'アバスチン',
    shortName: 'アバスチン',
    category: 'anti_vegf',
    description: '大腸癌 FOLFIRI / m-FOLFOX6 等 2週毎レジメン併用標準',
    dose: '5mg/kg',
    duration: '初回：90分\n2回目：60分\n3回目以降：30分',
    route: '点滴静注',
    dayLabel: 'day 1',
    diluent: '生理食塩液 100mL',
    insertPosition: 'after_premed',
    namePosition: 'suffix',
    filterRule: 'none',
    needsFlush: true,
    sideNotes: [
      {
        text: '※アバスチンの投与時間は、初回の認容性が良好であれば 2 回目は 60 分、3 回目以降は 30 分に短縮が可能。',
        tone: 'green',
      },
    ],
    extraSlideKeys: ['bev-criteria'],
    eligibilityHints: [
      '尿蛋白が試験紙法 1+ 以下（2+ 以上は UPCR < 2g/日）であること',
    ],
    exclusionHints: [
      'コントロール不能な高血圧、血栓塞栓症・消化管穿孔・喀血の既往を有する症例',
    ],
  },
  {
    id: 'builtin-ramucirumab',
    moduleKey: 'ramucirumab',
    isBuiltIn: true,
    name: 'サイラムザ（ラムシルマブ）8mg/kg',
    drugName: 'サイラムザ',
    shortName: 'サイラムザ',
    category: 'anti_vegf',
    description: 'FOLFIRI / パクリタキセル等併用（フィルター必須＋ポララミン1A前投薬）',
    dose: '8mg/kg',
    duration: '初回：60分\n2回目以降：30分',
    route: '点滴静注',
    dayLabel: 'day 1',
    diluent: '生理食塩液 250mL',
    insertPosition: 'after_premed',
    namePosition: 'suffix',
    filterRule: 'required',
    needsFlush: true,
    premedAddition: 'ポララミン 5mg（1A）',
    sideNotes: [
      {
        text: 'サイラムザの投与時間は、初回の認容性良好であれば 2 回目以降は 30 分に短縮が可能。',
        tone: 'green',
      },
    ],
    extraSlideKeys: ['bev-criteria'],
    eligibilityHints: [
      '尿蛋白が試験紙法 1+ 以下（2+ 以上は定量検査で 2g/日 未満）であること',
    ],
    exclusionHints: [
      '重篤な出血・血栓塞栓症・消化管穿孔・コントロール不能な高血圧を有する症例',
    ],
  },
  {
    id: 'builtin-aflibercept',
    moduleKey: 'aflibercept',
    isBuiltIn: true,
    name: 'ザルトラップ（アフリベルセプト）4mg/kg',
    drugName: 'ザルトラップ',
    shortName: 'ザルトラップ',
    category: 'anti_vegf',
    description: 'FOLFIRI等併用（0.2μmフィルター必須・生食100mL 60分）',
    dose: '4mg/kg',
    duration: '60 分',
    route: '点滴静注',
    dayLabel: 'day 1',
    diluent: '生理食塩液 100mL',
    insertPosition: 'after_premed',
    namePosition: 'suffix',
    filterRule: 'required',
    needsFlush: true,
    sideNotes: [],
    extraSlideKeys: ['bev-criteria'],
    eligibilityHints: ['尿蛋白が 1+ 以下、血圧コントロール良好であること'],
    exclusionHints: ['重篤な出血・消化管穿孔・血栓塞栓症の既往'],
  },
  {
    id: 'builtin-pembro-3w',
    moduleKey: 'pembro-3w',
    isBuiltIn: true,
    name: 'ペムブロリズマブ（キイトルーダ）200mg（3週毎）',
    drugName: 'ペムブロリズマブ',
    shortName: 'ペムブロリズマブ',
    category: 'ici',
    description: 'TC / 化学療法併用標準（先頭投与・フィルター必須・ICI対処法スライド自動追加）',
    dose: '200mg/body',
    duration: '30 分',
    route: '点滴静注',
    dayLabel: 'day 1',
    diluent: '生理食塩液 100mL',
    insertPosition: 'start',
    namePosition: 'prefix',
    filterRule: 'required',
    needsFlush: true,
    sideNotes: [],
    extraSlideKeys: ['ici-irae-table', 'ici-footer'],
    eligibilityHints: [
      '免疫関連有害事象（irAE）モニタリングのため甲状腺機能・血糖・KL-6等の事前評価を実施していること',
    ],
    exclusionHints: [
      '活動性の自己免疫疾患、間質性肺疾患の既往・合併、全身性ステロイド（PSL換算>10mg/日）継続中の症例',
    ],
  },
  {
    id: 'builtin-pembro-6w',
    moduleKey: 'pembro-6w',
    isBuiltIn: true,
    name: 'ペムブロリズマブ（キイトルーダ）400mg（6週毎）',
    drugName: 'ペムブロリズマブ',
    shortName: 'ペムブロリズマブ（6週毎）',
    category: 'ici',
    description: '6週毎併用・維持療法（先頭投与・フィルター必須・ICI対処法スライド自動追加）',
    dose: '400mg/body',
    duration: '30 分',
    route: '点滴静注',
    dayLabel: 'day 1',
    diluent: '生理食塩液 100mL',
    insertPosition: 'start',
    namePosition: 'prefix',
    filterRule: 'required',
    needsFlush: true,
    sideNotes: [],
    extraSlideKeys: ['ici-irae-table', 'ici-footer'],
    eligibilityHints: ['irAE評価（甲状腺機能・血糖・肝腎機能等）を実施済みであること'],
    exclusionHints: ['活動性自己免疫疾患、間質性肺疾患の合併・既往'],
  },
  {
    id: 'builtin-nivolumab',
    moduleKey: 'nivolumab',
    isBuiltIn: true,
    name: 'ニボルマブ（オプジーボ）240mg / 360mg',
    drugName: 'ニボルマブ',
    shortName: 'ニボルマブ',
    category: 'ici',
    description: 'm-FOLFOX6 / SOX / GC等併用（フィルター必須・CVポート100mL超希釈禁止注意付）',
    dose: '240mg/body（3週毎は360mg）',
    duration: '30 分',
    route: '点滴静注',
    dayLabel: 'day 1',
    diluent: '生理食塩液 100mL',
    insertPosition: 'start',
    namePosition: 'prefix',
    filterRule: 'required',
    needsFlush: true,
    sideNotes: [
      {
        text: '※CVポートを使用する場合、薄めて投与すると蛋白凝集が起こり微粒子が生じる恐れがあるため100mLより多い液量で希釈しないこと',
        tone: 'red',
      },
    ],
    extraSlideKeys: ['ici-irae-table', 'ici-footer'],
    eligibilityHints: ['irAE（間質性肺疾患・甲状腺・1型糖尿病等）の事前評価済みであること'],
    exclusionHints: ['活動性の自己免疫疾患、間質性肺疾患の合併・既往'],
  },
  {
    id: 'builtin-durvalumab',
    moduleKey: 'durvalumab',
    isBuiltIn: true,
    name: 'デュルバルマブ（イミフィンジ）1,500mg',
    drugName: 'デュルバルマブ',
    shortName: 'デュルバルマブ',
    category: 'ici',
    description: 'GC / 胆道癌 / 肺癌・婦人科併用（先頭投与・生食100mL 60分・フィルター必須）',
    dose: '1,500mg/body',
    duration: '60 分',
    route: '点滴静注',
    dayLabel: 'day 1',
    diluent: '生理食塩液 100mL',
    insertPosition: 'start',
    namePosition: 'suffix',
    filterRule: 'required',
    needsFlush: true,
    sideNotes: [],
    extraSlideKeys: ['ici-irae-table', 'ici-footer'],
    eligibilityHints: ['irAEの事前評価済みであること'],
    exclusionHints: ['活動性の自己免疫疾患、間質性肺疾患の合併・既往'],
  },
  {
    id: 'builtin-cetuximab',
    moduleKey: 'cetuximab',
    isBuiltIn: true,
    name: 'アービタックス（セツキシマブ）',
    drugName: 'アービタックス',
    shortName: 'アービタックス',
    category: 'anti_egfr',
    description: 'RAS野生型大腸癌等併用（ポララミン前投薬＋終了後1時間観察＋皮膚障害/IR基準）',
    dose: '初回400mg/m² / 2回目以降250mg/m²',
    duration: '初回120分 / 2回目以降60分',
    route: '点滴静注',
    dayLabel: 'day 1, 8',
    diluent: '生理食塩液（原液または生食）',
    insertPosition: 'after_premed',
    namePosition: 'suffix',
    filterRule: 'none',
    needsFlush: true,
    premedAddition: 'ポララミン 5mg（1A）',
    sideNotes: [
      { text: '＜アービタックス点滴終了後 1 時間経過観察＞', tone: 'default' },
    ],
    extraSlideKeys: ['egfr-skin-ir'],
    eligibilityHints: ['RAS 遺伝子野生型であることが確認されている症例'],
    exclusionHints: ['間質性肺疾患の合併・既往、重篤な過敏症既往'],
  },
  {
    id: 'builtin-panitumumab',
    moduleKey: 'panitumumab',
    isBuiltIn: true,
    name: 'ベクティビックス（パニツムマブ）6mg/kg',
    drugName: 'ベクティビックス',
    shortName: 'ベクティビックス',
    category: 'anti_egfr',
    description: 'RAS野生型大腸癌併用（フィルター必須・生食100mL 60分・皮膚障害基準）',
    dose: '6mg/kg',
    duration: '60 分',
    route: '点滴静注',
    dayLabel: 'day 1',
    diluent: '生理食塩液 100mL',
    insertPosition: 'after_premed',
    namePosition: 'suffix',
    filterRule: 'required',
    needsFlush: true,
    sideNotes: [],
    extraSlideKeys: ['egfr-skin-ir'],
    eligibilityHints: ['RAS 遺伝子野生型であることが確認されている症例'],
    exclusionHints: ['間質性肺疾患の合併・既往'],
  },
  {
    id: 'builtin-lenvatinib',
    moduleKey: 'lenvatinib',
    isBuiltIn: true,
    name: 'レンビマ（レンバチニブ）20mg 連日内服',
    drugName: 'レンビマ',
    shortName: 'レンビマ',
    category: 'oral_tki',
    description: 'キイトルーダ併用等（休薬なし連日服用バー＋高血圧・蛋白尿・手足症候群基準）',
    dose: '1回 20mg',
    duration: '1日 1 回',
    route: '内服',
    dayLabel: 'day 1-21',
    diluent: '',
    insertPosition: 'oral_only',
    namePosition: 'suffix',
    filterRule: 'none',
    needsFlush: false,
    sideNotes: [
      {
        text: '※レンビマ 20mg 1日1回連日内服（血圧・尿蛋白・手足症候群・甲状腺機能を定期確認）。',
        tone: 'cyan',
      },
    ],
    oralBarLabel: '連日服用',
    oralInstruction: 'day 1 より レンビマ 20mg 1日1回 連日内服（休薬なし）',
    extraSlideKeys: ['oral-tki-reduction'],
    eligibilityHints: ['家庭血圧測定が可能で血圧がコントロールされていること'],
    exclusionHints: ['コントロール不能な高血圧、重篤な出血リスク、QT延長'],
  },
  {
    id: 'builtin-olaparib',
    moduleKey: 'olaparib',
    isBuiltIn: true,
    name: 'リムパーザ（オラパリブ）300mg×2/日 連日内服',
    drugName: 'リムパーザ',
    shortName: 'リムパーザ',
    category: 'oral_tki',
    description: 'アバスチン維持併用等（PARP阻害薬・休薬なし連日服用バー＋休薬減量基準）',
    dose: '1回 300mg',
    duration: '1日 2 回',
    route: '内服',
    dayLabel: 'day 1-21',
    diluent: '',
    insertPosition: 'oral_only',
    namePosition: 'suffix',
    filterRule: 'none',
    needsFlush: false,
    sideNotes: [
      {
        text: '※リムパーザ 1回300mg 1日2回 連日内服（強いCYP3A阻害薬・グレープフルーツ併用注意）。',
        tone: 'cyan',
      },
    ],
    oralBarLabel: '連日服用',
    oralInstruction: 'day 1 より リムパーザ 1回300mg 1日2回 連日内服（休薬なし）',
    extraSlideKeys: ['oral-tki-reduction'],
    eligibilityHints: ['HRD陽性 / BRCA変異等の適応要件を満たす症例'],
    exclusionHints: ['骨髄異形成症候群（MDS）・急性骨髄性白血病（AML）の既往、間質性肺疾患'],
  },
  {
    id: 'builtin-s1-oral',
    moduleKey: 's1-oral',
    isBuiltIn: true,
    name: 'S-1（ティーエスワン）14日間連日内服',
    drugName: 'S-1',
    shortName: 'S-1',
    category: 'oral_chemo',
    description: 'SOX / IRIS等（Slide 1 14日服用＋7日休薬バー＋Slide 2 BSA別基準投与量表）',
    dose: '基準投与量',
    duration: '1日 2 回',
    route: '内服',
    dayLabel: 'day 1-14',
    diluent: '',
    insertPosition: 'oral_only',
    namePosition: 'prefix',
    filterRule: 'none',
    needsFlush: false,
    sideNotes: [],
    oralBarLabel: '14日間連日服用',
    oralRestLabel: '7日間休薬',
    oralInstruction: '投与開始日の夕食後内服分から S-1 を 14 日間連続内服',
    sideTable: {
      title: 'S-1 の基準投与量',
      columns: ['体表面積', 'S-1 投与量'],
      rows: [
        ['1.25m² 未満', '40mg/回 × 2/日'],
        ['1.25〜1.5m² 未満', '50mg/回 × 2/日'],
        ['1.5m² 以上', '60mg/回 × 2/日'],
      ],
    },
    extraSlideKeys: [],
    eligibilityHints: ['CCr ≧ 60 mL/min（40〜60未満は初回1段階減量を検討）'],
    exclusionHints: ['フッ化ピリミジン系薬剤との併用禁忌薬（フルシトシン等）服用中'],
  },
];

/* ==================== Extra Slide Builders ==================== */
function createExtraSlide(key: ExtraSlidePresetKey, drugName: string): RegimenSlide {
  const fromStd = HOSPITAL_SLIDE_PRESETS.find((p) => p.id === key);
  if (fromStd) return fromStd.create();

  if (key === 'ici-irae-table') {
    const slide: AdverseEventTableSlide = {
      id: uid('irae'),
      kind: 'adverse_event_table',
      title: `${drugName}の休薬・中止基準（irAE）`,
      dense: true,
      sections: [
        {
          sectionTitle: '主な免疫関連有害事象（irAE）の対応',
          hasSubConditionCol: false,
          colWidthsPct: [30, 70],
          rows: [
            {
              gradeOrCondition: '間質性肺疾患',
              action: 'Grade 2：{blue:休薬}（ステロイド投与、Grade 1以下で再開検討）／ Grade 3以上または再発：{red:永続中止}',
            },
            {
              gradeOrCondition: '大腸炎・重度下痢',
              action: 'Grade 2〜3：{blue:休薬}（Grade 1以下へ回復で再開検討）／ Grade 4または再発性Grade 3：{red:永続中止}',
            },
            {
              gradeOrCondition: '肝機能障害・肝炎',
              action: 'AST/ALT > 3〜5×ULN または T-Bil > 1.5〜3×ULN：{blue:休薬} ／ AST/ALT > 5×ULN または T-Bil > 3×ULN：{red:永続中止}',
            },
            {
              gradeOrCondition: '内分泌障害（甲状腺・副腎・1型糖尿病）',
              action: 'ホルモン補充・インスリン導入により安定化するまで{blue:休薬}（Grade 4は中止検討）',
            },
            {
              gradeOrCondition: 'Infusion reaction',
              action: 'Grade 1〜2：投与中断または速度低下 ／ Grade 3〜4：{red:永続中止}',
            },
          ],
        },
      ],
    };
    return slide;
  }

  if (key === 'egfr-skin-ir') {
    const slide: AdverseEventTableSlide = {
      id: uid('egfr'),
      kind: 'adverse_event_table',
      title: `${drugName}の皮膚障害・IR 対処基準`,
      dense: false,
      sections: [
        {
          sectionTitle: 'ざ瘡様皮疹・皮膚障害／Infusion reaction',
          hasSubConditionCol: false,
          colWidthsPct: [28, 72],
          rows: [
            {
              gradeOrCondition: '皮膚障害 Grade 1〜2',
              action: '保湿剤・ステロイド外用・ミノサイクリン内服等で支持療法を継続し投与継続',
            },
            {
              gradeOrCondition: '皮膚障害 Grade 3 以上',
              action: 'Grade 2 以下に回復するまで{blue:休薬}。回復後、再発回数に応じ減量再開または{red:中止}を検討',
            },
            {
              gradeOrCondition: 'Infusion reaction',
              action: 'Grade 1〜2：投与速度 1/2 へ減速・経過観察 ／ Grade 3 以上：直ちに{red:投与中止}',
            },
          ],
        },
      ],
    };
    return slide;
  }

  // oral-tki-reduction
  const tkiSlide: AdverseEventTableSlide = {
    id: uid('tki'),
    kind: 'adverse_event_table',
    title: `${drugName}の休薬・減量・中止基準`,
    dense: true,
    sections: [
      {
        sectionTitle: `${drugName} 有害事象発現時の用量調節`,
        hasSubConditionCol: false,
        colWidthsPct: [28, 72],
        rows: [
          {
            gradeOrCondition: '忍容不能な Grade 2 または Grade 3',
            action: 'Grade 1 以下またはベースラインへ回復するまで{blue:休薬}し、回復後は{blue:1 段階減量}して再開する。',
          },
          {
            gradeOrCondition: 'Grade 4（生命を脅かす事象）',
            action: '直ちに{red:投与中止}（検査値異常のみで回復可能な場合は適正使用ガイドに従い慎重判断）。',
          },
          {
            gradeOrCondition: '高血圧 / 蛋白尿 / 貧血（薬剤特異的毒性）',
            action: '各薬剤の適正使用ガイドに基づき、降圧・支持療法および休薬・減量レベル表に従って調整する。',
          },
        ],
      },
    ],
  };
  return tkiSlide;
}

/* ==================== Smart Protocol Number & Name Helpers ==================== */
export function suggestNextProtocolNumber(
  parentProto: string,
  allRecords: RegimenRecord[]
): string {
  const used = new Set(allRecords.map((r) => r.protocolNumber.trim()));
  const digits = parentProto.replace(/\D/g, '');
  if (digits.length >= 4) {
    const baseNum = parseInt(digits, 10);
    for (let offset = 1; offset <= 99; offset++) {
      const cand = String(baseNum + offset).padStart(digits.length, '0');
      if (!used.has(cand)) return cand;
    }
  }
  return `${parentProto}-2`;
}

export function suggestCombinedRegimenName(
  baseName: string,
  drugShortName: string,
  position: 'prefix' | 'suffix'
): string {
  const cleanBase = baseName.trim();
  if (cleanBase.includes(drugShortName)) return cleanBase;
  const ryohoIdx = cleanBase.indexOf('療法');
  if (position === 'prefix') {
    return ryohoIdx >= 0
      ? `${drugShortName}＋${cleanBase}`
      : `${drugShortName}＋${cleanBase}療法`;
  }
  if (ryohoIdx >= 0) {
    return `${cleanBase.slice(0, ryohoIdx)}＋${drugShortName}${cleanBase.slice(ryohoIdx)}`;
  }
  return `${cleanBase}＋${drugShortName}療法`;
}

/* ==================== Clinical Safety Checker ==================== */
export function checkCombinationSafety(
  baseDeck: RegimenDeck,
  mod: CombinationDrugModule,
  overrideDayLabel?: string
): SafetyAlert[] {
  const alerts: SafetyAlert[] = [];
  const fullText = JSON.stringify(baseDeck);

  const hasDoxil = /ドキシル/.test(fullText);
  const hasRequiredFilterInBase = /フィルター付き輸液|フィルタ付き輸液/.test(fullText) && !/使用しない/.test(fullText);
  const isRouteKeep100 = /生理食塩液\s*100mL\s*でルートキープ/.test(fullText);
  const isDoxilGluRouteKeep = /5[%％]ブドウ糖液\s*250mL\s*でルートキープ/.test(fullText);

  if (baseDeck.metadata.regimenName.includes(mod.drugName) || fullText.includes(`"${mod.drugName}"`)) {
    alerts.push({
      level: 'warn',
      title: `薬剤重複の可能性：「${mod.drugName}」がベース内に既に存在します`,
      detail: '同成分の重複投与にならないか投与内容をご確認ください。',
    });
  }

  // Filter conflict: Doxil (filter prohibited) + filter-required drug
  if (hasDoxil && mod.filterRule === 'required') {
    alerts.push({
      level: 'danger',
      title: '【重要・フィルター競合警告】ドキシル（フィルター使用禁止）とフィルター必須薬剤の併用',
      detail:
        'ドキシルはリポソーム製剤のためインラインフィルター使用禁止です。フィルター必須薬と併用する場合は別ルートまたはフィルターの着脱手順を点滴スケジュールへ明記してください。',
    });
  }

  if (hasRequiredFilterInBase && mod.filterRule === 'prohibited') {
    alerts.push({
      level: 'danger',
      title: '【重要・フィルター競合警告】フィルター必須ベースへのフィルター禁止薬追加',
      detail:
        'ベースレジメンにフィルター必須薬剤が含まれています。輸液セットの交換・側管分離等の安全手順を必ず明記してください。',
    });
  }

  // Doxil + Saline drug incompatibility
  if ((hasDoxil || isDoxilGluRouteKeep) && mod.route !== '内服' && /生理食塩液/.test(mod.diluent)) {
    alerts.push({
      level: 'warn',
      title: '【配合変化対策・自動挿入】ドキシル直前の 5%ブドウ糖液 100mL フラッシュが必要',
      detail:
        'ドキシルは生理食塩液と配合すると力価が低下します。生成時にルートキープを生食250mLへ切替し、ドキシル直前へ「5%ブドウ糖液 100mL（フラッシュ用）」を自動挿入します。',
    });
  }

  // 100mL single-agent ICI route-keep -> 250mL combination standard
  if (isRouteKeep100 && mod.route !== '内服') {
    alerts.push({
      level: 'info',
      title: 'ルートキープ輸液量の標準補正（100mL → 250mL）',
      detail:
        'ベースは単剤用「生理食塩液 100mL」ルートキープですが、他剤併用時は院内標準「生理食塩液 250mL」へ変更することを推奨します（オプションで自動補正可）。',
    });
  }

  // Multi-day base vs day-1-only addition
  const overview = baseDeck.slides.find(
    (s): s is RegimenOverviewSlide => s.kind === 'regimen_overview'
  );
  const addDay = (overrideDayLabel ?? mod.dayLabel).toLowerCase();
  if (overview && mod.route !== '内服') {
    const baseHasMultiDays = overview.groups.some((g) => /8|15/.test(g.dayLabel));
    const addIsDay1Only = /^day\s*1$/.test(addDay.trim());
    const infusionSlides = baseDeck.slides.filter((s) => s.kind === 'infusion_schedule');
    if (baseHasMultiDays && addIsDay1Only && infusionSlides.length === 1) {
      alerts.push({
        level: 'info',
        title: '投与日別スライド自動分割（〔day 1〕／〔day 8, 15〕）を推奨',
        detail:
          'ベースレジメンは複数日投与（day 8/15 等）を含み、追加薬剤は day 1 のみのため、点滴スケジュールを投与日別の2枚へ自動分割できます。',
      });
    }
  }

  return alerts;
}

/* ==================== Deck Composition Engine ==================== */
export function buildCombinedDeck(options: BuildCombinationOptions): {
  deck: RegimenDeck;
  changeLog: string[];
  safetyAlerts: SafetyAlert[];
} {
  const {
    baseRecord,
    module: mod,
    newProtocolNumber,
    newRegimenName,
    newCancerType,
    splitDaySchedule = false,
    appendCriteriaHints = true,
    includeExtraSlides = true,
    upgradeRouteKeepTo250 = true,
  } = options;

  const dose = (options.overrideDose ?? mod.dose).trim();
  const duration = (options.overrideDuration ?? mod.duration).trim();
  const dayLabel = (options.overrideDayLabel ?? mod.dayLabel).trim();
  const position = options.overridePosition ?? mod.insertPosition;

  const deck: RegimenDeck = structuredClone(baseRecord.deck);
  const changeLog: string[] = [];
  const safetyAlerts = checkCombinationSafety(baseRecord.deck, mod, dayLabel);

  // 1. Metadata update
  deck.metadata = {
    ...deck.metadata,
    protocolNumber: newProtocolNumber.trim() || deck.metadata.protocolNumber,
    regimenName: newRegimenName.trim() || deck.metadata.regimenName,
    cancerType: newCancerType.trim() || deck.metadata.cancerType,
    notes: `ベース No.${baseRecord.protocolNumber}（${baseRecord.regimenName}）へ ${mod.drugName} を併用追加`,
  };
  changeLog.push(`メタデータ更新：No.${deck.metadata.protocolNumber}「${deck.metadata.regimenName}」`);

  // 2. Slide 1 (regimen_overview) update
  const overview = deck.slides.find(
    (s): s is RegimenOverviewSlide => s.kind === 'regimen_overview'
  );
  if (overview) {
    overview.title = deck.metadata.regimenName;
    const newDrugLine = {
      name: mod.drugName,
      dose,
      duration,
      route: mod.route,
    };

    if (position === 'start') {
      overview.groups.unshift({
        dayLabel,
        showBrace: false,
        drugs: [newDrugLine],
      });
    } else {
      overview.groups.push({
        dayLabel,
        showBrace: false,
        drugs: [newDrugLine],
      });
    }

    const colCount = overview.scheduleDays.length;
    if (mod.route === '内服' && mod.oralBarLabel) {
      const bars =
        mod.oralRestLabel && colCount >= 3
          ? [
              {
                startCol: 0,
                span: Math.max(1, Math.ceil(colCount / 2)),
                label: mod.oralBarLabel,
                tone: 'oral' as const,
              },
              {
                startCol: Math.max(1, Math.ceil(colCount / 2)),
                span: Math.max(1, colCount - Math.ceil(colCount / 2)),
                label: mod.oralRestLabel,
                tone: 'rest' as const,
              },
            ]
          : [
              {
                startCol: 0,
                span: colCount,
                label: mod.oralBarLabel,
                tone: 'oral' as const,
              },
            ];
      overview.scheduleRows.push({
        label: mod.drugName,
        marks: Array(colCount).fill(''),
        oralBars: bars,
      });
    } else {
      const marks = Array(colCount).fill('');
      const nums = dayLabel.match(/\d+/g) ?? ['1'];
      let matchedAny = false;
      for (const n of nums) {
        const idx = overview.scheduleDays.findIndex((d) => d.trim() === n);
        if (idx >= 0) {
          marks[idx] = '↓';
          matchedAny = true;
        }
      }
      if (!matchedAny && colCount > 0) marks[0] = '↓';

      if (position === 'start') {
        overview.scheduleRows.unshift({ label: mod.drugName, marks });
      } else {
        overview.scheduleRows.push({ label: mod.drugName, marks });
      }
    }
    changeLog.push(`Slide 1（概要・コース表）へ「${mod.drugName}（${dose} / ${dayLabel}）」を追加`);
  }

  // 3. Slide 2 (infusion_schedule) update
  const firstInfIdx = deck.slides.findIndex((s) => s.kind === 'infusion_schedule');
  if (firstInfIdx >= 0) {
    const baseInf = deck.slides[firstInfIdx] as InfusionScheduleSlide;
    const origForSplit = splitDaySchedule ? structuredClone(baseInf) : null;

    baseInf.title = `${deck.metadata.regimenName}点滴スケジュール`;

    // Route-keep adjustments
    const hasDoxilInSlide = /ドキシル/.test(JSON.stringify(baseInf));
    if (
      upgradeRouteKeepTo250 &&
      mod.route !== '内服' &&
      baseInf.topCallout &&
      (/100mL/.test(baseInf.topCallout) || (hasDoxilInSlide && /ブドウ糖/.test(baseInf.topCallout)))
    ) {
      baseInf.topCallout = '◆{u:生理食塩液} {u:250mL} {u:でルートキープ}すること。';
      changeLog.push('ルートキープ帯を併用標準「生理食塩液 250mL」へ自動更新');
    }

    // Add premedication drug (e.g. ポララミン) to first step if needed and not present
    if (mod.premedAddition && !JSON.stringify(baseInf).includes(mod.premedAddition.slice(0, 4))) {
      const firstStep = baseInf.steps[0];
      if (firstStep && firstStep.type === 'single') {
        const lines = firstStep.box.lines;
        const isPremedBox = lines.some((l) => /デキサート|グラニセトロン|アロキシ|パロノセトロン/.test(l));
        if (isPremedBox) {
          firstStep.box.lines = [lines[0], mod.premedAddition, ...lines.slice(1)];
          changeLog.push(`前投薬ボックスへ「${mod.premedAddition}」を自動追加`);
        }
      }
    }

    // Build IV step for non-oral drug
    if (mod.route !== '内服' && position !== 'oral_only') {
      const boxLines: string[] = [];
      if (mod.diluent) boxLines.push(mod.diluent);
      const durFirst = duration.replace(/\n/g, ' ／ ');
      boxLines.push(`${mod.drugName} ${dose}　（${durFirst}）`);
      if (mod.filterRule === 'required') {
        boxLines.push('{red:◆フィルター付き輸液セットを使用}');
      } else if (mod.filterRule === 'prohibited') {
        boxLines.push('{red:※フィルター付き輸液セットは使用しないこと}');
      }

      const drugStep: InfusionStep = {
        type: 'single',
        box: { lines: boxLines, tone: 'default' },
      };
      const flushStep: InfusionStep = {
        type: 'single',
        box: { lines: ['生理食塩液 50mL　（フラッシュ用）'], tone: 'default' },
      };

      // Special rule: if base has Doxil & we add a saline-diluted drug, place BEFORE Doxil with 5% glucose 100mL flush!
      if (hasDoxilInSlide && /生理食塩液/.test(mod.diluent)) {
        const doxilStepIdx = baseInf.steps.findIndex((st) =>
          /ドキシル/.test(JSON.stringify(st))
        );
        const gluFlushStep: InfusionStep = {
          type: 'single',
          box: {
            lines: [
              '5% ブドウ糖液 100mL　（フラッシュ用）',
              '※ルート内を流しきれば残液は破棄してもよい',
            ],
            tone: 'default',
          },
        };
        const insertAt = position === 'start' ? 0 : Math.max(0, doxilStepIdx);
        baseInf.steps.splice(insertAt, 0, drugStep);
        const alreadyHasGluFlush = /5[%％]\s*ブドウ糖液\s*100mL.*フラッシュ/.test(
          JSON.stringify(baseInf.steps)
        );
        if (!alreadyHasGluFlush) {
          const newDoxilIdx = baseInf.steps.findIndex((st) =>
            /ドキシル/.test(JSON.stringify(st))
          );
          if (newDoxilIdx >= 0) {
            baseInf.steps.splice(newDoxilIdx, 0, gluFlushStep);
            changeLog.push('配合変化対策：ドキシル直前に「5%ブドウ糖液 100mL（フラッシュ用）」を自動挿入');
          }
        }
        if (!baseInf.sideNotes.some((n) => n.text.includes('力価が低下'))) {
          baseInf.sideNotes.push({
            text: '※ドキシルは生理食塩液と配合すると力価が低下するためブドウ糖液でフラッシュすること。',
            tone: 'default',
          });
        }
      } else if (position === 'start') {
        const toInsert = mod.needsFlush ? [drugStep, flushStep] : [drugStep];
        baseInf.steps.unshift(...toInsert);
      } else if (position === 'after_premed') {
        const firstIsPremed =
          baseInf.steps[0]?.type === 'single' &&
          baseInf.steps[0].box.lines.some((l) =>
            /デキサート|グラニセトロン|アロキシ|パロノセトロン|ファモチジン/.test(l)
          );
        const idx = firstIsPremed ? 1 : 0;
        const toInsert = mod.needsFlush ? [drugStep, flushStep] : [drugStep];
        baseInf.steps.splice(idx, 0, ...toInsert);
      } else {
        // end
        const toInsert = mod.needsFlush ? [flushStep, drugStep] : [drugStep];
        baseInf.steps.push(...toInsert);
      }

      changeLog.push(
        `点滴スケジュールへ「${mod.drugName}」Rp枠${mod.needsFlush ? '＋フラッシュ' : ''}を挿入`
      );
    }

    // Oral additions on Slide 2
    if (mod.oralInstruction && !baseInf.oralInstruction) {
      baseInf.oralInstruction = mod.oralInstruction;
      changeLog.push('点滴スケジュール下部へ経口抗がん剤の内服開始指示を追加');
    }
    if (mod.sideTable && !baseInf.sideTable) {
      baseInf.sideTable = structuredClone(mod.sideTable);
      changeLog.push(`点滴スケジュール右側へ「${mod.sideTable.title ?? '基準投与量'}」ミニ表を追加`);
    }

    // Side notes
    for (const sn of mod.sideNotes) {
      if (!baseInf.sideNotes.some((existing) => existing.text.includes(sn.text.slice(0, 12)))) {
        baseInf.sideNotes.push({ ...sn });
      }
    }

    // Optional day-split slide (e.g. 〔day 1〕 + 〔day 8, 15〕)
    if (origForSplit) {
      baseInf.courseBadge = `〔${dayLabel}〕`;
      origForSplit.id = uid('inf-split');
      origForSplit.title = `${deck.metadata.regimenName}点滴スケジュール`;
      origForSplit.courseBadge = '〔day 8, 15〕';
      deck.slides.splice(firstInfIdx + 1, 0, origForSplit);
      changeLog.push('投与日が異なるため点滴スケジュールを〔day 1〕と〔day 8, 15〕の2枚へ自動分割');
    }
  }

  // 4. Eligibility & Exclusion hints
  if (appendCriteriaHints) {
    if (mod.eligibilityHints.length > 0) {
      const eligSlide = deck.slides.find(
        (s): s is CriteriaListSlide => s.kind === 'criteria_list' && s.title.includes('適格')
      );
      if (eligSlide) {
        const startNum = eligSlide.items.length + 1;
        mod.eligibilityHints.forEach((hint, i) => {
          eligSlide.items.push({
            number: `${startNum + i}.`,
            text: `{blue:【${mod.shortName}併用・要確認】}${hint}`,
          });
        });
        if (eligSlide.items.length >= 9) eligSlide.compact = true;
        changeLog.push(`【適格基準】へ${mod.shortName}の確認項目（${mod.eligibilityHints.length}件）を青字追記`);
      }
    }
    if (mod.exclusionHints.length > 0) {
      const exclSlide = deck.slides.find(
        (s): s is CriteriaListSlide => s.kind === 'criteria_list' && s.title.includes('除外')
      );
      if (exclSlide) {
        const startNum = exclSlide.items.length + 1;
        mod.exclusionHints.forEach((hint, i) => {
          exclSlide.items.push({
            number: `${startNum + i}.`,
            text: `{blue:【${mod.shortName}併用・要確認】}${hint}`,
          });
        });
        if (exclSlide.items.length >= 9) exclSlide.compact = true;
        changeLog.push(`【除外基準】へ${mod.shortName}の確認項目（${mod.exclusionHints.length}件）を青字追記`);
      }
    }
  }

  // 5. Required Extra Slides (placed in hospital standard order)
  if (includeExtraSlides && mod.extraSlideKeys.length > 0) {
    const existingTitles = deck.slides.map((s) => s.title).join(' ');
    for (const key of mod.extraSlideKeys) {
      if (key === 'bev-criteria' && /尿蛋白|高血圧/.test(existingTitles)) continue;
      if (key === 'ici-footer' && /副作用出現時の対処法/.test(existingTitles)) continue;
      if (key === 'calvert-formula' && /Calvert/.test(existingTitles)) continue;

      const extra = createExtraSlide(key, mod.drugName);
      if (key === 'ici-footer') {
        deck.slides.push(extra);
      } else if (key === 'calvert-formula') {
        deck.slides.splice(Math.min(1, deck.slides.length), 0, extra);
      } else {
        // Insert just before 【中止基準】 if present, otherwise near end
        const stopIdx = deck.slides.findIndex((s) => s.title.includes('中止基準'));
        if (stopIdx > 0) {
          deck.slides.splice(stopIdx, 0, extra);
        } else {
          deck.slides.push(extra);
        }
      }
      changeLog.push(`必須スライド「【${extra.title}】」を自動挿入`);
    }
  }

  // Re-assign fresh IDs on all slides so there is zero collision with parent
  deck.slides = deck.slides.map((s, idx) => ({
    ...s,
    id: `p${deck.metadata.protocolNumber}-s${String(idx + 1).padStart(2, '0')}-${Math.random()
      .toString(36)
      .slice(2, 5)}`,
  }));

  return { deck, changeLog, safetyAlerts };
}

/* ==================== Phase 2: AI Combination Diff Prompt Generator ==================== */
export function generateCombinationAiPrompt(params: {
  baseRecord: RegimenRecord;
  newDrugName: string;
  newProtocolNumber: string;
  newRegimenName: string;
  newCancerType: string;
  additionalInstruction: string;
}): string {
  const {
    baseRecord,
    newDrugName,
    newProtocolNumber,
    newRegimenName,
    newCancerType,
    additionalInstruction,
  } = params;

  const compactBaseJson = JSON.stringify(baseRecord.deck, null, 2);

  return `あなたは日本の病院薬剤部（がん化学療法レジメン審査委員会）の専門薬剤師です。
添付する「新薬（${newDrugName}）の適正使用ガイド・添付文書・臨床試験論文」を読み込み、以下の【既存ベースレジメンJSON】へ「${newDrugName}」を併用追加した新規プロトコール（RegimenDeck JSON形式）を作成してください。

# 厳守する作成ルール（当院標準規定・103件準拠）
1. **既存ベースレジメンの院内規定を壊さないこと**：
   - ルートキープ・終了時フラッシュ、既存の制吐剤・前投薬、Calvert式（Jelliffe式・eGFR上限125）、デザインテーマ（4:3・配色）はベースを踏襲してください。
   - ただし単剤用「生食100mLルートキープ」だった場合は併用標準「生理食塩液 250mL でルートキープすること。」へ更新してください。
2. **医療安全規定の厳守**：
   - インラインフィルター必須薬（パクリタキセル・ICI・サイラムザ・ザルトラップ・ベクティビックス等）は必ず \`{red:◆フィルター付き輸液セットを使用}\` を記載。
   - フィルター使用禁止薬（ドキシル等）は黄警告を記載し、生食配合禁忌時は直前に \`5%ブドウ糖液 100mL（フラッシュ用）\` を挿入。
   - 投与順（例：ICI先頭・抗VEGF末尾等）および薬剤間の \`生理食塩液 50mL（フラッシュ用）\` を適切に配置。
   - 投与日がベースと異なる場合は点滴スケジュールを \`courseBadge\`（\`〔day 1〕\` / \`〔day 8, 15〕\` 等）でスライド分割。
3. **関連スライドの追加・更新**：
   - Slide 1（regimen_overview）：追加薬剤の用量・投与時間・経路・投与日と1コース日程表（経口薬なら \`oralBars\`）を追加。
   - 適格基準・除外基準・次コース開始基準・減量基準・中止基準へ「${newDrugName}」固有の条件を追記。
   - ICI併用時は末尾に院内定型【副作用出現時の対処法】、抗VEGF併用時は尿蛋白・高血圧基準表を追加。
4. **出力形式**：
   - **説明文は最小限にし、そのまま Regimen Slide Studio に貼り付けられる完全な JSON（schemaVersion: "1.0"）を 1 つの \`\`\`json コードブロックで出力してください。**

# 新規併用レジメンの基本情報
- 新プロトコール番号：${newProtocolNumber}
- 新レジメン名：${newRegimenName}
- 対象がん種：${newCancerType || baseRecord.cancerType}
- 追加する薬剤名：${newDrugName}
- 追加の要望・条件：${additionalInstruction || '添付資料（適正使用ガイド・論文）の標準用法用量・減量基準に準拠'}

# 既存ベースレジメン JSON（No.${baseRecord.protocolNumber}：${baseRecord.regimenName}）
\`\`\`json
${compactBaseJson}
\`\`\``;
}
