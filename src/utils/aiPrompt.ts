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
  high: '高度催吐性（例: 5-HT3受容体拮抗薬 + NK1受容体拮抗薬 + デキサメタゾン ± オランザピン。施設標準が未指定なら要確認と明記）',
  moderate: '中等度催吐性（例: 5-HT3受容体拮抗薬 + デキサメタゾン。施設標準が未指定なら要確認と明記）',
  low: '軽度催吐性（例: デキサメタゾン等の単剤前投薬。添付文書・ガイドに従う）',
  minimal: '最小度催吐性（ルーチン制吐剤不要。Infusion reaction対策は薬剤の適正使用ガイドに従う）',
};

export function buildAiExtractionPrompt(opts: PromptBuilderOptions): string {
  return `あなたは日本の病院薬剤部・腫瘍内科のレジメン審査に精通した専門薬剤師です。
添付した「抗がん剤の適正使用ガイド」「添付文書」「臨床試験論文」の情報をもとに、
院内抗がん剤プロトコールスライド作成ツール（Regimen Slide Studio）用の JSON データを生成してください。

# 1. 事前指定情報
- プロトコール番号: ${opts.protocolNumber || 'XXXXX'}
- レジメン名: ${opts.regimenName || '（添付資料から抽出）'}
- 対象がん種・治療ライン: ${opts.cancerType || '（添付資料から抽出）'}
- 催吐性リスク・前投薬方針: ${EMETIC_LABELS[opts.emeticRisk]}
- ルートキープ・フラッシュ方針: ${opts.routeKeepPolicy || '生理食塩液 250mL でルートキープ、終了時はルートキープ輸液でフラッシュ'}${
    opts.extraNotes.trim() ? `\n- 追加指示: ${opts.extraNotes.trim()}` : ''
  }

# 2. 医療安全・抽出ルール（厳守）
1. **ハルシネーション禁止**: 投与量・投与時間・検査値基準・Grade別減量中止基準・フィルター要否・溶解液は、必ず添付資料の記載に基づくこと。
2. **欠損・施設依存項目の明示**: 資料に記載がない項目（溶解液量、前投薬の具体薬剤名、年齢上限、休薬後の再開条件など）は推測で埋めず、\`{red:【要確認: 〇〇】}\` と明記すること。
3. **日本の承認用法・用量を優先**: 臨床試験論文と日本の適正使用ガイド／添付文書で用量や基準が異なる場合は日本の承認情報を優先し、差異をJSON前の「要確認メモ」に記載すること。
4. **インライン強調タグの使い方**:
   - 重要な注意喚起・フィルター・次スライド参照・要確認: \`{red:テキスト}\`
   - 減量用量・中断・中止・段階減量: \`{blue:テキスト}\` または \`{blue-u:テキスト}\`
   - 対象疾患・投与時間短縮などの補足注記: \`{green:テキスト}\`
   - 下線強調: \`{u:テキスト}\`
5. **コース別スライド分割（重要・誤投与防止）**:
   - ${
     opts.splitByCourse
       ? 'ルンスミオ（モスネツズマブ）や二重特異性抗体・漸増投与レジメン等のように、**1コース目と2コース目（または3コース目以降）で投与量・投与日・投与時間・前投薬・点滴スケジュールが変わる場合は、絶対に1枚にまとめず必ずコース別にスライドを分割すること**。'
       : 'コースごとにスケジュールが大きく異なる場合は、見やすさ・誤投与防止のためコース別にスライドを分割すること。'
   }
   - 分割した各スライドには必ず \`"courseBadge"\`（例：\`"1コース目"\`, \`"2コース目"\`, \`"2コース目以降"\`, \`"3コース目以降"\`）を設定すること。
   - \`regimen_overview\` だけでなく、点滴時間や前投薬が変わる場合は **\`infusion_schedule\`（点滴スケジュール）もコース別にスライドを分けること**（例：1コース目点滴スケジュール［4時間・前投薬あり］、2コース目以降点滴スケジュール［2時間］）。
   - 1コース内に複数投与日がある場合（例：day 1, 8, 15 のステップアップ投与）は、\`groups\` を投与日ごとに分け、\`scheduleDays\` を \`["1", "8", "15", "・・・", "21"]\` のように記載し、\`marks\` に各日の投与マーク（例：\`["↓\\n(1mg)", "↓\\n(2mg)", "↓\\n(60mg)", "", ""]\`）を入れること（末尾の空列が自動で \`休薬\` 結合されます）。
6. **スライド分割（有害事象）**: 有害事象の減量・中止基準が多い場合は1枚に詰め込まず \`①\` \`②\` \`③\` のように複数スライドへ分割すること。

# 3. 作成する標準スライド構成（レジメンに合わせて調整）
1. \`regimen_overview\`: レジメン概要・1コース投与スケジュール表（※コースで変わる場合は「1コース目」「2コース目」「3コース目以降」等へ分割し \`courseBadge\` を付与）
2. \`infusion_schedule\`: 点滴スケジュール（Rp毎に枠を分け、並列投与があれば \`parallel\` を使用。※投与時間・前投薬がコースで変わる場合はコース別に分割し \`courseBadge\` を付与）
3. \`criteria_list\`: 適格基準（検査値基準は \`subCriteria\` に構造化）
4. \`criteria_list\`: 除外基準（10項目以上の場合は \`"compact": true\`）
5. \`badge_tables\`: 次コース投与開始基準（薬剤別の青枠バッジ＋基準表）
6. \`flowchart_guide\`: 特徴的な有害事象の対処アルゴリズムがある場合のみ作成（なければ省略可）
7. \`adverse_event_table\`: 薬剤別・有害事象別の減量・中止基準（長文時は \`"dense": true\`）
8. \`notes_and_table\`: Infusion reaction 等の前投薬基準がある場合のみ作成
9. \`dose_matrix\`: 減量段階マトリクス表（初回 / 1段階減量 / 2段階減量）
10. \`criteria_list\`: 治療中止基準

# 4. 出力形式
最初に **「【抽出根拠・要確認メモ】」**（参照ページ・Table番号、論文とガイドの差異、施設確認が必要な項目）を箇条書きで出力し、
その直後に **有効な JSON のみを含む単一の \`\`\`json コードブロック** を出力してください（コメント・末尾カンマ禁止、\`"theme"\` キーは省略すること）。

# 5. JSON スキーマ仕様（厳守）
\`\`\`json
{
  "schemaVersion": "1.0",
  "metadata": {
    "protocolNumber": "${opts.protocolNumber || 'XXXXX'}",
    "regimenName": "${opts.regimenName || 'レジメン名'}",
    "cancerType": "${opts.cancerType || '対象がん種・治療ライン'}",
    "sourceDocument": "参照した適正使用ガイド名・論文名",
    "cycleDays": 14
  },
  "slides": [
    {
      "id": "slide-01",
      "kind": "regimen_overview",
      "title": "レジメン名",
      "courseBadge": "1コース目",
      "groups": [
        {
          "dayLabel": "day 1",
          "showBrace": false,
          "drugs": [
            { "name": "薬剤A", "dose": "1mg", "duration": "4 時間以上", "route": "点滴静注" }
          ]
        },
        {
          "dayLabel": "day 8",
          "showBrace": false,
          "drugs": [
            { "name": "薬剤A", "dose": "2mg", "duration": "4 時間以上", "route": "点滴静注" }
          ]
        },
        {
          "dayLabel": "day 15",
          "showBrace": false,
          "drugs": [
            { "name": "薬剤A", "dose": "60mg", "duration": "4 時間以上", "route": "点滴静注" }
          ]
        }
      ],
      "scheduleDays": ["1", "8", "15", "・・・", "21"],
      "scheduleRows": [
        { "label": "薬剤A", "marks": ["↓\\n(1mg)", "↓\\n(2mg)", "↓\\n(60mg)", "", ""] }
      ],
      "restLabel": "休薬",
      "footerNote": "3 週間（21 日間）を 1 コースとする。（2コース目以降は次スライド参照）"
    },
    {
      "id": "slide-02",
      "kind": "infusion_schedule",
      "title": "〇〇療法点滴スケジュール",
      "courseBadge": "1コース目",
      "topCallout": "◆{u:生理食塩液} {u:250mL} {u:でルートキープ}すること。",
      "steps": [
        {
          "type": "single",
          "box": {
            "lines": [
              "生理食塩液 100mL",
              "薬剤A 〇〇mg/m²　（60 分）",
              "{red:◆フィルター付き輸液セット}を使用"
            ]
          }
        },
        {
          "type": "parallel",
          "connectorLabel": "並列",
          "rightHeaderNote": "薬剤Bと薬剤Cは並列",
          "leftBoxes": [
            { "lines": ["5% ブドウ糖液 250mL", "薬剤B 〇〇mg/m²　（90 分）"] }
          ],
          "rightBoxes": [
            { "lines": ["5% ブドウ糖液 250mL", "薬剤C 〇〇mg/m²　（120 分）"] }
          ]
        }
      ],
      "sideNotes": [
        { "text": "※ 2-4 日目の支持療法等", "tone": "default" },
        { "text": "2 回目以降の投与時間短縮条件等", "tone": "green" }
      ],
      "bottomRightCallout": "◆終了時は必ずルートキープ輸液でフラッシュをすること。"
    },
    {
      "id": "slide-03",
      "kind": "criteria_list",
      "title": "適格基準",
      "compact": false,
      "items": [
        { "number": "1.", "text": "{green:対象疾患}と診断されている症例" },
        {
          "number": "2.",
          "text": "主要臓器機能が以下の基準を満たす症例",
          "subCriteria": [
            { "label": "好中球数", "value": "1,500/μL 以上" },
            { "label": "血小板数", "value": "100,000/μL 以上" }
          ]
        }
      ]
    },
    {
      "id": "slide-04",
      "kind": "badge_tables",
      "title": "次コース投与開始基準",
      "sections": [
        {
          "badgeLabel": "薬剤A",
          "columns": ["項目", "投与開始基準"],
          "colWidthsPct": [40, 60],
          "rows": [
            ["好中球数", "≧1,500/μL"],
            ["非血液毒性", "Grade1 以下"]
          ]
        }
      ]
    },
    {
      "id": "slide-05",
      "kind": "adverse_event_table",
      "title": "薬剤Aの減量・中止基準 ①",
      "titleSuffix": "",
      "dense": true,
      "sections": [
        {
          "sectionTitle": "有害事象カテゴリ名",
          "hasSubConditionCol": false,
          "colWidthsPct": [26, 74],
          "rows": [
            {
              "gradeOrCondition": "Grade 3",
              "action": "・Grade 1 以下に回復するまで{blue:休薬}し、{blue:1 段階減量}して再開する。"
            },
            {
              "gradeOrCondition": "Grade 4",
              "action": "・投与を{blue-u:中止}する。"
            }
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
      "rows": [
        ["初回投与量", "150", "200"],
        ["1 段階減量レベル", "120", "160"],
        ["2 段階減量レベル", "100", "120"]
      ],
      "unitLabel": "(mg/m²)"
    }
  ]
}
\`\`\`
※ adverse_event_table で3列構成（hasSubConditionCol: true）にして1列目を縦結合する場合は、先頭行に "firstColRowSpan": 結合行数、後続行に "firstColRowSpan": 0 を指定すること（最終列の縦結合は "actionColRowSpan"）。
※ infusion_schedule の steps は単独投与のみのレジメンであれば type: "single" のみで構成してよい。`;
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
