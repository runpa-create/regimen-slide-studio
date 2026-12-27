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
  high: '高度催吐性（当院標準: 投与1〜1.5h前 アプレピタント125mg経口 ＋ パロノセトロン0.75mgバッグ50mL＋デキサート3A(9.9mg) ／ 2-3日目アプレピタント80mg・2-4日目デカドロン8mg。EC療法・ビロイ等の強催吐時はオランザピン5mg追加＋「糖尿病患者は禁忌」をalert注記）',
  moderate:
    '中等度催吐性（当院標準: L-OHP/CBDCA系はアプレピタント125mg＋グラニセトロン3mg50mL＋デキサート2A(6.6mg)／2-3日目アプレピタント80mg・2-4日目デカドロン4mg。PTX+CBDCAは30分前レスタミン50mg＋ファモチジン20mg＋デキサート3A＋グラニセトロン。CPT-11系はパロノセトロン0.75mg＋デキサート3A／2-4日目デカドロン8mg）',
  low: '軽度催吐性（当院標準: GEM単独日等は生食50mL＋デキサート2A(6.6mg)30分※ソル・メルコート不可。ドキシル単剤は5%ブドウ糖100mL＋デキサート2A）',
  minimal:
    '最小度催吐性（ルーチン制吐剤不要。Infusion reaction対策・抗ヒスタミン剤・アセトアミノフェン等は適正使用ガイドに従う）',
};

export function buildAiExtractionPrompt(opts: PromptBuilderOptions): string {
  return `あなたは日本の病院薬剤部・腫瘍内科のレジメン審査に精通した専門薬剤師です。
添付した「抗がん剤の適正使用ガイド」「添付文書」「臨床試験論文」の情報をもとに、
当院の院内プロトコール規定（既存103レジメン：消化器・泌尿器・婦人科＋最新標準療法から標準化）に完全準拠した、Regimen Slide Studio 用の JSON データを生成してください。

# 1. 事前指定情報
- プロトコール番号: ${opts.protocolNumber || 'XXXXX'}
- レジメン名: ${opts.regimenName || '（添付資料から抽出）'}
- 対象がん種・治療ライン: ${opts.cancerType || '（添付資料から抽出）'}
- 催吐性リスク・前投薬方針: ${EMETIC_LABELS[opts.emeticRisk]}
- ルートキープ・フラッシュ方針: ${opts.routeKeepPolicy || '生理食塩液 250mL でルートキープ、終了時はルートキープ輸液でフラッシュ'}${
    opts.extraNotes.trim() ? `\n- 追加指示: ${opts.extraNotes.trim()}` : ''
  }

# 2. 当院プロトコール標準規定（既存103レジメン v2.0 準拠・必ず遵守）
0. **【重要】フル構成出力の徹底（後半スライドの省略禁止）**:
   - 院内プロトコールは **1レジメンあたり標準 10〜14枚構成** である。概要と点滴スケジュールだけで終了せず、**以下の必須スライドをすべて順番に出力すること**（添付資料に明記がない検査値等があってもスライド自体は省略せず \`{red:【要確認: 〇〇】}\` として残すこと）：
     1. \`regimen_overview\`：**【〇〇療法】**（コース間で用量・日程が変わる場合はコース別に分割）
     2. \`info_notice\`（CBDCA含有時のみ）：**【カルボプラチン投与量計算式（Calvert式）】**
     3. \`infusion_schedule\`：**【〇〇療法点滴スケジュール】**（コース別・投与日別・エルプラット含有時は \`〔エルプラットアレルギー対策時〕\` を別スライドで必ず作成）
     4. \`criteria_list\`：**【適格基準】**（対象疾患・バイオマーカー・PS・年齢・臓器機能・文書同意）
     5. \`criteria_list\`：**【除外基準】**（10項目以上は \`"compact": true\` を設定）
     6. \`badge_tables\`：**【次コース投与開始基準】**（血液学的毒性・非血液学的毒性。複数日投与はコース内基準も記載）
     7. \`notes_and_table\` / \`adverse_event_table\`：**薬剤別の【投与速度漸増表】・【休薬・減量・中止基準】**（分子標的薬・ICIと併用化学療法は薬剤ごとにスライドを分ける。アバスチン含有時は尿蛋白・高血圧基準を独立スライド化）
     8. \`dose_matrix\`：**【減量段階（用量レベル）】**（初回・1段階・2段階減量表。減量不可の抗体薬等は「減量なし（減速・中断で対応）」と明記）
     9. \`criteria_list\`：**【中止基準】**（PD・重篤IR・Grade 4非血液毒性・最終減量後再毒性・患者申出・医師判断の6項目）
     10. \`info_notice\`：**【注意事項・副作用出現時の対処法】**（フィルター・血管外漏出・IR/過敏症・ICIマニュアル参照等）
1. **ハルシネーション禁止＆簡潔なレイアウト遵守**:
   - 投与量・投与時間・検査値・Grade別減量中止基準は必ず添付資料に基づき、未記載項目は推測せず \`{red:【要確認: 〇〇】}\` と明記すること。
   - 4:3スライドに収めるため、Slide 1 の薬剤名・用量・\`dayLabel\` は簡潔に記述し、\`footerNote\` は1〜2行以内に収めること。\`criteria_list\` が8項目以上の場合は必ず \`"compact": true\`、\`adverse_event_table\` が4行以上の場合は \`"dense": true\` を指定すること。
2. **ルートキープ・フラッシュ・フィルター規定（必須 vs 使用禁止）**:
   - 標準外来点滴: 上部 \`◆{u:生理食塩液} {u:250mL} {u:でルートキープ}すること。\`、下部 \`◆終了時は必ずルートキープ輸液でフラッシュをすること。\`
   - **ICI単剤・経口併用時**: ペムブロリズマブ単剤/レンビマ併用は \`生理食塩液 100mL\`。ニボルマブは \`生食100mL（投与中は止める）\` ＋ 赤字 \`※CVポート使用時は蛋白凝集防止のため100mLより多い液量で希釈しないこと\`。
   - **5%ブドウ糖限定・生食配合禁忌薬（ドキシル・エンハーツ等）**: 単剤時は \`5%ブドウ糖液 250mL\` ルートキープ、他剤併用で生食ルートキープ時は直前に \`5%ブドウ糖液 100mL（フラッシュ用）\` を挿入（エンハーツは遮光袋＋0.2μmフィルター必須）。
   - **インラインフィルター必須薬（0.2〜0.22μm・赤字）**: ベクティビックス / サイラムザ / ザルトラップ / ビロイ / エンハーツ / ポライビー / リツキシマブ / 全ICI（ニボルマブ・イピリムマブ・ペムブロリズマブ・デュルバルマブ・アベルマブ・アテゾリズマブ） / パクリタキセル / カバジタキセル / テムシロリムス。
   - **インラインフィルター使用禁止薬（黄背景 \`tone: "alert"\` 警告必須）**: ドキシル（リポソーム製剤）は \`フィルター付き輸液セットは使用しないこと。\` ＋ \`1mg/分以下厳守\` ＋ \`急速フラッシュ禁止\` を明記。
3. **コース別・投与日別・アレルギー対策別のスライド分割（重要・誤投与防止）**:
   - ${
     opts.splitByCourse
       ? 'ルンスミオ・フェスゴ（IN→MA）・ビロイ（800→400/600）・DRd（週1→隔週→4週毎）・導入期→ICI維持期（CheckMate 9LA / IMpower133 / TOPAZ-1）のように **コース間で投与量・投与日・点滴時間・併用構成が変わる場合は、必ずコース別に `regimen_overview` と `infusion_schedule` をスライド分割し、`courseBadge`（`"〔1コース目〕"`, `"〔2コース目以降〕"`, `"〔1〜4コース目（導入期）〕"`, `"〔5コース目以降（維持期）〕"` 等）を付与すること**。'
       : 'コースでスケジュールが大きく変わる場合はスライド分割を検討すること。'
   }
   - 1コース内で投与日により内容が異なる場合（例: day 1 と day 8 / day 2, 3 等）も \`infusion_schedule\` を別スライドにし、\`"courseBadge": "〔day 1〕"\` / \`"〔day 8〕"\` を付与すること。
   - **エルプラット含有時**は通常スライドに加え、\`"courseBadge": "〔エルプラットアレルギー対策時〕"\` の別スライド（30分前レスタミン50mg内服・生食50mLファモチジン1A(20mg)を \`tone: "alert"\`、エルプラットを5%ブドウ糖500mL・240〜360分）を作成すること。
4. **特殊経路・薬剤別の必須スライド＆安全記載**:
   - **皮下注射（SC）製剤（フェスゴ・ダラキューロ等）**: \`tone: "cyan"\` ボックスで \`【皮下注射・静注厳禁】\`・投与部位（大腿部/腹部）・投与時間・部位ローテーション・投与後経過観察時間（フェスゴ初回30分/以降15分）を明記（皮下注単独時は点滴ルートキープ帯を省略）。
   - **段階的速度漸増製剤（ビロイ・リツキシマブ等）**: \`kind: "notes_and_table"\` で独立した **投与速度漸増表スライド** を作成すること。
   - **パクリタキセル含有時**: 3剤前投薬（30分前レスタミン50mg＋ファモチジン20mg＋デキサート[TC:3A/単剤:5A/Weekly:2A段階減量]）、開始10分ベッドサイド観察・1時間頻回バイタル確認、および \`パクリタキセル投与時の注意事項\` スライドを追加。
   - **アバスチン（ベバシズマブ）含有時**: 初回90→2回目60→3回目以降30分短縮注記、および **尿蛋白基準・高血圧基準** スライドを追加。
   - **カルボプラチン含有時**: \`kind: "info_notice"\` で当院規定の **Calvert式（Jelliffe式・eGFR上限125mL/min・最大投与量 AUC×150）** スライドを Slide 1 の直後に必ず追加すること。
   - **シスプラチン含有時**: \`infusion_schedule\` は \`layoutMode: "main_side"\`（メイン: ソルデム3A 1,000mL／側管: 生食500mL→制吐剤→生食500mL+CDDP→ソルデム3A 500mL→20%マンニットール300mL→フロセミド20mg静注→ソルデム3A 500mL）で構成し、下部 \`footerNote\` に前後1日ハイドレーション注記を入れること（低用量25mg/m²等はショートハイドレーション可）。
   - **経口抗がん剤併用時（S-1/ゼローダ/ロンサーフ/レンビマ/リムパーザ/レブラミド/PSL等）**: Slide 1 の \`scheduleRows\` に \`oralBars\`（\`tone: "oral"\` 薄黄バー）を使い、BSA規定薬は Slide 2 に \`sideTable\` と \`oralInstruction\` を記載すること。
   - **免疫チェックポイント阻害薬（ICI）含有時**: 末尾に \`kind: "info_notice"\` で【副作用出現時の対処法】（院内HPの『免疫チェックポイント阻害剤関連』対処法マニュアル・適正使用ガイド参照）を追加すること。
   - **薬剤固有の必須安全事項**: 起壊死性/炎症性（エピルビシン/ドキソルビシン/ACTD/ハイカムチン等→院内HP【血管外漏出】マニュアル参照・心毒性総量上限）、エンハーツ（ILD/LVEF管理）、ペメトレキセド（葉酸連日内服＋VB12筋注9週毎）、イリノテカン/mFOLFIRINOX（UGT1A1遺伝子多型）、エトポシド（0.4mg/mL析出上限・DEHP非含有）、抗CD20抗体（HBV再活性化スクリーニング）、ダラキューロ/レブラミド（RevMate・血栓/帯状疱疹予防・輸血前不規則抗体検査偽陽性）。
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
