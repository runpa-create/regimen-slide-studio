import type { RegimenDeck } from '../types/regimen';
import { THEME_PRESETS } from './themes';

/**
 * サンプルデータ：プロトコール No.34094「FOLFIRI + サイラムザ療法」全13枚
 * 添付プロトコールスライドの構成・記載内容を忠実に再現しつつ、
 * 文字重なりや折り返し崩れを解消したクリーン構造化データ。
 */
export const SAMPLE_DECK: RegimenDeck = {
  schemaVersion: '1.0',
  metadata: {
    protocolNumber: '34094',
    regimenName: 'FOLFIRI + サイラムザ療法',
    cancerType: '治癒切除不能な進行・再発の結腸・直腸癌（二次治療）',
    sourceDocument: 'プロトコール No.34094 / サイラムザ適正使用ガイド',
    cycleDays: 14,
  },
  theme: { ...THEME_PRESETS[0] },
  slides: [
    /* ========== Slide 1: レジメン概要 ========== */
    {
      id: 'slide-01',
      kind: 'regimen_overview',
      title: 'FOLFIRI+サイラムザ療法',
      groups: [
        {
          dayLabel: 'day 1',
          showBrace: true,
          drugs: [
            {
              name: 'イリノテカン',
              dose: '150mg/m²',
              duration: '90 分',
              route: '点滴静注',
            },
            {
              name: 'レボホリナート',
              dose: '200mg/m²',
              duration: '120 分',
              route: '点滴静注',
            },
            {
              name: 'フルオロウラシル',
              dose: '400mg/m²',
              duration: '急速静注',
              route: '',
            },
            {
              name: 'フルオロウラシル',
              dose: '2,400mg/m²',
              duration: '46 時間持続静注',
              route: '',
            },
          ],
        },
        {
          dayLabel: 'day 1',
          showBrace: false,
          drugs: [
            {
              name: 'サイラムザ',
              dose: '8mg/kg',
              duration: '初回：60 分\n2 回目以降：30 分',
              route: '点滴静注',
            },
          ],
        },
      ],
      scheduleDays: ['1', '・・・', '14'],
      scheduleRows: [
        { label: 'サイラムザ', marks: ['↓', '', ''] },
        { label: 'FOLFIRI 療法', marks: ['↓', '', ''] },
      ],
      restLabel: '休薬',
      footerNote: '2 週間（14 日間）を 1 コースとし投与を繰り返す。',
    },

    /* ========== Slide 2: 点滴スケジュール ========== */
    {
      id: 'slide-02',
      kind: 'infusion_schedule',
      title: 'FOLFIRI+サイラムザ療法点滴スケジュール',
      topCallout: '◆{u:生理食塩液} {u:250mL} {u:でルートキープ}すること。',
      steps: [
        {
          type: 'single',
          box: {
            lines: [
              'アロキシ点滴静注バッグ 0.75mg 50mL',
              'ポララミン 5mg（1A）',
              'デキサート 9.9mg（3A）　　（5 分）',
            ],
          },
        },
        {
          type: 'single',
          box: {
            lines: [
              '生理食塩液 250mL',
              'サイラムザ 8mg/kg　　（30〜60 分）',
              '{red:◆フィルター付き輸液セット}を使用',
            ],
          },
        },
        {
          type: 'single',
          box: {
            lines: ['生理食塩液 50mL　　（フラッシュ用）'],
          },
        },
        {
          type: 'parallel',
          connectorLabel: '並列',
          rightHeaderNote: 'イリノテカンとレボホリナートは並列',
          leftBoxes: [
            {
              lines: [
                '5% ブドウ糖液 250mL',
                'イリノテカン 150mg/m²　　（90 分）',
              ],
            },
          ],
          rightBoxes: [
            {
              lines: [
                '5% ブドウ糖液 250mL',
                'レボホリナート 200mg/m²　（120 分）',
              ],
            },
            {
              lines: [
                '生理食塩液 50mL',
                'フルオロウラシル 400mg/m²　（全開で 10 分程度）',
              ],
            },
          ],
        },
        {
          type: 'single',
          box: {
            lines: [
              'フルオロウラシル 2,400mg/m²',
              'ヘパリン Na 2mL（2,000 単位）',
              '{red:生理食塩液を用いて全液量を 96mL とし、インフューザポンプを使用し静注ポートより 46 時間持続注入}',
            ],
          },
        },
      ],
      sideNotes: [
        {
          text: '※ 2-4 日目までデカドロン錠 8mg を投与すること。',
          tone: 'default',
        },
        {
          text: 'サイラムザの投与時間は、初回の認容性良好であれば 2 回目以降は 30 分に短縮が可能。',
          tone: 'green',
        },
      ],
      bottomRightCallout:
        '◆終了時は必ずルートキープ輸液でフラッシュをすること。',
    },

    /* ========== Slide 3: 適格基準 ========== */
    {
      id: 'slide-03',
      kind: 'criteria_list',
      title: '適格基準',
      items: [
        {
          number: '1.',
          text: '{green:治癒切除不能な進行・再発の結腸・直腸癌}と診断されている症例',
        },
        {
          number: '2.',
          text: 'ベバシズマブ、オキサリプラチン及びフッ化ピリミジン系薬剤の併用投与（m-FOLFOX6、XELOX、SOX など）による一次治療後の二次治療として施行される症例',
        },
        {
          number: '3.',
          text: 'PS(ECOG) 0〜1 である症例',
        },
        {
          number: '4.',
          text: '20 歳以上 80 歳以下の症例',
        },
        {
          number: '5.',
          text: '主要臓器機能（骨髄、心、肺、肝、腎など）に高度な障害がなく、かつ投与前 14 日以内（投与日含めず）の臨床検査値が以下の基準を満たす症例',
          subCriteria: [
            { label: '白血球数', value: '3,000/μL 以上' },
            { label: '好中球数', value: '1,500/μL 以上' },
            { label: '血小板数', value: '100,000/μL 以上' },
            { label: 'ヘモグロビン値', value: '9.0g/dL 以上' },
            { label: '血清ビリルビン', value: '1.0mg/dL 以下' },
            {
              label: 'AST・ALT',
              value: '施設基準値上限の 3 倍以下（肝転移症例では 5 倍以下）',
            },
            { label: 'クレアチニンクリアランス', value: '50mL/分超' },
            {
              label: '蛋白尿定性検査',
              value:
                '1+ 以下（2+ 以上の場合、24 時間蓄尿又は尿中の蛋白/クレアチニン比による定量検査において 2g 未満）',
            },
          ],
        },
        {
          number: '6.',
          text: '適切なインフォームドコンセントに基づき患者から文書による同意が得られている症例',
        },
      ],
    },

    /* ========== Slide 4: 除外基準 ========== */
    {
      id: 'slide-04',
      kind: 'criteria_list',
      title: '除外基準',
      compact: true,
      items: [
        {
          number: '1.',
          text: 'イリノテカン、フルオロウラシル、レボホリナートに対し過敏症の既往歴のある症例',
        },
        { number: '2.', text: '骨髄機能抑制のある症例' },
        { number: '3.', text: '感染症を合併している症例' },
        { number: '4.', text: '重度の下痢のある症例' },
        { number: '5.', text: '腸管麻痺、腸閉塞のある症例' },
        { number: '6.', text: '間質性肺疾患又は肺線維症の症例' },
        { number: '7.', text: '多量の腹水、胸水のある症例' },
        { number: '8.', text: '黄疸のある症例' },
        {
          number: '9.',
          text: 'アタザナビル硫酸塩（抗 HIV 薬）の投与を受けている症例',
        },
        { number: '10.', text: '重篤な心疾患又はその既往歴のある症例' },
        { number: '11.', text: '全身状態が悪化している症例' },
        {
          number: '12.',
          text: 'テガフール・ギメラシル・オテラシルカリウム配合剤投与中の患者及び投与中止後 7 日以内の症例',
        },
        {
          number: '13.',
          text: '妊婦又は授乳婦及び妊娠の可能性（意思）のある女性あるいは妊娠させる意思のある男性',
        },
      ],
    },

    /* ========== Slide 5: 次コース投与開始基準 ========== */
    {
      id: 'slide-05',
      kind: 'badge_tables',
      title: '次コース投与開始基準',
      sections: [
        {
          badgeLabel: 'サイラムザ',
          columns: ['項目', '投与開始基準'],
          colWidthsPct: [40, 60],
          rows: [
            ['高血圧', '≦grade 2（症状を伴わない）'],
            ['尿蛋白', '1+ 以下（{red:2+ 以上の場合は次スライド参照}）'],
            ['サイラムザとの因果関係が否定できない有害事象', 'Grade1 以下'],
          ],
        },
        {
          badgeLabel: 'FOLFIRI',
          columns: ['項目', '投与開始基準'],
          colWidthsPct: [40, 60],
          rows: [
            ['好中球数', '≧1,500/μL'],
            ['血小板数', '≧100,000/μL'],
            ['FOLFIRI に関連する消化管毒性', 'Grade1 以下'],
          ],
        },
      ],
    },

    /* ========== Slide 6: 尿蛋白検査及び蛋白尿発現時の対処方法 ========== */
    {
      id: 'slide-06',
      kind: 'flowchart_guide',
      title: '尿蛋白検査及び蛋白尿発現時の対処方法',
      hideTitleBrackets: true,
      mode: 'structured',
      diagramTitle: '〔尿蛋白検査及び蛋白尿発現時の対処方法〕',
      topBanner: '定性検査（臨床試験時に実施）',
      qualitativeBranches: [
        {
          condition: '1+ 以下',
          actionLabel: 'サイラムザ投与',
          actionTone: 'action',
        },
        {
          condition: '2+',
          promptText:
            '患者の症状（浮腫、体重増加等）や状態（低アルブミン血症の有無等）を踏まえ、サイラムザ投与可否をご判断ください。',
          subActions: [
            { label: 'サイラムザ投与', tone: 'action' },
            { label: 'サイラムザ投与なし', tone: 'neutral' },
          ],
          leadsToQuantitative: true,
        },
        {
          condition: '3+ 以上',
          leadsToQuantitative: true,
        },
      ],
      quantitativeBanner: '定量検査',
      quantitativeDescription:
        '24 時間蓄尿を用いた全尿検査が望ましいが、実施困難な場合には尿中の蛋白／クレアチニン比を測定（＜参考＞参照）',
      quantitativeOutcomes: [
        {
          condition: '2g/日未満',
          result: 'サイラムザ投与',
          tone: 'action',
        },
        {
          condition: '2g/日以上\n3g/日未満',
          result: '休薬\n2g/日未満に低下するまで休薬し、減量して再開',
          tone: 'warn',
        },
        {
          condition: '3g/日以上又は\nネフローゼ症候群を発現',
          result: '投与中止',
          tone: 'stop',
        },
      ],
      sideMiniTable: {
        title: '※≪サイラムザ減量基準≫',
        columns: ['2g/日以上の\n蛋白尿発現回数', 'サイラムザ\n投与量'],
        rows: [
          ['0 回', '8mg/kg'],
          ['1 回', '6mg/kg へ減量'],
          ['2 回以降', '5mg/kg へ減量'],
        ],
      },
      bottomAlert:
        'サイラムザ投与期間中は、定期的に定性検査を実施してください。',
      referenceBox: {
        title: '＜参考＞尿中の蛋白／クレアチニン比',
        lines: [
          '『尿中の蛋白／クレアチニン比』は、以下により求めることができます。',
          '{u:尿中の蛋白／クレアチニン比 ＝ 尿蛋白定量結果（mg/dL）／ 尿中クレアチニン濃度（mg/dL）}',
          '1 日尿蛋白排泄量（g/日）とほぼ等しい、もしくはよく相関することが知られています。尿中の蛋白／クレアチニン比が {u:0.3〜0.5} の場合、尿蛋白排泄量は {u:0.3〜0.5g/日程度} と推定できます。',
        ],
      },
    },

    /* ========== Slide 7: サイラムザの減量・中止基準 ① ========== */
    {
      id: 'slide-07',
      kind: 'adverse_event_table',
      title: 'サイラムザの減量・中止基準 ①',
      dense: true,
      sections: [
        {
          sectionTitle: 'サイラムザとの因果関係が否定できない有害事象',
          colWidthsPct: [44, 56],
          rows: [
            {
              gradeOrCondition:
                '生命を脅かさない、可逆的な Grade3 の事象（発熱等）',
              action:
                '▼1 サイクル（約 2 週間）以内に Grade1 以下又は投与前のベースラインにまで回復した場合：再投与可能（用量調節可）\n▼同じ事象が再度発現した場合：{blue:6mg/kg} に減量\n▼2 度目の減量で {blue:5mg/kg} へ減量することも可能\n※有害事象による減量後の再増量は行わない。',
            },
            {
              gradeOrCondition: 'Grade4 の発熱又は臨床検査値異常の場合',
              action:
                '▼1 サイクル（約 2 週間）以内に Grade1 以下又は投与前のベースラインにまで回復した場合：継続投与可能\n▼同じ事象が再度発現した場合：{blue:6mg/kg} に減量\n▼2 度目の減量で {blue:5mg/kg} へ減量することも可能\n※有害事象による減量後の再増量は行わない。',
            },
            {
              gradeOrCondition:
                'Grade4 の事象（発熱、臨床検査値異常の特定の場合以外）',
              action: 'サイラムザの投与を中止する。',
            },
          ],
        },
        {
          sectionTitle: '蛋白尿（1 日尿蛋白量が 2g 以上）',
          hasSubConditionCol: true,
          colWidthsPct: [22, 22, 56],
          rows: [
            {
              gradeOrCondition: '1 日尿蛋白量 2〜3g',
              subCondition: '発現が初回の場合',
              firstColRowSpan: 3,
              action:
                '次コースの投与は {blue:2 週間中断}し、1 日尿蛋白量が 2g 未満に回復した場合、{blue:減量（6mg/kg）}して投与を再開する。',
            },
            {
              gradeOrCondition: '',
              subCondition: '発現が 2 回目の場合',
              firstColRowSpan: 0,
              action:
                '次コースの投与は {blue:2 週間中断}し、1 日尿蛋白量が 2g 未満に回復した場合、{blue:再度減量（5mg/kg）}して投与を再開する。',
            },
            {
              gradeOrCondition: '',
              subCondition: '発現が 3 回目の場合',
              firstColRowSpan: 0,
              action: 'サイラムザの投与を中止する。',
            },
            {
              gradeOrCondition: '2 週間以内に 1 日尿蛋白量が 2g 未満に回復しない場合',
              subCondition: '',
              action: 'サイラムザの投与を中止する。',
            },
            {
              gradeOrCondition: '1 日尿蛋白量が 3g を超える場合',
              subCondition: '',
              action: 'サイラムザの投与を中止する。',
            },
          ],
        },
      ],
    },

    /* ========== Slide 8: サイラムザの減量・中止基準 ② ========== */
    {
      id: 'slide-08',
      kind: 'adverse_event_table',
      title: 'サイラムザの減量・中止基準 ②',
      dense: true,
      sections: [
        {
          sectionTitle: '高血圧',
          colWidthsPct: [24, 76],
          rows: [
            {
              gradeOrCondition: 'Grade3 未満',
              action:
                '・無症状の場合：サイラムザの投与を継続し、降圧療法を開始する。\n・症状がある場合：症状が消失するまでサイラムザを中断し、降圧治療を開始する。\n▼{u:高血圧（症候性高血圧、降圧治療に反応せず著しい血圧上昇）のためにサイラムザの投与を中断する場合}：{blue:投与再開時は 6mg/kg} に減量する。\n▼{u:さらに投与の延期が必要な場合}：{blue:2 回目の減量（5mg/kg）}を行う。',
            },
            {
              gradeOrCondition:
                'Grade3（収縮期 160mmHg 以上又は拡張期血圧 100mmHg 以上；内科的治療を要する；2 種類以上の薬物治療又は以前よりも強い治療を要する）',
              action:
                '・無症状の場合：より強力な降圧療法を行いながら、サイラムザの投与を継続する。追加の降圧療法開始から 2 週間を経過しても収縮期血圧 160mmHg 以上又は拡張期血圧 100mmHg 以上の場合は、適切な降圧療法を継続し、サイラムザの投与を中断する。\n・症状がある場合：症状が消失するまでサイラムザの投与を{blue:中断}し、降圧療法を開始する。\n▼{u:高血圧（症候性高血圧、降圧治療に無反応の著しく血圧上昇）のためにサイラムザの投与を中断する場合}：{blue:投与再開時は 6mg/kg} に減量する。\n▼{u:さらに投与の延期が必要な場合}：{blue:2 回目の減量（5mg/kg）}を行う。',
            },
            {
              gradeOrCondition: 'Grade4 又は難治性',
              action:
                'Grade4 の高血圧（生命を脅かす、例：悪性高血圧、一過性高血圧又は恒久的な神経障害、高血圧性クリーゼ又は緊急処置が適用される）又は適切な経口治療（最高用量において経口剤を 3 剤以上）にもかかわらずコントロール不良な高血圧（4 週間を超えて収縮期血圧が 160mmHg 又は拡張期血圧が 100mmHg を超える）を有する患者については、サイラムザの投与を{blue-u:中止}する。',
            },
          ],
        },
      ],
    },

    /* ========== Slide 9: サイラムザの減量・中止基準 ③ ========== */
    {
      id: 'slide-09',
      kind: 'adverse_event_table',
      title: 'サイラムザの減量・中止基準 ③',
      dense: true,
      sections: [
        {
          sectionTitle: 'Infusion reaction',
          colWidthsPct: [20, 80],
          rows: [
            {
              gradeOrCondition: 'Grade1',
              action:
                '投与速度を 50% 減速する\n・患者の状態を観察する。\n・2 度目の発現時には、デキサメタゾン 8〜10mg 静脈内投与（又はそれと同等の治療）を行う。',
            },
            {
              gradeOrCondition: 'Grade2',
              action:
                '投与を中断する。\n・ジフェンヒドラミン塩酸塩 50mg を静脈内投与（又はそれと同等の治療）、発熱に対してはアセトアミノフェン 650mg を経口投与し、酸素吸入を行う。\n・患者状態を観察する。\n・2 度目の発現時には、デキサメタゾン 8〜10mg 静脈内投与（又はそれと同等の治療）を行う。\nInfusion reaction が消失又は Grade1 に軽減したら、前の速度の 50% で注入を再開する。注入時間は 2 時間を超えてはならない。',
            },
            {
              gradeOrCondition: 'Grade3 又は 4',
              action:
                '投与を中止し、点滴チューブを取り外す。以降のサイラムザの投与を中止する。\n（Grade3・4）\n・ジフェンヒドラミン塩酸塩 50mg 静脈内投与（又はそれと同等の治療）、デキサメタゾン 8〜10mg 静脈内投与（又はそれと同等の治療）、気管支痙攣に対しては気管支拡張剤を投与し、医療上必要であれば他の投薬／治療を行う。\n（Grade4）\n・エピネフリン又は気管支拡張剤を必要に応じて投与する。\n・観察入院が必要になる場合がある。',
            },
          ],
        },
      ],
    },

    /* ========== Slide 10: サイラムザの減量・中止基準 ④ ========== */
    {
      id: 'slide-10',
      kind: 'notes_and_table',
      title: 'サイラムザの減量・中止基準 ④',
      notes: [
        '・サイラムザ投与時にあらわれる infusion reaction を軽減させるため、サイラムザの投与前に抗ヒスタミン剤の前投与を考慮する。',
        '・Grade1 又は 2 の infusion reaction があらわれた場合には、次回投与から必ず前投与を行うこと。',
      ],
      columns: ['Grade', 'Infusion reaction の発現回数', '次回投与以降の前投薬'],
      colWidthsPct: [16, 36, 48],
      rows: [
        {
          cells: ['1 又は 2', '1 回', '抗ヒスタミン剤（ベナ錠等）'],
          rowSpans: [2, 1, 1],
        },
        {
          cells: [
            '',
            '2 回目以降\n（その後も infusion reaction があらわれる場合）',
            '抗ヒスタミン剤等（ベナ錠等）、\n解熱鎮痛剤等（カロナール錠等）、\n副腎皮質ホルモン剤（デカドロン錠等）',
          ],
          rowSpans: [0, 1, 1],
        },
      ],
    },

    /* ========== Slide 11: 減量基準（FOLFIRI療法 ①） ========== */
    {
      id: 'slide-11',
      kind: 'dose_matrix',
      title: '減量基準',
      titleSuffix: '（FOLFIRI 療法 ①）',
      columns: [
        '減量段階',
        'イリノテカン',
        'レボホリナート',
        'フルオロウラシル\n（急速静注）',
        'フルオロウラシル\n（持続点滴）',
      ],
      rows: [
        ['初回投与量', '150', '200', '400', '2400'],
        ['1 段階減量レベル', '120', '200', '200', '2000'],
        ['2 段階減量レベル', '100', '200', '0', '1600'],
      ],
      unitLabel: '(mg/m²)',
    },

    /* ========== Slide 12: 減量基準（FOLFIRI療法 ②） ========== */
    {
      id: 'slide-12',
      kind: 'adverse_event_table',
      title: '減量基準',
      titleSuffix: '（FOLFIRI 療法 ②）',
      sections: [
        {
          sectionTitle: '好中球減少又は血小板減少',
          colWidthsPct: [36, 64],
          rows: [
            {
              gradeOrCondition: 'Grade2',
              action:
                '・次コース開始時に投与基準を満たさない（投与を延期した）場合：次コースにおいて両薬剤を {blue:1 段階減量}',
            },
            {
              gradeOrCondition: 'Grade3',
              action:
                '・次コースにおいて両薬剤を {blue-u:1 段階減量}',
            },
            {
              gradeOrCondition: 'Grade4',
              action:
                '・次コースにおいて両薬剤を {blue-u:2 段階減量}',
              actionColRowSpan: 2,
            },
            {
              gradeOrCondition: '発熱性好中球減少症',
              action: '',
              actionColRowSpan: 0,
            },
          ],
        },
      ],
    },

    /* ========== Slide 13: 中止基準 ========== */
    {
      id: 'slide-13',
      kind: 'criteria_list',
      title: '中止基準',
      intro: '以下の場合には、担当医師の判断で治療を中止する。',
      items: [
        { number: '1.', text: '腫瘍の明らかな増大または新病変の出現を認めた場合。' },
        { number: '2.', text: 'Grade 3 以上の重度の infusion reaction が発現した場合。' },
        { number: '3.', text: 'Grade 4 の非血液毒性が発現した場合。' },
        {
          number: '4.',
          text: '2 段階減量レベルで投与した後に、再び減量基準に合致する毒性が認められた場合。',
        },
        { number: '5.', text: '患者または家族から中止の申し出があった場合。' },
        {
          number: '6.',
          text: 'その他、担当医師が本治療の継続を不可能と判断した場合。',
        },
      ],
    },
  ],
};
