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
 * 院内65プロトコール（protoA）から抽出した定型スライドプリセット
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
          text: '※ 3, 4 日目はアプレピタントカプセル 80mg（1c）、\n3-5 日目までデカドロン錠 8mg を投与すること。',
          tone: 'cyan',
        },
      ],
      footerNote:
        '注）シスプラチン投与前後 1 日間は、十分な尿量確保のためハイドレーションを行う。',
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
];

/**
 * 院内規定クイックリファレンス（アプリ内モーダル表示用）
 */
export const HOSPITAL_RULES_SUMMARY = [
  {
    category: '基本レイアウト・書式（全65件共通）',
    items: [
      'スライド比率は 4:3（100%）。左上「プロトコール No.XXXXX」、タイトルは【〇〇療法】の隅付き括弧。',
      '右上区分バッジ：〔day 1〕〔day 8〕〔1コース目〕〔2コース目以降〕〔エルプラットアレルギー対策時〕〔Infusion reaction対策時〕。',
      '色分け規定：薄緑(#C0FFB7)＝ルートキープ/フラッシュ、水色(#CCFFFF)＝表見出し・後日内服・調製法、薄黄(#FFFFCC)＝経口連日服用バー、濃黄＋赤字(#FFFF66)＝アレルギー/IR倍速注意。',
    ],
  },
  {
    category: 'ルートキープ・フラッシュ・CVポート規定',
    items: [
      '標準：生理食塩液 250mL でルートキープ、終了時は必ずルートキープ輸液でフラッシュ。薬剤間フラッシュは生食 50mL。',
      'ニボルマブ（オプジーボ）：生食 100mL でルートキープ（投与中は止める）。CVポート時は蛋白凝集防止のため 100mL より多い液量で希釈禁止。',
      '入院ハイドレーション（CDDP / CBDCA / EP / 5-FU+CDDP）：「メイン」（ソルデム3A 1,000mL等）と「側管」の2列構成で開始時刻を併記。',
    ],
  },
  {
    category: 'インラインフィルター必須薬剤（院内統一）',
    items: [
      '抗VEGF/EGFR：ベクティビックス、サイラムザ、ザルトラップ',
      'ICI：ニボルマブ、イピリムマブ、ペムブロリズマブ、デュルバルマブ、アベルマブ',
      'タキサン・その他：パクリタキセル、カバジタキセル、テムシロリムス',
    ],
  },
  {
    category: '院内標準 制吐剤・前投薬',
    items: [
      'CDDP（HEC）：アプレピタント125mg(経口) ＋ パロノセトロン0.75mg＋デキサート3A(9.9mg) ／ 後日 アプレピタント80mg(2d)＋デカドロン8mg(3d)',
      'L-OHP（MEC）：アプレピタント125mg(経口) ＋ グラニセトロン3mg＋デキサート2A(6.6mg) ／ 後日 アプレピタント80mg(2d)＋デカドロン4mg(3d)',
      'L-OHPアレルギー対策（別スライド）：30分前レスタミン50mg内服＋生食50mLファモチジン1A＋5%ブドウ糖500mLへ増量(240〜360分)',
      'CPT-11（MEC）：アロキシ0.75mg＋デキサート3A(9.9mg) ／ 後日 デカドロン8mg(2-4日目)',
      'GEM単独日（LEC）：生食50mL＋デキサート2A(6.6mg)(30分) → GEM 30分厳守（60分以上禁止）',
      'アービタックス：生食50mL＋ポララミン1A(5mg)＋デキサート2〜3A → 終了後1時間経過観察',
    ],
  },
  {
    category: '特殊必須スライド・コース分割規定',
    items: [
      '1コース目と2コース目以降で用量・投与日・点滴時間が変わる場合（ルンスミオ等）は必ずコース別にスライド分割。',
      'カルボプラチン含有時は必ず Calvert式（当院 Jelliffe式・eGFR上限 125mL/min・最大投与量 AUC×150）スライドを挿入。',
      'ICI含有時は末尾に院内定型【副作用出現時の対処法】（院内HPマニュアル参照）を追加。',
      '経口抗がん剤併用時は Slide 1 に薄黄の連日服用バー、Slide 2 に BSA別基準投与量ミニ表と「夕食後内服分から開始」を明記。',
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
