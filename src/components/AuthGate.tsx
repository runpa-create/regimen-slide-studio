import React, { useState } from 'react';
import { supabase } from '../lib/supabase';

interface AuthGateProps {
  onAuthenticated: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [department, setDepartment] = useState('薬剤部');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (err) throw err;
        onAuthenticated();
      } else {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              display_name: displayName.trim() || email.split('@')[0],
              department: department.trim() || '薬剤部',
            },
          },
        });
        if (err) throw err;
        if (data.session) {
          onAuthenticated();
        } else {
          setInfo(
            '確認メールを送信しました。メール内のリンクを開いた後、ログインしてください。'
          );
          setMode('login');
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : '認証処理中にエラーが発生しました。'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-badge">Rx</div>
          <div>
            <h1 className="auth-title">Regimen Slide Studio</h1>
            <p className="auth-subtitle">抗がん剤レジメン管理者ポータル（Supabase 認証）</p>
          </div>
        </div>

        <div className="segmented-control" style={{ marginBottom: 16 }}>
          <button
            type="button"
            className={mode === 'login' ? 'active' : ''}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            ログイン
          </button>
          <button
            type="button"
            className={mode === 'signup' ? 'active' : ''}
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
          >
            管理者アカウント登録
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {mode === 'signup' && (
            <>
              <div className="field-row">
                <label className="field-label">表示名（氏名）</label>
                <input
                  className="text-input"
                  required
                  placeholder="例: 山田 太郎"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
              <div className="field-row">
                <label className="field-label">所属部署</label>
                <input
                  className="text-input"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                />
              </div>
            </>
          )}

          <div className="field-row">
            <label className="field-label">メールアドレス</label>
            <input
              type="email"
              className="text-input"
              required
              autoComplete="email"
              placeholder="pharmacist@hospital.jp"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="field-row">
            <label className="field-label">パスワード（6文字以上）</label>
            <input
              type="password"
              className="text-input"
              required
              minLength={6}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && <div className="json-error">{error}</div>}
          {info && <div className="json-panel-info">{info}</div>}

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center', height: 38 }}
            disabled={loading}
          >
            {loading
              ? '処理中...'
              : mode === 'login'
              ? 'ログインして管理画面を開く'
              : 'アカウントを作成する'}
          </button>
        </form>

        <p className="auth-footnote">
          ※ 初回登録アカウントは自動的に <strong>レジメン管理者（admin）</strong> 権限が付与されます。
          データベースは Row Level Security（RLS）により未認証アクセスを遮断しています。
        </p>
      </div>
    </div>
  );
};
