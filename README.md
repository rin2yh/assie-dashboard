# assie-dashboard

[assie](https://github.com/gopherconjp/assie) の様子を、スマートフォンから見る画面です。Cloudflare Workers で動きます。

assie の見張り（`assie watch`）が 30 秒ごとに送る状態のうち、最後の 1 件だけを持ち、生死・件数・最近のエラーとその状態・プロセスのつながりを出します。DM や依頼の本文は受け取りません。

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

## 手元で動かす

```sh
mise install
git config --local core.hooksPath .githooks
mise run dev
```
