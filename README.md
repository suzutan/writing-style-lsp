# writing-style-lsp

日本語 Markdown の文章規律を決定論的に検査する linter と LSP サーバー。AI 生成文書に混入しやすいパターン（記号の残骸、保険表現、テンプレ比喩、語尾の単調さ）、術語の言い直し（訳語の当てはめ、直訳、擬人化）、日本語の文書に混じった英語の文、表記規則違反（URL への全角文字密着、省略形の issue 番号）、参照切れ（wikilink、相対リンク、アンカー）を編集時に指摘する。

ルールは JSON で宣言し、エンジン本体を変更せずに追加・調整できる。TypeScript 実装で、バンドル済みの `dist/` を同梱しているため、実行時依存は Node.js 20+ のみ（`npm install` 不要で動く）。

## Claude Code への導入（plugin marketplace）

このリポジトリは Claude Code の plugin marketplace を兼ねる。次の 2 コマンドで導入できる。

```bash
claude plugin marketplace add suzutan/writing-style-lsp
claude plugin install writing-style-lsp@suzutan
```

導入後、`.md` ファイルの編集時に LSP diagnostics が返る。次の 2 つの skill も使えるようになる。

| skill | 用途 |
| --- | --- |
| [`writing-style-lsp`](SKILL.md) | 書いた後の検査。linterの使い方 |
| [`japanese-language-and-terminology`](skills/japanese-language-and-terminology/SKILL.md) | 書く前に読むガイドライン。応答の言語と術語の選び方 |

`japanese-language-and-terminology`は`SKILL.md`だけで完結するため、他のagentではディレクトリごと`~/.agents/skills/`などのskillディレクトリへコピーして使える。

更新は `claude plugin marketplace update suzutan` で取り込む。

## CLI

commit ID を指定して Git URL から実行する場合は、`npx` が `bin` に登録された CLI を起動する。

```bash
npx --yes 'git+https://github.com/suzutan/writing-style-lsp#<commit-id>' lint docs/ --min-severity warning --fail-on warning
```

導入済みのソースから実行する場合:

```bash
# lint（ファイル・ディレクトリ混在可）
node dist/cli.js lint path/to/doc.md docs/ --stat

# severity で絞る / JSON 出力 / CI 用 exit code
node dist/cli.js lint docs/ --min-severity warning --format json --fail-on warning

# 既定 off のカテゴリを有効化
node dist/cli.js lint draft.md --enable-category obsidian

# fix.replace を持つルールの機械的修正を適用
node dist/cli.js lint docs/ --fix
```

LSP サーバー（stdio）:

```bash
node dist/server.js
```

環境変数で設定する。

| 変数 | 意味 |
| --- | --- |
| `WSLSP_RULES` | ルール JSON のパス（`:` 区切りで複数可。省略時 `rules/core.json`） |
| `WSLSP_ENABLE_CATEGORIES` | 既定 off のカテゴリを有効化（`,` 区切り） |
| `WSLSP_DISABLE_CATEGORIES` | カテゴリを無効化（`,` 区切り） |

## ルールセット

`rules/core.json` に 56 ルールを宣言する。このうち6ルールは「日本語技術文書の文章規範」 https://gist.github.com/k16shikano/fd287c3133457c4fd8f5601d34aa817d を機械検出できる条件へ限定して取り込んでいる。

| カテゴリ | 内容 | 例 |
| --- | --- | --- |
| `ai-slop` | AI 生成文書に混入しやすいパターン（P1 記号の残骸〜P7 移行履歴） | em ダッシュ、同一語尾3連、保険表現、空虚な表現、テンプレ比喩 |
| `style` | 文体規律 | 冗長接続詞、俗語、翻訳調、並列長文、装飾副詞、絵文字 |
| `vocab` | 語彙規律 | versionや派生を指す「版」、術語の言い直し |
| `lang` | 言語 | 日本語の文書に混じった英語の文 |
| `format` | 表記規則 | 省略形 issue 番号、URL 前後の密着 |
| `obsidian` | Obsidian 運用向け（既定 off） | Markdown リンクではなく素の URL を推奨 |
| `ref` | 参照検査 | wikilink 切れ、相対リンク切れ、アンカー不一致、絶対 path |

検査対象からコードブロック・インラインコード・frontmatter を除外し、散文ルールでは URL 内も対象外となる。表の行は矢印ルール等の検査から外せる（`skip_tables`）。

ルール定義のチェッカー種別: `regex`（`exceptions` による除外付き）/ `density`（段落内出現数）/ `ending_repetition`（同一語尾の連続）/ `connective_run`（文頭接続詞の連続）/ `english_run`（英語の文）/ `url_adjacency` / `wikilink` / `md_link`。

### 術語の言い直し（vocab）

日本語の技術文書で定着した術語を、訳語や日常語で言い直した箇所を検出する。語句と文脈の条件を列挙して判定するため、列挙していない言い直しは検出しない。

| ルール | severity | 検出する書き方 |
| --- | --- | --- |
| `vocab.paraphrased-term` | info | 術語へ訳語や日常語を当てる（`道具`、`シェルの命令`、`公式文書`、`設定の写し`、`関数で包む`、`退行`） |
| `vocab.everyday-verb` | warning | プログラムの動作を日常の動詞で言う（`イベントを上げる`、`ネットワークに出る`） |
| `vocab.broad-word` | info | 意味の広い語で済ませる（`経路`、`〜する形になる`、`〜な作り`、`入口`） |
| `vocab.calque-idiom` | warning | 英語の言い回しの直訳（`ループを閉じる`、`真実の源`、`フードの下`） |
| `vocab.calque-word` | info | 英単語の直訳（期間を指す`窓`、`処理が安い`） |
| `vocab.anthropomorphism` | info | 擬人化（`画面に届かない`、`サーバーが覚えている`） |
| `vocab.compound-no` | info | 複合語を「の」で区切る（`テストのプロジェクト`、`通知の機能`） |
| `vocab.header-heading` | warning | HTTPのheaderを「見出し」と書く（`HTTPの見出し`、`リクエスト見出し`） |

文脈によって正当な用法が残る語（`経路`、`入口`など）はinfoに留め、語句だけで言い直しと判定できるものをwarningにしている。

### versionを指す「版」（vocab）

versionを「版」と書いた箇所を検出し、「バージョン」への書き換えを案内する。

| ルール | severity | 検出する書き方 |
| --- | --- | --- |
| `vocab.version-operation` | warning | versionの操作と分かる「版」（`版を上げる`、`版の固定`、`版は、変数で固定する`） |
| `vocab.version-word` | info | 単独の「版」（`新しい版`、`指定した版`、`版が違う`）と、versionを区別する複合語（`旧版`、`新版`、`現行版`、`固定版`） |
| `vocab.version-suffix` | info | 派生を指す接尾辞（`社内版`、`汎用版`、`簡易版`、`軽量版`、`改良版`、`完全版`） |

次の語は検出しない。

- 別の意味の語（`出版`、`版権`、`版画`、`版元`、`絶版`）
- 書籍の版（`初版`、`第2版`、`版を重ねる`）
- 名称に続く「版」（`Windows版`、`日本語版`）
- 日本語の技術文書で定着した語（`最新版`、`安定版`、`正式版`、`修正版`、`暫定版`）

### 英語の文（english_run）

`lang.english-sentence`は、日本語の文書に混じった英語の文を検出する。全角文字を挟まずに続く英単語を数え、6語以上で機能語（the、of、isなど）を2語以上含む範囲を報告する。

- コード、URL、引用（`「」`、`『』`、ダブルクォート）、角括弧内、引用行（`>`）、HTMLコメントは数えない。エラーメッセージやUIの表示名を原文のまま書くときは、コードスパンか`「」`で囲む
- camelCaseの識別子、記号や数字を含む語は数えない。固有名詞の列挙は機能語を含まないため検出しない
- 表はセルごとに数える
- 文書全体の日本語比率（日本語の文字数と英字数の合計に占める日本語の割合）が`min_japanese_ratio`未満なら、英語の文書とみなして検査しない

| パラメータ | 既定値 | 意味 |
| --- | --- | --- |
| `min_words` | 6 | 報告する英単語数の下限 |
| `min_function_words` | 2 | 含まれるべき機能語数の下限 |
| `function_words` | 内蔵の一覧 | 機能語の一覧。空配列にすると機能語の条件を外す |
| `min_japanese_ratio` | 0 | 検査する文書の日本語比率の下限。`rules/core.json`は0.1を指定している |

英語だけの文書も検査する場合は、`min_japanese_ratio`を指定しないルールを重ねる。

```json
{
  "id": "org.english-only",
  "category": "org",
  "severity": "warning",
  "type": "english_run",
  "message": "英語の文（{count}語）。日本語で書く"
}
```

## ルールの拡張（組織・プロジェクト固有ルール）

`--rules` の複数指定または `WSLSP_RULES`（`:` 区切り）で、コアに組織固有のルールセットを重ねられる。チケット ID の完全 URL 強制などはこの層に書く。

```json
{
  "version": 1,
  "name": "org-rules",
  "rules": [
    {
      "id": "org.bare-ticket-id",
      "category": "org",
      "severity": "warning",
      "type": "regex",
      "target": "prose",
      "pattern": "(?<![A-Za-z0-9/_-])PROJ-[0-9]+",
      "message": "チケット ID は完全 URL（https://jira.example.com/browse/PROJ-xxxx）で書く",
      "source": "org 表記規則"
    }
  ]
}
```

```bash
node dist/cli.js lint docs/ --rules rules/core.json --rules org.json
```

## workspace 単位の除外（.wslsp.json）

検査対象ファイルの祖先ディレクトリに `.wslsp.json` を置くと、config からの相対パスに対する正規表現でルールやカテゴリを無効化できる（最初に見つかった 1 ファイルのみ適用）。テンプレート由来で意図的にリンク未解決な daily note などをパス単位で除外する用途を想定している。

```json
{"overrides": [{"paths": "^journal/", "disable": ["ref.wikilink-missing"]}]}
```

## 開発

TypeScript + [vscode-languageserver](https://www.npmjs.com/package/vscode-languageserver)。esbuild で `dist/cli.js` と `dist/server.js` へ単一ファイルにバンドルし、成果物をコミットする（利用側の `npm install` を不要にするため）。lint と format は Biome、テストは vitest、タスクランナーは go-task、git hook は lefthook。

```bash
task install     # npm ci
task ci          # lint + typecheck + build + test + dogfood
task lint:fix    # Biome 自動修正
```

ガードレール:

- lefthook: pre-commit で Biome と型検査、pre-push で `task ci`
- Claude Code hook（`.claude/settings.json`）: Edit / Write のたびに、`.ts` / `.json` は Biome、`.md` は自身の linter で即時検査
- CI（GitHub Actions）: main への push で `dist/` を再ビルドし、差分があれば bot が main へ commit する。PR で `dist/` を更新する必要はない
- dogfood: README、SKILL.md、`skills/` を自身の linter で検査する。禁止表現を例として載せている skill は `.wslsp.json` で該当ルールを無効化している

```bash
npx vitest run   # 既知入力（全ルール発火 / 誤検知ゼロ）、.wslsp.json override、LSP プロトコル一巡
```

### 性能計測

`bench/`に固定corpus、diagnosticsのgolden、計測と検証の契約を置く。`bench/measure <targetの絶対パス>`で対象checkoutをlintしたときのCPU時間をJSON出力し、`bench/guard <targetの絶対パス>`で既存テスト、golden一致、`dist/`と再build結果の一致を検証する。手順は[bench/README.md](bench/README.md)を参照。

## 設計メモ

- 位置情報は UTF-16 code unit 単位で扱う（LSP 既定のエンコーディングと一致。範囲変換は `vscode-languageserver-textdocument` の `positionAt`）
- wikilink の解決は `.obsidian` を持つ最近傍の祖先ディレクトリを vault root とし、basename とパス末尾一致で判定する
- severity は error / warning / info の3段で、error は参照切れのみ。文体系は warning 以下に留め、文脈次第で正当な表現を error にしない

## License

本リポジトリの一部のルール（`source` が `natural-japanese (coji, MIT)` のもの）は https://github.com/coji/natural-japanese （MIT License, Copyright (c) coji）の語句カタログに由来する。

MIT
