/** 用語ルール（vocab.*）のテスト: 術語の言い直しを検出し、定着した用法は検出しない。 */
import { describe, expect, it } from "vitest";
import { defaultRulesPath, Engine } from "../src/engine";

const engine = new Engine([defaultRulesPath()]);
const snippets = (text: string, ruleId: string): string[] =>
  engine
    .lintText(`${text}\n`)
    .filter((d) => d.ruleId === ruleId)
    .map((d) => d.snippet);

interface Case {
  rule: string;
  severity: "warning" | "info";
  /** [入力, 検出される範囲] */
  bad: Array<[string, string]>;
  good: string[];
}

const CASES: Case[] = [
  {
    rule: "vocab.paraphrased-term",
    severity: "info",
    bad: [
      ["検証用の道具を用意する。", "道具"],
      ["シェルの命令を実行する。", "シェルの命令"],
      ["命令を打つ。", "命令を打"],
      ["公式文書を確認する。", "公式文書"],
      ["設定の写しを保存する。", "写し"],
      ["要素をタグで包む。", "要素をタグで包む"],
      ["性能の退行を調べる。", "退行"],
      ["回帰バグを修正する。", "回帰バグ"],
    ],
    good: [
      "小道具と大道具を片付ける。",
      "x86-64 の命令セットを確認する。",
      "技術文書を書く。",
      "書類を写して保存する。",
      "回帰テストを実行する。",
    ],
  },
  {
    rule: "vocab.everyday-verb",
    severity: "warning",
    bad: [
      ["完了時にイベントを上げる。", "イベントを上げる"],
      ["失敗時は例外をあげます。", "例外をあげます"],
      ["例外が上がった。", "例外が上がっ"],
      ["この処理はネットワークに出ない。", "ネットワークに出ない"],
    ],
    good: ["イベントを発火する。", "例外を送出する。", "結果をネットワークに出力する。", "売上を上げる。"],
  },
  {
    rule: "vocab.broad-word",
    severity: "info",
    bad: [
      ["通常の実行経路を確認する。", "経路"],
      ["設定を読み込む形にする。", "形"],
      ["JSON の形で返す。", "形"],
      ["疎結合な作りになっている。", "作り"],
      ["このファイルを入口にする。", "入口"],
      ["拡張用の受け口を用意する。", "受け口"],
    ],
    good: [
      "通信経路を冗長化する。",
      "経路制御を設定する。",
      "肯定形で書く。",
      "計画を形にする。",
      "何らかの形で通知する。",
      "ファイルを作り直す。",
      "手作りの資料を配る。",
      "出入口を確認する。",
      "窓口に問い合わせる。",
    ],
  },
  {
    rule: "vocab.calque-idiom",
    severity: "warning",
    bad: [
      ["レビューのループを閉じる。", "ループを閉じる"],
      ["このテーブルが真実の源になる。", "真実の源"],
      ["フードの下では同じ関数を呼ぶ。", "フードの下"],
      ["箱から出してすぐ使える。", "箱から出してすぐ"],
    ],
    good: ["ループを抜ける。", "信頼できる唯一の情報源として扱う。", "内部では同じ関数を呼ぶ。"],
  },
  {
    rule: "vocab.calque-word",
    severity: "info",
    bad: [
      ["直近 5 分の窓で集計する。", "窓"],
      ["この比較は安い。", "比較は安い"],
      ["安い処理を先に実行する。", "安い処理"],
      ["呼び出しコストが安く済む。", "呼び出しコストが安く"],
    ],
    good: [
      "窓口へ連絡する。",
      "窓関数を適用する。",
      "ハミング窓を使う。",
      "同窓会に出席する。",
      "この製品は価格が安い。",
    ],
  },
  {
    rule: "vocab.anthropomorphism",
    severity: "info",
    bad: [
      ["修正が画面に届かない。", "修正が画面に届か"],
      ["設定がクライアント側に届いていない。", "設定がクライアント側に届い"],
      ["サーバーが前回の結果を覚えている。", "サーバーが前回の結果を覚えてい"],
      ["計算結果を覚えておく。", "結果を覚えてお"],
    ],
    good: [
      "通知が利用者に届く。",
      "荷物が届かない。",
      "担当者が手順を覚えている。",
      "変更が画面に反映されない。",
    ],
  },
  {
    rule: "vocab.compound-no",
    severity: "info",
    bad: [
      ["テストのプロジェクトを作る。", "テストのプロジェクト"],
      ["通知の機能を追加する。", "通知の機能"],
      ["Debug のビルドを配布する。", "Debug のビルド"],
      ["設定のファイルを読み込む。", "設定のファイル"],
      ["単体のテストを書く。", "単体のテスト"],
    ],
    good: [
      "テストプロジェクトを作る。",
      "通知機能を追加する。",
      "利用者のファイルを読み込む。",
      "テストの結果を確認する。",
    ],
  },
  {
    rule: "vocab.header-heading",
    severity: "warning",
    bad: [
      ["HTTP の見出しを確認する。", "HTTP の見出し"],
      ["リクエスト見出しにトークンを付ける。", "リクエスト見出し"],
      ["Content-Type 見出しを設定する。", "Content-Type 見出し"],
      ["X-Request-Id の見出しを追加する。", "X-Request-Id の見出し"],
      ["見出しファイルを読み込む。", "見出しファイル"],
    ],
    good: [
      "HTTP ヘッダーを確認する。",
      "表の見出しを太字にする。",
      "プルリクエストの見出しを整える。",
      "レスポンスの見出しを数える。",
    ],
  },
];

describe.each(CASES)("$rule", ({ rule, severity, bad, good }) => {
  it.each(bad)("%s を検出する", (text, expected) => {
    const diags = engine.lintText(`${text}\n`).filter((d) => d.ruleId === rule);

    expect(diags.map((d) => d.snippet)).toEqual([expected]);
    expect(diags[0].severity).toBe(severity);
  });

  it.each(good)("%s を検出しない", (text) => {
    expect(snippets(text, rule)).toEqual([]);
  });
});
