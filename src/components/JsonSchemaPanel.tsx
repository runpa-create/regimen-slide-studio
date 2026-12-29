import React, { useEffect, useState } from 'react';
import type { RegimenDeck, RegimenSlide } from '../types/regimen';
import {
  buildAiExtractionPrompt,
  extractJsonFromAiResponse,
  type EmeticRisk,
} from '../utils/aiPrompt';
import { IconCheck, IconCopy } from './Icons';
import { copyTextToClipboard } from '../utils/compat';

interface JsonSchemaPanelProps {
  deck: RegimenDeck;
  activeSlide: RegimenSlide;
  onApplySlide: (slide: RegimenSlide) => void;
  onApplyDeck: (deck: RegimenDeck) => void;
}

type ViewMode = 'ai' | 'slide' | 'deck';

export const JsonSchemaPanel: React.FC<JsonSchemaPanelProps> = ({
  deck,
  activeSlide,
  onApplySlide,
  onApplyDeck,
}) => {
  const [mode, setMode] = useState<ViewMode>('ai');
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // AI Prompt Builder & Smart Import state
  const [protocolNumber, setProtocolNumber] = useState(
    deck.metadata.protocolNumber
  );
  const [regimenName, setRegimenName] = useState('');
  const [cancerType, setCancerType] = useState('');
  const [emeticRisk, setEmeticRisk] = useState<EmeticRisk>('moderate');
  const [routeKeepPolicy, setRouteKeepPolicy] = useState(
    '生理食塩液 250mL でルートキープ、終了時はルートキープ輸液でフラッシュ'
  );
  const [splitByCourse, setSplitByCourse] = useState(true);
  const [extraNotes, setExtraNotes] = useState('');
  const [aiPasteText, setAiPasteText] = useState('');
  const [aiNotesPreview, setAiNotesPreview] = useState('');
  const [aiCopied, setAiCopied] = useState(false);
  const [manualPromptFallback, setManualPromptFallback] = useState('');

  useEffect(() => {
    setError(null);
    if (mode === 'slide') {
      setDraft(JSON.stringify(activeSlide, null, 2));
    } else if (mode === 'deck') {
      setDraft(JSON.stringify(deck, null, 2));
    }
  }, [mode, activeSlide, deck]);

  const handleCopyPrompt = async () => {
    try {
      const promptText = buildAiExtractionPrompt({
        protocolNumber,
        regimenName,
        cancerType,
        emeticRisk,
        routeKeepPolicy,
        splitByCourse,
        extraNotes,
      });
      const ok = await copyTextToClipboard(promptText);
      if (ok) {
        setManualPromptFallback('');
        setAiCopied(true);
        setTimeout(() => setAiCopied(false), 2200);
      } else {
        setManualPromptFallback(promptText);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `プロンプト生成エラー: ${err.message}`
          : 'プロンプトのコピーに失敗しました。'
      );
    }
  };

  const handleApplyAiPaste = () => {
    try {
      const { jsonText, notesText } = extractJsonFromAiResponse(aiPasteText);
      const parsed = JSON.parse(jsonText);
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        !Array.isArray(parsed.slides) ||
        parsed.slides.length === 0 ||
        !parsed.metadata
      ) {
        throw new Error(
          'JSON内に metadata と 1枚以上の slides が見つかりませんでした。'
        );
      }
      setAiNotesPreview(notesText);
      onApplyDeck({
        ...deck,
        ...parsed,
        theme: { ...deck.theme, ...(parsed.theme ?? {}) },
      });
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? `AI出力の読込エラー: ${err.message}`
          : 'JSONの解析に失敗しました。'
      );
    }
  };

  const handleApplyJson = () => {
    try {
      const { jsonText } = extractJsonFromAiResponse(draft);
      const parsed = JSON.parse(jsonText);
      if (mode === 'slide') {
        if (!parsed || typeof parsed !== 'object' || !parsed.kind) {
          throw new Error('有効なスライドJSON（kind必須）ではありません。');
        }
        onApplySlide(parsed as RegimenSlide);
      } else if (mode === 'deck') {
        if (
          !parsed ||
          typeof parsed !== 'object' ||
          !Array.isArray(parsed.slides) ||
          !parsed.metadata
        ) {
          throw new Error(
            '有効なRegimenDeck JSON（metadata, slides必須）ではありません。'
          );
        }
        onApplyDeck({
          ...deck,
          ...parsed,
          theme: { ...deck.theme, ...(parsed.theme ?? {}) },
        });
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'JSONパースエラー');
    }
  };

  const handleCopy = async () => {
    try {
      const ok = await copyTextToClipboard(draft);
      if (ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } else {
        setError('自動コピーが制限されています。下のテキスト欄を選択して Ctrl+C でコピーしてください。');
      }
    } catch {
      setError('自動コピーに失敗しました。下のテキスト欄から手動でコピーしてください。');
    }
  };

  return (
    <div className="json-panel">
      <div className="segmented-control">
        <button
          type="button"
          className={mode === 'ai' ? 'active' : ''}
          onClick={() => {
            setError(null);
            setMode('ai');
          }}
        >
          AI作成・貼付
        </button>
        <button
          type="button"
          className={mode === 'slide' ? 'active' : ''}
          onClick={() => setMode('slide')}
        >
          現在スライド
        </button>
        <button
          type="button"
          className={mode === 'deck' ? 'active' : ''}
          onClick={() => setMode('deck')}
        >
          全体JSON
        </button>
      </div>

      {mode === 'ai' ? (
        <div className="inspector-scroll" style={{ padding: 0 }}>
          <section className="panel-section">
            <h3 className="panel-heading">STEP 1. AI用プロンプトをコピー</h3>
            <div className="json-panel-info" style={{ marginBottom: 10 }}>
              下の条件を入れてプロンプトをコピーし、Gemini / ChatGPT / Claude 等へ<strong>適正使用ガイドや論文PDFと一緒に</strong>貼り付けてください。
            </div>

            <div className="field-row">
              <label className="field-label">プロトコール番号（任意）</label>
              <input
                className="text-input"
                placeholder="例: 35102"
                value={protocolNumber}
                onChange={(e) => setProtocolNumber(e.target.value)}
              />
            </div>
            <div className="field-row">
              <label className="field-label">レジメン名（任意・空欄ならPDFから抽出）</label>
              <input
                className="text-input"
                placeholder="例: Pembrolizumab + Pemetrexed + CBDCA"
                value={regimenName}
                onChange={(e) => setRegimenName(e.target.value)}
              />
            </div>
            <div className="field-row">
              <label className="field-label">対象がん種・治療ライン（任意）</label>
              <input
                className="text-input"
                placeholder="例: 切除不能な進行・再発非小細胞肺癌 一次治療"
                value={cancerType}
                onChange={(e) => setCancerType(e.target.value)}
              />
            </div>
            <div className="field-row">
              <label className="field-label">催吐性リスク・前投薬方針</label>
              <select
                className="select-input"
                value={emeticRisk}
                onChange={(e) => setEmeticRisk(e.target.value as EmeticRisk)}
              >
                <option value="high">高度催吐性（HEC）</option>
                <option value="moderate">中等度催吐性（MEC）</option>
                <option value="low">軽度催吐性（LEC）</option>
                <option value="minimal">最小度催吐性（MinEC）</option>
              </select>
            </div>
            <div className="field-row">
              <label className="field-label">ルートキープ・フラッシュ方針</label>
              <input
                className="text-input"
                value={routeKeepPolicy}
                onChange={(e) => setRouteKeepPolicy(e.target.value)}
              />
            </div>
            <label className="toggle-item" style={{ marginBottom: 10 }}>
              <input
                type="checkbox"
                checked={splitByCourse}
                onChange={(e) => setSplitByCourse(e.target.checked)}
              />
              <span>1コース目と2コース目以降でスケジュールが変わる場合はスライドを自動分割する</span>
            </label>
            <div className="field-row">
              <label className="field-label">院内ルール等の追加指示（任意）</label>
              <input
                className="text-input"
                placeholder="例: 前投薬はアロキシ0.75mg＋デキサート6.6mgを使用"
                value={extraNotes}
                onChange={(e) => setExtraNotes(e.target.value)}
              />
            </div>

            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={handleCopyPrompt}
            >
              {aiCopied ? <IconCheck size={14} /> : <IconCopy size={14} />}
              <span>
                {aiCopied
                  ? 'AI用プロンプトをコピーしました！'
                  : 'AI用マスタープロンプトをコピー'}
              </span>
            </button>

            {manualPromptFallback && (
              <div style={{ marginTop: 8 }}>
                <div className="field-label" style={{ marginBottom: 4, color: '#b45309' }}>
                  自動コピーが制限されたため、下を選択して Ctrl+C でコピーしてください：
                </div>
                <textarea
                  className="json-textarea"
                  style={{ minHeight: 110, height: 110 }}
                  readOnly
                  value={manualPromptFallback}
                  onFocus={(e) => e.currentTarget.select()}
                />
              </div>
            )}
          </section>

          <section className="panel-section">
            <h3 className="panel-heading">STEP 2. AIの出力結果を貼り付けて生成</h3>
            <p className="field-helper" style={{ marginTop: 0, marginBottom: 6 }}>
              AIの返答全文（説明文＋<code>```json</code> ブロック混在）をそのまま貼り付けても、JSON部分だけ自動抽出します。
            </p>
            <textarea
              className="json-textarea"
              style={{ minHeight: 160 }}
              placeholder="ここにAIが生成した返答（またはJSON）を貼り付け..."
              value={aiPasteText}
              onChange={(e) => setAiPasteText(e.target.value)}
              spellCheck={false}
            />
            {error && (
              <div className="json-error" style={{ marginTop: 8 }}>
                {error}
              </div>
            )}
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}
              disabled={!aiPasteText.trim()}
              onClick={handleApplyAiPaste}
            >
              AI出力からスライド一式を生成
            </button>

            {aiNotesPreview && (
              <div className="ai-notes-box">
                <div className="field-label" style={{ marginBottom: 4 }}>
                  AIからの抽出根拠・要確認メモ
                </div>
                <pre className="ai-notes-pre">{aiNotesPreview}</pre>
              </div>
            )}
          </section>
        </div>
      ) : (
        <>
          <textarea
            className="json-textarea"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            spellCheck={false}
          />
          {error && <div className="json-error">{error}</div>}
          <div className="json-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleCopy}
            >
              {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
              <span>{copied ? 'コピー済み' : 'コピー'}</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleApplyJson}
            >
              JSONをスライドへ反映
            </button>
          </div>
        </>
      )}
    </div>
  );
};
