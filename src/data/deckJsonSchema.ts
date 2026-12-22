/**
 * 将来の「適正使用ガイド・臨床試験論文アップロード → AI構造化抽出」と
 * そのまま接続するための共通JSONスキーマ定義（JSON Schema Draft-07）。
 */
export const REGIMEN_DECK_JSON_SCHEMA = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'RegimenDeck',
  description:
    '抗がん剤プロトコールスライド一式を表現する共通JSONスキーマ。適正使用ガイドや臨床試験論文のAI抽出出力をそのまま読み込んでスライドプレビュー・PowerPoint(.pptx)生成が可能。',
  type: 'object',
  required: ['schemaVersion', 'metadata', 'theme', 'slides'],
  properties: {
    schemaVersion: { const: '1.0' },
    metadata: {
      type: 'object',
      required: ['protocolNumber', 'regimenName'],
      properties: {
        protocolNumber: { type: 'string', description: '例: 34094' },
        regimenName: { type: 'string', description: '例: FOLFIRI + サイラムザ療法' },
        cancerType: { type: 'string' },
        sourceDocument: { type: 'string' },
        cycleDays: { type: 'integer' },
      },
    },
    theme: {
      type: 'object',
      description: 'デザイン設定（省略時は現在のデザイン設定を引き継ぎ可能）',
      properties: {
        aspectRatio: { enum: ['4:3', '16:9'] },
        fontFamily: { enum: ['meiryo', 'biz-udpgothic', 'yu-gothic', 'noto-sans-jp'] },
        protocolHeaderColor: { type: 'string' },
        tableHeaderBg: { type: 'string' },
        calloutBg: { type: 'string' },
      },
    },
    slides: {
      type: 'array',
      description:
        '各スライド定義。文字列内で {red:...}, {blue:...}, {green:...}, {u:...}, {blue-u:...} のインライン強調タグが使用可能。',
      items: {
        type: 'object',
        required: ['id', 'kind', 'title'],
        properties: {
          id: { type: 'string' },
          kind: {
            enum: [
              'regimen_overview',
              'infusion_schedule',
              'criteria_list',
              'badge_tables',
              'flowchart_guide',
              'adverse_event_table',
              'notes_and_table',
              'dose_matrix',
            ],
          },
          title: { type: 'string' },
          titleSuffix: { type: 'string' },
        },
      },
    },
  },
} as const;
