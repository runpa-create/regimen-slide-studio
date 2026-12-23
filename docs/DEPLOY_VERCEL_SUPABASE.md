# GitHub + Vercel + Supabase デプロイ手順書（レジメン管理者向け本番運用）

本アプリは **GitHub（ソース管理・CI）＋ Vercel（HTTPS静的ホスティング）＋ Supabase（認証・PostgreSQL・RLS・改訂履歴）** のモダン構成で設計されています。

---

## アーキテクチャ概要

1. **認証＆権限制御（Supabase Auth + PostgreSQL RLS）**
   - 未ログイン（`anon`）はデータへ一切アクセス不可（ゼロトラスト設計）。
   - 初回登録ユーザーは自動的に **`admin`（レジメン管理者）** 権限になります。
   - ロール権限：
     - `admin`（レジメン管理者）：全レジメンの作成・編集・承認済／旧版変更・削除・スタッフ権限管理
     - `editor`（担当薬剤師）：下書き作成・編集・確認中（レビュー依頼）への変更
     - `viewer`（閲覧スタッフ）：`承認済` レジメンの閲覧・PPTX/PDF書き出しのみ
2. **改訂履歴の自動保存（監査証跡）**
   - レジメンを保存するたびに PostgreSQL トリガーで `regimen_versions` へ自動スナップショットが残り、過去の任意バージョンへワンクリック復元できます。
3. **セキュリティ設計**
   - フロントエンド（Vercel）に置くのは公開前提の `VITE_SUPABASE_URL` と `VITE_SUPABASE_PUBLISHABLE_KEY`（または `anon` キー）のみ。
   - `service_role` / `secret` キーは一切使用しません。セキュリティはすべて PostgreSQL の RLS で担保されます。

---

## セットアップ手順（所要約5分）

### Step 1. Supabase プロジェクト作成とテーブル構築
1. [Supabase](https://supabase.com/dashboard) で新規プロジェクトを作成（Region: **Northeast Asia (Tokyo)** 推奨）。
2. 左メニュー **SQL Editor** を開き、本リポジトリの [`supabase/migrations/001_init_regimen_manager.sql`](../supabase/migrations/001_init_regimen_manager.sql) の中身を貼り付けて **Run** を実行。
3. **Project Settings → API Keys** から以下の2つをコピー：
   - **Project URL** (`https://xxxx.supabase.co`)
   - **Publishable key** (`sb_publishable_...` または legacy `anon` public key)

### Step 2. Vercel へ GitHub リポジトリを連携公開
1. [Vercel](https://vercel.com/new) で GitHub の `runpa-create/regimen-slide-studio` を **Import**。
2. **Framework Preset** が `Vite` になっていることを確認し、**Environment Variables** に以下を追加：
   - `VITE_SUPABASE_URL` = Step 1 の Project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = Step 1 の Publishable key
3. **Deploy** をクリック → 数十秒で専用 HTTPS URL（例：`https://regimen-slide-studio.vercel.app`）が発行されます。以降は GitHub の `main` へプッシュするだけで自動デプロイされます。

### Step 3. 初期管理者アカウント登録とサインアップ制限（重要・院内運用向け）
1. 公開された Vercel URL を開き、**「管理者アカウント登録」** タブから自分のアカウントを作成します（最初の1人目が自動で `admin` になります）。
2. **Supabase → Authentication → URL Configuration** で、`Site URL` に Vercel の公開URLを設定します。
3. 関係者以外の一般登録を防ぐため、管理者アカウント作成後は **Supabase → Authentication → Providers → Email** で **「Allow new users to sign up」を OFF** にし、以後は管理者が **Authentication → Users → Invite user** から院内スタッフのみを招待する運用をおすすめします。
