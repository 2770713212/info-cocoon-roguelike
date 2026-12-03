# info-cocoon-roguelike

手机竖屏的中文回合制 Roguelike。四种地图布局，三种开局人设，两阶段首领，以及凭证、清场和紧急撤离三种离层结算。

用浏览器打开 `index.html` 即可游玩。将本目录作为 GitHub 仓库的 `main` 分支根目录，并在 **Settings → Pages** 中选择 **Deploy from a branch**、`main` 和 `/ (root)`，即可发布 GitHub Pages。

```sh
node regression.cjs
node test.cjs 600 2001
node test.cjs 600 6201
```

V3 的设计、迁移与测试结果见 [交接与验收](V3交接与验收.md)。`v2-a.html` 至 `v2-d.html` 为 V2 各阶段的独立试玩入口。
