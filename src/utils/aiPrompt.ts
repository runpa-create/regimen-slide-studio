export type EmeticRisk = 'high' | 'moderate' | 'low' | 'minimal';

export interface PromptBuilderOptions {
  protocolNumber: string;
  regimenName: string;
  cancerType: string;
  emeticRisk: EmeticRisk;
  routeKeepPolicy: string;
  splitByCourse: boolean;
  extraNotes: string;
}

const EMETIC_LABELS: Record<EmeticRisk, string> = {
  high: '高度催吐性（当院標準: 投与1〜1.5h前 アプレピタント125mg経口 ＋ パロノセトロン0.75mgバッグ50mL＋デキサート3A(9.9mg) ／ 2-3日目アプレピタント80mg・2-4日目デカドロン8mg）',
  moderate:
    '中等度催吐性（当院標準: L-OHP系はアプレピタント125mg＋グラニセトロン3mg50mL＋デキサート2A(6.6mg)／2-3日目アプレピタント80mg・2-4日目デカドロン4mg。CPT-11系はアロキシ0.75mg50mL＋デキサート3A(9.9mg)／2-4日目デカドロン8mg）',
  low: '軽度催吐性（当院標準: GEM単独日等は生食50mL＋デキサート2A(6.6mg)30分、他剤は添付文書・ガイドに従う）',
  minimal:
    '最小度催吐性（ルーチン制吐剤不要。Infusion reaction対策・抗ヒスタミン剤等は適正使用ガイドに従う）',
};

export function buildAiExtractionPrompt(opts: PromptBuilderOptions): string {
  return `あなたは日本の病院薬剤部・腫瘍内科のレジメン審査に精通した専門薬剤師です。
添付した「抗がん剤の適正使用ガイド」「添付文書」「臨床試験論文」の情報をもとに、
当院の院内プロトコール規定（既存65レジメンから標準化）に完全準拠した、Regimen Slide Studio 用の JSON データを生成してください。

# 1. 事前指定情報
- プロトコール番号: ${opts.protocolNumber || 'XXXXX'}
- レジメン名: ${opts.regimenName || '（添付資料から抽出）'}
- 対象がん種・治療ライン: ${opts.cancerType || '（添付資料から抽出）'}
- 催吐性リスク・前投薬方針: ${EMETIC_LABELS[opts.emeticRisk]}
- ルートキープ・フラッシュ方針: ${opts.routeKeepPolicy || '生理食塩液 250mL でルートキープ、終了時はルートキープ輸液でフラッシュ'}${
    opts.extraNotes.trim() ? `\n- 追加指示: ${opts.extraNotes.trim()}` : ''
  }

# 2. 当院プロトコール標準規定（既存65レジメン準拠・必ず遵守）
1. **ハルシネーション禁止**: 投与量・投与時間・検査値・Grade別減量中止基準は必ず添付資料に基づき、資料未記載の項目は推測せず \`{red:【要確認: 〇〇】}\` と明記すること。
2. **ルートキープ・フラッシュ・CVポート**:
   - 標準外来点滴: 上部 \`◆{u:生理食塩液} {u:250mL} {u:でルートキープ}すること。\`、下部 \`◆終了時は必ずルートキープ輸液でフラッシュをすること。\`
   - **ニボルマブ（オプジーボ）含有時**: \`生理食塩液 100mL でルートキープ（ニボルマブ投与中は止める）。\` ＋ 赤字注記 \`※CVポートを使用する場合、薄めて投与すると蛋白凝集が起こり微粒子が生じる恐れがあるため100mLより多い液量で希釈しないこと\`
   - **インラインフィルター必須薬**: ベクティビックス / サイラムザ / ザルトラップ / ニボルマブ / イピリムマブ / ペムブロリズマブ / デュルバルマブ / アベルマブ / パクリタキセル / カバジタキセル / テムシロリムス（点滴枠内に \`{red:◆フィルター付き輸液セット}を使用\` を必ず記載）
3. **コース別・投与日別・アレルギー対策別のスライド分割（重要・誤投与防止）**:
   - ${
     opts.splitByCourse
       ? 'ルンスミオ（モスネツズマブ）等のステップアップ漸増投与のように **1コース目と2コース目以降（または3コース目以降）で投与量・投与日・点滴時間・前投薬が変わる場合は、必ずコース別に `regimen_overview` と `infusion_schedule` の両方をスライド分割し、`courseBadge`（`"1コース目"`, `"2コース目"`, `"2コース目以降"`, `"3コース目以降"` 等）を付与すること**。'
       : 'コースでスケジュールが大きく変わる場合はスライド分割を検討すること。'
   }
   - 1コース内で投与日により内容が異なる場合（例: day 1 と day 8 等）も \`infusion_schedule\` を別スライドにし、\`"courseBadge": "〔day 1〕"\` / \`"〔day 8〕"\` を付与すること。
   - **エルプラット含有時**は通常スライドに加え、\`"courseBadge": "〔エルプラットアレルギー対策時〕"\` の別スライド（30分前レスタミン50mg内服・生食50mLファモチジン1Aを \`tone: "alert"\`、エルプラットを5%ブドウ糖500mL・240〜360分）を作成すること。
4. **特殊必須スライド**:
   - **カルボプラチン含有時**: \`kind: "info_notice"\` で当院規定の **Calvert式（Jelliffe式・eGFR上限125mL/min・最大投与量 AUC×150）** スライドを Slide 1 の直後に必ず追加すること。
   - **シスプラチン含有時**: \`infusion_schedule\` は \`layoutMode: "main_side"\`（メイン: ソルデム3A 1,000mL／側管: 生食500mL→制吐剤→生食500mL+CDDP→ソルデム3A 500mL→20%マンニットール300mL→フロセミド20mg静注→ソルデム3A 500mL）で構成し、下部 \`footerNote\` に前後1日ハイドレーション注記を入れること。
   - **経口抗がん剤併用時（S-1/ゼローダ/ロンサーフ/ビラフトビ等）**: Slide 1 の \`scheduleRows\` に \`oralBars\`（\`tone: "oral"\` 薄黄バーで \`"14日間連日服用"\` 等）を使い、Slide 2 に \`sideTable\`（体表面積別基準投与量表）と \`oralInstruction\`（夕食後内服分から開始等）を記載すること。
   - **免疫チェックポイント阻害薬（ICI）含有時**: 末尾に \`kind: "info_notice"\` で【副作用出現時の対処法】（院内HPの『免疫チェックポイント阻害剤関連』対処法マニュアル・適正使用ガイド参照）を追加すること。
5. **インライン強調タグ**:
   - 注意喚起・フィルター・次スライド参照・要確認: \`{red:テキスト}\`
   - 減量用量・中断・中止・段階減量: \`{blue:テキスト}\` または \`{blue-u:テキスト}\`
   - 並列注記・投与時間短縮条件・対象疾患: \`{green:テキスト}\`
   - 下線: \`{u:テキスト}\`

# 3. 出力形式
最初に **「【抽出根拠・要確認メモ】」**（参照ページ・Table番号、論文とガイドの差異、施設確認項目）を箇条書きで出力し、
その直後に **有効な JSON のみを含む単一の \`\`\`json コードブロック** を出力してください（コメント・末尾カンマ禁止、\`"theme"\` キーは省略すること）。

# 4. JSON スキーマ仕様（全9テンプレート対応）
\`\`\`json
{
  "schemaVersion": "1.0",
  "metadata": {
    "protocolNumber": "${opts.protocolNumber || 'XXXXX'}",
    "regimenName": "${opts.regimenName || 'レジメン名'}",
    "cancerType": "${opts.cancerType || '対象がん種・治療ライン'}",
    "sourceDocument": "参照した適正使用ガイド名・論文名",
    "cycleDays": 21
  },
  "slides": [
    {
      "id": "slide-01",
      "kind": "regimen_overview",
      "title": "レジメン名",
      "courseBadge": "1コース目",
      "groups": [
        { "dayLabel": "day 1", "showBrace": false, "drugs": [{ "name": "薬剤A", "dose": "1mg", "duration": "4 時間以上", "route": "点滴静注" }] },
        { "dayLabel": "day 8", "showBrace": false, "drugs": [{ "name": "薬剤A", "dose": "2mg", "duration": "4 時間以上", "route": "点滴静注" }] }
      ],
      "subNote": "任意の青字補足（例: カルボプラチン投与量算出にはCalvert式を用いる）",
      "scheduleDays": ["1", "8", "15", "・・・", "21"],
      "scheduleRows": [
        { "label": "薬剤A", "marks": ["↓\\n(1mg)", "↓\\n(2mg)", "↓\\n(60mg)", "", ""] },
        { "label": "経口薬B（併用時）", "marks": ["", "", "", "", ""], "oralBars": [{ "startCol": 0, "span": 2, "label": "14日間連日服用", "tone": "oral" }, { "startCol": 2, "span": 3, "label": "7日間休薬", "tone": "rest" }] }
      ],
      "restLabel": "休薬",
      "footerNote": "3 週間（21 日間）を 1 コースとする。"
    },
    {
      "id": "slide-02",
      "kind": "infusion_schedule",
      "title": "〇〇療法点滴スケジュール",
      "courseBadge": "〔day 1〕",
      "layoutMode": "standard",
      "topCallout": "◆{u:生理食塩液} {u:250mL} {u:でルートキープ}すること。",
      "oralPremed": "アプレピタントカプセル 125mg（1c）（経口）\\n〔抗がん剤投与 1〜1.5 時間前に服用〕",
      "steps": [
        { "type": "single", "box": { "tone": "default", "lines": ["生理食塩液 100mL", "薬剤A 〇〇mg/m²　（60 分）", "{red:◆フィルター付き輸液セット}を使用"] } },
        {
          "type": "parallel",
          "connectorLabel": "並列",
          "rightHeaderNote": "薬剤Bと薬剤Cは並列",
          "leftBoxes": [{ "lines": ["5% ブドウ糖液 250mL", "薬剤B 〇〇mg/m²　（90 分）"] }],
          "rightBoxes": [{ "lines": ["5% ブドウ糖液 250mL", "薬剤C 〇〇mg/m²　（120 分）"] }]
        }
      ],
      "sideNotes": [
        { "text": "2-3 日目はアプレピタント 80mg、2-4 日目までデカドロン錠 4mg を投与すること。", "tone": "cyan" }
      ],
      "sideTable": { "title": "経口薬の基準投与量（必要時）", "columns": ["体表面積", "投与量"], "rows": [["1.25m²未満", "40mg×2/日"]] },
      "oralInstruction": "投与開始日の夕食後内服分から 14 日間連続内服（経口併用時のみ）",
      "bottomRightCallout": "◆終了時は必ずルートキープ輸液でフラッシュをすること。",
      "footerNote": "任意のフッター注記（CDDPハイドレーション時など）"
    },
    {
      "id": "slide-03",
      "kind": "criteria_list",
      "title": "適格基準",
      "compact": false,
      "items": [
        { "number": "1.", "text": "{green:対象疾患}と診断されている症例" },
        { "number": "2.", "text": "主要臓器機能が以下の基準を満たす症例", "subCriteria": [{ "label": "好中球数", "value": "1,500/μL 以上" }, { "label": "血小板数", "value": "100,000/μL 以上" }] }
      ]
    },
    {
      "id": "slide-04",
      "kind": "badge_tables",
      "title": "次コース投与開始基準",
      "sections": [{ "badgeLabel": "薬剤A", "columns": ["項目", "投与開始基準"], "colWidthsPct": [40, 60], "rows": [["好中球数", "≧1,500/μL"], ["非血液毒性", "Grade1 以下"]] }]
    },
    {
      "id": "slide-05",
      "kind": "adverse_event_table",
      "title": "薬剤Aの減量・中止基準 ①",
      "dense": true,
      "sections": [
        {
          "sectionTitle": "有害事象カテゴリ名",
          "hasSubConditionCol": false,
          "colWidthsPct": [26, 74],
          "rows": [
            { "gradeOrCondition": "Grade 3", "action": "・Grade 1 以下に回復するまで{blue:休薬}し、{blue:1 段階減量}して再開する。" },
            { "gradeOrCondition": "Grade 4", "action": "・投与を{blue-u:中止}する。" }
          ]
        }
      ]
    },
    {
      "id": "slide-06",
      "kind": "notes_and_table",
      "title": "前投薬基準",
      "notes": ["・Infusion reaction 発現時の次回以降の前投薬基準。"],
      "columns": ["Grade", "発現回数", "次回投与以降の前投薬"],
      "colWidthsPct": [18, 34, 48],
      "rows": [
        { "cells": ["1 又は 2", "1 回", "抗ヒスタミン剤"], "rowSpans": [2, 1, 1] },
        { "cells": ["", "2 回目以降", "抗ヒスタミン剤＋ステロイド"], "rowSpans": [0, 1, 1] }
      ]
    },
    {
      "id": "slide-07",
      "kind": "dose_matrix",
      "title": "減量基準",
      "titleSuffix": "（用量レベル）",
      "columns": ["減量段階", "薬剤A", "薬剤B"],
      "rows": [["初回投与量", "150", "200"], ["1 段階減量レベル", "120", "160"]],
      "unitLabel": "(mg/m²)"
    },
    {
      "id": "slide-08",
      "kind": "info_notice",
      "title": "副作用出現時の対処法",
      "blocks": [{ "heading": "参照先", "body": "院内HPの『免疫チェックポイント阻害剤関連』対処法マニュアル及び適正使用ガイドを参照し適切に対処すること。", "style": "callout" }]
    }
  ]
}
\`\`\`
※ CDDP等の入院メイン/側管構成を使う場合は infusion_schedule に "layoutMode": "main_side", "mainInfusion": {"label":"メイン","timeLabel":"10:00〜翌10:00","lines":["ソルデム 3A 1,000mL"]}, "sideTimeLabel": "10:00〜" を設定すること。
※ adverse_event_table で3列縦結合する場合は先頭行に "firstColRowSpan": N、結合対象の後続行に "firstColRowSpan": 0 を指定（最終列は "actionColRowSpan"）。`;
}

/**
 * Extracts a JSON object from either raw JSON or a full AI chat reply
 * containing explanatory notes plus a ```json ... ``` fenced block.
 */
export function extractJsonFromAiResponse(rawText: string): {
  jsonText: string;
  notesText: string;
} {
  const trimmed = rawText.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch) {
    const jsonText = fenceMatch[1].trim();
    const notesText = trimmed.slice(0, fenceMatch.index).trim();
    return { jsonText, notesText };
  }

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return {
      jsonText: trimmed.slice(firstBrace, lastBrace + 1),
      notesText: trimmed.slice(0, firstBrace).trim(),
    };
  }
  return { jsonText: trimmed, notesText: '' };
}
