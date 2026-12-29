import React from 'react';
import type { DeckMetadata, DesignTheme, FontFamilyKey } from '../types/regimen';
import { FONT_FAMILY_OPTIONS, THEME_PRESETS } from '../data/themes';
import { isIE11 } from '../utils/compat';

interface DesignPanelProps {
  metadata: DeckMetadata;
  theme: DesignTheme;
  onChangeMetadata: (next: DeckMetadata) => void;
  onChangeTheme: (next: DesignTheme) => void;
}

const COLOR_FIELDS: { key: keyof DesignTheme; label: string }[] = [
  { key: 'protocolHeaderColor', label: 'プロトコール番号色' },
  { key: 'titleColor', label: 'タイトル文字色' },
  { key: 'tableHeaderBg', label: '表ヘッダー・帯の背景' },
  { key: 'calloutBg', label: 'ルートキープ等の強調帯' },
  { key: 'badgeBorderColor', label: '薬剤バッジ枠色' },
  { key: 'accentRed', label: '注意強調（赤）' },
  { key: 'accentBlue', label: '減量・中止強調（青）' },
  { key: 'accentGreen', label: '補足・疾患強調（緑）' },
  { key: 'borderColor', label: '枠線・罫線色' },
];

export const DesignPanel: React.FC<DesignPanelProps> = ({
  metadata,
  theme,
  onChangeMetadata,
  onChangeTheme,
}) => {
  const ie11Mode = isIE11();
  const updateTheme = <K extends keyof DesignTheme>(
    key: K,
    value: DesignTheme[K]
  ) => {
    onChangeTheme({ ...theme, [key]: value });
  };

  return (
    <div className="inspector-scroll">
      {/* Metadata */}
      <section className="panel-section">
        <h3 className="panel-heading">プロトコール基本情報</h3>
        <div className="field-row">
          <label className="field-label">プロトコール番号</label>
          <input
            type="text"
            className="text-input"
            value={metadata.protocolNumber}
            onChange={(e) =>
              onChangeMetadata({ ...metadata, protocolNumber: e.target.value })
            }
          />
        </div>
        <div className="field-row">
          <label className="field-label">レジメン名</label>
          <input
            type="text"
            className="text-input"
            value={metadata.regimenName}
            onChange={(e) =>
              onChangeMetadata({ ...metadata, regimenName: e.target.value })
            }
          />
        </div>
        <div className="field-row">
          <label className="field-label">対象がん種・治療ライン</label>
          <input
            type="text"
            className="text-input"
            value={metadata.cancerType ?? ''}
            onChange={(e) =>
              onChangeMetadata({ ...metadata, cancerType: e.target.value })
            }
          />
        </div>
        <div className="field-row">
          <label className="field-label">ヘッダー接頭辞</label>
          <input
            type="text"
            className="text-input"
            value={theme.headerPrefix}
            onChange={(e) => updateTheme('headerPrefix', e.target.value)}
          />
        </div>
      </section>

      {/* Theme Presets */}
      <section className="panel-section">
        <h3 className="panel-heading">デザインプリセット</h3>
        <div className="preset-list">
          {THEME_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`preset-card ${theme.id === preset.id ? 'active' : ''}`}
              onClick={() =>
                onChangeTheme({
                  ...preset,
                  aspectRatio: theme.aspectRatio,
                })
              }
            >
              <div className="preset-swatches">
                <span style={{ background: preset.protocolHeaderColor }} />
                <span style={{ background: preset.tableHeaderBg }} />
                <span style={{ background: preset.calloutBg }} />
                <span style={{ background: preset.badgeBorderColor }} />
              </div>
              <span className="preset-name">{preset.name}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Ratio & Typography */}
      <section className="panel-section">
        <h3 className="panel-heading">レイアウト・書体</h3>
        <div className="field-row">
          <label className="field-label">スライド比率</label>
          <div className="segmented-control">
            <button
              type="button"
              className={theme.aspectRatio === '4:3' ? 'active' : ''}
              onClick={() => updateTheme('aspectRatio', '4:3')}
            >
              4:3（標準・配布向け）
            </button>
            <button
              type="button"
              className={theme.aspectRatio === '16:9' ? 'active' : ''}
              onClick={() => updateTheme('aspectRatio', '16:9')}
            >
              16:9（ワイド）
            </button>
          </div>
        </div>

        <div className="field-row">
          <label className="field-label">フォント</label>
          <select
            className="select-input"
            value={theme.fontFamily}
            onChange={(e) =>
              updateTheme('fontFamily', e.target.value as FontFamilyKey)
            }
          >
            {FONT_FAMILY_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field-row">
          <label className="field-label">
            タイトルサイズ: <strong>{theme.titleSizePt} pt</strong>
          </label>
          <input
            type="range"
            min={20}
            max={32}
            value={theme.titleSizePt}
            onChange={(e) => updateTheme('titleSizePt', Number(e.target.value))}
          />
        </div>

        <div className="toggle-list">
          <label className="toggle-item">
            <input
              type="checkbox"
              checked={theme.showProtocolNumber}
              onChange={(e) =>
                updateTheme('showProtocolNumber', e.target.checked)
              }
            />
            <span>左上にプロトコール番号を表示</span>
          </label>
          <label className="toggle-item">
            <input
              type="checkbox"
              checked={theme.titleBrackets}
              onChange={(e) => updateTheme('titleBrackets', e.target.checked)}
            />
            <span>タイトルを【 】で囲む</span>
          </label>
          <label className="toggle-item">
            <input
              type="checkbox"
              checked={theme.showSlideNumbers}
              onChange={(e) => updateTheme('showSlideNumbers', e.target.checked)}
            />
            <span>右下にスライド番号を表示</span>
          </label>
        </div>
      </section>

      {/* Color Tokens */}
      <section className="panel-section">
        <h3 className="panel-heading">カラー設定</h3>
        <div className="color-grid">
          {COLOR_FIELDS.map(({ key, label }) => {
            const val = theme[key] as string;
            return (
              <label key={key} className="color-field">
                <span className="color-label">{label}</span>
                <div className="color-input-wrap">
                  {ie11Mode ? (
                    <>
                      <span
                        className="ie11-color-swatch"
                        style={{ backgroundColor: val }}
                      />
                      <input
                        type="text"
                        className="text-input ie11-color-input"
                        value={val}
                        maxLength={7}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const next = { ...theme, [key]: raw };
                          if (key === 'badgeBorderColor') {
                            next.badgeTextColor = raw;
                          }
                          onChangeTheme(next);
                        }}
                      />
                    </>
                  ) : (
                    <>
                      <input
                        type="color"
                        value={val}
                        onChange={(e) => {
                          const next = { ...theme, [key]: e.target.value };
                          if (key === 'badgeBorderColor') {
                            next.badgeTextColor = e.target.value;
                          }
                          onChangeTheme(next);
                        }}
                      />
                      <code>{val.toUpperCase()}</code>
                    </>
                  )}
                </div>
              </label>
            );
          })}
        </div>
      </section>
    </div>
  );
};
