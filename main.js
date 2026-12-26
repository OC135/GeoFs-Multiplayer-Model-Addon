// ==UserScript==
// @name         GeoFS Multiplayer Model Changer
// @namespace    https://github.com/OC135/geofs-multiplayer-model-changer
// @version      1.9.0
// @description  機体ID(機体の番号+アクセサリーの数字)に応じて、マルチプレイヤーモデルと増槽などのアクセサリーの表示を切り替える。ほかのプレイヤーを検索してchaseカメラで追尾したり、その人の見た目を自分の画面だけで変えたりする機能つき
// @match        https://geo-fs.com/geofs.php*
// @match        https://*.geo-fs.com/geofs.php*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=geo-fs.com
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    /* ================================================================== *
     *  ★ 設定: ここにマルチプレイヤーモデルを追加する
     *
     *  機体ID = prefix + アクセサリーの数字(accessories の並び順に1文字ずつ)
     *    例) prefix "9201"、アクセサリー3種類で「あり・なし・あり」 → 9201 1 0 1 → "9201101"
     *
     *  prefix       : 機体を決める番号。1〜9で始まる数字(GeoFSがIDを数値として扱うため、先頭の0は消える)。
     *                 アクセサリーの数字と合わせて9桁まで。
     *  name         : 他のプレイヤーの一覧や地図に出る機体名
     *  model        : 3Dモデル(.glb)のURL
     *  modelLow     : (任意) 1km以上離れたときに使う軽量モデルのURL。省略すると model を使う
     *  baseIds      : この機体に乗っているときだけ選べるようにする、GeoFSの機体IDの一覧。
     *                 空 [] にすると、どの機体に乗っていても選べる
     *  aircraftJson : (任意) aircraft.json のURL。脚のノードを自動で探し、脚を上げたときに隠す(脚ドアは対象外)
     *  gearNodes    : (任意) 脚のノード名を直接指定する。指定すると aircraftJson より優先。子のノードも一緒に隠れる
     *  gearDoors    : (任意) 脚ドア。脚を上げたときに閉じた角度へ回す(下げたときはモデルのままの角度に戻す)
     *                 { ノード名: { axis: 回転軸, closed: 閉じたときの角度(度) } }
     *                 axis と角度は、ノードの作りが同じ機体の aircraft.json の値を使う
     *  forceZup     : (任意) その aircraft.json の root に forceZup: true があれば true(gearDoors の軸の向きが変わる)
     *  spinNodes    : (任意) 常に一定の速度で回すノード(ローターやプロペラ)
     *                 [ { node: ノード名, axis: 回転軸, degPerSec: 1秒に回す角度(度) } ]
     *                 axis は .glb の中でのノード自身の軸(X/Y/Z)。逆回りにするときは degPerSec をマイナスにする。
     *                 4枚羽根なら1300くらいまで。それより速いと、コマ送りの都合で止まって見えたり逆に回って見えたりする
     *  hideNodes    : (任意) 常に隠すノード名(出しっぱなしに見える搭乗はしごなど)
     *  accessories  : アクセサリーの一覧。順番がIDの桁の順番になる
     *      あり/なしの2択        { name: "増槽", nodes: ["tankLeft", "tankRight"] }          0=なし 1=あり
     *      何種類かから選ぶ      { name: "兵装", choices: [
     *                                { label: "AIM-120", nodes: ["aim120L", "aim120R"] },    1
     *                                { label: "GBU-12",  nodes: ["gbu12L", "gbu12R"] } ] }   2 (0=なし、最大9種類)
     *      nodes は .glb の中のノード名(Blenderのオブジェクト名)。子のノードも一緒に表示/非表示になる
     *      別の .glb に分かれている場合は、nodes の代わりに model でURLを指定する(choices の中でも使える)
     *                            { name: "増槽", model: "https://.../tank.glb" }
     *      この .glb は、機体と同じ原点・向き・大きさで書き出しておく(機体に合わせた位置のまま書き出す)
     *
     *  ・表示させたい相手にも、同じ設定のこのアドオンを入れてもらう必要がある
     *  ・公開後に prefix や accessories の順番を変えると、古い版の人とIDの意味がずれる。
     *    アクセサリーを足すと桁数も変わるので、そのときは新しい prefix にするのが安全
     * ================================================================== */
    const REPO = "https://raw.githubusercontent.com/OC135/test8/refs/heads/main/";

    const MODEL_LIST = [
        {
            prefix: "9210", name: "Mitsubishi F-2A",
            model: REPO + "multif2a_1.glb",
            gearNodes: ["frontGear", "gearLeft", "gearRight"],
            forceZup: true,
            gearDoors: {   // GeoFS標準のF-16(ID 7)と同じ角度(ドアのノードの作りが同じ)
                gearDoorFront: { axis: "Y", closed: -92 },
                gearDoorLeft: { axis: "Y", closed: 85 },
                gearDoorRight: { axis: "Y", closed: -85 },
            },
            baseIds: [],
            accessories: [
                { name: "パイロン", model: REPO + "multif2ap_1.glb" },
                { name: "増槽(主翼)", model: REPO + "multif2af13_1.glb" },
                { name: "増槽(胴体中央)", model: REPO + "multif2af2_1.glb" },
            ],
        },
        {
            prefix: "9211", name: "Mitsubishi F-15J",
            model: REPO + "multif15j_1.glb",
            gearNodes: ["frontPivot", "pivotL", "pivotR"],
            gearDoors: {   // GeoFSのF-15C(ID 3591)と同じ角度(ドアのノードの作りが同じ)。ほかのドアは元から閉じている
                doorFPivot: { axis: "X", closed: 95 },
                doorFActuator: { axis: "Z", closed: 95 },
                doorLrear: { axis: "Z", closed: -95 },
                doorRrear: { axis: "Z", closed: 95 },
            },
            baseIds: [],
            accessories: [
                { name: "パイロン", model: REPO + "multif15jp_1.glb" },
                { name: "増槽(主翼)", model: REPO + "multif15jf13_1.glb" },
                { name: "増槽(胴体中央)", model: REPO + "multif15jf2_1.glb" },
            ],
        },
        {
            prefix: "9212", name: "Mitsubishi UH-60JA",
            model: REPO + "multiuh60ja_1.glb",   // 脚は固定式なので gearNodes はなし
            spinNodes: [
                { node: "topRotor", axis: "Y", degPerSec: 1080 },    // 上から見て反時計回り
                { node: "tailRotor", axis: "Z", degPerSec: 1080 },   // 下側の羽根が前へ動く向き
            ],
            baseIds: [],
            accessories: [],
        },
        // 機体を増やすときは、上と同じ形でここに足す(prefix は機体ごとに別の番号にする)
    ];

    const MAX_ID_DIGITS = 9;          // これを超えるIDは32bit整数に収まらないおそれがある
    const MAX_IDS_PER_MODEL = 2000;   // 1機体で登録する組み合わせの上限(設定ミスで大量登録しないため)
    const STORAGE_KEY = "geofsMultiplayerModelChanger";

    /* ------------------------------------------------------------------ */

    const log = (...a) => console.log("[MP Model Changer]", ...a);
    const warn = (...a) => console.warn("[MP Model Changer]", ...a);

    /* ------------------------------------------------------------------ *
     *  機体IDの組み立てと登録
     * ------------------------------------------------------------------ */
    const models = [];               // 使える設定だけを整えたもの
    const idTable = new Map();       // 機体ID(文字列) -> { model, digits, hidden, shown }

    const choicesOf = (acc) => acc.choices || [{ label: "あり", nodes: acc.nodes, model: acc.model }];

    // 別ファイルのアクセサリーは、合成したときにこの名前のノードの下にまとめる
    const partNode = (url) => "mmc:" + url;
    const nodesOf = (choice) => (choice.nodes || []).concat(choice.model ? [partNode(choice.model)] : []);
    const partFilesOf = (model) => [...new Set(model.accessories.flatMap((a) => choicesOf(a).map((c) => c.model)).filter(Boolean))];

    // 数字の並び [1,0,1] から、表示するノードと隠すノードを決める
    function nodeStates(model, digits) {
        const all = new Set(model.hideNodes || []), shown = new Set();
        model.accessories.forEach((acc, i) => {
            choicesOf(acc).forEach((c, k) => {
                nodesOf(c).forEach((n) => { all.add(n); if (digits[i] === k + 1) shown.add(n); });
            });
        });
        return { shown: [...shown], hidden: [...all].filter((n) => !shown.has(n)) };
    }

    // アクセサリーの全組み合わせ
    function* combinations(accessories, i = 0, head = []) {
        if (i === accessories.length) { yield head; return; }
        for (let d = 0; d <= choicesOf(accessories[i]).length; d++) yield* combinations(accessories, i + 1, [...head, d]);
    }

    const makeId = (model, digits) => model.prefix + digits.join("");

    function checkConfig(m) {
        const count = m.accessories.reduce((n, a) => n * (choicesOf(a).length + 1), 1);
        if (!/^[1-9]\d*$/.test(m.prefix)) return "prefix は1〜9で始まる数字にしてください";
        if (!m.model) return "model のURLがありません";
        if (m.prefix.length + m.accessories.length > MAX_ID_DIGITS) return "機体IDが" + MAX_ID_DIGITS + "桁を超えます";
        if (m.accessories.some((a) => choicesOf(a).length > 9)) return "1つのアクセサリーの種類は9個までです";
        if (count > MAX_IDS_PER_MODEL) return "組み合わせが多すぎます(" + count + "通り)";
        return null;
    }

    function registerAll() {
        for (const cfg of MODEL_LIST) {
            const m = Object.assign({}, cfg, {
                prefix: String(cfg.prefix),
                accessories: cfg.accessories || [],
                baseIds: (cfg.baseIds || []).map(String),
                gearNodes: cfg.gearNodes || (cfg.aircraftJson ? null : []),   // null = aircraft.json から読み込み中
            });
            let error = checkConfig(m);
            const digitSets = error ? [] : [...combinations(m.accessories)];
            // 1つでも既存のIDと重なる機体は、まるごと登録しない(一部だけ別の機体に見えるのを防ぐ)
            for (const d of digitSets) {
                const id = makeId(m, d);
                if (idTable.has(id)) error = "ID " + id + " が " + idTable.get(id).model.name + " と重複しています";
                else if (geofs.aircraftList[id]) error = "ID " + id + " は既存の機体 " + geofs.aircraftList[id].name + " が使っています";
                if (error) break;
            }
            if (error) { warn("登録しませんでした:", m.name, "-", error); continue; }

            const path = m.model.slice(0, m.model.lastIndexOf("/") + 1);
            for (const d of digitSets) {
                const id = makeId(m, d);
                idTable.set(id, Object.assign({ model: m, digits: d }, nodeStates(m, d)));
                // 機体名の表示(プレイヤー一覧・地図)はGeoFS本体がこの一覧から引く
                geofs.aircraftList[id] = {
                    name: m.name, dir: "", path: path,
                    multiplayerFiles: m.model + "," + (m.modelLow || m.model),
                    community: 0, generic: 0, __mpModelChanger: true,
                };
            }
            models.push(m);
            if (!cfg.gearNodes && m.aircraftJson) loadGearNodes(m);
        }
        log("登録:", models.length + "機体 / " + idTable.size + "ID");
    }

    /* ------------------------------------------------------------------ *
     *  脚のノード名を aircraft.json から集める
     *  (脚の出し入れ・サスペンション・車輪の回転で動くノード。ドア類は除く)
     * ------------------------------------------------------------------ */
    async function fetchDefinition(url) {
        const res = await fetch(url);
        if (!res.ok) throw new Error("HTTP " + res.status);
        let def = await res.json();
        // GeoFSのサーバーの形式({ definition: "base64のJSON" })にも対応
        if (typeof def.definition === "string") {
            def = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(def.definition), (c) => c.charCodeAt(0))));
        }
        return Array.isArray(def) ? def[0] : def;
    }

    async function loadGearNodes(m) {
        try {
            const def = await fetchDefinition(m.aircraftJson);
            const nodes = new Set();
            for (const p of def.parts) {
                const node = p.node || p.name;
                if (/door|hatch|panel/i.test(node) || /door|hatch|panel/i.test(p.name || "")) continue;
                const moves = (p.animations || []).some((a) => a.type !== "hide" &&
                    [].concat(a.value).some((v) => v === "gearPosition" || /(Suspension|Rotation)$/.test(v)));
                if (moves) nodes.add(node);
            }
            m.gearNodes = [...nodes];
        } catch (e) {
            m.gearNodes = [];
            warn("aircraft.json を読めないため、脚は表示したままになります:", m.name, e);
        }
    }

    /* ------------------------------------------------------------------ *
     *  モデルの読み込みとノードの表示切り替え
     * ------------------------------------------------------------------ */
    function setNode(model, name, visible) {
        try { return model.setNodeVisibilityByName(name, visible); } catch (e) { return false; }
    }

    const warnedNodes = new Set();
    function applyAccessories(model, entry) {
        const apply = (n, visible) => {
            const key = entry.model.prefix + "|" + n;
            if (!setNode(model, n, visible) && !warnedNodes.has(key)) {
                warnedNodes.add(key);
                warn("モデルにノードがありません:", entry.model.name, "-", n);
            }
        };
        entry.hidden.forEach((n) => apply(n, false));
        entry.shown.forEach((n) => apply(n, true));
    }

    /*  モデルは一度だけ取得して使い回す。別ファイルのアクセサリーは、このとき本体と1つの .glb に合成する。 */
    function parseGlb(buffer, url) {
        const view = new DataView(buffer);
        if (buffer.byteLength < 20 || view.getUint32(0, true) !== 0x46546C67) throw new Error(".glbファイルではありません: " + url);
        const jsonLength = view.getUint32(12, true);
        const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLength)));
        const binStart = 20 + jsonLength;
        const bin = binStart + 8 <= buffer.byteLength
            ? new Uint8Array(buffer, binStart + 8, view.getUint32(binStart, true)) : new Uint8Array(0);
        disableUnsafeAnisotropy(gltf, url);
        return { gltf, bin };
    }

    /*  「異方性(anisotropy)があるのに法線テクスチャも接線もない」素材が1つでもあると、GeoFSの描画が
     *  エラーで完全に止まる(見ている全員の画面が止まる)ため、その設定だけを取り除く。
     */
    function disableUnsafeAnisotropy(gltf, url) {
        const fixed = new Set();
        for (const mesh of gltf.meshes || []) for (const prim of mesh.primitives) {
            const mat = (gltf.materials || [])[prim.material];
            const ext = mat && mat.extensions;
            if (ext && ext.KHR_materials_anisotropy && !mat.normalTexture && !("TANGENT" in prim.attributes)) {
                delete ext.KHR_materials_anisotropy;
                fixed.add(mat.name);
            }
        }
        if (fixed.size) warn("描画エラーになる素材の異方性を無効にしました:", url, [...fixed]);
    }

    // part を body に足す。番号での参照を、足した先の番号にずらしながら配列をつなぐ
    function mergeGlb(body, part, name) {
        const A = body.gltf, B = part.gltf;
        const own = (B.buffers || []).length;
        if (own > 1 || (own && B.buffers[0].uri)) throw new Error("バッファが分かれた .glb は合成できません");
        const lists = ["accessors", "bufferViews", "images", "materials", "meshes", "nodes", "samplers", "textures"];
        const base = {};
        lists.forEach((k) => { A[k] = A[k] || []; B[k] = B[k] || []; base[k] = A[k].length; });
        const shift = (obj, key, list) => { if (obj && obj[key] !== undefined) obj[key] += base[list]; };
        const extensionsOf = (obj) => Object.values((obj && obj.extensions) || {});

        const binOffset = Math.ceil(body.bin.length / 8) * 8;
        const moveBuffer = (v) => { v.byteOffset = (v.byteOffset || 0) + binOffset; };
        B.bufferViews.forEach((v) => {
            moveBuffer(v);
            extensionsOf(v).forEach((e) => { if (e.buffer !== undefined) moveBuffer(e); });   // meshopt圧縮
        });
        B.accessors.forEach((a) => {
            shift(a, "bufferView", "bufferViews");
            if (a.sparse) { shift(a.sparse.indices, "bufferView", "bufferViews"); shift(a.sparse.values, "bufferView", "bufferViews"); }
        });
        B.images.forEach((x) => shift(x, "bufferView", "bufferViews"));
        B.textures.forEach((t) => {
            shift(t, "sampler", "samplers");
            [t, ...extensionsOf(t)].forEach((x) => shift(x, "source", "images"));                // 拡張はWebPなど
        });
        const shiftTextures = (obj) => Object.entries(obj).forEach(([k, v]) => {
            if (!v || typeof v !== "object") return;
            if (/texture$/i.test(k)) shift(v, "index", "textures");
            shiftTextures(v);
        });
        B.materials.forEach(shiftTextures);
        B.meshes.forEach((m) => m.primitives.forEach((p) => {
            shift(p, "indices", "accessors");
            shift(p, "material", "materials");
            [p.attributes, ...(p.targets || [])].forEach((set) => Object.keys(set).forEach((k) => { set[k] += base.accessors; }));
            extensionsOf(p).forEach((e) => shift(e, "bufferView", "bufferViews"));                // Draco圧縮
        }));
        B.nodes.forEach((n) => {
            shift(n, "mesh", "meshes");
            if (n.children) n.children = n.children.map((c) => c + base.nodes);
            delete n.skin; delete n.camera;   // アクセサリーでは使わない
            if (n.extensions) delete n.extensions.KHR_lights_punctual;
        });
        const roots = B.scenes[B.scene || 0].nodes.map((n) => n + base.nodes);
        lists.forEach((k) => { for (const x of B[k]) A[k].push(x); });
        A.scenes[A.scene || 0].nodes.push(A.nodes.push({ name: name, children: roots }) - 1);

        ["extensionsUsed", "extensionsRequired"].forEach((k) => {
            const all = new Set([...(A[k] || []), ...(B[k] || [])]);
            if (all.size) A[k] = [...all];
        });
        lists.forEach((k) => { if (!A[k].length) delete A[k]; });
        const bin = new Uint8Array(binOffset + part.bin.length);
        bin.set(body.bin);
        bin.set(part.bin, binOffset);
        body.bin = bin;
        A.buffers = [{ byteLength: bin.length }];
    }

    function writeGlb({ gltf, bin }) {
        const json = new TextEncoder().encode(JSON.stringify(gltf));
        const pad4 = (n) => (4 - n % 4) % 4;
        const jsonLength = json.length + pad4(json.length), binLength = bin.length + pad4(bin.length);
        const u32 = (...n) => new Uint32Array(n);
        return new Blob([
            u32(0x46546C67, 2, 12 + 8 + jsonLength + 8 + binLength),
            u32(jsonLength, 0x4E4F534A), json, new Uint8Array(pad4(json.length)).fill(0x20),
            u32(binLength, 0x004E4942), bin, new Uint8Array(pad4(bin.length)),
        ], { type: "model/gltf-binary" });
    }

    async function fetchGlb(url) {
        for (let attempt = 1; ; attempt++) {
            try {
                const res = await fetch(url);
                if (!res.ok) throw new Error("HTTP " + res.status);
                return parseGlb(await res.arrayBuffer(), url);
            } catch (e) {
                if (attempt === 3) throw e;
                await new Promise((r) => setTimeout(r, 2000 * attempt));
            }
        }
    }

    async function buildModel(model, url) {
        const partUrls = partFilesOf(model);
        const [body, ...parts] = await Promise.all([
            fetchGlb(url),
            // アクセサリーが読めなくても、機体だけは表示する
            ...partUrls.map((u) => fetchGlb(u).catch((e) => { warn("アクセサリーを読めません:", u, e); return null; })),
        ]);
        parts.forEach((part, i) => {
            if (part) mergeGlb(body, part, partNode(partUrls[i]));
        });
        return URL.createObjectURL(writeGlb(body));
    }

    const RETRY_MS = 30000;
    const files = new Map();   // 機体の番号+URL -> { ready: 読み込みに使うURL(準備中・失敗中は null), promise }

    function prepareFile(model, url) {
        const key = model.prefix + "|" + url;
        let file = files.get(key);
        if (!file) {
            file = { ready: null };
            files.set(key, file);
            file.promise = buildModel(model, url).then((ready) => { file.ready = ready; }, (e) => {
                warn("モデルを読めません:", url, e);
                setTimeout(() => files.delete(key), RETRY_MS);   // 少し待ってから取り直す
            });
        }
        return file;
    }

    // 脚ドアを開(モデルのままの角度)か閉のどちらかにする。回し方はGeoFS本体が自機のノードを動かすときと同じ
    function poseGearDoors(model, config, closed) {
        for (const [name, door] of Object.entries(config.gearDoors || {})) {
            const node = model.getNode(name);
            if (!node) { warn("モデルにドアのノードがありません:", name); continue; }
            const angle = closed ? door.closed * Math.PI / 180 : 0;
            geofs.api.setNodeRotationTranslationScale(node, M33["rotation" + door.axis](M33.identity(), angle), [0, 0, 0], [1, 1, 1], !!config.forceZup);
        }
    }

    /*  脚の表示は、普通の機体と同じくGeoFS本体が判定する。
     *  本体は、受信した脚の値が変わると setNodeVisibilityByName("gear", 値) を呼ぶ。
     *  この機体には "gear" という名前のノードがないので、その呼び出しを gearNodes に置き換える。
     *  (アクセサリーの変更でモデルが入れ替わったときの反映は、installHooks の updateModel で行う)
     *  gearState は近距離用・遠距離用モデルで共有し、距離でモデルが切り替わっても脚の状態を保つ。
     */
    function linkGear(model, entry, gearState) {
        const original = model.setNodeVisibilityByName;
        const apply = (visible) => {
            entry.model.gearNodes.forEach((n) => original.call(model, n, visible));
            poseGearDoors(model, entry.model, !visible);
        };
        model.setNodeVisibilityByName = function (name, visible) {
            const nodes = entry.model.gearNodes;
            if (name !== "gear" || (nodes && !nodes.length)) return original.apply(model, arguments);
            if (visible === undefined) return false;
            gearState.visible = visible;
            if (!nodes || !model.isReady()) return false;   // 準備中。準備ができたときに反映し、本体も次の受信でもう一度呼ぶ
            gearState.models.forEach((m) => { if (m.isReady()) m.__mmcApplyGear(visible); });
            return true;
        };
        model.__mmcApplyGear = apply;
        model.__mmcGearState = gearState;
        gearState.models.push(model);
    }

    /*  回転: 描画のたびに、経過時間から角度を決めて回す(コマ数が変わっても速さは一定)。
     *  エンジンやポーズの状態には関係なく回り続ける
     */
    const spinning = new Set();

    function startSpin(model, config) {
        const nodes = (config.spinNodes || []).map((s) => ({ s, node: model.getNode(s.node) }));
        nodes.filter((n) => !n.node).forEach((n) => warn("モデルに回転させるノードがありません:", config.name, "-", n.s.node));
        const found = nodes.filter((n) => n.node);
        if (found.length) spinning.add({ model, nodes: found });
    }

    function spinAll() {
        const seconds = performance.now() / 1000;
        for (const item of spinning) {
            const inner = item.model._model;
            if (item.model.destroyed || !inner || inner.isDestroyed()) { spinning.delete(item); continue; }
            for (const { s, node } of item.nodes) {
                const angle = (seconds * s.degPerSec % 360) * Math.PI / 180;
                const rotation = Cesium.Matrix3["fromRotation" + s.axis](angle);
                node.matrix = Cesium.Matrix4.multiplyByMatrix3(node.originalMatrix, rotation, new Cesium.Matrix4());
            }
        }
    }

    function createModel(url, entry, gearState) {
        const model = new geofs.api.Model(url, {
            justLoad: true, shadows: window.SHADOWS_CAST, incrementallyLoadTextures: false,
        });
        linkGear(model, entry, gearState);
        // 描画の準備ができた時点で切り替えるので、余分なアクセサリーが一瞬見えることはない
        Promise.resolve(model.loadedPromise).then(() => model.getReadyPromise()).then(() => {
            if (model.destroyed) return;
            applyAccessories(model, entry);
            startSpin(model, entry.model);
            if (gearState.visible !== undefined && entry.model.gearNodes) model.__mmcApplyGear(gearState.visible);
        }).catch((e) => warn("モデルの準備に失敗:", url, e));
        return model;
    }

    // 近距離用・遠距離用の2つ(GeoFS本体の loadModels と同じ並び)。
    // 準備中は空の配列を返す。GeoFS本体は、空の間は受信のたびに呼び直してくれる
    // gearVisible: 今の脚の状態。アクセサリーの変更でモデルを読み込み直しても、最初から正しい状態で表示する
    function createModels(entry, gearVisible) {
        const m = entry.model;
        const near = prepareFile(m, m.model), far = prepareFile(m, m.modelLow || m.model);
        if (!near.ready || !far.ready) return [];
        const gearState = { visible: gearVisible, models: [] };
        return [createModel(near.ready, entry, gearState), createModel(far.ready, entry, gearState)];
    }

    /* ------------------------------------------------------------------ *
     *  自分が送る機体ID
     *  乗っている機体(操縦・計器・自分の画面の見た目)は変えず、送信の間だけIDを差し替える
     * ------------------------------------------------------------------ */
    let settings = {};   // 乗っている機体のID -> { prefix, acc: { prefix: [数字...] } }
    try { settings = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch (e) { /* 保存なしで動かす */ }
    const save = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch (e) { /* 同上 */ } };

    function currentBaseId() {
        const inst = geofs.aircraft && geofs.aircraft.instance;
        return inst && inst.aircraftRecord ? String(inst.aircraftRecord.id) : "";
    }
    const usableModels = (baseId) => models.filter((m) => !m.baseIds.length || m.baseIds.includes(baseId));

    function digitsOf(baseId, m) {
        const saved = (settings[baseId] && settings[baseId].acc && settings[baseId].acc[m.prefix]) || [];
        return m.accessories.map((a, i) => (saved[i] >= 0 && saved[i] <= choicesOf(a).length ? saved[i] : 0));
    }

    // 今送るべき機体ID。何も選んでいなければ null(GeoFS本来のIDのまま)
    function selectedId() {
        const baseId = currentBaseId();
        const s = settings[baseId];
        const m = s && usableModels(baseId).find((x) => x.prefix === s.prefix);
        return m ? makeId(m, digitsOf(baseId, m)) : null;
    }

    /* ------------------------------------------------------------------ *
     *  GeoFS本体へのフック
     * ------------------------------------------------------------------ */
    function installHooks() {
        const origLoad = multiplayer.loadModels;
        multiplayer.loadModels = function (id) {
            const entry = idTable.get(String(id));
            return entry ? createModels(entry, incomingGear) : origLoad.apply(this, arguments);
        };

        // 受信した脚の値。GeoFS 4 は st.ge、GeoFS 3.9 は st.gr で送ってくる(どちらも 1=下げ、0=上げ)
        const gearOf = (st) => (st ? (st.ge !== undefined ? st.ge : st.gr) : undefined);

        // アクセサリーを変えると機体IDが変わり、モデルが入れ替わる。GeoFS 3.9 はこのとき「前回の脚の状態」を
        // 忘れないため、新しいモデルに脚の状態を反映しない。そこで、受信のたびに今のモデルの状態を合わせる。
        let incomingGear;   // loadModels には機体IDしか渡されないので、呼び出し元のここで控えておく
        const origUpdateModel = multiplayer.User.prototype.updateModel;
        multiplayer.User.prototype.updateModel = function (update) {
            incomingGear = gearOf(update && update.st);
            try {
                const r = origUpdateModel.apply(this, arguments);
                const state = this.model && this.model.__mmcGearState;
                if (state && incomingGear !== undefined && state.visible !== incomingGear) this.model.setNodeVisibilityByName("gear", incomingGear);
                return r;
            } finally { incomingGear = undefined; }
        };

        // 検索と追尾のために、最後に届いた位置を控える。fromMap は約10秒ごとの地図用のデータ(全世界)、
        // それ以外は約1秒ごとのデータ(自機の周りのプレイヤーだけ)
        const origUpdateUsers = multiplayer.updateUsers;
        multiplayer.updateUsers = function () {
            countReceived();
            return origUpdateUsers.apply(this, arguments);
        };
        const origUserUpdate = multiplayer.User.prototype.update;
        multiplayer.User.prototype.update = function (update, fromMap) {
            if (update && update.co) this.__mmcCo = update.co;
            if (!fromMap) this.__mmcLive = received.total;
            if (!update) return origUserUpdate.apply(this, arguments);
            this.__mmcAircraft = update.ac;
            const look = looks.get(String(this.id));
            // 操縦を共有している相手のIDを変えると自機まで変わるため、そのときは差し替えない
            if (!look || this.isPeer) return origUserUpdate.apply(this, arguments);
            // 塗装番号(lv)は元の機体のものなので渡さない
            const changed = Object.assign({}, update, { ac: Number(makeId(look.model, look.digits)), st: Object.assign({}, update.st, { lv: undefined }) });
            return origUserUpdate.call(this, changed, fromMap);
        };

        // 追尾中のプレイヤーは、自機から遠くても近距離用のモデルで表示する
        const origLod = multiplayer.User.prototype.getLOD;
        multiplayer.User.prototype.getLOD = function () {
            const lod = origLod.apply(this, arguments);
            const far = lod > 1 || this.distance >= multiplayer.labelVisibilityRange;
            return chase.id !== null && String(this.id) === chase.id && far ? 1 : lod;
        };

        geofs.api.viewer.scene.preRender.addEventListener(spinAll);

        const origCamera = geofs.camera.update;
        geofs.camera.update = function () {
            const position = updateChase();
            if (!position) return origCamera.apply(this, arguments);
            // 本体のchaseカメラは「自機の位置」へ向く。計算の間だけ、その位置を対象のプレイヤーに置き換える
            const inst = geofs.aircraft.instance, own = inst.llaLocation;
            inst.llaLocation = position;
            try { return origCamera.apply(this, arguments); }
            finally { inst.llaLocation = own; }
        };

        const origSend = multiplayer.sendUpdate;
        multiplayer.sendUpdate = function () {
            const inst = geofs.aircraft.instance;
            const id = selectedId();
            // 操縦の共有中は、相手が同じ機体を読み込めるように本来のIDを送る
            const sharing = multiplayer.flightSharing && multiplayer.flightSharing.status;
            if (!id || sharing || !inst || !inst.aircraftRecord) return origSend.apply(this, arguments);
            const record = inst.aircraftRecord, realId = record.id, livery = inst.liveryId;
            record.id = id;
            inst.liveryId = null;   // 元の機体の塗装番号が、差し替えたモデルに貼られないようにする
            try { return origSend.apply(this, arguments); }
            finally { record.id = realId; inst.liveryId = livery; }
        };

        // 登録より前に受信していたプレイヤーは、機体名が "unknown" のままなので引き直させる
        Object.values(multiplayer.users).forEach((u) => {
            if (idTable.has(String(u.aircraft))) { u.removeModels(); u.aircraftName = null; }
        });
    }

    /* ------------------------------------------------------------------ *
     *  プレビュー: 他の人から見えるモデルを、自機の右前に置いて確認する(自分の画面だけ)
     * ------------------------------------------------------------------ */
    let preview = null;
    let previewOn = false;
    let previewToken = 0;   // 古い読み込みの結果を無視するための番号
    let previewTimer = null;

    function removePreview() {
        previewToken++;
        if (preview) { preview.destroy(); preview = null; }
        clearInterval(previewTimer);
    }

    function showPreview() {
        const entry = idTable.get(selectedId());
        removePreview();
        if (!entry) return;
        const token = previewToken;
        const file = prepareFile(entry.model, entry.model.model);
        file.promise.then(() => {
            if (token !== previewToken || !file.ready) return;   // 待っている間に消された・別の設定になった
            const inst = geofs.aircraft.instance;
            const lla = inst.llaLocation, htr = inst.htr;
            const dir = (htr[0] + 30) * Math.PI / 180;
            const dist = Math.max(30, (inst.boundingSphereRadius || 0) * 3);
            const pos = [
                lla[0] + dist * Math.cos(dir) / 111320,
                lla[1] + dist * Math.sin(dir) / (111320 * Math.cos(lla[0] * Math.PI / 180)),
                lla[2],
            ];
            // 脚は自機の操作に合わせる。1 != position は、GeoFS本体が脚の値を送信するときと同じ判定
            const gearVisible = () => 1 != window.controls.gear.position;
            const model = preview = createModel(file.ready, entry, { visible: gearVisible(), models: [] });
            previewTimer = setInterval(() => model.setNodeVisibilityByName("gear", gearVisible()), 200);
            Promise.resolve(model.loadedPromise).then(() => {
                if (model.destroyed) return;
                model.setPositionOrientationAndScale(pos, [htr[0] + 60, 0, 0], null);
                model.addToWorld();
            });
        });
    }

    /* ------------------------------------------------------------------ *
     *  追尾: 選んだプレイヤーを、GeoFSのchaseカメラで見続ける
     *  カメラの位置はその場に置いたまま(マウスで動かせる)、向きだけを対象へ向ける。
     *  moveWith をONにすると、対象との位置関係を保ったままカメラも一緒に動く
     * ------------------------------------------------------------------ */
    const LIVE_MS = 10000;   // 受信は続いているのに、この時間その人のデータが来なければ見失ったとみなす
    // 受信が続いていた時間の合計。ポーズや通信の途切れで止まっていた時間は数えない(その間に見失ったことにしない)
    const received = { total: 1, at: 0 };
    function countReceived() {
        const now = Date.now();
        received.total += Math.min(now - received.at, 2000);
        received.at = now;
    }
    const chase = { id: null, name: "", moveWith: false, last: null, onChange: () => {} };

    /*  見た目の変更: プレイヤーのID -> { model, digits }。
     *  受信したデータの機体IDを読み替えるだけなので、自分の画面でだけ変わる(相手やほかの人には影響しない)
     */
    const looks = new Map();

    function setLook(user, look) {
        const id = String(user.id);
        if (look) looks.set(id, look); else looks.delete(id);
        user.visibleGear = null;   // GeoFS 3.9 は機体が変わっても前の脚の状態を覚えているため、忘れさせる
    }

    // 相手が本当に乗っている機体の名前
    function realAircraftName(user) {
        const info = geofs.aircraftList[user.__mmcAircraft];
        return (info && info.name) || user.aircraftName || "不明";
    }

    const userName = (u) => u.callsign || (u.lastUpdate && u.lastUpdate.cs) || "(名前なし)";
    const isLive = (u) => !!u.__mmcLive && received.total - u.__mmcLive < LIVE_MS;
    // 画面に描かれている位置(補間済み)。モデルがまだなければ、最後に届いた位置
    const positionOf = (u) => (u.model && u.currentInterpolatedCoord) || u.__mmcCo || (u.lastUpdate && u.lastUpdate.co);
    const cameraMode = (name) => geofs.camera.modes.find((m) => m && m.name === name);

    // カメラを動かす。地面の下には入れない
    function moveCamera(lla) {
        const viewer = geofs.api.viewer;
        const ground = viewer.scene.globe.getHeight(Cesium.Cartographic.fromDegrees(lla[1], lla[0]));
        const height = typeof ground === "number" ? Math.max(lla[2], ground + 2) : lla[2];
        geofs.camera.cam.position = Cesium.Cartesian3.fromDegrees(lla[1], lla[0], height);
    }

    // カメラの更新のたびに呼ばれる。追尾中なら対象の位置 [緯度, 経度, 高度] を返す
    function updateChase() {
        if (chase.id === null) return null;
        if (geofs.camera.currentModeName !== "chase") { stopChase("カメラが切り替わったため、追尾をやめました。"); return null; }
        const user = multiplayer.users[chase.id];
        if (!user || !isLive(user)) { stopChase(chase.name + " を見失ったため、追尾をやめました。"); return null; }
        const position = positionOf(user).slice(0, 3);
        if (chase.moveWith && chase.last) {
            const cam = geofs.api.getCameraLla(geofs.camera.cam);
            moveCamera(cam.map((v, i) => v + position[i] - chase.last[i]));
        }
        chase.last = position;
        return position;
    }

    function startChase(user) {
        const mode = cameraMode("chase");
        if (!mode) return;
        chase.id = String(user.id);
        chase.name = userName(user);
        chase.last = null;
        if (geofs.camera.currentModeName !== "chase") geofs.camera.set(mode.mode);
        chase.onChange("");
    }

    function stopChase(message) {
        chase.id = null;
        chase.last = null;
        // 見失ったときや解除したときは自機のカメラに戻す。別のカメラに切り替えたときはそのままにする
        if (geofs.camera.currentModeName === "chase" && cameraMode("follow")) geofs.camera.set(cameraMode("follow").mode);
        chase.onChange(message);
    }

    // カメラを対象の後方・少し右上へ移す
    function moveNearTarget() {
        const user = chase.id !== null && multiplayer.users[chase.id];
        if (!user) return;
        const co = positionOf(user);
        const sphere = user.model && user.model.isReady() && user.model._model.boundingSphere;
        const back = Math.min(150, Math.max(25, sphere ? sphere.radius * 2.5 : 40)), right = back * 0.25;
        const heading = co[3] * Math.PI / 180;
        const north = -back * Math.cos(heading) - right * Math.sin(heading);
        const east = -back * Math.sin(heading) + right * Math.cos(heading);
        moveCamera([co[0] + north / 111320, co[1] + east / (111320 * Math.cos(co[0] * Math.PI / 180)), co[2] + back * 0.2]);
        chase.last = co.slice(0, 3);
    }

    // コールサインか機体名に、入力した語がすべて含まれるプレイヤーを、近い順に返す
    const normalize = (text) => String(text).normalize("NFKC").toLowerCase();
    function searchPlayers(query) {
        const words = normalize(query).split(/\s+/).filter(Boolean);
        const own = geofs.aircraft.instance.llaLocation;
        return Object.values(multiplayer.users)
            .filter((u) => !u.isTraffic && positionOf(u))
            .filter((u) => { const text = normalize(userName(u) + " " + realAircraftName(u) + " " + (u.aircraftName || "")); return words.every((w) => text.includes(w)); })
            .map((user) => ({ user, live: isLive(user), km: geofs.utils.llaDistanceInMeters(positionOf(user), own, own) / 1000 }))
            .sort((a, b) => b.live - a.live || a.km - b.km);
    }

    const row = (label, input) => el("label", { style: "display:flex;align-items:center;justify-content:space-between;gap:12px;margin:10px 0;cursor:pointer;" }, label, input);

    function modelSelect(list, selected, emptyLabel, onChange) {
        const select = el("select", { style: "flex:1;min-width:0;" }, el("option", { value: "", textContent: emptyLabel }),
            ...list.map((m) => el("option", { value: m.prefix, textContent: m.name })));
        select.value = selected ? selected.prefix : "";
        select.addEventListener("change", () => onChange(list.find((m) => m.prefix === select.value) || null));
        return select;
    }

    // アクセサリーごとの入力欄。変更されたら onChange(新しい数字の並び) を呼ぶ
    function accessoryRows(model, digits, onChange) {
        const set = (i, v) => onChange(digits.map((d, k) => (k === i ? v : d)));
        return model.accessories.map((acc, i) => {
            let input;
            if (acc.choices) {
                input = el("select", {}, el("option", { value: "0", textContent: "なし" }),
                    ...acc.choices.map((c, k) => el("option", { value: String(k + 1), textContent: c.label })));
                input.value = String(digits[i]);
                input.addEventListener("change", () => set(i, Number(input.value)));
            } else {
                input = el("input", { type: "checkbox", checked: digits[i] === 1 });
                input.addEventListener("change", () => set(i, input.checked ? 1 : 0));
            }
            return row(acc.name, input);
        });
    }

    const MAX_RESULTS = 20;

    function buildChaseUI() {
        const input = el("input", { type: "search", placeholder: "コールサインか機体名で検索", style: "width:100%;box-sizing:border-box;padding:6px 8px;font-size:14px;" });
        const list = el("div", { style: "max-height:240px;overflow-y:auto;margin:6px 0;" });
        const status = el("div", { style: "font-size:12px;line-height:1.5;margin:6px 0;" });
        const moveWith = el("input", { type: "checkbox" });
        const near = el("button", { type: "button", className: "mdl-button mdl-js-button mdl-button--raised", textContent: "近くへ移動" });
        const stop = el("button", { type: "button", className: "mdl-button mdl-js-button", textContent: "追尾をやめる" });
        const controls = el("div", {}, row("相手の動きに合わせてカメラも動かす", moveWith), near, stop);
        let message = "";

        // 選んだプレイヤーの見た目を変える欄
        const editor = el("div", { style: "display:none;margin:8px 0;padding:4px 10px;border:1px solid rgba(0,0,0,.2);border-radius:4px;" });
        let editing = null;   // 見た目を変えているプレイヤーのID

        function renderEditor() {
            const user = editing !== null && multiplayer.users[editing];
            editor.style.display = user ? "" : "none";
            editor.textContent = "";
            if (!user) { editing = null; return; }
            const look = looks.get(editing);
            const apply = (next) => { setLook(user, next); renderEditor(); render(); };
            editor.append(
                el("div", { textContent: userName(user) + " の見た目(自分の画面だけで変わります)", style: "font-size:13px;margin-top:6px;overflow-wrap:anywhere;" }),
                row("モデル", modelSelect(models, look && look.model, "元のまま", (m) => apply(m ? { model: m, digits: m.accessories.map(() => 0) } : null))),
                ...(look ? accessoryRows(look.model, look.digits, (digits) => apply({ model: look.model, digits })) : []));
        }

        const rows = new Map();   // 更新中のクリックが外れないよう、行の要素は使い回す
        function rowOf(id) {
            if (!rows.has(id)) {
                const name = el("span", { style: "min-width:0;overflow-wrap:anywhere;" }), distance = el("span", { style: "white-space:nowrap;" });
                const button = el("button", { type: "button", style: "display:flex;flex:1;min-width:0;justify-content:space-between;gap:8px;padding:6px 8px;border:0;background:transparent;text-align:left;font-size:13px;color:inherit;" }, name, distance);
                const look = el("button", { type: "button", textContent: "モデル変更", title: "この人の見た目を変える", style: "flex:none;margin:4px 0;padding:2px 6px;border:1px solid rgba(0,0,0,.3);border-radius:3px;background:transparent;font-size:11px;color:inherit;cursor:pointer;" });
                const element = el("div", { style: "display:flex;align-items:center;gap:4px;padding-right:4px;border-bottom:1px solid rgba(0,0,0,.12);" }, button, look);
                button.addEventListener("click", () => { const u = multiplayer.users[id]; if (u && isLive(u)) startChase(u); });
                look.addEventListener("click", () => { editing = editing === id ? null : id; renderEditor(); render(); });
                rows.set(id, { element, name, distance, button, look });
            }
            return rows.get(id);
        }

        function render() {
            const found = searchPlayers(input.value);
            const shown = found.slice(0, MAX_RESULTS);
            const buttons = shown.map(({ user, live, km }) => {
                const id = String(user.id), r = rowOf(id), look = looks.get(id);
                r.name.textContent = userName(user) + " / " + realAircraftName(user) + (look ? " → " + look.model.name : "");
                r.distance.textContent = km < 10 ? km.toFixed(1) + "km" : Math.round(km) + "km";
                r.button.disabled = !live;
                r.button.title = live ? "この人を追尾する" : "遠すぎて追尾できません";
                r.button.style.cursor = live ? "pointer" : "default";
                r.look.style.display = live || look ? "" : "none";
                r.look.style.fontWeight = editing === id ? "bold" : "normal";
                r.element.style.opacity = live ? "1" : "0.45";
                r.element.style.background = id === chase.id ? "rgba(255,193,7,.45)" : "transparent";
                return r.element;
            });
            if (editing !== null && !multiplayer.users[editing]) renderEditor();
            if (buttons.length !== list.children.length || buttons.some((b, i) => list.children[i] !== b)) list.replaceChildren(...buttons);
            for (const id of rows.keys()) if (!multiplayer.users[id]) rows.delete(id);

            const count = !found.length ? "見つかりませんでした。" : found.length > shown.length ? found.length + "人中、近い" + shown.length + "人を表示しています。" : found.length + "人";
            status.textContent = chase.id !== null ? chase.name + " を追尾中" : message || count + (shown.some((r) => !r.live) ? " 薄い行は遠すぎて追尾できない人です。" : "");
            controls.style.display = chase.id !== null ? "" : "none";
        }

        input.addEventListener("input", () => { message = ""; render(); });
        input.addEventListener("keydown", (e) => {   // Enterで、いちばん近い人を追尾する
            if (e.key !== "Enter" || e.isComposing) return;
            const first = searchPlayers(input.value).find((r) => r.live);
            if (input.value.trim() && first) startChase(first.user);
        });
        moveWith.addEventListener("change", () => { chase.moveWith = moveWith.checked; });
        near.addEventListener("click", moveNearTarget);
        stop.addEventListener("click", () => stopChase(""));
        chase.onChange = (text) => { message = text; render(); };
        setInterval(() => { if (list.offsetParent) render(); }, 1000);   // パネルを開いている間だけ更新
        render();
        return el("div", {}, input, list, status, editor, controls);
    }

    /* ------------------------------------------------------------------ *
     *  パネル
     * ------------------------------------------------------------------ */
    function el(tag, props, ...children) {
        const e = Object.assign(document.createElement(tag), props || {});
        e.append(...children);
        return e;
    }

    function buildUI() {
        const button = el("button", { className: "mdl-button mdl-js-button geofs-f-standard-ui", textContent: "MP Model", title: "マルチプレイヤーモデルを変更" });
        button.setAttribute("data-toggle-panel", ".mmc-panel");
        const aircraftButton = document.querySelector('button[data-toggle-panel=".geofs-aircraft-list"]');
        if (aircraftButton) aircraftButton.after(button);
        else document.body.appendChild(button);

        const body = el("div");
        const heading = (text) => el("h3", { textContent: text, style: "font-size:20px;line-height:1.4;margin:16px 0 8px;" });
        const panel = el("div", { className: "geofs-list geofs-toggle-panel mmc-panel" },
            heading("マルチプレイヤーモデル"), body);
        panel.setAttribute("data-noblur", "true");
        panel.style.padding = "0 16px 16px";
        panel.style.boxSizing = "border-box";
        panel.style.maxWidth = "380px";
        const stop = (e) => e.stopPropagation();   // 入力中のキー操作が機体の操縦に伝わらないようにする
        panel.addEventListener("keydown", stop);
        panel.addEventListener("keyup", stop);
        (document.querySelector(".geofs-ui-left") || document.body).appendChild(panel);

        panel.append(heading("プレイヤーを追尾"), buildChaseUI());

        function render() {
            const baseId = currentBaseId();
            const list = usableModels(baseId);
            const s = settings[baseId] || {};
            const m = list.find((x) => x.prefix === s.prefix);
            body.textContent = "";

            const current = geofs.aircraftList[baseId];
            const rec = geofs.aircraft.instance.aircraftRecord;
            body.append(el("div", { textContent: "乗っている機体: " + ((current && current.name) || (rec && rec.name) || "不明") + " (ID " + baseId + ")" }));
            if (!list.length) {
                body.append(el("p", { textContent: "この機体用のモデルは登録されていません。設定の baseIds にこのIDを足すと選べます。" }));
                return;
            }

            const change = (fn) => { fn(); save(); render(); if (previewOn) showPreview(); };
            const store = () => (settings[baseId] = settings[baseId] || { prefix: "", acc: {} });

            body.append(row("モデル", modelSelect(list, m, "変更しない", (x) => change(() => { store().prefix = x ? x.prefix : ""; }))));
            if (!m) return;

            const digits = digitsOf(baseId, m);
            body.append(...accessoryRows(m, digits, (next) => change(() => { store().acc[m.prefix] = next; })));

            const previewButton = el("button", {
                className: "mdl-button mdl-js-button mdl-button--raised", type: "button",
                textContent: previewOn ? "プレビューを消す" : "自機の前に表示して確認",
            });
            previewButton.addEventListener("click", () => { previewOn = !previewOn; if (previewOn) showPreview(); else removePreview(); render(); });
            body.append(
                el("div", { textContent: "送信する機体ID: " + m.prefix + (digits.length ? "-" + digits.join("") : ""), style: "margin:12px 0;font-weight:bold;" }),
                previewButton);
        }

        render();
        // 機体を乗り換えたら、選べるモデルを作り直す
        let lastBase = currentBaseId();
        setInterval(() => {
            const now = currentBaseId();
            if (now === lastBase) return;
            lastBase = now;
            previewOn = false;
            removePreview();
            render();
        }, 1000);
    }

    /* ------------------------------------------------------------------ *
     *  起動
     * ------------------------------------------------------------------ */
    const timer = setInterval(() => {
        const g = window.geofs;
        if (!(g && g.aircraft && g.aircraft.instance && g.aircraft.instance.aircraftRecord && g.aircraftList && g.api && g.api.Model &&
              window.multiplayer && multiplayer.User && multiplayer.loadModels && document.querySelector(".geofs-ui-left"))) return;
        clearInterval(timer);
        registerAll();
        installHooks();
        buildUI();
    }, 500);
})();
