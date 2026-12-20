# agentsbot-dashboard

reviewbot と fixbot の今の状態を 1 ページで見る画面。どの PR が、誰の何をきっかけに、どの段階まで進み、何が待っているかが分かる。見るだけで、操作はない。

Astro・React・TypeScript・[Astryx](https://github.com/meta/astryx) で作り、静的ファイルとして配る。API の仕様の正本は agentsbot の README「状態の API」。

> private リポジトリの指摘が出るので、家のネットワークの外に出さない。

## 準備

```sh
mise install
pnpm install
```

## 見本データで起動する

```sh
pnpm dev:sample
```

<http://localhost:4321> を開く。本物と同じパスで SSE を返すので、接続やつなぎ直しも本物と同じコードを通る。中身はすべて架空のもの。

次の URL を開くと場面が切り替わる。そのとき画面の接続を一度切るので、3 秒ほど「切断」になってからつなぎ直す。

| URL                   | 場面                                                                                                |
| --------------------- | --------------------------------------------------------------------------------------------------- |
| `/sample/flow`        | 段階が 4 秒ごとに進む（既定）。やり直し・観点の飛び・待ちから実行への移動・結果が出るまでを繰り返す |
| `/sample/busy`        | 実行中・待ち・全種類の結果が並ぶ                                                                    |
| `/sample/idle`        | 何も動いていない。結果だけある                                                                      |
| `/sample/empty`       | 何も動いておらず、結果もない                                                                        |
| `/sample/odd`         | 知らない種類・HTML・危ない URL・長い文字                                                            |
| `/sample/lost-review` | reviewbot だけ 502。fixbot は動き続ける                                                             |
| `/sample/lost`        | 両方 502。ほかの場面に切り替えると、最大 30 秒で自動で戻る                                          |
| `/sample/silent`      | つながるが何も届かない。10 秒で「切断」になる                                                       |

画面を開いたまま切り替えるには、別の端末から `curl http://localhost:4321/sample/lost` を使う。

## 本物の API で起動する

bot が動いているマシンで起動する。`/api/reviewbot/status*` を 8080 に、`/api/fixbot/status*` を 8081 に中継する。

```sh
pnpm dev
```

## 確認

```sh
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test
```

`.fixbot-check` は、fixbot が修正を push する前に走らせる確認。

## ビルドと配り方

```sh
pnpm deploy:edge
```

ビルドして、Caddy のホスト（192.168.0.201）の `/srv/agentsbot-dashboard` に SSH（root）で送る。ビルドや `dist/` の圧縮に失敗したら送らない。接続先は環境変数 `DEPLOY_HOST`（既定は `root@192.168.0.201`）で差し替えられる。

いま手元にあるコードがそのまま出るので、ふだんは `main` を最新にしてから実行する。

`dist/` は静的ファイルだけなので、Caddy のホストに Node.js は要らず、Caddy の再読み込みも要らない。前の版の `_astro/` のファイルは残るが、表示には影響しない。

### Caddy

画面と API を同じホスト名に置く（API に CORS の設定がないため）。agentsbot の README の例に、静的ファイルの配信を足したもの。

```caddy
*.kaji.fyi {
    # tls などは省略

    @outside not remote_ip 192.168.0.0/24 100.64.0.0/10
    handle @outside {
        abort
    }

    @bots host bots.kaji.fyi
    handle @bots {
        @reviewbotStatus path /api/reviewbot/status /api/reviewbot/status/events
        handle @reviewbotStatus {
            uri strip_prefix /api/reviewbot
            reverse_proxy 192.168.0.203:8080
        }
        @fixbotStatus path /api/fixbot/status /api/fixbot/status/events
        handle @fixbotStatus {
            uri strip_prefix /api/fixbot
            reverse_proxy 192.168.0.203:8081
        }
        handle {
            root * /srv/agentsbot-dashboard
            encode zstd gzip
            header Cache-Control no-cache
            file_server
        }
    }
}
```

- `@outside` は必ず残し、ほかの `handle` より上に置く。private リポジトリの指摘が出る画面で、ログインもないので、外からの接続を切っているのはここだけ。`private_ranges` は 100.64.0.0/10（Tailscale などが使う範囲）を含まないので、置き換えには使わない（並べて書くことはできるが、許可する範囲は広がる）
  - `handle` は 1 つだけが実行される。path で絞った `handle` は、下に書いても先に評価されることがあるので、`@outside` と同じ階層には足さず、`handle @bots` の中に足す
  - 100.64.0.0/10 は Tailscale のほか CGNAT などでも使う共有アドレス。tailnet の端末（共有した相手のものを含む）からログインなしで見えるので、見せる端末は Tailscale の ACL で絞る
  - 許可しているのは IPv4 だけで、IPv6 の接続は切れる。Tailscale の IPv6 で使うなら `fd7a:115c:a1e0::/48` を足す
  - Caddy の前に別のプロキシやトンネルを置くと、外からの接続も家の中の IP に見えて効かない。その場合は、そちらでも `bots.kaji.fyi` を通さないようにする
- DNS は、家の中だけで `bots.kaji.fyi` を Caddy のホストに向ける
- HTTPS（HTTP/2）で配る。HTTP/1.1 だと、1 画面で SSE を 2 本使うので、同じブラウザで 4 枚以上開くと接続の上限（6 本）で止まる

## 作りのメモ

- 画面全体を 1 つの island（`src/components/App.tsx`）にしている。分けると React のルートも分かれ、Astryx の `Theme` が届かない
- Astryx はベータ版。`@astryxdesign/core` と `@astryxdesign/theme-neutral` は同じ版にそろえて固定し、上げるときは 2 つ一緒に上げて見た目を確かめる
- `pnpm-workspace.yaml` の `minimumReleaseAge` で、公開から 3 日たっていない版は入らない
- 切れている間は経過時間も止める。進め続けると、今も動いているように見えるため
