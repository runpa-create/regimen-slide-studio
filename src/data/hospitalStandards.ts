import type {
  InfusionScheduleSlide,
  InfoNoticeSlide,
  RegimenDeck,
  RegimenSlide,
} from '../types/regimen';
import { THEME_PRESETS } from './themes';
import { SAMPLE_DECK } from './sampleDeck';

const uid = () => `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

/**
 * 院内103プロトコール（protoA 65件＋protoF 38件）から抽出した定型スライドプリセット
 */
export const HOSPITAL_SLIDE_PRESETS: {
  id: string;
  label: string;
  desc: string;
  create: () => RegimenSlide;
}[] = [
  {
    id: 'calvert-formula',
    label: 'カルボプラチン計算式（Calvert式・Jelliffe式）',
    desc: '当院規定のJelliffe式・eGFR上限125mL/min・最大投与量(AUC×150)',
    create: (): InfoNoticeSlide => ({
      id: uid(),
      kind: 'info_notice',
      title: 'カルボプラチン投与量計算式（Calvert式）',
      blocks: [
        {
          heading: 'Calvert 式',
          body: '投与量（mg） ＝ 目標 AUC（mg・min/mL） × ｛ GFR（mL/min） ＋ 25* ｝\n* カルボプラチンの腎以外でのクリアランス',
          style: 'formula',
        },
        {
          heading: '過量投与防止（eGFR 上限値）',
          body: 'eGFR の異常高値（血清クレアチニンの異常低値）による過量投与を防止するため、{red:eGFR の上限値を 125 mL/min} とする。\n最大投与量（mg） ＝ 目標 AUC × 150（mL/min）\n　・目標 AUC＝6：最大投与量 900mg　／　目標 AUC＝5：最大投与量 750mg　／　目標 AUC＝4：最大投与量 600mg',
          style: 'callout',
        },
        {
          heading: 'GFR 算出式（当院では Jelliffe 式を使用）',
          body: 'GFR（男性） ＝ 体表面積（m²） / 1.73 × ｛ 98 − 0.8 ×（年齢 − 20）｝ /（血清 Cr 値 ＋ 0.2）\nGFR（女性） ＝ 上記計算式 × 0.9',
          style: 'plain',
        },
      ],
      footerRef: '出典：U.S. Food and Drug Administration / 当院カルボプラチン規定',
    }),
  },
  {
    id: 'ici-footer',
    label: 'ICI共通【副作用出現時の対処法】',
    desc: 'ニボルマブ・ペムブロリズマブ・デュルバルマブ等の院内定型末尾スライド',
    create: (): InfoNoticeSlide => ({
      id: uid(),
      kind: 'info_notice',
      title: '副作用出現時の対処法',
      blocks: [
        {
          body: '院内ホームページのがん化学療法プロトコール・マニュアルの\n{blue:『免疫チェックポイント阻害剤関連』の対処法マニュアル} や、\n対象薬剤の{u:適正使用ガイド}を参照し、主治医の判断により適切に対処すること。',
          style: 'callout',
        },
      ],
    }),
  },
  {
    id: 'cddp-hydration',
    label: 'シスプラチン 点滴スケジュール（メイン／側管）',
    desc: '当院標準のソルデム3Aメイン＋生食・CDDP・マンニットール・フロセミド側管構成',
    create: (): InfusionScheduleSlide => ({
      id: uid(),
      kind: 'infusion_schedule',
      title: 'シスプラチン点滴スケジュール',
      courseBadge: '〔day 2〕',
      layoutMode: 'main_side',
      mainInfusion: {
        label: 'メイン',
        timeLabel: '10:00〜翌10:00',
        lines: ['ソルデム 3A　1,000mL'],
      },
      sideTimeLabel: '10:00〜',
      oralPremed:
        'アプレピタントカプセル 125mg（1c）（経口）\n〔抗がん剤投与 1〜1.5 時間前に服用〕',
      steps: [
        { type: 'single', box: { lines: ['生理食塩液 500mL　（120 分）'] } },
        {
          type: 'single',
          box: {
            lines: [
              'パロノセトロン点滴静注バッグ 0.75mg 50mL',
              'デキサート 3A（9.9mg）　（30 分）',
            ],
          },
        },
        {
          type: 'single',
          box: { lines: ['生理食塩液 500mL', 'シスプラチン 70mg/m²　（120 分）'] },
        },
        { type: 'single', box: { lines: ['ソルデム 3A 500mL　（120 分）'] } },
        { type: 'single', box: { lines: ['20% マンニットール 300mL　（60 分）'] } },
        { type: 'single', box: { lines: ['フロセミド 1A（20mg）　（静注）'] } },
        { type: 'single', box: { lines: ['ソルデム 3A 500mL　（120 分）'] } },
      ],
      sideNotes: [
        {
          text: '注）シスプラチン投与前後 1 日間は、十分な尿量確保のためハイドレーションを行う。',
          tone: 'default',
        },
      ],
      footerNote:
        '注）シスプラチン投与前後 1 日間は、十分な尿量確保のためハイドレーションを行う。',
    }),
  },
  {
    id: 'ptx-notice',
    label: 'パクリタキセル投与時の注意事項（0.22μmフィルター）',
    desc: 'パクリタキセル含有レジメン共通（前投薬30分前・0.22μm以下インラインフィルター必須）',
    create: (): InfoNoticeSlide => ({
      id: uid(),
      kind: 'info_notice',
      title: 'パクリタキセル投与時の注意事項',
      blocks: [
        {
          heading: '●パクリタキセル投与時のアレルギー予防（前投薬）',
          body: 'パクリタキセル投与 {red:30 分前までに} 前投薬を終了すること。\n・レスタミンコーワ錠 50mg（5 錠）経口投与\n・生理食塩液 50mL ＋ ファモチジン 1A（20mg）＋ デキサート（TC:3A / 単剤:5A / Weekly:2A）点滴静注\n※投与開始 10 分間はベッドサイドで観察し、1 時間は頻回にバイタルサインを確認すること。',
          style: 'callout',
        },
        {
          heading: '●パクリタキセル投与時の投与器具について',
          body: 'パクリタキセル投与時には、{red:0.22 ミクロン以下のメンブランフィルターを用いたインラインフィルター} を通して投与すること。\n（調製液は過飽和状態にあり、結晶析出の可能性がある。）',
          style: 'alert',
        },
      ],
    }),
  },
  {
    id: 'doxil-notice',
    label: 'ドキシルの使用上の注意事項（フィルター禁止・1mg/分）',
    desc: 'ドキシル含有レジメン共通（5%ブドウ糖希釈・速度厳守・総投与量500mg/m²・フィルター不可）',
    create: (): InfoNoticeSlide => ({
      id: uid(),
      kind: 'info_notice',
      title: 'ドキシルの使用上の注意事項',
      blocks: [
        {
          heading: '希釈方法（5% ブドウ糖注射液のみ使用）',
          body: '・投与量 90mg 未満：5% ブドウ糖注射液 250mL で希釈（90 分）\n・投与量 90mg 以上：5% ブドウ糖注射液 500mL で希釈（120 分）\n※生理食塩液と配合すると力価が低下するため、生食ルートキープ時は直前に 5% ブドウ糖液 100mL でフラッシュすること。',
          style: 'callout',
        },
        {
          heading: '投与速度・フィルター禁止・心毒性',
          body: '・{red:点滴ルートにインライン・フィルターを使用しないこと。}また、投与終了後に急速にフラッシュしないこと。\n・{red:投与速度は 1mg/分以下を厳守すること。}（IR 発現時は中断し、再開時は再開前の 2/3＝0.7mg/分以下とする）\n・総投与量が 500mg/m² を超えると心筋障害（うっ血性心不全）の危険性があるため注意すること。',
          style: 'alert',
        },
        {
          heading: '手足症候群の予防',
          body: '手首・足首のアイスパック冷却、ステロイド投与、ビタミン B6（ピリドキシン）経口投与が有効との報告がある。',
          style: 'plain',
        },
      ],
    }),
  },
  {
    id: 'bev-criteria',
    label: 'アバスチン（ベバシズマブ）尿蛋白・高血圧 基準表',
    desc: '抗VEGF抗体（アバスチン/ベバシズマブ）含有レジメン必須の尿蛋白・高血圧投与可否基準',
    create: (): RegimenSlide => ({
      id: uid(),
      kind: 'adverse_event_table',
      title: 'アバスチンの尿蛋白・高血圧発現時の投与可否基準',
      dense: true,
      sections: [
        {
          sectionTitle: '尿蛋白発現時の投与可否基準',
          hasSubConditionCol: false,
          colWidthsPct: [28, 72],
          rows: [
            { gradeOrCondition: '試験紙法 1+ 以下', action: 'アバスチン投与可' },
            {
              gradeOrCondition: '試験紙法 2+ 以上',
              action: '24 時間蓄尿（または尿蛋白/Cr 比）で定量測定。\n・2g/日（または UPCR 2.0）未満：投与可\n・2g/日 以上：{blue:休薬}（2g/日未満に回復後再開可）',
            },
            { gradeOrCondition: 'ネフローゼ症候群（Grade 4）', action: '{red:投与中止}' },
          ],
        },
        {
          sectionTitle: '高血圧出現時の投与可否基準',
          hasSubConditionCol: false,
          colWidthsPct: [28, 72],
          rows: [
            { gradeOrCondition: 'Grade 2〜3（降圧薬でコントロール可）', action: '降圧薬を開始・増量し、血圧コントロール後に投与可（未コントロール時は{blue:休薬}）' },
            { gradeOrCondition: 'Grade 4（高血圧クリーゼ等）', action: '{red:投与中止}' },
          ],
        },
      ],
    }),
  },
];

/**
 * 院内標準 支持療法・前投薬ワンクリック適用プリセット（点滴スケジュール用）
 */
export interface SupportivePreset {
  id: string;
  label: string;
  apply: (slide: InfusionScheduleSlide) => InfusionScheduleSlide;
}

export const HOSPITAL_SUPPORTIVE_PRESETS: SupportivePreset[] = [
  {
    id: 'rk-std',
    label: '標準ルートキープ（生食250mL）',
    apply: (s) => ({
      ...s,
      topCallout: '◆{u:生理食塩液} {u:250mL} {u:でルートキープ}すること。',
      bottomRightCallout: '◆終了時は必ずルートキープ輸液でフラッシュをすること。',
    }),
  },
  {
    id: 'rk-nivo',
    label: 'ニボルマブ（生食100mL・CVポート注意）',
    apply: (s) => ({
      ...s,
      topCallout:
        '◆{u:生理食塩液 100mL でルートキープ}（ニボルマブ投与中は止める）。',
      bottomRightCallout: '◆終了時は必ずルートキープ輸液でフラッシュをすること。',
      sideNotes: [
        ...s.sideNotes.filter((n) => !n.text.includes('蛋白凝集')),
        {
          text: '※CVポートを使用する場合、薄めて投与すると蛋白凝集が起こり微粒子が生じる恐れがあるため100mLより多い液量で希釈しないこと',
          tone: 'red',
        },
      ],
    }),
  },
  {
    id: 'premed-cpt11',
    label: '+ CPT-11標準前投薬（アロキシ＋デキサート3A）',
    apply: (s) => ({
      ...s,
      steps: [
        {
          type: 'single',
          box: {
            lines: [
              'アロキシ点滴静注用バッグ 0.75mg 50mL',
              'デキサート 3A（9.9mg）　（5 分）',
            ],
          },
        },
        ...s.steps,
      ],
      sideNotes: [
        ...s.sideNotes,
        { text: '※ 2-4 日目までデカドロン錠 8mg を投与すること。', tone: 'cyan' },
      ],
    }),
  },
  {
    id: 'premed-lohp',
    label: '+ L-OHP標準前投薬（グラニセトロン＋イメンド）',
    apply: (s) => ({
      ...s,
      oralPremed:
        'アプレピタントカプセル 125mg（1c）（経口）\n〔抗がん剤投与 1〜1.5 時間前に服用〕',
      steps: [
        {
          type: 'single',
          box: {
            lines: [
              'グラニセトロンバッグ 3mg 50mL',
              'デキサート 2A（6.6mg）　（5 分）',
            ],
          },
        },
        ...s.steps,
      ],
      sideNotes: [
        ...s.sideNotes,
        {
          text: '2-3 日目はアプレピタントカプセル 80mg（1c）\n2-4 日目までデカドロン錠 4mg を投与すること。',
          tone: 'cyan',
        },
      ],
    }),
  },
  {
    id: 'premed-lohp-allergy',
    label: '+ エルプラットアレルギー対策（レスタミン＋ファモチジン）',
    apply: (s) => ({
      ...s,
      courseBadge: '〔エルプラットアレルギー対策時〕',
      steps: [
        {
          type: 'single',
          box: {
            tone: 'alert',
            lines: ['エルプラット投与開始 30 分前にレスタミンコーワ錠 50mg（5 錠）内服'],
          },
        },
        {
          type: 'single',
          box: {
            tone: 'alert',
            lines: ['生理食塩液 50mL　ファモチジン 1A　（5 分）'],
          },
        },
        ...s.steps,
      ],
    }),
  },
  {
    id: 'premed-egfr',
    label: '+ 抗EGFR前投薬（ポララミン＋デキサート3A）',
    apply: (s) => ({
      ...s,
      steps: [
        {
          type: 'single',
          box: {
            lines: [
              '生理食塩液 50mL',
              'ポララミン 1A（5mg）',
              'デキサート 3A（9.9mg）　（15 分）',
            ],
          },
        },
        ...s.steps,
      ],
      sideNotes: [
        ...s.sideNotes,
        { text: '＜点滴終了後 1 時間経過観察＞', tone: 'default' },
      ],
    }),
  },
  {
    id: 'premed-ptx-tc',
    label: '+ パクリタキセル標準前投薬（TC: デキサート3A）',
    apply: (s) => ({
      ...s,
      oralPremed:
        'アプレピタント 125mg（1c）〔1〜1.5時間前〕\nレスタミンコーワ錠 50mg（5錠）〔PTX 30分前までに内服終了〕',
      steps: [
        {
          type: 'single',
          box: {
            lines: [
              '生理食塩液 50mL',
              'ファモチジン 1A（20mg）',
              'デキサート 3A（9.9mg）　（30 分）',
            ],
          },
        },
        {
          type: 'single',
          box: { lines: ['グラニセトロンバッグ 3mg 50mL　（30 分）'] },
        },
        ...s.steps,
      ],
      sideNotes: [
        ...s.sideNotes,
        {
          text: '2-3 日目はアプレピタントカプセル 80mg（1c）\n2-4 日目までデカドロン錠 4mg を投与すること。',
          tone: 'cyan',
        },
        {
          text: '※パクリタキセル投与開始 10 分間はベッドサイドで観察。1 時間は頻回にバイタルサインの確認を行う。',
          tone: 'green',
        },
      ],
    }),
  },
  {
    id: 'premed-ptx-weekly',
    label: '+ Weekly PTX前投薬（デキサート2A段階減量）',
    apply: (s) => ({
      ...s,
      oralPremed: 'レスタミンコーワ錠 50mg（5錠）〔PTX 30分前までに内服終了〕',
      steps: [
        {
          type: 'single',
          box: {
            lines: [
              '生理食塩液 50mL',
              'ファモチジン 1A（20mg）',
              'デキサート 2A（6.6mg）（注）　（30 分）',
            ],
          },
        },
        {
          type: 'single',
          box: { lines: ['グラニセトロンバッグ 3mg 50mL　（30 分）'] },
        },
        ...s.steps,
      ],
      sideNotes: [
        ...s.sideNotes,
        {
          text: '注）次回投与までに過敏症状の発現が見られなかった場合、2週目の投与より1A（3.3mg）に減量してもよい。それ以降も半量ずつ最低1/4Aまで減量してもよい。',
          tone: 'default',
        },
      ],
    }),
  },
  {
    id: 'rk-doxil',
    label: 'ドキシル単剤（5%ブドウ糖250mL・フィルター禁止）',
    apply: (s) => ({
      ...s,
      topCallout: '◆{u:5%ブドウ糖液} {u:250mL} {u:でルートキープ}すること。',
      bottomRightCallout: '◆終了時は必ずルートキープ輸液でフラッシュをすること。（急速フラッシュ禁止）',
      sideNotes: [
        ...s.sideNotes.filter((n) => !n.text.includes('フィルター')),
        { text: 'フィルター付き輸液セットは使用しないこと。', tone: 'alert' },
        {
          text: '※ドキシル投与は 1mg/分以下の投与速度を厳守すること。（90mg未満:250mL/90分、90mg以上:500mL/120分）',
          tone: 'red',
        },
      ],
    }),
  },
  {
    id: 'flush-doxil-glu',
    label: '+ ドキシル直前5%ブドウ糖100mLフラッシュ＆フィルター禁止',
    apply: (s) => ({
      ...s,
      steps: [
        ...s.steps,
        {
          type: 'single',
          box: {
            lines: [
              '5% ブドウ糖液 100mL　（フラッシュ用）',
              '※ルート内を流しきれば残液は破棄してもよい',
            ],
          },
        },
      ],
      sideNotes: [
        ...s.sideNotes.filter((n) => !n.text.includes('フィルター付き輸液セットは使用しない')),
        { text: 'フィルター付き輸液セットは使用しないこと。', tone: 'alert' },
        {
          text: '※ドキシルは生理食塩液と配合すると力価が低下するためブドウ糖液でフラッシュすること。',
          tone: 'default',
        },
      ],
    }),
  },
];

/**
 * 院内規定クイックリファレンス（アプリ内モーダル表示用・全103件統合版）
 */
export const HOSPITAL_RULES_SUMMARY = [
  {
    category: '基本レイアウト・書式（全103件共通）',
    items: [
      'スライド比率は 4:3（103/103件＝100%）。左上「プロトコール No.XXXXX」、タイトルは【〇〇療法】の隅付き括弧（複数癌腫の同一療法は括弧外に（子宮体癌）（卵巣癌）（子宮頸癌）等を付記）。',
      '右上区分バッジ：〔day 1〕〔day 8〕〔day 8,15〕〔day 15〕〔day 1-5〕〔day 9,16〕〔1コース目〕〔2コース目以降〕〔エルプラットアレルギー対策時〕〔Infusion reaction対策時〕。',
      '色分け規定：薄緑(#C0FFB7)＝ルートキープ/フラッシュ、水色(#CCFFFF)＝表見出し・後日内服・調製法、薄黄(#FFFFCC)＝経口連日服用バー、濃黄(#FFFF66/#FFFF99)＝フィルター使用禁止・アレルギー/IR注意。',
    ],
  },
  {
    category: 'ルートキープ・フラッシュ・例外規定',
    items: [
      '標準：生理食塩液 250mL でルートキープ、終了時は必ずルートキープ輸液でフラッシュ。薬剤間フラッシュは生食 50mL。',
      'ICI単剤・経口併用：ニボルマブ（生食100mL・投与中停止・CVポート100mL超希釈禁止）／ペムブロリズマブ単剤・レンビマ併用（生食100mL）。',
      'ドキシル（生食配合禁忌）：単剤時は 5%ブドウ糖液 250mL でルートキープ。生食ルートキープ併用時はドキシル直前に 5%ブドウ糖液 100mL フラッシュを必ず挿入（終了時急速フラッシュ禁止）。',
      'メイン／側管型（CDDP / AP / BEP / TAC / ACTD / ハイカムチン）：「メイン」（ソルデム3A等）と「側管」の2列構成で開始時刻を併記。',
    ],
  },
  {
    category: 'インラインフィルター規定（必須 vs 使用禁止）',
    items: [
      '【必須・赤字（0.22μm以下）】抗VEGF/EGFR：ベクティビックス、サイラムザ、ザルトラップ ／ ICI：ニボルマブ、イピリムマブ、ペムブロリズマブ（キイトルーダ）、デュルバルマブ、アベルマブ ／ タキサン等：パクリタキセル、カバジタキセル、テムシロリムス',
      '【使用禁止・黄背景警告】ドキシル（リポソーム化ドキソルビシン）は「フィルター付き輸液セットは使用しないこと。」を必ず記載。',
    ],
  },
  {
    category: '院内標準 制吐剤・前投薬プロトコール',
    items: [
      'CDDP（HEC）：アプレピタント125mg ＋ パロノセトロン0.75mg＋デキサート3A(9.9mg) ／ 後日 アプレピタント80mg(2d)＋デカドロン8mg(3d)',
      'パクリタキセル3剤前投薬：PTX30分前までにレスタミン50mg内服 ＋ 生食50mL＋ファモチジン1A(20mg)＋デキサート（TC:3A / 単剤:5A / Weekly:2A段階減量可）＋ グラニセトロン3mg。開始10分ベッドサイド観察・1時間頻回バイタル確認。',
      'CBDCA（DC / PLD-C / 単剤）・L-OHP（MEC）：アプレピタント125mg ＋ グラニセトロン3mg＋デキサート2A(6.6mg) ／ 後日 アプレピタント80mg(2d)＋デカドロン4mg(3d)',
      'CPT-11（MEC）：パロノセトロン(アロキシ)0.75mg＋デキサート2〜3A ／ 後日 デカドロン8mg',
      'GEM（LEC）：生食50mL＋デキサート2A(6.6mg)（ソル・メルコートは白濁の恐れあり不可）→ GEM 30分厳守（60分以上禁止）',
      'ドセタキセル：投与開始後10〜15分間は遅速投与し過敏症に注意。アービタックス：ポララミン＋デキサート→終了後1時間経過観察。',
    ],
  },
  {
    category: '薬剤別必須スライド・特殊経路規定',
    items: [
      'カルボプラチン：Calvert式（Jelliffe式・eGFR上限 125mL/min・最大投与量 AUC×150）スライド必須。',
      'アバスチン（ベバシズマブ）：生食100mL（90→60→30分短縮可）＋ 尿蛋白基準・高血圧基準の独立スライド必須。',
      'パクリタキセル／ドキシル／ICI：各専用の注意事項・対処法スライドを末尾に配置。起壊死性/炎症性（ACTD・ハイカムチン等）は院内HP【血管外漏出】マニュアル参照を明記。',
      '筋注・経口併用：MTX-FA/MTX単剤は調製方法＋hCG効果・寛解判定スライド。レンビマ/リムパーザ等の連続内服は休薬なしの連日服用バーを表示。',
    ],
  },
];

/**
 * サンプルデッキ切替リスト（protoA実在パターン見本）
 */
export const SAMPLE_DECK_LIBRARY: {
  id: string;
  label: string;
  build: () => RegimenDeck;
}[] = [
  {
    id: 'folfiri-ram',
    label: 'No.34094 FOLFIRI+サイラムザ（標準13枚）',
    build: () => structuredClone(SAMPLE_DECK),
  },
  {
    id: 'sox-oral',
    label: 'No.34150 SOX療法（経口バー＋BSA表＋アレルギー対策）',
    build: () => ({
      schemaVersion: '1.0',
      metadata: {
        protocolNumber: '34150',
        regimenName: 'S-1+エルプラット（SOX）療法',
        cancerType: '治癒切除不能な進行・再発の大腸癌',
        cycleDays: 21,
      },
      theme: { ...THEME_PRESETS[0] },
      slides: [
        {
          id: 'sox-1',
          kind: 'regimen_overview',
          title: 'S-1+エルプラット（SOX）療法',
          groups: [
            {
              dayLabel: 'day 1',
              drugs: [
                { name: 'エルプラット', dose: '130mg/m²', duration: '120 分', route: '点滴静注' },
              ],
            },
            {
              dayLabel: 'day 1-14',
              drugs: [
                { name: 'S-1', dose: '基準投与量', duration: '1 日 2 回', route: '内服' },
              ],
            },
          ],
          scheduleDays: ['1', '8', '15', '21'],
          scheduleRows: [
            { label: 'エルプラット', marks: ['↓', '', '', ''] },
            {
              label: 'S-1',
              marks: ['', '', '', ''],
              oralBars: [
                { startCol: 0, span: 2, label: '14日間連日服用', tone: 'oral' },
                { startCol: 2, span: 2, label: '7日間休薬', tone: 'rest' },
              ],
            },
          ],
          footerNote: '3 週間（21 日間）を 1 コースとし、中止基準に該当するまで投与を繰り返す。',
        },
        {
          id: 'sox-2',
          kind: 'infusion_schedule',
          title: 'S-1+エルプラット（SOX）療法点滴スケジュール',
          layoutMode: 'standard',
          topCallout: '◆{u:生理食塩液} {u:250mL} {u:でルートキープ}すること。',
          oralPremed:
            'イメンドカプセル 125mg（1c）（経口）\n〔抗がん剤投与 1〜1.5 時間前に服用〕',
          steps: [
            {
              type: 'single',
              box: {
                lines: ['グラニセトロン 3mg バッグ 50mL', 'デキサート 1A（3.3mg）　（5 分）'],
              },
            },
            {
              type: 'single',
              box: {
                lines: [
                  '5% ブドウ糖液 500mL',
                  'エルプラット 130mg/m²',
                  'デキサート 1A（3.3mg）　（120 分）',
                ],
              },
            },
          ],
          sideNotes: [
            {
              text: '2-3 日目はイメンドカプセル 80mg（1c）\n2-4 日目までデカドロン錠 4mg を投与すること。',
              tone: 'cyan',
            },
          ],
          sideTable: {
            title: 'S-1 の基準投与量',
            columns: ['体表面積', 'S-1 投与量'],
            rows: [
              ['1.25m² 未満', '40mg/回 × 2/日'],
              ['1.25〜1.5m² 未満', '50mg/回 × 2/日'],
              ['1.5m² 以上', '60mg/回 × 2/日'],
            ],
          },
          oralInstruction: '投与開始日の夕食後内服分から S-1 を 14 日間連続内服',
          bottomRightCallout: '◆終了時は必ずルートキープ輸液でフラッシュをすること。',
        },
        {
          id: 'sox-3',
          kind: 'infusion_schedule',
          title: 'S-1+エルプラット（SOX）療法点滴スケジュール',
          courseBadge: '〔エルプラットアレルギー対策時〕',
          layoutMode: 'standard',
          topCallout: '◆{u:生理食塩液} {u:250mL} {u:でルートキープ}すること。',
          oralPremed:
            'イメンドカプセル 125mg（1c）（経口）\n〔抗がん剤投与 1〜1.5 時間前に服用〕',
          steps: [
            {
              type: 'single',
              box: {
                tone: 'alert',
                lines: ['エルプラット投与開始 30 分前にレスタミンコーワ錠 50mg（5 錠）内服'],
              },
            },
            {
              type: 'single',
              box: {
                lines: ['グラニセトロン 3mg バッグ 50mL', 'デキサート 1A（3.3mg）　（5 分）'],
              },
            },
            {
              type: 'single',
              box: {
                tone: 'alert',
                lines: ['生理食塩液 50mL　ファモチジン 1A　（5 分）'],
              },
            },
            {
              type: 'single',
              box: {
                lines: [
                  '5% ブドウ糖液 500mL',
                  'エルプラット 130mg/m²',
                  'デキサート 1A（3.3mg）　{red:（240〜360 分）}',
                ],
              },
            },
          ],
          sideNotes: [
            {
              text: '2-3 日目はイメンドカプセル 80mg（1c）\n2-4 日目までデカドロン錠 4mg を投与すること。',
              tone: 'cyan',
            },
          ],
          oralInstruction: '投与開始日の夕食後内服分から S-1 を 14 日間連続内服',
          bottomRightCallout: '◆終了時は必ずルートキープ輸液でフラッシュをすること。',
        },
      ],
    }),
  },
  {
    id: 'gc-hydration',
    label: 'No.51020 GC療法（CDDP メイン/側管＋day別）',
    build: () => ({
      schemaVersion: '1.0',
      metadata: {
        protocolNumber: '51020',
        regimenName: 'ゲムシタビン+シスプラチン（GC）療法（4週ごと）',
        cancerType: '尿路上皮癌',
        cycleDays: 28,
      },
      theme: { ...THEME_PRESETS[0] },
      slides: [
        {
          id: 'gc-1',
          kind: 'regimen_overview',
          title: 'ゲムシタビン+シスプラチン（GC）療法（4週ごと）',
          groups: [
            {
              dayLabel: 'day 1, 8, 15',
              drugs: [
                { name: 'ゲムシタビン', dose: '1,000mg/m²', duration: '30 分', route: '点滴静注' },
              ],
            },
            {
              dayLabel: 'day 2',
              drugs: [
                { name: 'シスプラチン', dose: '70mg/m²', duration: '120 分', route: '点滴静注' },
              ],
            },
          ],
          scheduleDays: ['1', '2', '8', '15', '22', '28'],
          scheduleRows: [
            { label: 'ゲムシタビン', marks: ['↓', '', '↓', '↓', '', ''] },
            { label: 'シスプラチン', marks: ['', '↓', '', '', '', ''] },
          ],
          restLabel: '休薬',
          footerNote: '※ 4 週間（28 日間）を 1 コースとして 2 コース以上実施する。',
        },
        HOSPITAL_SLIDE_PRESETS[2].create(),
        {
          id: 'gc-3',
          kind: 'infusion_schedule',
          title: 'ゲムシタビン+シスプラチン（GC）療法点滴スケジュール',
          courseBadge: '〔day 8, 15〕',
          layoutMode: 'standard',
          topCallout: '◆{u:生理食塩液} {u:250mL} {u:でルートキープ}すること。',
          steps: [
            {
              type: 'single',
              box: { lines: ['生理食塩液 50mL', 'デキサート 2A（6.6mg）　（30 分）'] },
            },
            {
              type: 'single',
              box: { lines: ['生理食塩液 100mL', 'ゲムシタビン 1,000mg/m²　（30 分）'] },
            },
          ],
          sideNotes: [
            {
              text: '注）ゲムシタビンは週 1 回投与を 30 分間点滴静注により行うこと。（60 分以上かけて行うと副作用が増強する可能性あり）',
              tone: 'default',
            },
            {
              text: '注）ステロイドの予防投与により全身倦怠感・皮疹の副作用発現をある程度抑えることができる。',
              tone: 'green',
            },
          ],
          bottomRightCallout: '◆終了時は必ずルートキープ輸液でフラッシュをすること。',
        },
      ],
    }),
  },
  {
    id: 'lunsumio-stepup',
    label: 'ルンスミオ療法（1コース目漸増＋2・3コース目分割）',
    build: () => ({
      schemaVersion: '1.0',
      metadata: {
        protocolNumber: 'XXXXX',
        regimenName: 'ルンスミオ療法',
        cancerType: '再発又は難治性の濾胞性リンパ腫',
        cycleDays: 21,
      },
      theme: { ...THEME_PRESETS[0] },
      slides: [
        {
          id: 'lun-1',
          kind: 'regimen_overview',
          title: 'ルンスミオ療法',
          courseBadge: '1コース目',
          groups: [
            {
              dayLabel: 'day 1',
              drugs: [{ name: 'ルンスミオ', dose: '1mg', duration: '4 時間以上', route: '点滴静注' }],
            },
            {
              dayLabel: 'day 8',
              drugs: [{ name: 'ルンスミオ', dose: '2mg', duration: '4 時間以上', route: '点滴静注' }],
            },
            {
              dayLabel: 'day 15',
              drugs: [{ name: 'ルンスミオ', dose: '60mg', duration: '4 時間以上', route: '点滴静注' }],
            },
          ],
          scheduleDays: ['1', '8', '15', '・・・', '21'],
          scheduleRows: [
            { label: 'ルンスミオ', marks: ['↓\n(1mg)', '↓\n(2mg)', '↓\n(60mg)', '', ''] },
          ],
          restLabel: '休薬',
          footerNote: '1 コース目は漸増投与（day 1, 8, 15）。3 週間（21 日間）を 1 コースとする。',
        },
        {
          id: 'lun-2',
          kind: 'regimen_overview',
          title: 'ルンスミオ療法',
          courseBadge: '2コース目',
          groups: [
            {
              dayLabel: 'day 1',
              drugs: [{ name: 'ルンスミオ', dose: '60mg', duration: '2 時間以上', route: '点滴静注' }],
            },
          ],
          scheduleDays: ['1', '・・・', '21'],
          scheduleRows: [{ label: 'ルンスミオ', marks: ['↓\n(60mg)', '', ''] }],
          restLabel: '休薬',
          footerNote: '2 コース目は day 1 に 60mg 投与（1 コース目で忍容性良好なら 2 時間以上へ短縮可）。',
        },
        {
          id: 'lun-3',
          kind: 'regimen_overview',
          title: 'ルンスミオ療法',
          courseBadge: '3コース目以降',
          groups: [
            {
              dayLabel: 'day 1',
              drugs: [{ name: 'ルンスミオ', dose: '30mg', duration: '2 時間以上', route: '点滴静注' }],
            },
          ],
          scheduleDays: ['1', '・・・', '21'],
          scheduleRows: [{ label: 'ルンスミオ', marks: ['↓\n(30mg)', '', ''] }],
          restLabel: '休薬',
          footerNote: '3 コース目以降は day 1 に 30mg 投与（CR達成時は 8 コースまで、PR/SD時は最大 17 コース）。',
        },
      ],
    }),
  },
];
