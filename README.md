# assie-dashboard

[assie](https://github.com/gopherconjp/assie) の様子を、スマートフォンから見る画面です。Cloudflare Workers で動きます。

assie の見張り（`assie watch`）が 1 分ごとに送る状態のうち、最後の 1 件だけを持ち、生死・件数・最近のエラー・プロセスのつながりを出します。DM や依頼の本文は受け取りません。

## 自分の Cloudflare に載せる

1. このリポジトリを fork し、`cloudflare.config.ts` の `domains` を自分のドメインに変える。ドメインがなければ、`domains` を消して `workersDev` を `true` にする。
2. Cloudflare のダッシュボードの Workers & Pages で、Workers Builds につなぐ。以後は main が変わるたびに、Cloudflare がビルドしてデプロイする。

   | 項目             | 値                                                                                 |
   | ---------------- | ---------------------------------------------------------------------------------- |
   | Worker の名前    | `assie-dashboard`                                                                  |
   | 本番のブランチ   | `main`（ほかのブランチのビルドは切る）                                             |
   | Build command    | `npx cf build`                                                                     |
   | Deploy command   | `npx cf deploy --prebuilt`                                                         |
   | API トークン     | 「新しいトークンを作成する」（初めはほかの Worker のものが選ばれていることがある） |
   | ビルドキャッシュ | 有効                                                                               |

3. Worker `assie-dashboard` の Access のタブで、すべての通信に Access を付け、許可するメールアドレスを自分だけにする。付けるまで、画面は 403 を返す。
4. Zero Trust の Service credentials でサービストークンを作り、3 の Access アプリケーションに、そのトークンを許す Service Auth のポリシーを足す。
5. assie の README の「様子を画面で見る」に沿って、トークンと画面の URL を見張りに渡す。

画面が動かないときは、ダッシュボードの Worker の Observability で、ログ・トレース・エラーを見られます。設定は `cloudflare.config.ts` にあります。ダッシュボードで変えても、次のデプロイで戻ります。

## 開発

道具は `mise install` で揃います。クローン後に `git config --local core.hooksPath .githooks` を設定してください。コミット前に lint、push 前にテストとビルドが動きます。

```sh
mise run dev    # 手元で動かす（Access のログインは済んだことにする）
mise run test   # Vitest
mise run vrt    # 画面を保存した画像と見比べる（Docker が要る）
mise run vrt:update  # 保存した画像を今の画面で更新する
mise run lint   # oxlint・oxfmt・型の検査
mise run fmt    # oxlint --fix・oxfmt
mise run build  # ビルドと、デプロイの予行（載せない）
```

- コードにはコメントを書かず、なぜそう作ったかを [docs/adr](docs/adr/) に残します。
- 見た目は [Panda CSS](https://panda-css.com) で部品の中に書きます。`styled-system/` は `npm ci` のときに作られます。`panda.config.ts` を変えたら `npx panda codegen` で作り直してください。
- テストは、対象のファイルの横に `*.test.ts` で置きます。
- 見た目を変えたら `mise run vrt:update` で `src/__screenshots__/` の画像を更新し、一緒にコミットしてください。CI で違いが出たときは、実行結果の `playwright-report` で見比べられます。
- `src/report.json` は、assie が送る状態の見本です。assie の `internal/watch/testdata/report.json` と同じ中身にし、形を変えるときは両方を直します。
- Workers Builds が使う Node.js は `.node-version` で決まります。`mise.toml` と揃えてください。
