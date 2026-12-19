/** english_runチェッカーのテスト: 日本語の文書に混じった英語の文だけを検出する。 */
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, expect, it } from "vitest";
import { defaultRulesPath, Engine } from "../src/engine";

const RULE = "lang.english-sentence";
const ENGLISH = "The build failed because the configuration file was not found in the project.";

const engine = new Engine([defaultRulesPath()]);
const snippets = (text: string, target: Engine = engine, ruleId = RULE): string[] =>
  target
    .lintText(text)
    .filter((d) => d.ruleId === ruleId)
    .map((d) => text.slice(d.start, d.end));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "wslsp-en-"));
afterAll(() => {
  fs.rmSync(tmp, { recursive: true, force: true });
});

function engineWith(name: string, params: Record<string, unknown>): Engine {
  const rulesPath = path.join(tmp, `${name}.json`);
  fs.writeFileSync(
    rulesPath,
    JSON.stringify({
      rules: [
        {
          id: name,
          category: "test",
          severity: "warning",
          type: "english_run",
          message: "{count}",
          ...params,
        },
      ],
    }),
  );
  return new Engine([rulesPath]);
}

it("日本語の文書に混じった英語の文を、語数を添えて検出する", () => {
  const text = `設定ファイルを読み込めなかった。\n\n${ENGLISH}\n\n原因を調べる。\n`;
  const diags = engine.lintText(text).filter((d) => d.ruleId === RULE);

  expect(diags.map((d) => text.slice(d.start, d.end))).toEqual([ENGLISH]);
  expect(diags[0].severity).toBe("warning");
  expect(diags[0].message).toContain("13語");
});

it("日本語の文の途中に挟まった英語の文も検出する", () => {
  const text =
    "認証の設定を見直してから再実行した。結果は The request was rejected by the server because of the missing token だった。\n";

  expect(snippets(text)).toEqual(["The request was rejected by the server because of the missing token"]);
});

it("英語の文書は検査しない", () => {
  const text = `# Setup\n\n${ENGLISH}\n\nRun the installer and then open a new shell to load the tools.\n`;

  expect(snippets(text)).toEqual([]);
});

it("日本語を数語だけ含む英語の文書は検査しない", () => {
  const text = `${ENGLISH}\n\nPrefer concise wording such as 修正済み and 確認済み in the notes.\n\n${ENGLISH}\n`;

  expect(snippets(text)).toEqual([]);
});

it("コード、URL、引用、リンクテキストの中の英語は検出しない", () => {
  const text = [
    "エラーは `The build failed because the configuration file was not found` と出力される。",
    `画面には「${ENGLISH}」と表示される。`,
    `公式ドキュメントには "${ENGLISH}" とある。`,
    `> ${ENGLISH}`,
    `<!-- ${ENGLISH} -->`,
    `詳細は [${ENGLISH}](https://example.com/the-build-failed-because-of-the-configuration) を参照。`,
    "```text",
    ENGLISH,
    "```",
    "",
  ].join("\n\n");

  expect(snippets(text)).toEqual([]);
});

it("引用の途中に日本語を挟んでも、引用の内側は検出しない", () => {
  const text = [
    "画面には「エラー: The process cannot access the file because it is being used」と表示される。",
    '仕様には "The file 設定 was not found in the directory of the project" とある。',
    "<!-- 補足:\nThe build failed because the configuration file was not found.\n-->",
    "",
  ].join("\n\n");

  expect(snippets(text)).toEqual([]);
});

it("引用の外に続く英語の文は検出する", () => {
  const text =
    '設定を確認した。結果は "missing token" というエラーで the request was rejected by the server だった。\n';

  expect(snippets(text)).toEqual(["the request was rejected by the server"]);
});

it("固有名詞と識別子の列挙、短い英語は検出しない", () => {
  const text = [
    "対応言語は TypeScript, JavaScript, Python, Go, Rust, Java, Kotlin, Swift の八つである。",
    "ツールは Visual Studio Code Remote Development Extension Pack を使う。",
    "依存は src/engine.ts と rules/core.json と package.json と tests/rules.test.ts にある。",
    "状態は Work in progress である。",
    "",
  ].join("\n\n");

  expect(snippets(text)).toEqual([]);
});

it("表のセルは別々に数える", () => {
  const text =
    "| 項目 | 値 |\n| --- | --- |\n| Name of the tool | Path to the file |\n| 説明 | 設定を読み込む |\n";

  expect(snippets(text)).toEqual([]);
});

it("min_japanese_ratioが0のルールは英語の文書も検査する", () => {
  const strict = engineWith("strict", { min_japanese_ratio: 0 });

  expect(snippets(`${ENGLISH}\n`, strict, "strict")).toEqual([ENGLISH]);
});

it("function_wordsが空のルールは機能語を数えず、min_wordsだけで判定する", () => {
  const text = "対応言語は Python, Go, Rust, Java である。\n";
  const anyWords = engineWith("any-words", { min_words: 4, function_words: [] });

  expect(snippets(text)).toEqual([]);
  expect(snippets(text, anyWords, "any-words")).toEqual(["Python, Go, Rust, Java"]);
});
