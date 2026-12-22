> **実験独立ブランチ：** 本リポジトリは [DSH-CTF-Mode](https://github.com/Cristallin2006/DSH-CTF-Mode) の独立した実験ブランチです。専用の `ctf-mod-exp` profile（既定ポート 3081）を固定 `supervised` ルートと `ctf-exp` preset で実行し、`method_lookup`、納品・終了後に同じ Solver を再開する `reopen` ライフサイクル、手法ソースの受領証、トポロジー同一性の不変条件を追加します。詳細は[実験版の説明](docs/CTF-MOD-EXP.md)をご覧ください。公式 profile、3080、安定版リリースは公式リポジトリが管理し、ここの変更は自動的に公式版へ入りません。

# DSH-CTF-Skill

[简体中文](README.md) | [English](README.en.md) | **日本語**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE) [![Platform: DSH](https://img.shields.io/badge/platform-DSH-blue)](https://www.npmjs.com/package/@deepseek-ai/dsh) [![Synthetic checks](https://github.com/Cristallin2006/DSH-CTF-Mode-Exp/actions/workflows/synthetic.yml/badge.svg)](https://github.com/Cristallin2006/DSH-CTF-Mode-Exp/actions/workflows/synthetic.yml)

> **あなたの DeepSeek を、フルスタック CTF チームに。**

[DeepSeek Harness（DSH）](https://github.com/deepseek-ai/deepseek-harness) 向けの CTF・セキュリティ分析スキル集です。Web、リバースエンジニアリング、暗号、Pwn、Android、通信解析を扱い、同一 Solver の段階継続、手法ソースの受領証とトポロジー同一性制約、必要に応じた継続型 Solver、構造化メモリ、証拠レビューを利用できます。

![ハッカー版クジラ娘：DSH-CTF-Skill のフルスタック CTF チーム](assets/social-preview.png)

[主な機能](#主な機能) · [最近の更新](#最近の更新実験ブランチ) · [クイックスタート](#クイックスタート) · [使い方](#使い方) · [アーキテクチャ](#アーキテクチャ) · [評価記録](#ローカルモードの評価記録) · [ドキュメント](#ドキュメント)

## 主な機能

**分析方針はモデルが選び、ランタイムが状態を管理し、スキルが専門手法を提供します。** 単純なタスクは直接進め、分業の効果がある場合に編成を利用します。

| 機能 | できること | 詳細 |
|---|---|---|
| 専門スキル | Web、逆解析、暗号、Pwn、Android、フォレンジックと任意の参考資料 | [スキル一覧](skills/) |
| 単独・協調モード | CTF プリセットの選択と Web でのモード・準備状態の表示 | [CTF モード](docs/CTF-MODE.md) |
| 継続型 Solver | 独立した子セッション、進捗報告、途中の助言。同じ work の履歴を保ち、納品や終了後にも再起動できる | [編成スキル](skills/analysis-orchestration/SKILL.md) |
| 終了後の継続と二段階タスク | タスク/run の同一 epoch 再開、対象世代の更新、旧ホストのメタデータ引継ぎ、旧 work epoch の再装着。ローカル添付の後にオンライン標的を扱う二段階タスクでも新しい Solver は不要 | [回復と継続](skills/analysis-orchestration/references/resolution.md) · [Agent 操作ガイド](docs/AGENT-OPERATIONS.md) |
| 手法ソースゲートと受領証 | `method_lookup` は監査可能な受領証を生成。Solver 計画で明示したすべての手法カードは最新の injectable 結果に由来し、ゼロ命中・古い受領証・部分命中は拒否 | [手法ゲート](docs/CTF-MOD-EXP.md#method-gate) · [監督スキル](skills/ctf-supervisor/SKILL.md) |
| メモリと手法の再利用 | 出典、条件、矛盾、改訂の管理。範囲を限定した参照と、匿名化・レビュー済み手法カード | [知識・手法ライブラリ](skills/analysis-memory/references/knowledge-library.md) |
| 対象マップと長いタスク | コンポーネント関係、目標の依存関係、作業範囲。node kind と edge kind/端点は不変で、review revision の競合を保護。長い指示・追記・結果の全文ページング | [対象マップ](skills/analysis-orchestration/references/target-map.md) · [長いタスク](skills/analysis-orchestration/references/long-tasks.md) |

<details>
<summary>最近追加した専門資料とツール</summary>

- **Web**：[WAF・許可リストの差分](skills/ctf-web/references/waf-allowlist-differentials.md)、[Elixir / BEAM アプリ](skills/ctf-web/references/elixir-beam-web.md)。
- **逆解析とファイル**：[BEAM 静的検査](skills/re-triage/references/beam-artifacts.md)、[保存済みチャンク結合](skills/re-triage/references/evidence-chunks.md)。
- **暗号とプロトコル**：[CRC モデルと oracle の条件](skills/ctf-crypto/references/crc-oracle-contracts.md)、[多層プロトコルと接続状態](skills/pwn-exploit/references/relay-session-contracts.md)。
- **ローカル Pwn**：[SQLite 拡張](skills/pwn-exploit/references/sqlite-extension.md)、[seccomp の証拠](skills/pwn-exploit/references/seccomp-evidence.md)、[多段階実験](skills/pwn-exploit/references/multi-stage-local.md)、[ストリーム変換 oracle](skills/pwn-exploit/references/stream-transform-oracle.md)、[書式展開と引用符コンテキスト脱出](skills/pwn-exploit/references/format-shell-quote-injection.md)。
- **非 x86 と Enclave**：[RISC-V/Keystone enclave とホスト OCALL](skills/pwn-exploit/references/riscv-keystone-enclave-ocall.md)、[固定アドレス静的ターゲット](skills/pwn-exploit/references/fixed-address-static-pwn.md)。
- **パーサーと数値シリアライズ**：[二段階パーサー/検証の不一致](skills/pwn-exploit/references/two-pass-parser-validator-desync.md)、[大整数/数値シリアライズ溢出と二段階 ROP](skills/pwn-exploit/references/bigint-serializer-rop.md)。
- **オブジェクト配列と負インデックスによるスタック書き込み**：[オブジェクト配列の範囲外書き込み、符号付きカウントと負インデックスによるスタック書き込み](skills/pwn-exploit/references/object-array-negative-index.md)。
- **SYSCALL フラグ密輸と DF 逆方向コピー**：[IA32_FMASK ビット改変と入口フラグ密輸](skills/pwn-exploit/references/ia32-fmask-flag-smuggling.md)、[DF 逆方向 copy_from_user によるヒープ下溢とページキャッシュ書き込み](skills/pwn-exploit/references/df-backward-copy-pipe-cache.md)、[DF 逆方向コピーによるスタックリークと戻りアドレス上書き](skills/pwn-exploit/references/df-backward-copy-stack-rop.md)。
- **ランタイムと寿命**：[同梱ランタイム](skills/pwn-exploit/references/bundled-runtime.md)、[mallocng](skills/pwn-exploit/references/mallocng-evidence.md)、[libxml2](skills/pwn-exploit/references/libxml2-state-lifetime.md)、[nginx モジュール](skills/ghidra-static/references/nginx-module-analysis.md)。
- **Windows**：[ユーザーモード解析](skills/pwn-exploit/references/windows-pwn.md)、[ネイティブデバッグ観察](skills/re-dynamic/references/windows-debug-channel.md)。
- **Windows カーネル**：[入口・ルートマップ](skills/pwn-exploit/references/windows-kernel-driver.md)、[WDM/IOCTL/IRP](skills/pwn-exploit/references/windows-kernel-wdm-ioctl.md)、[カーネルプール](skills/pwn-exploit/references/windows-kernel-pool.md)、[Pipe DQE/IRP ルート](skills/pwn-exploit/references/windows-kernel-pipe-dqe.md)、[オブジェクト/Token](skills/pwn-exploit/references/windows-kernel-objects.md)、[緩和策/制御フロー](skills/pwn-exploit/references/windows-kernel-mitigations.md)、[バージョン画像](skills/pwn-exploit/references/windows-kernel-build-profile.md)、[実験環境/キャッシュ](skills/pwn-exploit/references/windows-kernel-lab.md)。
- **実験ブランチのワークベンチ**：[受動的な検出、アドレス照合、証拠保存、MCP ホスト検査](docs/RE-WORKBENCH.md)。デバイス操作と静的書き込みは段階ごとに検証します。

現在の問題に応じて資料を選びます。必須スキルと選択した参照資料はホストが全文を渡し、他のスキルも引き続き検索できます。詳しくは[変更履歴](CHANGELOG.md)をご覧ください。

</details>

## 最近の更新（実験ブランチ）

- **終了後に元の Solver を再起動**：`analysis_session complete` は `transition status=running, data={reopen:true, summary:"..."}` で明示的に再開できます。`dsh_orchestration reopen` は `finished`/`disabled` の run を同じ epoch で回復し、現在の対象世代を更新して objective を再バインドします。旧ホストが消えていればメタデータを自動引継ぎし、以前の `enable` が run を置き換えていれば `reopen options={work:"元のworkID"}` で元 Solver の epoch に戻せます。その後の `followup` は同じ child を履歴・証拠ごと再開し、`result_revision` を進めます。`enable` は引き続き新しい epoch を作ります。
- **二段階タスクの推奨**：第一段階の納品後は早めに `finish`/`complete` せず、review/adopted の後に直接 `followup` します。終了済みやサービス再起動後は reopen 経路で元 Solver を回復し、`enable` で epoch を変えないでください。
- **厳格な手法ソースゲート**：`method_lookup` は `catalog_hash` を返します。検索ごとに受領証を生成して旧受領証を原子的に置換し、`analysis-state-exp/method-receipts/<session>.json` に保存します。Solver `skill_plan` の明示的な `references/*.md` はすべて最新 lookup の injectable 結果に由来する必要があり、注入可能な命中ゼロ、ルート直下のカードのみ、古い route revision、一部欠落は拒否されます。メインセッションの `dsh_ctf select`、承認済み計画のロード、`skill-materials.json` の自動必須参照、Solver 実行中のオンデマンド `skill` 呼び出しには影響しません。「命中がない場合は任意の基礎カードを使ってよい」という旧フォールバックは使えなくなりました。
- **トポロジー同一性の不変条件**：同じ key の再利用で node `kind` や edge の `kind/src/dst` を黙って変更できません。review 更新には revision 競合保護を追加しました。
- **検証と未完了項目**：現在、24 組の合成テストと 3 組のネイティブ DSH 検証が通ります。ネイティブ検証は `finish → 新しい対象 → reopen → followup` で元の child を再開し `result_revision=2` を確認します。`dispatch` での旧 work の再准入、明示的な no-hit fallback/override、トポロジー移行と投影再構築は未実装です。

## クイックスタート

### 1. ローカルの実行例を試す

Python 3.10 以上が必要です。ターミナルで実行し、Windows では `python3` を `python` に置き換えてください。

```bash
git clone https://github.com/Cristallin2006/DSH-CTF-Mode-Exp.git
cd DSH-CTF-Mode-Exp
python3 examples/recovery/run.py
```

`"ok": true` が出れば成功です。合成データによるバイト復元例で、DSH、モデルサービス、実際の対象への接続は不要です。ネイティブ Solver とメモリ権限の例も[実行例一覧](examples/README.md)にあります。

### 2. 実験 profile（`ctf-mod-exp` / 3081）を起動

本リポジトリは実験ブランチで、専用 profile として動作し、公式 `web` profile、3080、公式状態を変更しません。DSH **0.3.0-rc.3 以上**、Node.js **24.22.3 以上**、pnpm、Python 3.10 以上、Linux/WSL が必要です。

```bash
git clone https://github.com/Cristallin2006/DSH-CTF-Mode-Exp.git
cd DSH-CTF-Mode-Exp
pnpm install --frozen-lockfile
# 初回の作成または実験 profile の再構築（この profile だけをリセット）
dsh --profile ctf-mod-exp --from-default-profile web --dump-config
dsh plugin --profile ctf-mod-exp add "$PWD"
# 実験 Web UI を起動（既定 3081。必要なら --no-open を追加）
dsh --profile ctf-mod-exp --port 3081
```

起動ログに表示されるローカルのトークン付き URL を開きます（`./tools/dsh2 web` も `dsh --profile ctf-mod-exp --port 3081` と同等です）。実験 profile は `analysis-state-exp`、`control-vault-exp`、`topology-state-exp` の独立状態を使い、preset は `supervised` / `ctf-exp` に固定されています。詳細は[実験版の説明](docs/CTF-MOD-EXP.md)をご覧ください。

### 3. 安定版と任意のインストール方式

本リポジトリは安定版リリースではありません。安定版プラグインが必要な場合は、公式 [DSH-CTF-Mode](https://github.com/Cristallin2006/DSH-CTF-Mode) の現在のプラグインバンドルをインストールしてください（公式リポジトリの現在の tag、例：`github:Cristallin2006/DSH-CTF-Mode#v0.8.0`）。公式バンドルには、本ブランチの reopen ライフサイクル、厳格な手法ソースゲート、トポロジー同一性の不変条件は含まれません。

| 方式 | 用途 | 次の手順 |
|---|---|---|
| スキルのみ | 既存の DSH に専門知識を追加したい | 下記のコマンドを実行 |
| 旧式フルモード（DSH 0.2.x） | 旧式の手動 profile、フック、状態インストール | [入門ガイド](docs/QUICKSTART.md)を参照。DSH 0.3.0 以上は実験 profile または公式バンドルを使用 |

スキルのみのインストール：

```bash
python3 tools/doctor.py --mode skills
python3 tools/setup.py --mode skills          # プレビュー
python3 tools/setup.py --mode skills --apply  # 適用
```

これらの方式では `ctf-mod-exp` 実験 profile の機能は有効になりません。旧式フルモードには Linux/WSL、Node.js 24 以上、インストール済みの DSH 0.2.x が必要です。[入門ガイド](docs/QUICKSTART.md)に従い、状態の初期化、独自のモデル設定、ホストプラグインの登録を行ってください。DSH 0.3.0 の同じ id の profile 行とは併用できません。更新前はバックアップし、既存タスクと子プロセスの終了を確認します。詳細は[プラグインの説明](docs/PLUGIN.md)と[入門ガイド](docs/QUICKSTART.md)を参照してください。専門ツールは [TOOLSET](TOOLSET.md) を参照してください。

> このページは実験リポジトリの **main** を説明しています。現在の実験パッケージ版は `0.8.0-exp.10` で、最近の変更は [CHANGELOG](CHANGELOG.md) の Unreleased に記録され、新しい tag はまだありません。安定版とリリースノートは公式 [DSH-CTF-Mode](https://github.com/Cristallin2006/DSH-CTF-Mode) を参照してください。

## 使い方

実験 profile を起動して 3081 を開くと、新しいセッションは固定の `ctf-exp` preset を使います。メインエージェントは `ctf-mode` の要件に従い、まず `dsh_ctf select mode=supervised` でルートを確認し、その後にホストが監督用の基本スキルと選択資料を読み込みます。公式バンドルでは新しいセッションのプリセットメニューで **CTF モード** を選びます。導入手順は [CTF モード](docs/CTF-MODE.md)をご覧ください。

主エージェントに自然言語で依頼します。

| 場面 | プロンプト例 |
|---|---|
| 1 問 | `<添付パス>` を分析し、関連スキルを選んで、再現スクリプト・証拠・検証結果を提出してください。許可範囲は `<範囲>` です。 |
| 独立した複数の対象 | `<問題ディレクトリ>` を編成モードで処理し、独立した対象ごとに分担してください。必要なスキルとツールを宣言し、各対象の状態を報告してください。 |
| 二段階タスク（先にローカル、後にオンライン） | まず `<ローカル添付>` を分析してローカル flag を納品し、**まだ** finish/complete しないでください。オンライン標的 `<アドレス>` が準備できたら対象を登録し、終了済みなら `reopen` してから元の Solver に `followup` します。新しい Solver は立てません。 |
| 資料追加・終了後の継続 | 新しい資料または段階は `<パスまたは対象>` にあります。元の Solver が終了済み、またはタスクが complete の場合は、[Agent 操作ガイド](docs/AGENT-OPERATIONS.md)に従って同じ epoch を回復してから同じ Solver に followup します（必要なら元 work ID で旧 epoch に戻す）。手法カードを追加する前には `method_lookup` を再実行します。 |

途中の助言は主セッションに送り、主エージェントから Solver に渡します。受信、理解、実験による検証は区別します。介入、一時停止、再開、終了後の継続の例は [Agent 操作ガイド](docs/AGENT-OPERATIONS.md)にあります。

## アーキテクチャ

以下は編成を有効にした場合の関係です。単独モードでは、主エージェントが専門スキルと既存ツールを直接使います。

```mermaid
flowchart LR
    U["ユーザーの目標と許可範囲"] --> C["主 Agent<br/>戦略とレビュー"]
    K["専門スキル<br/>全文と任意の専門資料"] -.-> C
    C <-->|依頼と進捗| R["ランタイム<br/>割り当てと監督"]
    R <-->|作業と報告| S["継続型 Solver<br/>分析と実行"]
    K -->|選択資料の全文を配布| S
    S --> T["明示的に許可されたツール"]
    R <--> M[("状態・メモリ・対象マップ")]
    S -.->|許可範囲内の読み取り| M
```

主エージェントが判断・レビューし、Solver が具体的な作業を進め、ランタイムが状態・配布・権限を記録します。メモリ共有には範囲があり、重要な前提の変更には再レビューが必要です。詳しいデータフロー、ディレクトリ構成、適用範囲は[アーキテクチャ文書](docs/ARCHITECTURE.md)を参照してください。

実験ブランチは編成の上に三つの検証可能な制約を追加します：**ライフサイクル reopen**（タスク/run の同一 epoch 回復、対象世代の更新、旧ホスト引継ぎ、旧 work epoch の再装着）、**手法ソース受領証**（計画で明示したすべての手法カードを最新 lookup がカバー）、**トポロジー同一性の不変条件**（node kind、edge kind/端点は不変）。

## ローカルモードの評価記録

ユーザー提供の **TSecBench v1 ローカルモード**の過去の結果です。モデルのラベルは **Deepseek** です。

| テスト時刻 | 獲得点数 | 総合スコア | 画面上の達成率 | 正解 Flag | 満点の問題数 |
|---|---:|---:|---:|---:|---:|
| **2026-10-18 18:48** | **22300** | **96.94** | **95.9%** | **71/74** | **61/63** |

これはローカルの記録であり、公式ランキングの成績としては扱いません。画面にモデルの厳密なバージョンとコードのリビジョンがないため、現在の main や特定の変更による改善とは判断できません。[分野別の結果・以前の記録・評価の説明](docs/BENCHMARKS.md)をご覧ください。

## 互換性と検証

実験 profile とプラグインバンドルは **Linux/WSL、DSH 0.3.0-rc.3、Node.js 24.22.3、Python 3.10 以上**で、インストール、Web コントロール、スキル送達、ネイティブ Solver、読み取り専用協力、終了後の reopen 継続について検証しました。他のホストバージョンでは互換性を確認してください。旧式の Python フルモードは DSH 0.2.x 向けで、同じ id の DSH 0.3.0 profile 行とは併用できません。Windows ネイティブの観察ツールもありますが、完全なホスト統合の検証環境は Linux/WSL です。

- 編成、対象マップ、プロジェクト手法ライブラリは任意の実験機能です。分業の効果は作業の独立性と引き継ぎコストによって変わります。
- 並列数とコンテキスト容量は設定・モデル・ホストによって決まります。長い資料は全文をページで読めますが、上流で失われた内容は復元できず、固定 1M の容量も保証しません。
- スキルやメモリは実行権限を増やしません。ツールの成功、結果の採用、実際の対象による受理を区別します。任意の HTTP 制御については[適用範囲](docs/ARCHITECTURE.md#能力边界与已知限制)を参照してください。
- 手法ソースゲートは Solver 計画で明示された `references` のみを検証します。承認済み計画のロード、`skill-materials.json` の自動必須参照、Solver 実行中のオンデマンド `skill` 呼び出しは受領証ゲートの対象外です。`dispatch` での旧 work の再准入、明示的な no-hit fallback/override、トポロジー移行と投影再構築は未実装です。

ローカル検証は合成入力と決定的なモデルアダプターを使い、実モデルや実際の対象を呼び出しません。現在の回帰は合成 24 組とネイティブ DSH 3 組（合計 27 組）です。テストには Python 3.10 以上と Node.js 24 以上が必要です。

```bash
python3 tests/run.py
# 任意：DSH 0.3.0 ネイティブホスト検証（スキル送達、ネイティブ Solver、読み取り専用協力、reopen ライフサイクル）
export DSH_NATIVE_PACKAGE_ROOT="$(npm root -g)/@deepseek-ai/dsh"
python3 tests/run.py --native
```

検証対象は仕組みです。実際の解題性能は別途評価する必要があります。[自動チェック](https://github.com/Cristallin2006/DSH-CTF-Mode-Exp/actions/workflows/synthetic.yml)はインストール、知識の契約、オフラインツール、編成の回帰を確認します。

## ドキュメント

詳細なスキル本文とリンク先のガイドは主に中国語です。

| 目的 | 読むもの |
|---|---|
| 実験 profile、ライフサイクル、手法ゲートの理解 | [実験版の説明](docs/CTF-MOD-EXP.md) · [実験設計](docs/CTF-MOD-EXP-DESIGN.md) |
| インストール・設定・更新 | [クイックスタート](docs/QUICKSTART.md) · [プラグイン統合](plugins/README.md) |
| 依頼・助言・一時停止・継続 | [Agent 操作ガイド](docs/AGENT-OPERATIONS.md) · [CTF プリセット](docs/CTF-MODE.md) |
| 設計とディレクトリ構成の理解 | [アーキテクチャと適用範囲](docs/ARCHITECTURE.md) |
| ツール準備と実行例 | [ツール環境](TOOLSET.md) · [実行例](examples/README.md) |
| 評価結果とバージョン変更 | [評価記録](docs/BENCHMARKS.md) · [変更履歴](CHANGELOG.md) |
| 問題報告と知識の提供 | [貢献ガイド](CONTRIBUTING.md) · [Issues](https://github.com/Cristallin2006/DSH-CTF-Mode-Exp/issues) |

## ライセンスと謝辞

独自コードは [MIT](LICENSE) で公開し、取り込んだ内容や派生部分には該当する上流の条件を保持します。コードの出典、設計の参考、知識の整理元は [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES.md) に記載しています。
