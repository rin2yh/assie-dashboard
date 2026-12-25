# assie-dashboard

コマンドは `mise run <タスク名>` で動かす。

@mise.toml

## 決まり

- コードにはコメントを書かず、なぜそう作ったかを `docs/adr/` に残す。作りを変える前に、関わる ADR を読む。
- テストは、対象のファイルの横に `*.test.ts` で置く。画像で見比べる検査は `*.vrt.tsx` とする。
- 見た目を変えたら `src/__screenshots__/` の画像を更新し、一緒にコミットする。CI で違いが出たときは、実行結果の `vrt` に差分の画像が入る。
- `src/report.json` は assie の `internal/watch/testdata/report.json` と同じ中身にする。形を変えるときは両方を直す。
- `.node-version` は Workers Builds が使う。`mise.toml` の Node.js と揃える。
- Cloudflare の設定は `cloudflare.config.ts` で変える。ダッシュボードで変えても、次のデプロイで戻る。本番のログ・トレース・エラーは、ダッシュボードの Worker の Observability で見る。
