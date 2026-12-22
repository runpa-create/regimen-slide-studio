import React, { useEffect, useRef, useState } from 'react';
import type {
  DeckMetadata,
  DesignTheme,
  RegimenDeck,
  RegimenSlide,
  SlideKind,
} from './types/regimen';
import { createBlankSlide, SLIDE_TEMPLATES } from './types/regimen';
import { SAMPLE_DECK } from './data/sampleDeck';
import {
  getLogicalDimensions,
  SlideCanvas,
} from './components/slides/SlideCanvas';
import { SlideEditorPanel } from './components/SlideEditorPanel';
import { DesignPanel } from './components/DesignPanel';
import { JsonSchemaPanel } from './components/JsonSchemaPanel';
import {
  exportDeckToPptx,
  getSlidePreviewLabel,
  validateDeckJson,
} from './utils/exportPptx';
import {
  IconArrowDown,
  IconArrowUp,
  IconChevronLeft,
  IconChevronRight,
  IconCode,
  IconCopy,
  IconDownload,
  IconEdit,
  IconGrid,
  IconPalette,
  IconPlus,
  IconPrinter,
  IconReset,
  IconTrash,
  IconUpload,
} from './components/Icons';

const STORAGE_KEY = 'regimen-slide-studio-deck-v2';

type InspectorTab = 'edit' | 'design' | 'json';

function loadInitialDeck(): RegimenDeck {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && Array.isArray(parsed.slides) && parsed.slides.length > 0) {
        return {
          ...SAMPLE_DECK,
          ...parsed,
          theme: { ...SAMPLE_DECK.theme, ...(parsed.theme ?? {}) },
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return structuredClone(SAMPLE_DECK);
}

export default function App() {
  const [deck, setDeck] = useState<RegimenDeck>(loadInitialDeck);
  const [activeIndex, setActiveIndex] = useState(0);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('edit');
  const [showGuides, setShowGuides] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const [stageScale, setStageScale] = useState(0.8);

  const safeIndex = Math.min(activeIndex, Math.max(deck.slides.length - 1, 0));
  const activeSlide = deck.slides[safeIndex];
  const logical = getLogicalDimensions(deck.theme.aspectRatio);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(deck));
    } catch {
      // Ignore quota errors
    }
  }, [deck]);

  // Auto-scale stage canvas cleanly
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateScale = () => {
      const padX = 48;
      const padY = 64;
      const availW = Math.max(240, el.clientWidth - padX);
      const availH = Math.max(200, el.clientHeight - padY);
      const scale = Math.min(availW / logical.width, availH / logical.height, 1.05);
      setStageScale(Math.max(0.25, scale));
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, [logical.width, logical.height]);

  // Keyboard navigation (Alt + Left/Right)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (isEditing) return;

      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(deck.slides.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deck.slides.length]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const handleUpdateSlide = (updated: RegimenSlide) => {
    setDeck((prev) => ({
      ...prev,
      slides: prev.slides.map((s, i) => (i === safeIndex ? updated : s)),
    }));
  };

  const handleUpdateTheme = (theme: DesignTheme) => {
    setDeck((prev) => ({ ...prev, theme }));
  };

  const handleUpdateMetadata = (metadata: DeckMetadata) => {
    setDeck((prev) => ({ ...prev, metadata }));
  };

  const handleAddSlide = (kind: SlideKind) => {
    const nextSlide = createBlankSlide(kind);
    const insertAt = safeIndex + 1;
    setDeck((prev) => {
      const slides = [...prev.slides];
      slides.splice(insertAt, 0, nextSlide);
      return { ...prev, slides };
    });
    setActiveIndex(insertAt);
    setShowAddModal(false);
    showToast('スライドを追加しました');
  };

  const handleDuplicateSlide = (idx: number) => {
    const copy: RegimenSlide = {
      ...structuredClone(deck.slides[idx]),
      id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setDeck((prev) => {
      const slides = [...prev.slides];
      slides.splice(idx + 1, 0, copy);
      return { ...prev, slides };
    });
    setActiveIndex(idx + 1);
    showToast('スライドを複製しました');
  };

  const handleDuplicateForNextCourse = () => {
    const current = deck.slides[safeIndex];
    const currentBadge = current.courseBadge ?? '';
    const updatedCurrentBadge = currentBadge || '1コース目';
    const nextBadge =
      updatedCurrentBadge === '1コース目'
        ? '2コース目以降'
        : updatedCurrentBadge === '2コース目'
        ? '3コース目以降'
        : '次コース以降';

    const copy: RegimenSlide = {
      ...structuredClone(current),
      id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      courseBadge: nextBadge,
    };

    setDeck((prev) => {
      const slides = prev.slides.map((s, i) =>
        i === safeIndex ? { ...s, courseBadge: updatedCurrentBadge } : s
      );
      slides.splice(safeIndex + 1, 0, copy);
      return { ...prev, slides };
    });
    setActiveIndex(safeIndex + 1);
    showToast(`「${nextBadge}」用スライドを作成しました`);
  };

  const handleDeleteSlide = (idx: number) => {
    if (deck.slides.length <= 1) return;
    setDeck((prev) => ({
      ...prev,
      slides: prev.slides.filter((_, i) => i !== idx),
    }));
    setActiveIndex((cur) => Math.max(0, Math.min(cur, deck.slides.length - 2)));
  };

  const handleMoveSlide = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= deck.slides.length) return;
    setDeck((prev) => {
      const slides = [...prev.slides];
      const [item] = slides.splice(idx, 1);
      slides.splice(target, 0, item);
      return { ...prev, slides };
    });
    setActiveIndex(target);
  };

  const handleExportPptx = async () => {
    setExporting(true);
    try {
      await exportDeckToPptx(deck);
      showToast('PowerPoint (.pptx) をダウンロードしました');
    } catch (err) {
      showToast(
        `書き出しエラー: ${err instanceof Error ? err.message : '不明なエラー'}`
      );
    } finally {
      setExporting(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(deck, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `protocol_${deck.metadata.protocolNumber || 'deck'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('JSONファイルを保存しました');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = validateDeckJson(JSON.parse(String(reader.result ?? '')));
        setDeck({
          ...deck,
          ...parsed,
          theme: { ...deck.theme, ...(parsed.theme ?? {}) },
        });
        setActiveIndex(0);
        showToast(`${parsed.slides.length}枚のスライドをJSONから読み込みました`);
      } catch (err) {
        showToast(
          `JSON読込エラー: ${err instanceof Error ? err.message : '形式不正'}`
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetSample = () => {
    setDeck(structuredClone(SAMPLE_DECK));
    setActiveIndex(0);
    showToast('サンプル（プロトコール No.34094 全13枚）を復元しました');
  };

  const thumbScale = deck.theme.aspectRatio === '16:9' ? 0.145 : 0.19;

  return (
    <div className="studio-shell">
      {/* Top Header Toolbar */}
      <header className="studio-topbar">
        <div className="topbar-left">
          <div className="brand-badge">Rx</div>
          <div className="brand-text">
            <div className="brand-title">Regimen Slide Studio</div>
            <div className="brand-sub">
              {deck.theme.headerPrefix}
              {deck.metadata.protocolNumber} — {deck.metadata.regimenName}（
              {deck.slides.length}枚）
            </div>
          </div>
        </div>

        <div className="topbar-center">
          <div className="ratio-pill">
            <button
              type="button"
              className={deck.theme.aspectRatio === '4:3' ? 'active' : ''}
              onClick={() =>
                handleUpdateTheme({ ...deck.theme, aspectRatio: '4:3' })
              }
            >
              4:3
            </button>
            <button
              type="button"
              className={deck.theme.aspectRatio === '16:9' ? 'active' : ''}
              onClick={() =>
                handleUpdateTheme({ ...deck.theme, aspectRatio: '16:9' })
              }
            >
              16:9
            </button>
          </div>
          <button
            type="button"
            className={`btn btn-ghost ${showGuides ? 'active' : ''}`}
            onClick={() => setShowGuides((v) => !v)}
            title="余白ガイドを表示"
          >
            <IconGrid size={15} />
            <span>ガイド</span>
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleResetSample}
            title="サンプル13枚を初期化"
          >
            <IconReset size={15} />
            <span>サンプル復元</span>
          </button>
        </div>

        <div className="topbar-right">
          <label className="btn btn-secondary" title="共通JSONを読み込む">
            <IconUpload size={15} />
            <span>JSON読込</span>
            <input
              type="file"
              accept=".json,application/json"
              hidden
              onChange={handleImportJson}
            />
          </label>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleExportJson}
          >
            <IconCode size={15} />
            <span>JSON保存</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => window.print()}
            title="ブラウザ印刷からPDF保存"
          >
            <IconPrinter size={15} />
            <span>PDF印刷</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleExportPptx}
            disabled={exporting}
          >
            <IconDownload size={15} />
            <span>{exporting ? '生成中...' : 'PPTX出力'}</span>
          </button>
        </div>
      </header>

      {/* Main 3-Pane Workspace */}
      <div className="studio-workspace">
        {/* Left Sidebar: Slide Rail */}
        <aside className="slide-rail">
          <div className="rail-header">
            <span className="rail-title">スライド一覧 ({deck.slides.length})</span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowAddModal(true)}
            >
              <IconPlus size={14} />
              <span>追加</span>
            </button>
          </div>

          <div className="rail-list">
            {deck.slides.map((s, idx) => (
              <div
                key={s.id}
                className={`thumb-card ${idx === safeIndex ? 'active' : ''}`}
                onClick={() => setActiveIndex(idx)}
              >
                <div className="thumb-meta">
                  <span className="thumb-index">{idx + 1}</span>
                  <span className="thumb-label" title={getSlidePreviewLabel(s)}>
                    {getSlidePreviewLabel(s)}
                  </span>
                </div>

                <div
                  className="thumb-preview-box"
                  style={{
                    width: `${Math.round(logical.width * thumbScale)}px`,
                    height: `${Math.round(logical.height * thumbScale)}px`,
                  }}
                >
                  <div
                    className="thumb-scale-inner"
                    style={{
                      transform: `scale(${thumbScale})`,
                      width: `${logical.width}px`,
                      height: `${logical.height}px`,
                    }}
                  >
                    <SlideCanvas
                      slide={s}
                      metadata={deck.metadata}
                      theme={deck.theme}
                      slideIndex={idx}
                      totalSlides={deck.slides.length}
                    />
                  </div>
                </div>

                <div
                  className="thumb-actions"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="icon-btn"
                    title="上へ"
                    disabled={idx === 0}
                    onClick={() => handleMoveSlide(idx, -1)}
                  >
                    <IconArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    title="下へ"
                    disabled={idx === deck.slides.length - 1}
                    onClick={() => handleMoveSlide(idx, 1)}
                  >
                    <IconArrowDown size={12} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    title="複製"
                    onClick={() => handleDuplicateSlide(idx)}
                  >
                    <IconCopy size={12} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    title="削除"
                    disabled={deck.slides.length <= 1}
                    onClick={() => handleDeleteSlide(idx)}
                  >
                    <IconTrash size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Center Stage: Live Slide Preview */}
        <main className="stage-area" ref={stageRef}>
          <div
            className="stage-frame-shell"
            style={{
              width: `${Math.round(logical.width * stageScale)}px`,
              height: `${Math.round(logical.height * stageScale)}px`,
            }}
          >
            <div
              className="stage-scale-inner"
              style={{
                transform: `scale(${stageScale})`,
                width: `${logical.width}px`,
                height: `${logical.height}px`,
              }}
            >
              <SlideCanvas
                slide={activeSlide}
                metadata={deck.metadata}
                theme={deck.theme}
                slideIndex={safeIndex}
                totalSlides={deck.slides.length}
                showGuides={showGuides}
              />
            </div>
          </div>

          <div className="stage-footer">
            <button
              type="button"
              className="icon-btn"
              disabled={safeIndex === 0}
              onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
            >
              <IconChevronLeft size={16} />
            </button>
            <span className="stage-counter">
              スライド <strong>{safeIndex + 1}</strong> / {deck.slides.length}
            </span>
            <button
              type="button"
              className="icon-btn"
              disabled={safeIndex === deck.slides.length - 1}
              onClick={() =>
                setActiveIndex((i) => Math.min(deck.slides.length - 1, i + 1))
              }
            >
              <IconChevronRight size={16} />
            </button>
            <span className="stage-dim-tag">
              {deck.theme.aspectRatio} ({logical.width}×{logical.height})
            </span>
          </div>
        </main>

        {/* Right Inspector Panel */}
        <aside className="inspector-pane">
          <div className="inspector-tabs">
            <button
              type="button"
              className={inspectorTab === 'edit' ? 'active' : ''}
              onClick={() => setInspectorTab('edit')}
            >
              <IconEdit size={14} />
              <span>内容編集</span>
            </button>
            <button
              type="button"
              className={inspectorTab === 'design' ? 'active' : ''}
              onClick={() => setInspectorTab('design')}
            >
              <IconPalette size={14} />
              <span>デザイン</span>
            </button>
            <button
              type="button"
              className={inspectorTab === 'json' ? 'active' : ''}
              onClick={() => setInspectorTab('json')}
            >
              <IconCode size={14} />
              <span>JSON / AI連携</span>
            </button>
          </div>

          {inspectorTab === 'edit' && (
            <SlideEditorPanel
              slide={activeSlide}
              onChange={handleUpdateSlide}
              onDuplicateForNextCourse={handleDuplicateForNextCourse}
            />
          )}
          {inspectorTab === 'design' && (
            <DesignPanel
              metadata={deck.metadata}
              theme={deck.theme}
              onChangeMetadata={handleUpdateMetadata}
              onChangeTheme={handleUpdateTheme}
            />
          )}
          {inspectorTab === 'json' && (
            <JsonSchemaPanel
              deck={deck}
              activeSlide={activeSlide}
              onApplySlide={(updated) => {
                handleUpdateSlide(updated);
                showToast('スライドJSONを反映しました');
              }}
              onApplyDeck={(nextDeck) => {
                setDeck(nextDeck);
                setActiveIndex(0);
                showToast('デッキJSON全体を反映しました');
              }}
            />
          )}
        </aside>
      </div>

      {/* Add Slide Template Picker Modal */}
      {showAddModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowAddModal(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>スライドテンプレートを追加</h2>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setShowAddModal(false)}
              >
                閉じる
              </button>
            </div>
            <div className="template-grid">
              {SLIDE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.kind}
                  type="button"
                  className="template-option"
                  onClick={() => handleAddSlide(tpl.kind)}
                >
                  <div className="template-option-top">
                    <span className="template-option-title">{tpl.label}</span>
                    <span className="template-option-ref">{tpl.sampleRef}</span>
                  </div>
                  <p className="template-option-desc">{tpl.shortDesc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && <div className="toast-banner">{toast}</div>}

      {/* Print-Only Full Deck View (for PDF export via Ctrl+P / Print button) */}
      <div className="print-deck">
        {deck.slides.map((s, idx) => (
          <div key={s.id} className="print-slide-page">
            <SlideCanvas
              slide={s}
              metadata={deck.metadata}
              theme={deck.theme}
              slideIndex={idx}
              totalSlides={deck.slides.length}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
