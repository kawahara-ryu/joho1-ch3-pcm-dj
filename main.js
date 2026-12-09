/**
 * 音のデジタル化とPCM脱力DJブース (main.js)
 * 高校「情報I」第3章 体験ラボ
 * - 過去問DB（2025第1回共テ模試 第2問A ＆ 教科書p.76-77）準拠
 * - LEGO部品（LegoSoundEngine / LegoUI）＋ Web Audio API リアルPCM劣化音試聴エンジン
 */

const sound = new LegoSoundEngine({
    bgmTitleSrc: './bgm_title.mp3',
    bgmMainSrc: './bgm_main.mp3',
    titleVol: 0.28,
    mainVol: 0.22
});

const appState = {
    screen: 'title',
    stage: 1,
    score: 0,
    combo: 0,
    maxCombo: 0,
    waveMode: 'preset', // 'preset' | 'mixer' | 'draw'
    mixerAmp: 0.70,
    mixerFreq: 2,
    customWave: Array.from({ length: 64 }, (_, i) => 0.5 + 0.32 * Math.sin((i / 63) * Math.PI * 2 * 2)),
    st1Freq: 10,
    st2Bits: 3,
    st3Mode: 'order', // 'order' | 'read12' | 'decode'
    st3Freq: 10,
    st3Bits: 3,
    read12Idx: 0,
    read12Vals: [0, 0, 0, 0],
    read12Hint: false,
    decodeIdx: 0,
    decodeVals: [0, 0, 0, 0],
    mockSetIdx: 0,
    mockGuideMode: 'off', // 'off' | 'high' | 'low' | 'both'
    mockRescueOpen: false,
    mockHintOpen: {},
    mockAnswers: {},
    mockShuffled: [],
    st4SourceHz: 4,
    st4SampleHz: 12,
    st5Mode: 'calc', // 'calc' | 'drill'
    st5: {
        freq: 44100,
        bits: 16,
        ch: 2,
        sec: 180,
        codec: 'WAV' // 'WAV' | 'MP3'
    },
    drillIdx: 0,
    drillSelections: [null, null, null, null, null],
    detectiveCaseIdx: 0
};

// ============================================================================
// 1. LEGO モーダル（PCM虎の巻 ＆ 共通テスト実戦演習4問）
// ============================================================================
const toraModal = LegoUI.createToraModal({
    modalId: 'modal-tora',
    title: '📘 PCM虎の巻：第3章「音のデジタル化」共通テスト公式集',
    soundEngine: sound,
    tabs: [
        {
            label: '1. 3ステップの順番',
            html: `
                <h4>🎵 PCM（パルス符号変調）の黄金3ステップ</h4>
                <ol style="padding-left:20px; line-height:1.9;">
                    <li><strong>標本化（サンプリング）</strong>：<strong>時間軸（横軸）</strong>を一定間隔で区切り、波の高さ（電圧）を取り出す。</li>
                    <li><strong>量子化</strong>：取り出した<strong>電圧（縦軸）</strong>を、最も近い段階値（目盛り）に丸める。</li>
                    <li><strong>符号化</strong>：量子化した段階値を、<strong>2進数（0と1の列）</strong>に置き換える。</li>
                </ol>
                <p style="color:#FACC15;">⚠️ 引っかけ注意：「時間間隔ごとに取り出す」のが<strong>標本化</strong>、「最も近い段階値で表す」のが<strong>量子化</strong>ニャ！</p>
            `
        },
        {
            label: '2. 周期・段階数',
            html: `
                <h4>⏱️ 標本化周期と量子化ビット数</h4>
                <ul style="padding-left:20px; line-height:1.9;">
                    <li><strong>標本化周波数 f (Hz)</strong>：1秒間に標本化する回数（例：10 Hz ＝ 1秒に10回）。</li>
                    <li><strong>標本化周期 T (秒)</strong>：1回分の時間間隔。<code>T = 1 ÷ f</code>（逆数！10 Hz なら 0.1 秒、5 Hz なら 0.2 秒）。</li>
                    <li><strong>量子化ビット数 n (bit)</strong>：段階数は <code>2 の n 乗</code> 通り（例：3 bit ➔ 8段階 <code>0〜7</code>、2 bit ➔ 4段階 <code>0〜3</code>）。</li>
                </ul>
            `
        },
        {
            label: '3. 標本化定理の罠',
            html: `
                <h4>⚡ 標本化定理（シャノン＝ナイキストの定理）</h4>
                <p>元のアナログ波形を忠実に復元するためには、<strong>「標本化周波数 ＞ 元の音源の最高周波数 × 2」</strong>（2倍より大きく！）にする必要がある。</p>
                <p style="background:rgba(251,113,133,0.16); padding:10px; border-radius:8px; border-left:3px solid #FB7185;">
                    🚨 <strong>2025共テ模試・最凶の引っかけ：</strong><br>
                    「<em>量子化ビット数</em>を音源の周波数の2倍より大きくする」は<strong>真っ赤なウソ（誤り）</strong>！<br>
                    2倍より大きくするのは<strong>標本化周波数</strong>だニャ！
                </p>
            `
        },
        {
            label: '4. 音声データ量＆CD規格',
            html: `
                <h4>💿 音声データ量の鉄板公式</h4>
                <p><code>データ量(bit) = 標本化周波数(Hz) × 量子化ビット数(bit) × チャンネル数 × 秒数</code></p>
                <p><code>データ量(Byte) = データ量(bit) ÷ 8</code>（※1 Byte = 8 bit！）</p>
                <ul style="padding-left:20px; line-height:1.9;">
                    <li><strong>音楽CD規格</strong>：44.1 kHz（44,100 Hz）× 16 bit × ステレオ（2ch）</li>
                    <li><strong>ハイレゾ音源</strong>：96 kHz 以上 × 24 bit 以上</li>
                </ul>
            `
        }
    ]
});

const examModal = LegoUI.createMiniExamModal({
    modalId: 'modal-exam',
    title: '📝 共通テスト実戦演習：音のデジタル化（厳選4問）',
    soundEngine: sound,
    onAnswer: (isCorrect) => {
        if (isCorrect) {
            recordDjHit(350, 'JUST PCM!!', '共通テスト演習 正解 +350', 'cyan');
        } else {
            recordDjMiss('POOR...', '解説をチェックして再チャレンジ！');
        }
    },
    questions: [
        {
            title: '第1問：標本化・量子化・符号化の正しい定義',
            text: '音声をアナログからデジタルへ変換する際、「標本化」と「量子化」の説明の組み合わせとして正しいものはどれか。',
            opts: [
                '標本化：一定時間ごとに値を取り出す ／ 量子化：最も近い段階値に丸める',
                '標本化：最も近い段階値に丸める ／ 量子化：一定時間ごとに値を切り出す',
                '標本化：0と1の2進数列に変換する ／ 量子化：一定時間ごとに値を切り出す',
                '標本化：左右ステレオをモノラル化する ／ 量子化：高周波成分を間引き圧縮する'
            ],
            ans: 0,
            exp: '【解説】横軸（時間）を一定間隔で区切るのが「標本化」、縦軸（電圧）を最も近い段階値に揃えるのが「量子化」、段階値を2進数にするのが「符号化」です。'
        },
        {
            title: '第2問：周波数・ビット数変更時のデータ変化（2025共テ模試リスペクト）',
            text: '標本化周波数を 10 Hz から 5 Hz に下げ、量子化ビット数を 3 bit から 2 bit に変更したとき、正しい説明はどれか。',
            opts: [
                '標本化周期は 0.1 秒から 0.05 秒になり、段階数は 8 (0〜7) から 16 (0〜15) になる',
                '標本化周期は 0.1 秒から 0.2 秒になり、段階数は 8 (0〜7) から 4 (0〜3) になる',
                '標本化周期は 0.1 秒のまま変わらず、1秒あたりの総データ量だけが 2 倍に増える',
                '標本化周期は 0.5 秒へ長くなり、電圧の目盛りは 0〜2 の 3 段階へ縮小される'
            ],
            ans: 1,
            exp: '【解説】標本化周期 T = 1 ÷ f より、10Hz は 0.1秒、5Hz は 0.2秒になります。また 3bit は 2³ = 8段階（0〜7）、2bit は 2² = 4段階（0〜3）です。'
        },
        {
            title: '第3問：標本化定理（ナイキスト定理）の悪魔の引っかけ',
            text: '元のアナログ音（最高周波数 20 kHz）を忠実に復元するための条件として正しいものはどれか。',
            opts: [
                '量子化ビット数の値を 40 bit より大きく設定して記録する',
                '標本化周波数を 40 kHz より大きく設定する',
                '標本化周期の間隔を 20 秒より長く設定して記録する',
                '録音チャンネル数を 20 ch より多く増やして記録する'
            ],
            ans: 1,
            exp: '【解説】標本化定理より、元の音の最高周波数の「2倍より大きく」する必要があるのは「標本化周波数」です（音楽CDが 44.1 kHz なのは人間の可聴域上限 約20 kHz の2倍超を満たすため！）。量子化ビット数とのすり替えに注意！'
        },
        {
            title: '第4問：ステレオ音声のデータ量計算（バイト換算）',
            text: '標本化周波数 10 kHz（10,000 Hz）、量子化ビット数 8 bit、ステレオ（2チャンネル）で 10 秒間録音した無圧縮音声のデータ量は何バイト（B）か。',
            opts: [
                '100,000 B（100 KB）',
                '200,000 B（200 KB）',
                '800,000 B（800 KB）',
                '1,600,000 B（1.6 MB）'
            ],
            ans: 1,
            exp: '【解説】総ビット数 = 10,000 × 8 × 2 × 10 = 1,600,000 bit。これを 8 で割ってバイト換算すると 1,600,000 ÷ 8 = 200,000 B（200 KB）になります。「×2（ステレオ）」と「÷8（バイト変換）」の2大急所を制覇！'
        }
    ]
});

// ============================================================================
// 1.5 beatmania風 DJアーケードHUD・VUメーター・判定コールアウト演出
// ============================================================================
let djCalloutTimer = null;
let vuBoostTimer = null;

function pulseVuMeter() {
    const vu = document.getElementById('iidx-vu-meter');
    if (!vu) return;
    vu.classList.add('vu-boost');
    if (vuBoostTimer) clearTimeout(vuBoostTimer);
    vuBoostTimer = setTimeout(() => vu.classList.remove('vu-boost'), 450);
}

function updateDjHud(hzText, bitText, judgeText) {
    const scoreEl = document.getElementById('hud-score');
    const comboEl = document.getElementById('hud-combo');
    const hzEl = document.getElementById('hud-hz');
    const bitEl = document.getElementById('hud-bit');
    const judgeEl = document.getElementById('hud-judge-line');

    if (scoreEl) scoreEl.textContent = String(appState.score).padStart(6, '0');
    if (comboEl) comboEl.textContent = `${String(appState.combo).padStart(2, '0')} HITS`;
    if (hzEl && hzText !== undefined) hzEl.textContent = hzText;
    if (bitEl && bitText !== undefined) bitEl.textContent = bitText;
    if (judgeEl && judgeText !== undefined) judgeEl.textContent = judgeText;
}

function triggerDjCallout(mainText, subText = '', tone = 'cyan') {
    const box = document.getElementById('dj-callout');
    const mainEl = document.getElementById('dj-callout-main');
    const subEl = document.getElementById('dj-callout-sub');
    if (!box || !mainEl || !subEl) return;

    mainEl.textContent = mainText;
    subEl.textContent = subText;
    box.className = `dj-callout show tone-${tone}`;
    pulseVuMeter();

    if (djCalloutTimer) clearTimeout(djCalloutTimer);
    djCalloutTimer = setTimeout(() => box.classList.remove('show'), 1100);
}

function recordDjHit(pts = 150, mainText = 'JUST PCM!!', subText = '', tone = 'cyan') {
    appState.score = Math.min(999999, appState.score + pts);
    appState.combo += 1;
    if (appState.combo > appState.maxCombo) appState.maxCombo = appState.combo;
    updateDjHud(undefined, undefined, `${mainText} // ${appState.combo} COMBO`);
    if (mainText) triggerDjCallout(mainText, subText || `+${pts} PTS (${appState.combo} COMBO)`, tone);
}

function recordDjMiss(mainText = 'MISS!!', subText = '') {
    appState.combo = 0;
    updateDjHud(undefined, undefined, `${mainText} // RETRY MIX`);
    triggerDjCallout(mainText, subText, 'pink');
}

function scratchTurntable() {
    sound.playScratch();
    const btn = document.getElementById('btn-turntable');
    if (btn) {
        btn.classList.remove('spinning');
        void btn.offsetWidth;
        btn.classList.add('spinning');
    }
    recordDjHit(50, 'SCRATCH!!', 'NEKO-IIDX TURNTABLE +50', 'gold');
    if (typeof onTurntableScratchTrack === 'function') onTurntableScratchTrack();
}

// ============================================================================
// 2. 画面遷移・ナビゲーション
// ============================================================================
function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const target = document.getElementById(id);
    if (target) target.classList.add('active');
    appState.screen = id.replace('screen-', '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleAudio() {
    sound.toggleBgm(appState.screen === 'title' ? 'title' : 'main');
}

function toggleBgm() {
    sound.toggleBgm(appState.screen === 'title' ? 'title' : 'main');
}

function toggleSe() {
    sound.toggleSe();
}

function startBooth(stageNum = 1) {
    sound.playClick();
    showScreen('screen-lab');
    sound.playBgm('main');
    switchStage(stageNum);
    recordDjHit(100, 'STAGE 1 START!!', 'SAMPLING DECK ONLINE', 'cyan');
}

function switchStage(num) {
    sound.playClick();
    appState.stage = num;
    for (let i = 1; i <= 5; i++) {
        const tab = document.getElementById(`st-tab-${i}`);
        const card = document.getElementById(`stage-${i}`);
        if (tab) tab.classList.toggle('active', i === num);
        if (card) card.classList.toggle('active', i === num);
    }
    pulseVuMeter();
    if (num === 1) renderStage1();
    if (num === 2) renderStage2();
    if (num === 3) renderStage3();
    if (num === 4) renderStage4();
    if (num === 5) renderStage5();
}

function showClearScreen() {
    sound.playFanfare();
    appState.score = Math.min(999999, appState.score + 1000);
    showScreen('screen-clear');
    updateDjHud('44.1 kHz', '16 bit', 'FULL COMBO // PLATINUM PCM');
    triggerDjCallout('FULL COMBO!!', 'PLATINUM PCM MASTER +1000', 'gold');
    renderClearExtras();
}

function restartBooth() {
    sound.playClick();
    showScreen('screen-title');
    sound.playBgm('title');
    updateDjHud('44.1 kHz', '16 bit', 'JUST PCM!! // READY TO MIX');
}

// ============================================================================
// 3. 共通波形関数（0.0〜1.0秒の範囲で0.0〜1.0の正規化振幅を返す：全ステージ連動！）
// ============================================================================
function samplePresetWave(t) {
    // 0.1s付近に小山、0.4s付近に大きな山を持つ共通テスト模試風の複合波
    const v = 0.48
        - 0.24 * Math.cos(2 * Math.PI * 1.2 * t)
        + 0.22 * Math.sin(2 * Math.PI * 3.1 * t)
        + 0.10 * Math.sin(2 * Math.PI * 5.0 * t);
    return Math.max(0.04, Math.min(0.96, v));
}

function sampleAnalogWave(t) {
    if (appState.waveMode === 'mixer') {
        const v = 0.5 + (appState.mixerAmp * 0.46) * Math.sin(2 * Math.PI * appState.mixerFreq * t);
        return Math.max(0.04, Math.min(0.96, v));
    }
    if (appState.waveMode === 'draw') {
        const arr = appState.customWave;
        const pos = Math.max(0, Math.min(1, t)) * (arr.length - 1);
        const idx = Math.floor(pos);
        const frac = pos - idx;
        const v0 = arr[idx];
        const v1 = arr[Math.min(arr.length - 1, idx + 1)];
        return Math.max(0.04, Math.min(0.96, v0 + (v1 - v0) * frac));
    }
    return samplePresetWave(t);
}

function drawAxes(ctx, w, h, padL, padR, padT, padB, xLabel, yLabel) {
    ctx.strokeStyle = 'rgba(196, 181, 253, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, h - padB);
    ctx.lineTo(w - padR, h - padB);
    ctx.stroke();

    ctx.fillStyle = '#C4B5FD';
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.fillText(yLabel, 8, padT + 6);
    ctx.fillText(xLabel, w - padR - 46, h - padB - 6);
}

// ============================================================================
// 4. Stage 1: 標本化（横軸）
// ============================================================================
function setSt1Freq(freq) {
    sound.playClick();
    appState.st1Freq = freq;
    document.querySelectorAll('#st1-freq-btns .opt-pill').forEach(btn => {
        btn.classList.toggle('active', Number(btn.dataset.freq) === freq);
    });
    renderStage1();
    if (freq <= 5) {
        updateDjHud(`${freq} Hz`, `${appState.st2Bits} bit`, 'WARNING // UNDERSAMPLING!');
        pulseVuMeter();
    } else {
        recordDjHit(80, 'GREAT SAMPLING!!', `${freq} Hz (周期 ${(1 / freq).toFixed(2)}s)`, 'cyan');
    }
}

function renderStage1() {
    const freq = appState.st1Freq;
    const period = 1 / freq;

    const elFreq = document.getElementById('st1-kpi-freq');
    const elPeriod = document.getElementById('st1-kpi-period');
    const elPts = document.getElementById('st1-kpi-pts');
    const elPill = document.getElementById('st1-warn-pill');
    const elNote = document.getElementById('st1-trap-note');

    if (elFreq) elFreq.textContent = `${freq} Hz`;
    if (elPeriod) elPeriod.textContent = `${period.toFixed(2)} 秒`;
    if (elPts) elPts.textContent = `${freq} 点`;

    if (freq <= 5) {
        if (elPill) {
            elPill.textContent = '⚠️ 取りこぼし発生中！';
            elPill.className = 'status-pill warn';
        }
        if (elNote) {
            elNote.innerHTML = `🚨 <strong>取りこぼし発生！</strong> ${freq} Hz（周期 ${period.toFixed(2)} 秒）だと間がスカスカで、途中の小山が丸ごと消滅しているニャ！`;
        }
    } else {
        if (elPill) {
            elPill.textContent = '🟢 きれいに取得中';
            elPill.className = 'status-pill';
        }
        if (elNote) {
            elNote.innerHTML = `✅ <strong>細かいサンプリング！</strong> ${freq} Hz（周期 ${period.toFixed(2)} 秒）なら途中の凹凸もしっかり拾えているニャ！5 Hz 以下に落として差を比べてみてニャ！`;
        }
    }

    const canvas = document.getElementById('canvas-st1');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const padL = 42, padR = 20, padT = 20, padB = 30;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    ctx.clearRect(0, 0, w, h);
    drawAxes(ctx, w, h, padL, padR, padT, padB, '時間(s)', '電圧');

    // 時間目盛り
    ctx.fillStyle = '#94A3B8';
    ctx.font = '11px "JetBrains Mono", monospace';
    for (let s = 0; s <= 10; s += 2) {
        const x = padL + (s / 10) * plotW;
        ctx.fillText((s / 10).toFixed(1), x - 10, h - 10);
    }

    // 元のアナログ波（ピンク）
    ctx.strokeStyle = '#FF3B9A';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i <= 240; i++) {
        const t = i / 240;
        const x = padL + t * plotW;
        const y = padT + (1 - sampleAnalogWave(t)) * plotH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 標本点と縦ステム（ライム）
    const pts = [];
    for (let k = 0; k <= freq; k++) {
        const t = Math.min(1, k / freq);
        const val = sampleAnalogWave(t);
        const x = padL + t * plotW;
        const y = padT + (1 - val) * plotH;
        pts.push({ x, y, t });

        ctx.strokeStyle = 'rgba(163, 230, 53, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x, h - padB);
        ctx.lineTo(x, y);
        ctx.stroke();

        ctx.fillStyle = '#A3E635';
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
    }

    // 粗いときに「取りこぼした山」を赤い破線円で警告
    if (freq <= 5) {
        const missT = 0.11;
        const mx = padL + missT * plotW;
        const my = padT + (1 - sampleAnalogWave(missT)) * plotH;
        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(mx, my, 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#FECDD3';
        ctx.font = 'bold 11px "M PLUS Rounded 1c", sans-serif';
        ctx.fillText('取りこぼし！', mx - 28, my - 22);
    }
}

// ============================================================================
// 5. Stage 2: 量子化（縦軸）＆ Web Audio リアルガビガビ劣化音試聴
// ============================================================================
function setSt2Bits(bits) {
    sound.playClick();
    appState.st2Bits = bits;
    document.querySelectorAll('#st2-bit-btns .opt-pill').forEach(btn => {
        btn.classList.toggle('active', Number(btn.dataset.bit) === bits);
    });
    renderStage2();
    updateDjHud(`${appState.st1Freq} Hz`, `${bits} bit`, `${bits} bit = ${Math.pow(2, bits)} LEVELS`);
    pulseVuMeter();
}

function renderStage2() {
    const bits = appState.st2Bits;
    const levels = Math.pow(2, bits);
    const maxVal = levels - 1;

    const pill = document.getElementById('st2-levels-pill');
    const kpiLvl = document.getElementById('st2-kpi-levels');
    const kpiErr = document.getElementById('st2-kpi-err');
    const kpiSize = document.getElementById('st2-kpi-size');
    const tradeoffNote = document.getElementById('st2-tradeoff-note');
    const btnCrush = document.getElementById('btn-listen-crush');

    const supMap = { 1: '¹', 2: '²', 3: '³', 4: '⁴' };
    if (pill) pill.textContent = `${bits} bit = 2${supMap[bits] || bits} = ${levels}段階 (0〜${maxVal})`;
    if (kpiLvl) kpiLvl.textContent = `2${supMap[bits] || bits} = ${levels} 段階`;
    if (btnCrush) btnCrush.textContent = `🤖 今の ${bits} bit 劣化音を聴く！`;

    const errMap = {
        1: '極大（音がブチブチ崩壊！）',
        2: '大（ガビガビ・レトロ音）',
        3: '中（階段が目立つ）',
        4: '小（だいぶ滑らか！）'
    };
    if (kpiErr) kpiErr.textContent = errMap[bits] || '';
    if (kpiSize) kpiSize.textContent = `${bits} 倍（1bit比 / +${Math.round((bits - 1) * 100)}%）`;
    if (tradeoffNote) {
        tradeoffNote.innerHTML = bits >= 3
            ? `⚖️ <strong>トレードオフ確認（Q = ${bits} bit）：</strong> 段階数が <strong>2<sup>${bits}</sup> = ${levels}段階</strong> に増えて<strong>量子化誤差は小さく</strong>なったニャ！ただしそのぶん、<strong>データ量は1bit時の ${bits}倍 に増加</strong>するニャ！`
            : `⚖️ <strong>トレードオフ確認（Q = ${bits} bit）：</strong> データ量は軽いけど、段階数がたった <strong>2<sup>${bits}</sup> = ${levels}段階</strong> しかなく赤い<strong>量子化誤差が巨大</strong>ニャ！Qを増やすと誤差は減るがデータ量が増えるニャ！`;
    }

    const canvas = document.getElementById('canvas-st2');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const padL = 46, padR = 20, padT = 18, padB = 28;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    ctx.clearRect(0, 0, w, h);

    // 量子化レベル水平グリッド
    ctx.font = '10px "JetBrains Mono", monospace';
    for (let lv = 0; lv <= maxVal; lv++) {
        const ratio = maxVal === 0 ? 0 : lv / maxVal;
        const y = padT + (1 - ratio) * plotH;
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(w - padR, y);
        ctx.stroke();

        if (levels <= 8 || lv % 2 === 0 || lv === maxVal) {
            ctx.fillStyle = '#94A3B8';
            ctx.fillText(String(lv), 18, y + 3);
        }
    }
    drawAxes(ctx, w, h, padL, padR, padT, padB, '時間(s)', '段階');

    // 元のアナログ波（薄いピンク）
    ctx.strokeStyle = 'rgba(255, 59, 154, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 200; i++) {
        const t = i / 200;
        const x = padL + t * plotW;
        const y = padT + (1 - sampleAnalogWave(t)) * plotH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 12標本点の座標を先に計算し、①階段波（シアン）→ ②量子化誤差線（赤）→ ③標本点（緑）の順にパス分離描画
    const nPts = 12;
    const stepPts = [];
    for (let k = 0; k < nPts; k++) {
        const t = k / nPts;
        const tNext = (k + 1) / nPts;
        const raw = sampleAnalogWave(t);
        const qIdx = Math.round(raw * maxVal);
        const qNorm = qIdx / maxVal;
        stepPts.push({
            x1: padL + t * plotW,
            x2: padL + tNext * plotW,
            yRaw: padT + (1 - raw) * plotH,
            yQ: padT + (1 - qNorm) * plotH
        });
    }

    // ① 量子化後の階段状デジタル波（シアン）
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    stepPts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x1, pt.yQ);
        else ctx.lineTo(pt.x1, pt.yQ);
        ctx.lineTo(pt.x2, pt.yQ);
    });
    ctx.stroke();

    // ② 量子化誤差バー（赤）＆ ③ 標本点（ライム）
    stepPts.forEach(pt => {
        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(pt.x1, pt.yRaw);
        ctx.lineTo(pt.x1, pt.yQ);
        ctx.stroke();

        ctx.fillStyle = '#A3E635';
        ctx.beginPath();
        ctx.arc(pt.x1, pt.yQ, 4.5, 0, Math.PI * 2);
        ctx.fill();
    });
}

/**
 * Web Audio API で実際にビットクラッシュ＋ダウンサンプリングしたPCM波形バッファを生成・再生
 */
function playSoundSample(mode) {
    sound.initCtx();
    if (!sound.ctx) return;

    const ctx = sound.ctx;
    const sr = ctx.sampleRate;
    const dur = 1.15;
    const totalSamples = Math.floor(sr * dur);
    const buffer = ctx.createBuffer(1, totalSamples, sr);
    const data = buffer.getChannelData(0);

    const bits = appState.st2Bits;
    const levels = Math.pow(2, bits);
    // ビット数が少ないほど標本化も粗くして違いを耳で劇的に体感させる
    const holdMap = { 1: 42, 2: 26, 3: 14, 4: 6 };
    const holdStep = mode === 'original' ? 1 : (holdMap[bits] || 10);

    // 3音アルペジオ (ド・ミ・ソ)
    const freqs = [261.63, 329.63, 392.00];
    let heldVal = 0;

    for (let i = 0; i < totalSamples; i++) {
        const t = i / sr;
        const noteIdx = Math.min(2, Math.floor((t / dur) * 3));
        const f = freqs[noteIdx];
        const env = Math.sin(Math.PI * (((t / dur) * 3) % 1));
        const raw = Math.sin(2 * Math.PI * f * t) * 0.55 * env;

        if (mode === 'original') {
            data[i] = raw;
        } else {
            if (i % holdStep === 0) {
                // [-1, 1] -> [0, levels-1] へ量子化丸め
                const norm01 = (raw + 1) / 2;
                const q = Math.round(norm01 * (levels - 1)) / (levels - 1);
                heldVal = (q * 2 - 1) * 0.42;
            }
            data[i] = heldVal;
        }
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start();

    const statusEl = document.getElementById('st2-audio-status');
    if (statusEl) {
        statusEl.textContent = mode === 'original'
            ? '✨ 元の滑らかなアナログ風メロディを再生中！（澄んだ音ニャ）'
            : `🤖 ${bits} bit（${levels}段階）のガビガビPCM劣化音を再生中！（ザラつきを耳で聴き比べろニャ！）`;
    }
    recordDjHit(120, mode === 'original' ? 'ANALOG PLAY!!' : `BIT CRUSH ${bits}bit!!`, `${levels}段階の音を聴き比べ！`, mode === 'original' ? 'cyan' : 'pink');
}

// ============================================================================
// 6. Stage 3: 符号化（PCMビット列）＆ 逆引きDJリクエストパズル
// ============================================================================
function setSt3Config(freq, bits) {
    sound.playClick();
    if (freq !== null) appState.st3Freq = freq;
    if (bits !== null) appState.st3Bits = bits;

    document.querySelectorAll('#st3-freq-btns .opt-pill').forEach(btn => {
        btn.classList.toggle('active', Number(btn.dataset.freq) === appState.st3Freq);
    });
    document.querySelectorAll('#st3-bit-btns .opt-pill').forEach(btn => {
        btn.classList.toggle('active', Number(btn.dataset.bit) === appState.st3Bits);
    });
    renderStage3(false);
}

let st3OrderMounted = false;

function renderStage3(initPuzzle = true) {
    const freq = appState.st3Freq;
    const bits = appState.st3Bits;
    const maxVal = Math.pow(2, bits) - 1;

    const pill = document.getElementById('st3-spec-pill');
    if (pill) pill.textContent = `${freq} Hz × ${bits} bit (0〜${maxVal})`;

    const canvas = document.getElementById('canvas-st3');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const padL = 42, padR = 24, padT = 26, padB = 28;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    ctx.clearRect(0, 0, w, h);
    drawAxes(ctx, w, h, padL, padR, padT, padB, '0.0〜0.8s', '段階');

    // 0.0〜0.8s のアナログ波描画
    ctx.strokeStyle = 'rgba(255, 59, 154, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 160; i++) {
        const t = (i / 160) * 0.8;
        const x = padL + (t / 0.8) * plotW;
        const y = padT + (1 - sampleAnalogWave(t)) * plotH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 標本点算出（0.0, 周期, 2×周期... <= 0.61s の先頭4〜7点）
    const period = 1 / freq;
    const samples = [];
    for (let t = 0; t <= 0.71; t += period) {
        const raw = sampleAnalogWave(t);
        const q = Math.round(raw * maxVal);
        const bin = q.toString(2).padStart(bits, '0');
        samples.push({ t, q, bin });

        const x = padL + (t / 0.8) * plotW;
        const y = padT + (1 - q / maxVal) * plotH;

        ctx.strokeStyle = 'rgba(163, 230, 53, 0.5)';
        ctx.beginPath();
        ctx.moveTo(x, h - padB);
        ctx.lineTo(x, y);
        ctx.stroke();

        ctx.fillStyle = '#A3E635';
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FACC15';
        ctx.font = 'bold 11px "JetBrains Mono", monospace';
        ctx.fillText(String(q), x - 4, y - 10);
    }

    // 先頭4点のビット列チップ表示（共テ模試と同じ見方！）
    const head4 = samples.slice(0, 4);
    const chipsEl = document.getElementById('st3-bit-chips');
    const rawEl = document.getElementById('st3-bit-raw');
    const totalEl = document.getElementById('st3-total-bits');

    if (chipsEl) {
        chipsEl.innerHTML = head4.map(s => `
            <div class="bit-chip">
                <small>${s.t.toFixed(1)}s (値:${s.q})</small>
                <strong>${s.bin}</strong>
            </div>
        `).join('');
    }
    if (rawEl) rawEl.textContent = head4.map(s => s.bin).join('');
    if (totalEl) totalEl.textContent = `先頭 ${head4.length}点 = ${head4.length * bits} bit（1秒あたり ${freq * bits} bit）`;

    if (initPuzzle && !st3OrderMounted) {
        st3OrderMounted = true;
        LegoUI.mountReverseOrder({
            containerId: 'st3-reverse-order',
            soundEngine: sound,
            onAllClear: () => recordDjHit(500, 'JUST PCM!!', '逆引きDJ全オーダー制覇 +500', 'gold'),
            orders: [
                {
                    prompt: '「2025共テ模試と同じ【省エネ変換】を頼むニャ！標本化周期を 0.2秒（5Hz）、段階数を 0〜3 の4段階にしてニャ！」',
                    targetLabel: '5 Hz × 2 bit（先頭4点 = 8 bit）',
                    hint: '周波数を 5 Hz、ビット数を 2 bit に切り替えるニャ！',
                    check: () => {
                        const ok = appState.st3Freq === 5 && appState.st3Bits === 2;
                        if (ok) recordDjHit(250, 'JUST PCM!!', '5 Hz × 2 bit 省エネ変換成功！', 'cyan');
                        return ok;
                    }
                },
                {
                    prompt: '「次は1秒あたり 30 bit の【標準PCM】に戻してほしいニャ！周期は 0.1秒、段階数は 8段階（0〜7）ニャ！」',
                    targetLabel: '10 Hz × 3 bit（1秒あたり 30 bit）',
                    hint: '周波数を 10 Hz、ビット数を 3 bit に合わせるニャ！',
                    check: () => {
                        const ok = appState.st3Freq === 10 && appState.st3Bits === 3;
                        if (ok) recordDjHit(250, 'GREAT MIX!!', '10 Hz × 3 bit 標準PCM成功！', 'cyan');
                        return ok;
                    }
                },
                {
                    prompt: '「最後は【高精細PCM】ニャ！16段階（0〜15）で、1秒あたり 40 bit の出力にしてニャ！」',
                    targetLabel: '10 Hz × 4 bit（1秒あたり 40 bit）',
                    hint: '16段階は 4 bit（2⁴=16）、40 ÷ 4 = 10 Hz だニャ！',
                    check: () => {
                        const ok = appState.st3Freq === 10 && appState.st3Bits === 4;
                        if (ok) recordDjHit(300, 'EXCELLENT!!', '10 Hz × 4 bit 高精細PCM成功！', 'gold');
                        return ok;
                    }
                }
            ]
        });
    }
    if (appState.screen === 'lab') {
        updateDjHud(`${freq} Hz`, `${bits} bit`, `PCM STREAM: ${freq * bits} bps`);
    }
}

// ============================================================================
// 7. Stage 4: 標本化定理（シャノン＝ナイキスト）＆ エイリアシング偽波形
// ============================================================================
function setSt4Source(srcHz) {
    sound.playClick();
    appState.st4SourceHz = srcHz;
    document.querySelectorAll('#st4-src-btns .opt-pill').forEach(btn => {
        btn.classList.toggle('active', Number(btn.dataset.src) === srcHz);
    });

    const slider = document.getElementById('st4-fs-slider');
    if (slider) {
        if (srcHz === 50) {
            slider.min = 40;
            slider.max = 160;
            slider.step = 5;
            slider.value = 120;
            appState.st4SampleHz = 120;
        } else {
            slider.min = 3;
            slider.max = 22;
            slider.step = 1;
            const initVal = srcHz * 2 + 4;
            slider.value = initVal;
            appState.st4SampleHz = initVal;
        }
    }
    renderStage4();
}

function setSt4Fs(val) {
    appState.st4SampleHz = Number(val);
    renderStage4();
}

function renderStage4() {
    const fSrc = appState.st4SourceHz;
    const fs = appState.st4SampleHz;
    const nyquist = fSrc * 2;
    const isValid = fs > nyquist;

    const elFs = document.getElementById('st4-fs-val');
    const elNeed = document.getElementById('st4-need-val');
    const elPill = document.getElementById('st4-status-pill');
    const elBanner = document.getElementById('st4-verdict-banner');

    if (elFs) elFs.textContent = `${fs} Hz`;
    if (elNeed) elNeed.textContent = `${nyquist} Hz より大`;

    if (isValid) {
        if (elPill) {
            elPill.textContent = '✅ 標本化定理クリア！';
            elPill.className = 'status-pill';
        }
        if (elBanner) {
            elBanner.className = 'verdict-card ok';
            elBanner.innerHTML = `✅ <strong>元の波を正しく復元OK！</strong><br>標本化周波数 <strong>${fs} Hz</strong> ＞ 音源の2倍（<strong>${nyquist} Hz</strong>）を満たしているニャ！（※2倍より大きくするのは【標本化周波数】であって【量子化ビット数】ではないニャ！）`;
        }
        if (appState.screen === 'lab') {
            updateDjHud(`${fs} Hz`, `>${nyquist}Hz`, 'NYQUIST CLEAR!! // JUST PCM');
        }
    } else {
        if (elPill) {
            elPill.textContent = '🚨 エイリアシング偽波形！';
            elPill.className = 'status-pill warn';
        }
        if (elBanner) {
            elBanner.className = 'verdict-card ng';
            elBanner.innerHTML = `🚨 <strong>エイリアシング（偽波形化）発生！</strong><br>標本化周波数 ${fs} Hz ≦ ${nyquist} Hz（2倍の壁）のため、標本点を結ぶと元の ${fSrc} Hz とは完全に別物の遅いニセ波に化けてしまったニャ！`;
        }
        if (appState.screen === 'lab') {
            updateDjHud(`${fs} Hz`, `≦${nyquist}Hz`, 'ALIASING ALERT!! // 偽波形化');
        }
    }

    const canvas = document.getElementById('canvas-st4');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const padL = 36, padR = 20, padT = 22, padB = 28;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const midY = padT + plotH / 2;
    const amp = plotH * 0.38;

    // 50Hzの時は表示窓を 0.1秒間、それ以外は 1.0秒間にスケーリングして見やすくする
    const windowSec = fSrc === 50 ? 0.1 : 1.0;

    ctx.clearRect(0, 0, w, h);
    drawAxes(ctx, w, h, padL, padR, padT, padB, `${windowSec}s`, '振幅');

    // 中心線
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(padL, midY);
    ctx.lineTo(w - padR, midY);
    ctx.stroke();

    // 元の音源波（点線ピンク）
    ctx.strokeStyle = 'rgba(255, 59, 154, 0.72)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    for (let i = 0; i <= 320; i++) {
        const t = (i / 320) * windowSec;
        const x = padL + (t / windowSec) * plotW;
        const y = midY - Math.sin(2 * Math.PI * fSrc * t) * amp;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // 標本点と復元波（エイリアシング時は赤、正常時はシアン）
    const sampleCount = Math.max(2, Math.floor(fs * windowSec));
    const pts = [];
    for (let k = 0; k <= sampleCount; k++) {
        const t = k / fs;
        if (t > windowSec + 0.0001) break;
        const x = padL + (t / windowSec) * plotW;
        const y = midY - Math.sin(2 * Math.PI * fSrc * t) * amp;
        pts.push({ x, y });
    }

    // 復元曲線描画（標本点同士を滑らかに結ぶ／エイリアシング時は折り返し周波数波形を描く）
    ctx.strokeStyle = isValid ? '#22D3EE' : '#FB7185';
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (isValid) {
        pts.forEach((p, idx) => {
            if (idx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
        });
    } else {
        // 折り返し周波数 f_alias を計算して偽波形をくっきり表示
        const kFold = Math.round(fSrc / fs);
        const fAlias = fSrc - kFold * fs;
        for (let i = 0; i <= 240; i++) {
            const t = (i / 240) * windowSec;
            const x = padL + (t / windowSec) * plotW;
            const y = midY - Math.sin(2 * Math.PI * fAlias * t) * amp;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
    }
    ctx.stroke();

    // 標本点ドット
    pts.forEach(p => {
        ctx.fillStyle = '#A3E635';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fill();
    });
}

// ============================================================================
// 8. Stage 5: 音声データ量計算シミュレータ
// ============================================================================
function applySt5Preset(freq, bits, ch, sec) {
    sound.playClick();
    appState.st5 = { ...appState.st5, freq, bits, ch, sec };
    document.querySelectorAll('.preset-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('onclick').includes(`${freq}, ${bits}`));
    });
    syncSt5Buttons();
    renderStage5();
}

function setSt5Param(key, val) {
    sound.playClick();
    appState.st5[key] = val;
    document.querySelectorAll('.preset-btn').forEach(btn => btn.classList.remove('active'));
    syncSt5Buttons();
    renderStage5();
}

function setSt5Codec(codec) {
    sound.playClick();
    appState.st5.codec = codec;
    document.querySelectorAll('#st5-codec-btns .opt-pill').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.codec === codec);
    });
    renderStage5();
}

function syncSt5Buttons() {
    const map = [
        ['#st5-freq-btns', appState.st5.freq],
        ['#st5-bit-btns', appState.st5.bits],
        ['#st5-ch-btns', appState.st5.ch],
        ['#st5-sec-btns', appState.st5.sec]
    ];
    map.forEach(([sel, val]) => {
        document.querySelectorAll(`${sel} .opt-pill`).forEach(btn => {
            btn.classList.toggle('active', Number(btn.dataset.v) === val);
        });
    });
}

function renderStage5() {
    const { freq, bits, ch, sec, codec } = appState.st5;
    const totalBits = freq * bits * ch * sec;
    const rawBytes = totalBits / 8;
    const isMp3 = codec === 'MP3';
    const effectiveBytes = isMp3 ? rawBytes * 0.1 : rawBytes;
    const mb = effectiveBytes / 1000000;
    const kbps = ((freq * bits * ch) / 1000) * (isMp3 ? 0.1 : 1);
    const tracksInCd = mb > 0 ? Math.floor(700 / mb) : 0;

    const elBit = document.getElementById('st5-formula-bit');
    const elByte = document.getElementById('st5-formula-byte');
    const elMb = document.getElementById('st5-res-mb');
    const elCd = document.getElementById('st5-res-cd');
    const elKbps = document.getElementById('st5-bitrate-chip');
    const elMp3Banner = document.getElementById('st5-mp3-banner');
    const elMp3Note = document.getElementById('st5-mp3-note');
    const elSizeLabel = document.getElementById('st5-size-label');

    if (elBit) {
        elBit.textContent = `${freq.toLocaleString()} × ${bits} × ${ch} × ${sec} = ${totalBits.toLocaleString()} bit`;
    }
    if (elByte) {
        elByte.textContent = isMp3
            ? `${totalBits.toLocaleString()} ÷ 8 × 0.1 (MP3圧縮) ≒ ${Math.round(effectiveBytes).toLocaleString()} B`
            : `${totalBits.toLocaleString()} ÷ 8 = ${rawBytes.toLocaleString()} B`;
    }
    if (elSizeLabel) {
        elSizeLabel.textContent = isMp3 ? 'MP3非可逆圧縮後（約 1/10 サイズ）' : 'メガバイト換算（10進: ÷1000²）';
    }
    if (elMb) {
        elMb.textContent = mb >= 1 ? `${mb.toFixed(2)} MB` : `${(effectiveBytes / 1000).toFixed(1)} KB`;
    }
    if (elCd) {
        elCd.textContent = sec >= 60 ? `約 ${tracksInCd.toLocaleString()} 曲` : `約 ${tracksInCd.toLocaleString()} 本分`;
    }
    if (elKbps) {
        elKbps.innerHTML = isMp3
            ? `MP3圧縮ビットレート目安：<strong>約 ${kbps.toFixed(1)} kbps</strong>（非可逆圧縮）`
            : `1秒あたりのデータ量（ビットレート）：<strong>${kbps.toLocaleString()} kbps</strong>（${(freq * bits * ch / 8000).toFixed(1)} KB/秒）`;
    }
    if (elMp3Banner) elMp3Banner.style.display = isMp3 ? 'block' : 'none';
    if (elMp3Note) {
        elMp3Note.textContent = isMp3
            ? '✂️ MP3：赤い範囲（聞こえない高周波＆マスク音）を間引いて1/10に軽量化！（非可逆＝復元不可）'
            : '💿 WAV：すべての周波数成分を劣化ゼロでそのまま保存中！（大容量だが完全復元）';
    }

    drawMp3Spectrum(isMp3);
    if (appState.screen === 'lab') {
        updateDjHud(freq >= 1000 ? `${(freq / 1000)} kHz` : `${freq} Hz`, `${bits} bit`, isMp3 ? 'MP3 LOSSY // 1/10 SIZE' : `WAV PCM // ${kbps.toFixed(0)} kbps`);
    }
}

function drawMp3Spectrum(isMp3) {
    const canvas = document.getElementById('canvas-mp3');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const bars = 24;
    const barW = (w - 28) / bars;
    const cutStart = 16;

    for (let i = 0; i < bars; i++) {
        const amp = Math.max(0.14, 0.85 * Math.exp(-i / 14) + 0.15 * Math.sin(i * 1.4));
        const bh = amp * (h - 24);
        const x = 14 + i * barW;
        const y = h - 16 - bh;
        const isCut = isMp3 && i >= cutStart;

        ctx.fillStyle = isCut ? 'rgba(251, 113, 133, 0.25)' : (i < cutStart ? '#22D3EE' : '#A3E635');
        ctx.fillRect(x + 2, y, barW - 4, bh);

        if (isCut) {
            ctx.strokeStyle = '#FB7185';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(x + 2, y);
            ctx.lineTo(x + barW - 2, h - 16);
            ctx.stroke();
        }
    }

    if (isMp3) {
        const cutX = 14 + cutStart * barW;
        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(cutX, 4);
        ctx.lineTo(cutX, h - 14);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#FECDD3';
        ctx.font = 'bold 11px "M PLUS Rounded 1c", sans-serif';
        ctx.fillText('✂️ 非可逆カット領域', cutX + 6, 18);
    }

    ctx.fillStyle = '#94A3B8';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText('低音 20Hz', 14, h - 4);
    ctx.fillText('超高音 20kHz+', w - 86, h - 4);
}

// ============================================================================
// 9. 案②：手描きアナログ波形 ＆ 振幅・周波数ミキサー
// ============================================================================
function setWaveMode(mode) {
    sound.playClick();
    appState.waveMode = mode;
    document.querySelectorAll('#st1-wave-mode-tabs .sub-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === mode);
    });
    const drawBar = document.getElementById('st1-draw-toolbar');
    const mixBar = document.getElementById('st1-mixer-toolbar');
    const canvas = document.getElementById('canvas-st1');
    if (drawBar) drawBar.style.display = mode === 'draw' ? 'flex' : 'none';
    if (mixBar) mixBar.style.display = mode === 'mixer' ? 'flex' : 'none';
    if (canvas) canvas.classList.toggle('drawable', mode === 'draw');
    renderStage1();
}

function updateWaveMixer() {
    const ampSlider = document.getElementById('mx-amp-slider');
    const freqSlider = document.getElementById('mx-freq-slider');
    if (ampSlider) appState.mixerAmp = Number(ampSlider.value) / 100;
    if (freqSlider) appState.mixerFreq = Number(freqSlider.value);

    const ampVal = document.getElementById('mx-amp-val');
    const freqVal = document.getElementById('mx-freq-val');
    if (ampVal) ampVal.textContent = `${Math.round(appState.mixerAmp * 100)}%`;
    if (freqVal) freqVal.textContent = `${appState.mixerFreq} Hz`;
    renderStage1();
}

function playMixerSound() {
    sound.initCtx();
    if (!sound.ctx) return;
    const ctx = sound.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165 + appState.mixerFreq * 85, now);
    const vol = Math.max(0.04, appState.mixerAmp * 0.25);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.58);
}

function resetCustomWave() {
    sound.playClick();
    appState.customWave = Array.from({ length: 64 }, (_, i) => 0.5 + 0.32 * Math.sin((i / 63) * Math.PI * 2 * 2));
    renderStage1();
}

function playCustomWaveSound() {
    sound.initCtx();
    if (!sound.ctx) return;
    const ctx = sound.ctx;
    const sr = ctx.sampleRate;
    const dur = 0.7;
    const len = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, len, sr);
    const chData = buf.getChannelData(0);
    const arr = appState.customWave;
    const baseHz = 220;
    for (let i = 0; i < len; i++) {
        const t = i / sr;
        const phase = (t * baseHz) % 1;
        const idx = Math.floor(phase * (arr.length - 1));
        const env = Math.sin(Math.PI * (t / dur));
        chData[i] = ((arr[idx] * 2) - 1) * 0.22 * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start();
}

function initCustomWaveDrawing() {
    const canvas = document.getElementById('canvas-st1');
    if (!canvas) return;
    let isDrawing = false;
    let lastIdx = -1;

    const applyPoint = (clientX, clientY) => {
        if (appState.waveMode !== 'draw') return;
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const cx = (clientX - rect.left) * scaleX;
        const cy = (clientY - rect.top) * scaleY;

        const padL = 42, padR = 20, padT = 20, padB = 30;
        const plotW = canvas.width - padL - padR;
        const plotH = canvas.height - padT - padB;
        const tx = Math.max(0, Math.min(1, (cx - padL) / plotW));
        const ty = Math.max(0.05, Math.min(0.95, 1 - (cy - padT) / plotH));
        const idx = Math.round(tx * (appState.customWave.length - 1));

        if (lastIdx >= 0 && Math.abs(idx - lastIdx) > 1) {
            const step = idx > lastIdx ? 1 : -1;
            const startVal = appState.customWave[lastIdx];
            const dist = Math.abs(idx - lastIdx);
            for (let k = 1; k <= dist; k++) {
                const cur = lastIdx + step * k;
                appState.customWave[cur] = startVal + (ty - startVal) * (k / dist);
            }
        } else {
            appState.customWave[idx] = ty;
        }
        lastIdx = idx;
        renderStage1();
    };

    canvas.addEventListener('pointerdown', (e) => {
        if (appState.waveMode !== 'draw') return;
        isDrawing = true;
        lastIdx = -1;
        applyPoint(e.clientX, e.clientY);
    });
    canvas.addEventListener('pointermove', (e) => {
        if (!isDrawing) return;
        applyPoint(e.clientX, e.clientY);
    });
    window.addEventListener('pointerup', () => {
        isDrawing = false;
        lastIdx = -1;
    });
}

// ============================================================================
// 10. 案①：ビット列 ➔ 元の波形を復元せよ！（2025共テ模試 問4オ対策）
// ============================================================================
const DECODE_PUZZLES = [
    {
        bits: 3,
        maxVal: 7,
        targets: [2, 6, 3, 5],
        bitChunks: ['010', '110', '011', '101'],
        prompt: '先頭12ビット（3bit × 4点）を3桁ずつ10進数へ直し、4本の高さを合わせるニャ！'
    },
    {
        bits: 2,
        maxVal: 3,
        targets: [1, 1, 3, 2],
        bitChunks: ['01', '01', '11', '10'],
        prompt: '2025共テ模試リスペクト！省エネ 2bit（0〜3の4段階）× 4点の8ビットを復元するニャ！'
    },
    {
        bits: 3,
        maxVal: 7,
        targets: [4, 7, 1, 0],
        bitChunks: ['100', '111', '001', '000'],
        prompt: '最終問題！最大値 111₂(=7) と最小値 000₂(=0) を含む急降下波形を完全復元せよニャ！'
    }
];

function setSt3Mode(mode) {
    sound.playClick();
    appState.st3Mode = mode;
    document.querySelectorAll('#st3-mode-tabs .sub-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.st3mode === mode);
    });
    const pOrder = document.getElementById('st3-pane-order');
    const pRead12 = document.getElementById('st3-pane-read12');
    const pDecode = document.getElementById('st3-pane-decode');
    if (pOrder) pOrder.style.display = mode === 'order' ? 'block' : 'none';
    if (pRead12) pRead12.style.display = mode === 'read12' ? 'block' : 'none';
    if (pDecode) pDecode.style.display = mode === 'decode' ? 'block' : 'none';
    if (mode === 'read12') renderRead12Puzzle();
    if (mode === 'decode') renderDecodePuzzle();
}

function renderDecodePuzzle() {
    const puz = DECODE_PUZZLES[appState.decodeIdx];
    const prog = document.getElementById('decode-progress');
    const promptEl = document.getElementById('decode-prompt');
    const bannerEl = document.getElementById('decode-bits-banner');
    const grid = document.getElementById('decode-bars-grid');

    if (prog) prog.textContent = `問題 ${appState.decodeIdx + 1} / ${DECODE_PUZZLES.length}`;
    if (promptEl) promptEl.textContent = puz.prompt;
    if (bannerEl) bannerEl.textContent = puz.bitChunks.join(' ');
    if (!grid) return;

    grid.innerHTML = puz.bitChunks.map((chunk, i) => {
        const val = appState.decodeVals[i];
        const pct = Math.max(8, Math.round((val / puz.maxVal) * 100));
        return `
            <div class="decode-col">
                <span style="font-size:0.7rem; color:#C4B5FD;">0.${i}s</span>
                <span class="decode-col-bits">${chunk}₂</span>
                <div class="decode-bar-track">
                    <div class="decode-bar-fill" style="height:${pct}%;"></div>
                </div>
                <div class="decode-step-btns">
                    <button type="button" class="decode-step-btn" onclick="stepDecodeVal(${i}, -1)">−</button>
                    <span class="decode-val-num">${val}</span>
                    <button type="button" class="decode-step-btn" onclick="stepDecodeVal(${i}, 1)">＋</button>
                </div>
            </div>
        `;
    }).join('');
}

function stepDecodeVal(colIdx, delta) {
    sound.playClick();
    const puz = DECODE_PUZZLES[appState.decodeIdx];
    const next = Math.max(0, Math.min(puz.maxVal, appState.decodeVals[colIdx] + delta));
    appState.decodeVals[colIdx] = next;
    renderDecodePuzzle();
}

function checkDecodePuzzle() {
    const puz = DECODE_PUZZLES[appState.decodeIdx];
    const fb = document.getElementById('decode-feedback');

    const scale = [261.6, 293.7, 329.6, 349.2, 392.0, 440.0, 493.9, 523.3];
    appState.decodeVals.forEach((v, idx) => {
        setTimeout(() => sound.playTone(scale[Math.min(7, v)], 0.12, 'triangle', 0.18), idx * 95);
    });

    const wrongIdx = puz.targets.findIndex((t, i) => appState.decodeVals[i] !== t);
    if (wrongIdx === -1) {
        sound.playSuccess();
        recordDjHit(350, 'DECODE PERFECT!!', `[${puz.targets.join(', ')}] 波形復元 +350`, 'cyan');
        if (appState.decodeIdx + 1 < DECODE_PUZZLES.length) {
            appState.decodeIdx++;
            appState.decodeVals = [0, 0, 0, 0];
            if (fb) {
                fb.className = 'lego-order-msg ok';
                fb.textContent = `🌟 大正解ニャ！[${puz.targets.join(', ')}] を完璧復元！次のビット列に挑むニャ！`;
            }
            renderDecodePuzzle();
        } else {
            if (fb) {
                fb.className = 'lego-order-msg ok';
                fb.textContent = '🏆 全3問完全制覇ニャ！2025共テ模試「ビット列➔波形復元」を完全マスターしたニャ！';
            }
        }
    } else {
        sound.playHarisen();
        recordDjMiss('DECODE MISS!!', `0.${wrongIdx}秒の2進数を見直すニャ！`);
        const chunk = puz.bitChunks[wrongIdx];
        if (fb) {
            fb.className = 'lego-order-msg ng';
            fb.textContent = `❌ 0.${wrongIdx}秒の ${chunk}₂ がズレてるニャ！（ヒント：2進数 ${chunk}₂ を10進数に計算し直すニャ！）`;
        }
    }
}

// ============================================================================
// 11. 案④（前半）：人間の可聴域チェッカー（安全小音量スイープ）
// ============================================================================
function playPureTone(hz) {
    sound.initCtx();
    if (!sound.ctx) return;
    const ctx = sound.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hz, now);
    const maxVol = hz >= 10000 ? 0.06 : 0.11;
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(maxVol, now + 0.05);
    gain.gain.linearRampToValueAtTime(0.0005, now + 0.48);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.50);

    const status = document.getElementById('st4-tone-status');
    if (status) {
        status.textContent = hz >= 16000
            ? `⚡ ${hz.toLocaleString()} Hz（モスキート音域）再生中！聞こえたかニャ？人間の限界は20kHz ➔ だからCDは2倍超の 44.1kHz ニャ！`
            : `🔊 ${hz.toLocaleString()} Hz の純音を安全小音量で再生中ニャ！`;
    }
}

// ============================================================================
// 12. 案③：ビフォー・アフター波形データ探偵モーダル（2025共テ模試 問4キ攻略）
// ============================================================================
const DETECTIVE_CASES = [
    {
        brief: '🕵️ <strong>事件1（2025共テ模試・問4キ型）：</strong> 左の「10 Hz・3 bit」を、右の「5 Hz・2 bit」へ省エネ変換したところ、重要な証拠が1つ消えてしまったニャ！',
        before: { freq: 10, bits: 3, label: '🟢 変更前：10 Hz (0.1s間隔) × 3 bit (0〜7)' },
        after: { freq: 5, bits: 2, label: '🔴 変更後：5 Hz (0.2s間隔) × 2 bit (0〜3)', highlightT: 0.1 },
        question: '右の変更後データだけを見ても【絶対に読み取れなくなった事実】はどれか？',
        opts: [
            '0.0秒地点と 0.6秒地点の電圧の高さが近いかどうか',
            '0.1秒地点と 0.2秒地点の電圧の大小比較',
            '0.2秒地点より 0.4秒地点の電圧の方が大きいかどうか',
            '0.0〜0.6秒の範囲で 0.4秒地点が最大値かどうか'
        ],
        ans: 1,
        exp: '【推理完了！】5 Hz に落としたことで標本化周期が 0.2秒になり、0.0s / 0.2s / 0.4s / 0.6s しか記録されません。<strong>0.1秒地点の標本点自体が消滅</strong>したため、0.1秒と0.2秒の大小比較は絶対に読み取れなくなります！'
    },
    {
        brief: '🕵️ <strong>事件2（量子化の潰れ事件）：</strong> 周波数は 10 Hz のまま、量子化ビット数だけを「3 bit (0〜7)」から「1 bit (0〜1)」へ極端に落とした現場ニャ！',
        before: { freq: 10, bits: 3, label: '🟢 変更前：10 Hz × 3 bit (8段階：0〜7)' },
        after: { freq: 10, bits: 1, label: '🔴 変更後：10 Hz × 1 bit (2段階：0と1のみ)', highlightT: 0.4 },
        question: '1 bit 化によって右のデータで【区別できなくなってしまった違い】として最も適当なものは？',
        opts: [
            '0.1秒ごとに区切られた時間間隔（標本化周期の長さ）',
            '1秒間に記録される標本点の総数（標本化周波数の値）',
            '元の電圧 5 と 7 のような細かい強弱の違い',
            '記録されたデータがデジタル（0と1）であるという性質'
        ],
        ans: 2,
        exp: '【推理完了！】1 bit は 0 と 1 の2段階しか表現できないため、5 も 6 も 7 もすべて同じ「1」に強制丸め（大きな量子化誤差）されてしまい、微妙な強弱差が潰れて消滅します！'
    },
    {
        brief: '🕵️ <strong>事件3（データ量と音質のトレードオフ）：</strong> 標本化周波数を半分（10Hz→5Hz）にし、さらに量子化ビット数も半分（4bit→2bit）にしたニャ！',
        before: { freq: 10, bits: 4, label: '🟢 変更前：10 Hz × 4 bit（1秒＝40 bit）' },
        after: { freq: 5, bits: 2, label: '🔴 変更後：5 Hz × 2 bit（1秒＝10 bit）', highlightT: 0.1 },
        question: 'この変更による「1秒あたりのデータ量」と「波形の正確さ」の正しい関係はどれか？',
        opts: [
            'データ量は 1/2 に減るが、時間変化や強弱の再現精度は元のまま保たれる',
            'データ量は 1/4（40→10bit）になるが、時間・強弱とも粗くなる',
            'データ量は 2倍 に増加し、人間の可聴域を超える高音域まで鮮明になる',
            '1秒間のデータ量は変わらないが、量子化ビット数の桁数だけが自動で増える'
        ],
        ans: 1,
        exp: '【推理完了！】1秒あたりのデータ量は「標本化周波数 × 量子化ビット数」なので、両方半分にすると 1/2 × 1/2 ＝ <strong>1/4</strong> に激減します。その代償として時間・電圧の両精度が落ちるトレードオフ関係です！'
    }
];

function openDetectiveModal() {
    sound.playClick();
    const modal = document.getElementById('modal-detective');
    if (modal) modal.classList.add('active');
    loadDetectiveCase(0);
}

function closeDetectiveModal(e) {
    if (e && e.target !== document.getElementById('modal-detective')) return;
    sound.playClick();
    const modal = document.getElementById('modal-detective');
    if (modal) modal.classList.remove('active');
}

function drawMiniCompareCanvas(canvasId, freq, bits, highlightT = null) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const padL = 26, padR = 14, padT = 14, padB = 22;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const maxVal = Math.pow(2, bits) - 1;

    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(196,181,253,0.3)';
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, h - padB);
    ctx.lineTo(w - padR, h - padB);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,59,154,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
        const t = (i / 120) * 0.6;
        const x = padL + (t / 0.6) * plotW;
        const y = padT + (1 - samplePresetWave(t)) * plotH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();

    const period = 1 / freq;
    for (let t = 0; t <= 0.605; t += period) {
        const q = Math.round(samplePresetWave(t) * maxVal);
        const x = padL + (t / 0.6) * plotW;
        const y = padT + (1 - q / maxVal) * plotH;
        ctx.strokeStyle = 'rgba(163,230,53,0.5)';
        ctx.beginPath();
        ctx.moveTo(x, h - padB);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.fillStyle = '#A3E635';
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
    }

    if (highlightT !== null) {
        const hx = padL + (highlightT / 0.6) * plotW;
        const hy = padT + (1 - samplePresetWave(highlightT)) * plotH;
        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 2]);
        ctx.beginPath();
        ctx.arc(hx, hy, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
    }

    ctx.fillStyle = '#94A3B8';
    ctx.font = '10px "JetBrains Mono", monospace';
    ['0.0', '0.2', '0.4', '0.6'].forEach(lbl => {
        const x = padL + (Number(lbl) / 0.6) * plotW;
        ctx.fillText(lbl, x - 8, h - 6);
    });
}

function loadDetectiveCase(idx) {
    sound.playClick();
    appState.detectiveCaseIdx = idx;
    document.querySelectorAll('#detective-case-tabs .lego-tab-btn').forEach((b, i) => {
        b.classList.toggle('active', i === idx);
    });

    const c = DETECTIVE_CASES[idx];
    const brief = document.getElementById('detective-brief');
    const lblB = document.getElementById('det-label-before');
    const lblA = document.getElementById('det-label-after');
    const qEl = document.getElementById('detective-q');
    const optsEl = document.getElementById('detective-opts');
    const expEl = document.getElementById('detective-exp');

    if (brief) brief.innerHTML = c.brief;
    if (lblB) lblB.textContent = c.before.label;
    if (lblA) lblA.textContent = c.after.label;
    if (qEl) qEl.textContent = `Q. ${c.question}`;
    if (expEl) {
        expEl.style.display = 'none';
        expEl.innerHTML = '';
    }

    drawMiniCompareCanvas('canvas-det-before', c.before.freq, c.before.bits, null);
    drawMiniCompareCanvas('canvas-det-after', c.after.freq, c.after.bits, c.after.highlightT);

    if (optsEl) {
        optsEl.innerHTML = '';
        // 均等シャッフルで選択肢順をランダム化
        const correctText = c.opts[c.ans];
        const distractors = c.opts.filter((_, i) => i !== c.ans);
        for (let i = distractors.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [distractors[i], distractors[j]] = [distractors[j], distractors[i]];
        }
        const ansSlot = Math.floor(Math.random() * c.opts.length);
        const shuffledOpts = [];
        let dIdx = 0;
        for (let s = 0; s < c.opts.length; s++) {
            shuffledOpts.push(s === ansSlot ? correctText : distractors[dIdx++]);
        }

        shuffledOpts.forEach((opt, oIdx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'lego-exam-opt';
            btn.textContent = `${oIdx + 1}. ${opt}`;
            btn.addEventListener('click', () => {
                optsEl.querySelectorAll('.lego-exam-opt').forEach((b, bi) => {
                    b.disabled = true;
                    if (bi === ansSlot) b.classList.add('correct');
                    else if (bi === oIdx) b.classList.add('wrong');
                });
                const isOk = oIdx === ansSlot;
                if (isOk) {
                    sound.playSuccess();
                    recordDjHit(300, 'CASE SOLVED!!', '波形データ探偵 正解 +300', 'gold');
                } else {
                    sound.playHarisen();
                    recordDjMiss('MISS!!', '変更前後の波形をもう1回比較ニャ！');
                }
                if (expEl) {
                    expEl.style.display = 'block';
                    expEl.innerHTML = `${isOk ? '🎉 <strong>名探偵ニャ！正解！</strong>' : '❌ <strong>惜しいニャ！</strong>'}<br>${c.exp}`;
                }
            });
            optsEl.appendChild(btn);
        });
    }
}

// ============================================================================
// 13. 案⑤：ケアレスミス撲滅！音声データ量・途中式ブロック組立検定
// ============================================================================
const FORMULA_DRILLS = [
    {
        prompt: '🐱 <strong>経理猫の依頼①：</strong>「標本化周波数 <strong>10 kHz</strong>、量子化ビット数 <strong>8 bit</strong>、<strong>モノラル(1ch)</strong>、<strong>10秒間</strong>の無圧縮音声の<strong>バイト数 (B)</strong> を求める式を組み立てろニャ！」',
        slots: [
            { label: '① 標本化周波数(Hz)', opts: ['10', '10,000'], ans: 1, errMsg: '10 kHz は「×1,000」して 10,000 Hz に直すニャ！' },
            { label: '② 量子化ビット数', opts: ['× 8 bit', '× 16 bit'], ans: 0, errMsg: '量子化ビット数は 8 bit だニャ！' },
            { label: '③ チャンネル数', opts: ['× 1 (モノラル)', '× 2 (ステレオ)'], ans: 0, errMsg: 'モノラルだから × 1 だニャ！' },
            { label: '④ 録音時間(秒)', opts: ['× 1 秒', '× 10 秒'], ans: 1, errMsg: '10秒間だから × 10 だニャ！' },
            { label: '⑤ バイト変換', opts: ['÷ 1 (そのまま)', '÷ 8 (B変換)'], ans: 1, errMsg: 'あーっ！ビットをバイトにする「÷ 8」を忘れてるニャ！8倍デカいニャ！' }
        ],
        resultText: '10,000 × 8 × 1 × 10 ÷ 8 = 100,000 B（100 KB）！'
    },
    {
        prompt: '🐱 <strong>経理猫の依頼②：</strong>「標本化周波数 <strong>20 kHz</strong>、量子化ビット数 <strong>16 bit</strong>、<strong>ステレオ(2ch)</strong>、<strong>5秒間</strong>の無圧縮音声の<strong>バイト数 (B)</strong> を求める式を組み立てろニャ！」',
        slots: [
            { label: '① 標本化周波数(Hz)', opts: ['20,000', '2,000'], ans: 0, errMsg: '20 kHz ＝ 20,000 Hz だニャ！' },
            { label: '② 量子化ビット数', opts: ['× 8 bit', '× 16 bit'], ans: 1, errMsg: '量子化ビット数は 16 bit だニャ！' },
            { label: '③ チャンネル数', opts: ['× 1 (モノラル)', '× 2 (ステレオ)'], ans: 1, errMsg: 'あーっ！ステレオの「× 2」を忘れてるニャ！片耳しか聞こえないニャ！' },
            { label: '④ 録音時間(秒)', opts: ['× 5 秒', '× 60 秒'], ans: 0, errMsg: '5秒間だから × 5 だニャ！' },
            { label: '⑤ バイト変換', opts: ['÷ 8 (B変換)', '÷ 1 (そのまま)'], ans: 0, errMsg: 'あーっ！「÷ 8」を忘れてビットのまま答えてるニャ！' }
        ],
        resultText: '20,000 × 16 × 2 × 5 ÷ 8 = 400,000 B（400 KB）！'
    },
    {
        prompt: '🐱 <strong>経理猫の依頼③（音楽CD規格）：</strong>「<strong>44.1 kHz</strong>、<strong>16 bit</strong>、<strong>ステレオ(2ch)</strong> で <strong>1秒間</strong>録音したときの<strong>バイト数 (B)</strong> を求める式を組み立てろニャ！」',
        slots: [
            { label: '① 標本化周波数(Hz)', opts: ['44.1', '44,100'], ans: 1, errMsg: '44.1 kHz ＝ 44,100 Hz だニャ！k(キロ)=1,000倍を忘れるなニャ！' },
            { label: '② 量子化ビット数', opts: ['× 16 bit', '× 24 bit'], ans: 0, errMsg: '音楽CDは 16 bit だニャ！' },
            { label: '③ チャンネル数', opts: ['× 1 (モノラル)', '× 2 (ステレオ)'], ans: 1, errMsg: 'ステレオは左右で × 2 ニャ！' },
            { label: '④ 録音時間(秒)', opts: ['× 1 秒', '× 180 秒'], ans: 0, errMsg: '1秒間あたりだから × 1 だニャ！' },
            { label: '⑤ バイト変換', opts: ['÷ 1 (そのまま)', '÷ 8 (B変換)'], ans: 1, errMsg: 'バイト(B)で答えるから必ず ÷ 8 するニャ！' }
        ],
        resultText: '44,100 × 16 × 2 × 1 ÷ 8 = 176,400 B（約 176.4 KB/秒）！'
    }
];

function setSt5Mode(mode) {
    sound.playClick();
    appState.st5Mode = mode;
    document.querySelectorAll('#st5-mode-tabs .sub-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.st5mode === mode);
    });
    const pCalc = document.getElementById('st5-pane-calc');
    const pDrill = document.getElementById('st5-pane-drill');
    if (pCalc) pCalc.style.display = mode === 'calc' ? 'block' : 'none';
    if (pDrill) pDrill.style.display = mode === 'drill' ? 'block' : 'none';
    if (mode === 'drill') renderFormulaDrill();
    else renderStage5();
}

function renderFormulaDrill() {
    const d = FORMULA_DRILLS[appState.drillIdx];
    const prog = document.getElementById('drill-progress');
    const order = document.getElementById('drill-order-box');
    const row = document.getElementById('drill-slots-row');

    if (prog) prog.textContent = `検定 ${appState.drillIdx + 1} / ${FORMULA_DRILLS.length}`;
    if (order) order.innerHTML = d.prompt;
    if (!row) return;

    row.innerHTML = d.slots.map((slot, sIdx) => `
        <div class="f-slot-card">
            <div class="f-slot-label">${slot.label}</div>
            <div class="f-slot-opts">
                ${slot.opts.map((opt, oIdx) => `
                    <button type="button" class="f-chip-btn ${appState.drillSelections[sIdx] === oIdx ? 'selected' : ''}" onclick="selectDrillChip(${sIdx}, ${oIdx})">${opt}</button>
                `).join('')}
            </div>
        </div>
    `).join('');
}

function selectDrillChip(slotIdx, optIdx) {
    sound.playClick();
    appState.drillSelections[slotIdx] = optIdx;
    renderFormulaDrill();
}

function checkFormulaDrill() {
    const d = FORMULA_DRILLS[appState.drillIdx];
    const fb = document.getElementById('drill-feedback');
    if (appState.drillSelections.some(v => v === null)) {
        sound.playHarisen();
        if (fb) {
            fb.className = 'drill-feedback ng';
            fb.textContent = '⚠️ 5つのスロットすべて選んでから採点ボタンを押すニャ！';
        }
        return;
    }

    const wrongIdx = d.slots.findIndex((s, i) => appState.drillSelections[i] !== s.ans);
    if (wrongIdx === -1) {
        sound.playSuccess();
        recordDjHit(400, 'FORMULA JUST!!', '途中式パーフェクト +400', 'gold');
        if (appState.drillIdx + 1 < FORMULA_DRILLS.length) {
            appState.drillIdx++;
            appState.drillSelections = [null, null, null, null, null];
            if (fb) {
                fb.className = 'drill-feedback ok';
                fb.textContent = `🎉 完璧ニャ！${d.resultText} さあ次の見積りに進むニャ！`;
            }
            renderFormulaDrill();
        } else {
            if (fb) {
                fb.className = 'drill-feedback ok';
                fb.textContent = `🏆 全3問パーフェクト！${d.resultText} もう「×2忘れ」も「÷8忘れ」も絶対しないニャ！`;
            }
        }
    } else {
        sound.playHarisen();
        recordDjMiss('FORMULA MISS!!', d.slots[wrongIdx].errMsg);
        if (fb) {
            fb.className = 'drill-feedback ng';
            fb.textContent = `🚨 ケアレスミス検知！ ${d.slots[wrongIdx].errMsg}`;
        }
    }
}

// ============================================================================
// 14. 定期テスト直結①：方眼グラフ読取 ➔ 先頭12ビット符号化特訓 (f=10Hz vs f=5Hz)
// ============================================================================
const READ12_PUZZLES = [
    {
        id: 'A-10',
        title: '波形A × 10 Hz（0.1秒ごと：基本）',
        freq: 10,
        period: 0.1,
        // 各0.1秒（0.0〜0.6s）の厳密な通過段階値（0〜7）
        points: [2, 5, 7, 4, 1, 3, 6],
        sampleIndices: [0, 1, 2, 3],
        prompt: 'f = 10 Hz（周期 0.1秒）！時刻 0.0, 0.1, 0.2, 0.3秒 の4点を最も近い整数（0〜7）で読み、3bit×4＝先頭12ビットを作るニャ！'
    },
    {
        id: 'A-5',
        title: '波形A × 5 Hz（0.2秒ごと：1個飛ばしの罠！）',
        freq: 5,
        period: 0.2,
        points: [2, 5, 7, 4, 1, 3, 6],
        sampleIndices: [0, 2, 4, 6],
        prompt: '🔥 同じ波形Aで f = 5 Hz（周期 0.2秒）！0.1, 0.3, 0.5秒は飛ばし、時刻 0.0, 0.2, 0.4, 0.6秒 の4点を読んで先頭12ビットを作るニャ！'
    },
    {
        id: 'B-10',
        title: '波形B × 10 Hz（0.1秒ごと：応用）',
        freq: 10,
        period: 0.1,
        points: [4, 6, 3, 1, 5, 7, 2],
        sampleIndices: [0, 1, 2, 3],
        prompt: '波形Bで f = 10 Hz（周期 0.1秒）！時刻 0.0, 0.1, 0.2, 0.3秒 の4点を読み取り、先頭12ビットへ符号化するニャ！'
    },
    {
        id: 'B-5',
        title: '波形B × 5 Hz（0.2秒ごと：応用1個飛ばし！）',
        freq: 5,
        period: 0.2,
        points: [4, 6, 3, 1, 5, 7, 2],
        sampleIndices: [0, 2, 4, 6],
        prompt: '🔥 最終仕上げ！同じ波形Bで f = 5 Hz（周期 0.2秒）！時刻 0.0, 0.2, 0.4, 0.6秒 の4点を読んで12ビットを完成させるニャ！'
    }
];

/**
 * 0〜6の離散通過点（7点）を滑らかな Catmull-Rom 曲線で補間評価（0〜maxVal）
 */
function evalSmoothGridWave(points, tSec, stepSec = 0.1, maxVal = 7) {
    const u = Math.max(0, Math.min(points.length - 1, tSec / stepSec));
    const i = Math.min(points.length - 2, Math.floor(u));
    const s = u - i;
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const v = 0.5 * (
        (2 * p1)
        + (-p0 + p2) * s
        + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s * s
        + (-p0 + 3 * p1 - 3 * p2 + p3) * s * s * s
    );
    return Math.max(0, Math.min(maxVal, v));
}

/**
 * 定期テスト準拠の方眼グラフ（任意の縦軸0〜maxVal、任意の時刻刻みstepSec）を高コントラスト描画
 */
function drawTextbookGridWave(canvasId, points, opts = {}) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const maxVal = opts.maxVal ?? 7;
    const stepSec = opts.stepSec ?? 0.1;
    const bitWidth = opts.bitWidth ?? 3;
    const timeDecimals = opts.timeDecimals ?? (stepSec < 0.1 || Math.round(stepSec * 100) % 10 !== 0 ? 2 : 1);
    const padL = 46, padR = 78, padT = 24, padB = 34;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const totalSec = stepSec * 6;

    ctx.clearRect(0, 0, w, h);

    // 方眼背景
    ctx.fillStyle = '#070A18';
    ctx.fillRect(0, 0, w, h);

    const xOf = (idx) => padL + (idx / 6) * plotW;
    const yOf = (val) => padT + (1 - val / maxVal) * plotH;

    // 水平グリッド（段階値 0〜maxVal）
    ctx.font = maxVal >= 15 ? 'bold 10px "JetBrains Mono", monospace' : 'bold 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    for (let lv = 0; lv <= maxVal; lv++) {
        const y = yOf(lv);
        const isMajor = lv === 0 || maxVal <= 7 || lv % 2 === 0;
        ctx.strokeStyle = lv === 0
            ? 'rgba(0, 240, 255, 0.6)'
            : (isMajor ? 'rgba(148, 163, 184, 0.28)' : 'rgba(148, 163, 184, 0.13)');
        ctx.lineWidth = lv === 0 ? 1.8 : 1;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(w - padR, y);
        ctx.stroke();

        ctx.fillStyle = isMajor ? '#E2E8F0' : '#94A3B8';
        ctx.fillText(String(lv), padL - 8, y + 3.5);
    }

    // 垂直グリッド（時刻 0 〜 totalSec）
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (let tIdx = 0; tIdx <= 6; tIdx++) {
        const x = xOf(tIdx);
        ctx.strokeStyle = tIdx === 0 ? 'rgba(0, 240, 255, 0.6)' : 'rgba(148, 163, 184, 0.26)';
        ctx.lineWidth = tIdx === 0 ? 1.8 : 1;
        ctx.beginPath();
        ctx.moveTo(x, padT);
        ctx.lineTo(x, h - padB);
        ctx.stroke();

        ctx.fillStyle = '#CBD5E1';
        const lbl = tIdx === 0 ? '0' : (tIdx * stepSec).toFixed(timeDecimals);
        ctx.fillText(lbl, x, h - 12);
    }

    // 軸タイトル（右端目盛りと重ならない位置に配置）
    ctx.fillStyle = '#00F0FF';
    ctx.font = 'bold 11px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('段階値', 4, 14);
    ctx.fillText('時刻(秒)', w - padR + 22, h - 12);

    // 1個飛ばし時にスキップされる時刻の薄いガイド
    const skipList = opts.skipIndices || [];
    if (skipList.length) {
        skipList.forEach(sIdx => {
            const x = xOf(sIdx);
            ctx.strokeStyle = 'rgba(255, 46, 147, 0.28)';
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(x, padT);
            ctx.lineTo(x, h - padB);
            ctx.stroke();
            ctx.setLineDash([]);
            if (opts.showHint || opts.showSkipLabel) {
                ctx.fillStyle = 'rgba(251, 113, 133, 0.92)';
                ctx.font = 'bold 10px "M PLUS Rounded 1c", sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText('skip', x, padT + 11);
            }
        });
    }

    // 滑らかなアナログ信号曲線（ピンク）
    ctx.strokeStyle = '#FF3B9A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let k = 0; k <= 240; k++) {
        const t = (k / 240) * totalSec;
        const val = evalSmoothGridWave(points, t, stepSec, maxVal);
        const x = padL + (t / totalSec) * plotW;
        const y = yOf(val);
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 読み取り点の強調ハイライト
    const drawMarkers = (indices, color, labelOffsetY, showVal, showBin) => {
        indices.forEach(tIdx => {
            const val = points[tIdx];
            const x = xOf(tIdx);
            const y = yOf(val);

            ctx.strokeStyle = color;
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(x, h - padB);
            ctx.lineTo(x, y);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(x, y, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#070A18';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            if (showVal) {
                const bin = val.toString(2).padStart(bitWidth, '0');
                const tagTxt = showBin ? `${val}(${bin})` : `値:${val}`;
                const boxW = Math.max(36, tagTxt.length * 6.5 + 8);
                const boxX = Math.max(padL, Math.min(w - padR - boxW, x - boxW / 2));
                const boxY = Math.max(padT + 2, Math.min(h - padB - 16, y + labelOffsetY - 12));
                ctx.fillStyle = 'rgba(7, 10, 24, 0.92)';
                ctx.fillRect(boxX, boxY, boxW, 15);
                ctx.strokeStyle = color;
                ctx.lineWidth = 1;
                ctx.strokeRect(boxX, boxY, boxW, 15);
                ctx.fillStyle = color;
                ctx.font = 'bold 10px "JetBrains Mono", monospace';
                ctx.textAlign = 'center';
                ctx.fillText(tagTxt, boxX + boxW / 2, boxY + 11);
            }
        });
    };

    if (opts.highlightIndices) {
        drawMarkers(opts.highlightIndices, '#A3E635', -10, Boolean(opts.showHint), true);
    }
    const gMode = opts.guideMode;
    if (gMode === 'high' && opts.highIndices) {
        drawMarkers(opts.highIndices, '#A3E635', -10, true, false);
    } else if (gMode === 'low' && opts.lowIndices) {
        drawMarkers(opts.lowIndices, '#00F0FF', -10, true, false);
    } else if (gMode === 'both' || opts.dualGuide) {
        drawMarkers(opts.highIndices || [0, 1, 2, 3], '#A3E635', -12, true, true);
        drawMarkers(opts.lowIndices || [0, 2, 4, 6], '#00F0FF', 20, true, true);
    }
    ctx.textAlign = 'left';
}

function renderRead12Puzzle() {
    const puz = READ12_PUZZLES[appState.read12Idx];
    const prog = document.getElementById('read12-progress');
    const freqPill = document.getElementById('read12-freq-pill');
    const promptEl = document.getElementById('read12-prompt');
    const hintBtn = document.getElementById('btn-read12-hint');
    const pickers = document.getElementById('read12-pickers');

    if (prog) prog.textContent = `問題 ${appState.read12Idx + 1} / ${READ12_PUZZLES.length}`;
    if (freqPill) {
        freqPill.textContent = `f = ${puz.freq} Hz（${puz.period.toFixed(1)}秒ごと）`;
        freqPill.className = puz.freq === 5 ? 'status-pill warn' : 'status-pill';
    }
    if (promptEl) promptEl.textContent = puz.prompt;
    if (hintBtn) hintBtn.textContent = appState.read12Hint ? '💡 読取ガイドを隠す' : '💡 読取ガイド表示';

    const skipIndices = puz.freq === 5 ? [1, 3, 5] : [];
    drawTextbookGridWave('canvas-st3-read', puz.points, {
        highlightIndices: puz.sampleIndices,
        skipIndices,
        showHint: appState.read12Hint
    });

    if (pickers) {
        pickers.innerHTML = puz.sampleIndices.map((tIdx, pos) => {
            const val = appState.read12Vals[pos];
            const bin = val.toString(2).padStart(3, '0');
            return `
                <div class="read12-slot">
                    <div class="read12-time">${(tIdx * 0.1).toFixed(1)}秒</div>
                    <div class="read12-val-row">
                        <button type="button" class="decode-step-btn" onclick="stepRead12Val(${pos}, -1)">−</button>
                        <strong class="read12-dec mono">${val}</strong>
                        <button type="button" class="decode-step-btn" onclick="stepRead12Val(${pos}, 1)">＋</button>
                    </div>
                    <div class="read12-bin mono">${bin}₂</div>
                </div>
            `;
        }).join('');
    }
    updateRead12Preview();
}

function updateRead12Preview() {
    const el = document.getElementById('read12-preview-bits');
    if (el) {
        el.textContent = appState.read12Vals.map(v => v.toString(2).padStart(3, '0')).join('');
    }
}

function stepRead12Val(pos, delta) {
    sound.playClick();
    appState.read12Vals[pos] = Math.max(0, Math.min(7, appState.read12Vals[pos] + delta));
    renderRead12Puzzle();
}

function toggleRead12Hint() {
    sound.playClick();
    appState.read12Hint = !appState.read12Hint;
    renderRead12Puzzle();
}

function nextRead12Puzzle() {
    sound.playClick();
    appState.read12Idx = (appState.read12Idx + 1) % READ12_PUZZLES.length;
    appState.read12Vals = [0, 0, 0, 0];
    appState.read12Hint = false;
    const fb = document.getElementById('read12-feedback');
    if (fb) fb.textContent = '';
    renderRead12Puzzle();
}

function checkRead12Puzzle() {
    const puz = READ12_PUZZLES[appState.read12Idx];
    const expectedVals = puz.sampleIndices.map(tIdx => puz.points[tIdx]);
    const expectedBits = expectedVals.map(v => v.toString(2).padStart(3, '0')).join('');
    const fb = document.getElementById('read12-feedback');

    const wrongPos = expectedVals.findIndex((ev, i) => appState.read12Vals[i] !== ev);
    if (wrongPos === -1) {
        sound.playSuccess();
        recordDjHit(380, '12-BIT JUST!!', `${puz.freq}Hz 読取＆符号化パーフェクト +380`, 'gold');
        if (fb) {
            fb.className = 'lego-order-msg ok';
            fb.textContent = `🎉 パーフェクトニャ！[${expectedVals.join(', ')}] ➔ 先頭12ビット「${expectedBits}」完全一致！（次の問題で10Hz⇔5Hzの違いも攻略しようニャ！）`;
        }
    } else {
        sound.playHarisen();
        recordDjMiss('READ MISS!!', `時刻 ${(puz.sampleIndices[wrongPos] * 0.1).toFixed(1)}秒 の段階値を見直すニャ！`);
        if (fb) {
            fb.className = 'lego-order-msg ng';
            fb.textContent = `❌ ${(puz.sampleIndices[wrongPos] * 0.1).toFixed(1)}秒の読み取りがズレてるニャ！上のグラフで ${(puz.sampleIndices[wrongPos] * 0.1).toFixed(1)}秒の縦線とピンク曲線の交点を見るか、「💡 読取ガイド表示」を押してみてニャ！`;
        }
    }
}

// ============================================================================
// 15. 定期テスト直結②：完全類似問題（3パターン切替）空欄［ア］〜［ケ］＋多層ガイド
// ============================================================================
const MOCK_PROBLEM_SETS = [
    {
        id: 'radio-pcm',
        shortName: '類題1（入門）：ネットラジオPCM編',
        badge: '4/2Hz・2bit・22.05kHz',
        qBits: 2,
        maxVal: 3,
        stepSec: 0.25,
        timeDecimals: 2,
        fHigh: 4,
        fLow: 2,
        leadBits: 8,
        sampleCount: 4,
        points: [1, 3, 2, 0, 3, 1, 2],
        highIndices: [0, 1, 2, 3], // 0, 0.25, 0.50, 0.75s -> 1, 3, 2, 0 -> 01 11 10 00
        lowIndices: [0, 2, 4, 6],  // 0, 0.50, 1.00, 1.50s -> 1, 2, 3, 2 -> 01 10 11 10
        skipIndices: [1, 3, 5],
        graphCaption: '📈 図：ネットラジオ用アナログ信号（縦軸：段階値 0〜3 ／ 横軸：時刻 0〜1.50秒）',
        legendHigh: '4Hz読取点（0.25秒ごと：0, 0.25, 0.50, 0.75秒の4点）',
        legendLow: '2Hz読取点（0.50秒ごと＝1個飛ばし：0, 0.50, 1.00, 1.50秒の4点）',
        calcFormulaTip: '22,050 Hz × 16 bit × 2 ch ÷ 8 ＝ 22,050 × 2(バイト) × 2(ch)',
        passageTopHtml: `
            <p class="mock-passage-text">
                アナログの音声をコンピュータで扱うにはデジタル化が必要である。まず、一定の時間間隔ごとに波の高さを取り出す操作を
                <span class="blank-chip" id="blank-chip-0">ア</span> といい、1秒間の回数を <span class="blank-chip-ref" data-ref="0">ア</span> 周波数（<code>f</code>）という。次に、取り出した値を最も近い整数の段階値に割り当てる操作を
                <span class="blank-chip" id="blank-chip-1">イ</span> といい、段階数を決めるビット数を <span class="blank-chip-ref" data-ref="1">イ</span> ビット数（<code>Q</code>）という。最後に各段階値を2進法で符号化する。
            </p>
            <p class="mock-passage-text">
                下図のアナログ信号をデジタル化する。<code>Q</code> を <strong>2ビット</strong>とすると、段階の数は
                <span class="blank-chip" id="blank-chip-2">ウ</span> になる。<code>f</code> を <strong>4 Hz</strong>、<code>Q</code> を 2ビットとして時刻 0 秒から順に表した<strong>先頭 8 ビット（4点分）</strong>は
                <span class="blank-chip" id="blank-chip-3">エ</span> となる。一方、同じ波形を <code>f</code> を <strong>2 Hz</strong>、<code>Q</code> を 2ビットとして時刻 0 秒から順に表した先頭 8 ビットは
                <span class="blank-chip" id="blank-chip-4">オ</span> となる。
            </p>
        `,
        passageBottomHtml: `
            <p class="mock-passage-text">
                1チャンネル・1秒あたりのデータ量（bit）は <span class="blank-chip" id="blank-chip-5">カ</span> で求められる。ネットラジオ用のPCM音声で <code>f = 22,050 Hz</code>、<code>Q = 16 ビット</code> を用い、左右2チャンネルの<strong>ステレオ音声</strong>を無圧縮で記録すると、1秒間あたり
                <span class="blank-chip" id="blank-chip-6">キ</span> バイトのデータ量が必要になる。
            </p>
            <p class="mock-passage-text">
                また、高い音や急な波形変化をより忠実に再現するには、<span class="blank-chip-ref" data-ref="0">ア</span> の間隔を細かくするため
                <span class="blank-chip" id="blank-chip-7">ク</span> ことが有効である。しかし、その代わりに
                <span class="blank-chip" id="blank-chip-8">ケ</span> という課題が生じる。
            </p>
        `,
        blanks: [
            {
                label: 'ア',
                title: '空欄［ア］：一定時間間隔で波の高さを取り出す操作',
                opts: ['標本化', '量子化', '符号化', '数値化', '暗号化', '圧縮化'],
                ans: 0,
                shuffle: true,
                hint: '時間軸（ヨコ）を一定間隔ごとに区切って高さをサンプリングする操作を選ぶニャ！',
                exp: '一定の時間間隔で波の高さ（標本）を取り出す操作が<strong>標本化</strong>です。'
            },
            {
                label: 'イ',
                title: '空欄［イ］：最も近い整数の段階値を割り当てる操作',
                opts: ['量子化', '標本化', '符号化', '数値化', '暗号化', '圧縮化'],
                ans: 0,
                shuffle: true,
                hint: '縦軸の高さを整数の目盛りに丸める操作を選ぶニャ！',
                exp: '取り出した値を整数の段階値へ丸めて割り当てる操作が<strong>量子化</strong>です。'
            },
            {
                label: 'ウ',
                title: '空欄［ウ］：量子化ビット数 Q = 2 ビットのときの段階の数',
                opts: ['2²', '2', '2¹⁰', '10²', '2 × 4'],
                ans: 0,
                shuffle: true,
                hint: 'Q ビットで表せる段階数は <strong>2<sup>Q</sup></strong>！2ビットなら 00, 01, 10, 11 の何通り？',
                exp: '2ビットで表現できる段階数は <strong>2²（＝4段階：0〜3）</strong> です。'
            },
            {
                label: 'エ',
                title: '空欄［エ］：f = 4 Hz、Q = 2 bit、時刻0からの先頭8ビット',
                opts: ['01111000', '01101110', '01111001', '10111000', '01110100'],
                ans: 0,
                shuffle: true,
                hint: '①周期は <code>1 ÷ 4 = 0.25秒</code> ごと！ ②8ビット ÷ 2bit ＝ <strong>最初の4点（0, 0.25, 0.50, 0.75秒）</strong>を読んで2桁の2進数（00〜11）でつなげるニャ！',
                exp: '4 Hz は 0.25秒ごとなので 0, 0.25, 0.50, 0.75秒 を読むと <code>1, 3, 2, 0</code> ➔ 2bit2進数で <code>01 / 11 / 10 / 00</code> ➔ <strong>01111000</strong> です！'
            },
            {
                label: 'オ',
                title: '空欄［オ］：f = 2 Hz、Q = 2 bit、時刻0からの先頭8ビット',
                opts: ['01101110', '01111000', '01101101', '01101010', '10101110'],
                ans: 0,
                shuffle: true,
                hint: '①周期は <code>1 ÷ 2 = 0.50秒</code> ごと（0.25秒目盛りを<strong>1個飛ばし</strong>！）。 ②読むのは <strong>0, 0.50, 1.00, 1.50秒</strong> の4点！上の「🔵［オ］の1個飛ばし点だけ」で確認できるよ！',
                exp: '2 Hz は 0.50秒ごと（1個飛ばし！）なので 0, 0.50, 1.00, 1.50秒 を読むと <code>1, 2, 3, 2</code> ➔ <code>01 / 10 / 11 / 10</code> ➔ <strong>01101110</strong> です！'
            },
            {
                label: 'カ',
                title: '空欄［カ］：1チャンネル・1秒あたりのデータ量（bit）の公式',
                opts: ['Q × f', 'Q + f', 'Q − f', 'Q ÷ f'],
                ans: 0,
                shuffle: true,
                hint: '1回あたり Q ビットを1秒に f 回並べるから、掛け算の式になるよ！',
                exp: '1秒あたりのデータ量（bit）は <strong>Q × f</strong> で求められます。'
            },
            {
                label: 'キ',
                title: '空欄［キ］：ネットラジオPCM（22,050 Hz / 16 bit / ステレオ）1秒のバイト数',
                opts: ['11,025', '22,050', '44,100', '88,200', '176,400'],
                ans: 3,
                shuffle: false,
                hint: '式：<code>22,050 × 16 × 2(ステレオ) ÷ 8</code>！先に <code>16 ÷ 8 = 2</code> にして <code>22,050 × 2 × 2</code> を計算してみよう！',
                exp: '<code>22,050 × 16 × 2 ÷ 8 ＝ 22,050 × 4 ＝ 88,200 バイト</code>！音楽CDの半分の周波数なので容量も半分の <strong>88,200 バイト</strong> になります。'
            },
            {
                label: 'ク',
                title: '空欄［ク］：高い音や急な波形変化をより忠実に記録する方法',
                opts: [
                    'f（標本化周波数）を増やす',
                    '全体の録音時間をもっと長く延ばす',
                    'スピーカーの音量を最大まで上げる',
                    '再生時にノイズキャンセラーを使う'
                ],
                ans: 0,
                shuffle: true,
                hint: '時間（ヨコ）の区切りを細かくして1秒間に何度も測れば、急な波の変化も逃さないよ！',
                exp: '時間間隔を細かくして高い音まで再現するには、1秒間の標本化回数である <strong>f（標本化周波数）を増やす</strong>必要があります。'
            },
            {
                label: 'ケ',
                title: '空欄［ケ］：再現性を高めた代わりに生じるトレードオフ',
                opts: [
                    'データ量が増加する',
                    '元の振幅が小さくなる',
                    '不正コピーが容易になる',
                    '雑音ノイズが大幅に増える'
                ],
                ans: 0,
                shuffle: true,
                hint: '公式 <code>Q × f</code> で f を大きくすると、記録するデータ量はどう変わる？',
                exp: 'f を増やすと1秒間に記録する点数が増えるため、<strong>データ量が増加する</strong>というトレードオフが生じます。'
            }
        ]
    },
    {
        id: 'studio-mono',
        shortName: '類題2（標準）：スタジオ収録PCM編',
        badge: '50/25Hz・3bit・24bitモノラル',
        qBits: 3,
        maxVal: 7,
        stepSec: 0.02,
        timeDecimals: 2,
        fHigh: 50,
        fLow: 25,
        leadBits: 12,
        sampleCount: 4,
        points: [1, 4, 7, 5, 2, 6, 3],
        highIndices: [0, 1, 2, 3], // 0, 0.02, 0.04, 0.06s -> 1, 4, 7, 5 -> 001 100 111 101
        lowIndices: [0, 2, 4, 6],  // 0, 0.04, 0.08, 0.12s -> 1, 7, 2, 3 -> 001 111 010 011
        skipIndices: [1, 3, 5],
        graphCaption: '📈 図：スタジオ収録用アナログ信号（縦軸：段階値 0〜7 ／ 横軸：時刻 0〜0.12秒）',
        legendHigh: '50Hz読取点（0.02秒ごと：0, 0.02, 0.04, 0.06秒の4点）',
        legendLow: '25Hz読取点（0.04秒ごと＝1個飛ばし：0, 0.04, 0.08, 0.12秒の4点）',
        calcFormulaTip: '48,000 Hz × 24 bit × 1 ch(モノラル!) ÷ 8 ＝ 48,000 × 3(バイト) × 1',
        passageTopHtml: `
            <p class="mock-passage-text">
                マイクで収録したアナログの音声信号をデジタルデータへ変換する手順を確認しよう。まず、一定の時間間隔ごとに波の高さを取り出す操作を
                <span class="blank-chip" id="blank-chip-0">ア</span> といい、1秒間の回数を <span class="blank-chip-ref" data-ref="0">ア</span> 周波数（<code>f</code>）という。次に、取り出した値を最も近い整数の段階値に割り当てる操作を
                <span class="blank-chip" id="blank-chip-1">イ</span> といい、段階数を決めるビット数を <span class="blank-chip-ref" data-ref="1">イ</span> ビット数（<code>Q</code>）という。最後に各段階値を2進法で符号化する。
            </p>
            <p class="mock-passage-text">
                下図のアナログ信号をデジタル化する。<code>Q</code> を <strong>3ビット</strong>とすると、段階の数は
                <span class="blank-chip" id="blank-chip-2">ウ</span> になる。<code>f</code> を <strong>50 Hz</strong>、<code>Q</code> を 3ビットとして時刻 0 秒から順に表した<strong>先頭 12 ビット（4点分）</strong>は
                <span class="blank-chip" id="blank-chip-3">エ</span> となる。一方、同じ波形を <code>f</code> を <strong>25 Hz</strong>、<code>Q</code> を 3ビットとして時刻 0 秒から順に表した先頭 12 ビットは
                <span class="blank-chip" id="blank-chip-4">オ</span> となる。
            </p>
        `,
        passageBottomHtml: `
            <p class="mock-passage-text">
                1チャンネル・1秒あたりのデータ量（bit）は <span class="blank-chip" id="blank-chip-5">カ</span> で求められる。ナレーション収録用の高精細PCM音声では <code>f = 48,000 Hz</code>、<code>Q = 24 ビット</code>、<strong>モノラル（1チャンネル）</strong>が無圧縮で用いられ、1秒間あたり
                <span class="blank-chip" id="blank-chip-6">キ</span> バイトのデータ量が必要になる。
            </p>
            <p class="mock-passage-text">
                反対に、通信容量を節約するために無圧縮のままデータ量を小さく抑えるには、
                <span class="blank-chip" id="blank-chip-7">ク</span> ことが考えられる。しかし、その代わりに
                <span class="blank-chip" id="blank-chip-8">ケ</span> という課題が生じる。
            </p>
        `,
        blanks: [
            {
                label: 'ア',
                title: '空欄［ア］：一定時間間隔で波の高さを取り出す操作',
                opts: ['標本化', '量子化', '符号化', '数値化', '暗号化', '圧縮化'],
                ans: 0,
                shuffle: true,
                hint: '時間（ヨコ）を一定間隔ごとに刻んで高さを取り出す操作を選ぶニャ！',
                exp: '時間軸を一定間隔ごとに区切って高さを取り出す操作が<strong>標本化</strong>です。'
            },
            {
                label: 'イ',
                title: '空欄［イ］：最も近い整数の段階値を割り当てる操作',
                opts: ['量子化', '標本化', '符号化', '数値化', '暗号化', '圧縮化'],
                ans: 0,
                shuffle: true,
                hint: '波の高さ（タテ）を最も近い整数段階へ丸める操作を選ぶニャ！',
                exp: '縦軸の値を整数の段階値に割り当てる操作が<strong>量子化</strong>です。'
            },
            {
                label: 'ウ',
                title: '空欄［ウ］：量子化ビット数 Q = 3 ビットのときの段階の数',
                opts: ['2³', '3²', '3', '3⁸', '8³'],
                ans: 0,
                shuffle: true,
                hint: '3ビットなら <code>2 × 2 × 2</code>！累乗の底（下）は必ず <strong>2</strong> だニャ！',
                exp: '3ビットの段階数は <strong>2³（＝8段階：0〜7）</strong> です。<code>3²</code> との混同に注意！'
            },
            {
                label: 'エ',
                title: '空欄［エ］：f = 50 Hz、Q = 3 bit、時刻0からの先頭12ビット',
                opts: ['001100111101', '001111010011', '001100111110', '010100111101', '001101111101'],
                ans: 0,
                shuffle: true,
                hint: '①周期は <code>1 ÷ 50 = 0.02秒</code> ごと！ ②12ビット ÷ 3bit ＝ <strong>最初の4点（0, 0.02, 0.04, 0.06秒）</strong>を読むニャ！',
                exp: '50 Hz は 0.02秒ごとなので 0, 0.02, 0.04, 0.06秒 を読むと <code>1, 4, 7, 5</code> ➔ 3bit2進数で <code>001 / 100 / 111 / 101</code> ➔ <strong>001100111101</strong> です！'
            },
            {
                label: 'オ',
                title: '空欄［オ］：f = 25 Hz、Q = 3 bit、時刻0からの先頭12ビット',
                opts: ['001111010011', '001100111101', '001111010100', '001111001011', '010111010011'],
                ans: 0,
                shuffle: true,
                hint: '①周期は <code>1 ÷ 25 = 0.04秒</code> ごと（0.02秒目盛りを<strong>1個飛ばし</strong>！）。 ②読むのは <strong>0, 0.04, 0.08, 0.12秒</strong> の4点だニャ！',
                exp: '25 Hz は 0.04秒ごと（1個飛ばし！）なので 0, 0.04, 0.08, 0.12秒 を読むと <code>1, 7, 2, 3</code> ➔ <code>001 / 111 / 010 / 011</code> ➔ <strong>001111010011</strong> です！'
            },
            {
                label: 'カ',
                title: '空欄［カ］：1チャンネル・1秒あたりのデータ量（bit）の公式',
                opts: ['Q × f', 'Q + f', 'Q − f', 'Q ÷ f'],
                ans: 0,
                shuffle: true,
                hint: '1回あたり Q ビットを1秒に f 回並べる計算式はどれ？',
                exp: '1秒あたりのデータ量（bit）は <strong>Q × f</strong> です。'
            },
            {
                label: 'キ',
                title: '空欄［キ］：スタジオ収録（48,000 Hz / 24 bit / モノラル1ch）1秒のバイト数',
                opts: ['48,000', '72,000', '144,000', '288,000', '1,152,000'],
                ans: 2,
                shuffle: false,
                hint: '⚠️ <strong>モノラル（1チャンネル）</strong>だから ×2 は不要！式：<code>48,000 × 24 × 1 ÷ 8</code>。先に <code>24 ÷ 8 = 3</code> にすると <code>48,000 × 3</code> で一瞬だニャ！',
                exp: 'モノラル1chなので <code>48,000 × 24 × 1 ÷ 8 ＝ 48,000 × 3 ＝ 144,000 バイト</code>！ステレオ癖で×2すると 288,000 になる引っかけに注意！'
            },
            {
                label: 'ク',
                title: '空欄［ク］：無圧縮のままデータ量を小さく抑える方法',
                opts: [
                    'f や Q の値を小さくする',
                    '再生速度を2倍に速めて保存する',
                    '録音マイクの感度を下げて収録する',
                    '保存するファイル名を短く変更する'
                ],
                ans: 0,
                shuffle: true,
                hint: 'データ量は <code>Q × f</code> で決まるから、この掛け算の答えを小さくするにはどうする？',
                exp: 'データ量は <code>Q × f</code> に比例するため、<strong>f や Q の値を小さくする</strong>ことでデータ容量を節約できます。'
            },
            {
                label: 'ケ',
                title: '空欄［ケ］：データ量を小さく抑えた代わりに生じるトレードオフ',
                opts: [
                    '元の音より音質が低下する',
                    '録音できる時間が短くなる',
                    'ファイルの拡張子が変わる',
                    '再生時の音量が必ず0になる'
                ],
                ans: 0,
                shuffle: true,
                hint: '時間や高さの目盛りを粗くすると、元の滑らかな波形とのズレが大きくなって聞こえはどうなる？',
                exp: 'f や Q を下げると波形が粗くガビガビになり、<strong>元の音より音質が低下する</strong>というトレードオフが生じます。'
            }
        ]
    },
    {
        id: 'video-pcm',
        shortName: '類題3（応用）：動画配信PCM編',
        badge: '20/10Hz・4bit・48kHz',
        qBits: 4,
        maxVal: 15,
        stepSec: 0.05,
        timeDecimals: 2,
        fHigh: 20,
        fLow: 10,
        leadBits: 12,
        sampleCount: 3,
        points: [3, 10, 14, 6, 2, 9, 12],
        highIndices: [0, 1, 2],    // 0, 0.05, 0.10s -> 3, 10, 14 -> 0011 1010 1110
        lowIndices: [0, 2, 4],     // 0, 0.10, 0.20s -> 3, 14, 2  -> 0011 1110 0010
        skipIndices: [1, 3, 5],
        graphCaption: '📈 図：動画配信用アナログ信号（縦軸：段階値 0〜15 ／ 横軸：時刻 0〜0.30秒）',
        legendHigh: '20Hz読取点（0.05秒ごと：0, 0.05, 0.10秒の3点）',
        legendLow: '10Hz読取点（0.10秒ごと＝1個飛ばし：0, 0.10, 0.20秒の3点）',
        calcFormulaTip: '48,000 Hz × 16 bit × 2 ch ÷ 8 ＝ 48,000 × 2(バイト) × 2(ch)',
        passageTopHtml: `
            <p class="mock-passage-text">
                アナログの音声信号をデジタルデータへ変換するには、次の手順が用いられる。まず、一定の時間間隔ごとに波の高さを取り出す。この操作を
                <span class="blank-chip" id="blank-chip-0">ア</span> といい、1秒間に取り出す回数を <span class="blank-chip-ref" data-ref="0">ア</span> 周波数（以降、<code>f</code> と呼ぶ）という。次に、取り出した値をあらかじめ決めた段階のうち最も近い整数の段階値に割り当てる。この操作を
                <span class="blank-chip" id="blank-chip-1">イ</span> といい、段階の数を決めるビット数を <span class="blank-chip-ref" data-ref="1">イ</span> ビット数（以降、<code>Q</code> と呼ぶ）という。最後に各段階値を2進法で符号化して並べるとデジタル化が完了する。
            </p>
            <p class="mock-passage-text">
                この手順で、下図のアナログ信号をデジタル化する。<code>Q</code> を <strong>4ビット</strong>とすると、段階の数は
                <span class="blank-chip" id="blank-chip-2">ウ</span> になる。<code>f</code> を <strong>20 Hz</strong>、<code>Q</code> を 4ビットとして時刻 0 秒から順に表した<strong>先頭 12 ビット（3点分）</strong>は
                <span class="blank-chip" id="blank-chip-3">エ</span> となる。一方、同じ波形を <code>f</code> を <strong>10 Hz</strong>、<code>Q</code> を 4ビットとして時刻 0 秒から順に表した先頭 12 ビットは
                <span class="blank-chip" id="blank-chip-4">オ</span> となる。
            </p>
        `,
        passageBottomHtml: `
            <p class="mock-passage-text">
                1チャンネル・1秒あたりのデータ量（bit）は <span class="blank-chip" id="blank-chip-5">カ</span> で求められる。動画配信の現場で広く使われるPCM音声では <code>f = 48,000 Hz</code>、<code>Q = 16 ビット</code> が無圧縮で用いられ、左右2チャンネルの<strong>ステレオ音声</strong>では 1秒間あたり
                <span class="blank-chip" id="blank-chip-6">キ</span> バイトのデータ量が必要になる。
            </p>
            <p class="mock-passage-text">
                また、デジタル化の際に <span class="blank-chip-ref" data-ref="1">イ</span> によって丸め誤差が生じるが、
                <span class="blank-chip" id="blank-chip-7">ク</span> ことでこの誤差を小さくできる。しかし、その代わりに
                <span class="blank-chip" id="blank-chip-8">ケ</span> という課題が生じる。
            </p>
        `,
        blanks: [
            {
                label: 'ア',
                title: '空欄［ア］：一定時間間隔で波の高さを取り出す操作',
                opts: ['標本化', '量子化', '符号化', '数値化', '暗号化', '圧縮化'],
                ans: 0,
                shuffle: true,
                hint: '時間軸（ヨコ）を一定間隔ごとに区切ってサンプリング（標本を取る）する操作の名前を選ぶニャ！',
                exp: '横軸（時間）を一定間隔ごとに区切って高さを取り出す操作が<strong>標本化（サンプリング）</strong>です。'
            },
            {
                label: 'イ',
                title: '空欄［イ］：最も近い整数の段階値を割り当てる操作',
                opts: ['量子化', '標本化', '符号化', '数値化', '暗号化', '圧縮化'],
                ans: 0,
                shuffle: true,
                hint: '波の高さ（タテ）を段階の目盛り（整数の段階値）に丸めて割り当てる操作の名前を選ぶニャ！',
                exp: '縦軸（高さ）をあらかじめ決めた段階のうち最も近い整数へ丸めて割り当てる操作が<strong>量子化</strong>です。'
            },
            {
                label: 'ウ',
                title: '空欄［ウ］：量子化ビット数 Q = 4 ビットのときの段階の数',
                opts: ['2⁴', '4²', '4', '4¹⁰', '10⁴'],
                ans: 0,
                shuffle: true,
                hint: '1ビット増えるごとに表現数は <strong>2倍</strong>！<code>2 × 2 × 2 × 2</code> を累乗で表すとどれ？（<code>4²</code> と逆にしないよう注意！）',
                exp: '1ビットで2通り（0か1）なので、Qビットの段階数は <strong>2<sup>Q</sup></strong> 通り。4ビットなら <strong>2⁴（＝16段階：0〜15）</strong> です。'
            },
            {
                label: 'エ',
                title: '空欄［エ］：f = 20 Hz、Q = 4 bit、時刻0からの先頭12ビット',
                opts: ['001110101110', '001111100010', '001110111110', '011010101110', '001110101100'],
                ans: 0,
                shuffle: true,
                hint: '①周期は <code>1 ÷ 20 = 0.05秒</code> ごと！ ②12ビット ÷ 4bit ＝ <strong>最初の3点（0, 0.05, 0.10秒）</strong>を読むよ！上の「🟢［エ］の読取点だけ」＋「🧭 2進数早見表」も使ってみてニャ！',
                exp: '20 Hz は 0.05秒ごとなので時刻 0, 0.05, 0.10秒 を読むと段階値は <code>3, 10, 14</code> ➔ 4bit2進数で <code>0011 / 1010 / 1110</code> ➔ <strong>001110101110</strong> です！'
            },
            {
                label: 'オ',
                title: '空欄［オ］：f = 10 Hz、Q = 4 bit、時刻0からの先頭12ビット',
                opts: ['001111100010', '001110101110', '001111100110', '001110100010', '010011100010'],
                ans: 0,
                shuffle: true,
                hint: '①周期は <code>1 ÷ 10 = 0.10秒</code> ごと（0.05秒目盛りを<strong>1個飛ばし</strong>！）。 ②読むのは <strong>0, 0.10, 0.20秒</strong> の3点！上の「🔵［オ］の1個飛ばし点だけ」を押すと読む点が見えるよ！',
                exp: '10 Hz は 0.10秒ごと（1個飛ばし！）なので時刻 0, 0.10, 0.20秒 を読むと <code>3, 14, 2</code> ➔ <code>0011 / 1110 / 0010</code> ➔ <strong>001111100010</strong> です！'
            },
            {
                label: 'カ',
                title: '空欄［カ］：1チャンネル・1秒あたりのデータ量（bit）の公式',
                opts: ['Q × f', 'Q + f', 'Q − f', 'Q ÷ f'],
                ans: 0,
                shuffle: true,
                hint: '「1回につき Q ビット」を「1秒間に f 回」記録するから、足し算？掛け算？割り算？',
                exp: '1回あたり Q ビットを1秒間に f 回記録するので、1秒あたりのデータ量（bit）は掛け算の <strong>Q × f</strong> です！'
            },
            {
                label: 'キ',
                title: '空欄［キ］：動画配信PCM（48,000 Hz / 16 bit / ステレオ）1秒のバイト数',
                opts: ['24,000', '48,000', '96,000', '192,000', '384,000'],
                ans: 3,
                shuffle: false,
                hint: '式：<code>48,000 × 16 × 2(ステレオ) ÷ 8</code>！コツ：先に <code>16 bit ÷ 8 = 2バイト</code> に直すと <code>48,000 × 2 × 2</code> で暗算できるニャ！',
                exp: '総ビット数 ＝ <code>48,000 × 16 × 2 ＝ 1,536,000 bit</code>。バイト換算で <code>÷ 8</code> すると <strong>192,000 バイト</strong>！（ステレオ×2を忘れると 96,000 になる罠に注意！）'
            },
            {
                label: 'ク',
                title: '空欄［ク］：量子化による丸め誤差を小さくする方法',
                opts: [
                    'Q（量子化ビット数）を増やす',
                    '全体の録音時間をもっと長く延ばす',
                    '高価な記憶媒体へデータを保存する',
                    '再生時にノイズキャンセラーを使う'
                ],
                ans: 0,
                shuffle: true,
                hint: 'タテ（段階値）の目盛りをもっと細かく刻めば丸め誤差は小さくなるよ！目盛りの数を決める記号はどれ？',
                exp: '段階数 2<sup>Q</sup> を増やして目盛りを細かくすれば丸め誤差が減るため、<strong>Q（量子化ビット数）を増やす</strong>のが正解です。'
            },
            {
                label: 'ケ',
                title: '空欄［ケ］：誤差を小さくした代わりに生じるトレードオフ',
                opts: [
                    'データ量が増加する',
                    '元の振幅が小さくなる',
                    '不正コピーが容易になる',
                    '雑音ノイズが大幅に増える'
                ],
                ans: 0,
                shuffle: true,
                hint: '公式 <code>Q × f</code> を思い出そう！Q を増やすと、掛け算の結果（ファイルサイズ）はどうなる？',
                exp: 'データ量は <code>Q × f</code> に比例するため、Qを増やして高精度にすると必然的に<strong>データ量が増加する</strong>というトレードオフが生じます！'
            }
        ]
    }
];

function getCurrentMockSet() {
    return MOCK_PROBLEM_SETS[appState.mockSetIdx] || MOCK_PROBLEM_SETS[0];
}

function prepareMockTestQuestions() {
    const pset = getCurrentMockSet();
    appState.mockShuffled = pset.blanks.map((q) => {
        if (!q.shuffle) {
            return { ...q, opts: [...q.opts], ans: q.ans };
        }
        const correctTxt = q.opts[q.ans];
        const distractors = q.opts.filter((_, i) => i !== q.ans);
        for (let i = distractors.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [distractors[i], distractors[j]] = [distractors[j], distractors[i]];
        }
        const ansSlot = Math.floor(Math.random() * q.opts.length);
        const newOpts = [];
        let dIdx = 0;
        for (let s = 0; s < q.opts.length; s++) {
            newOpts.push(s === ansSlot ? correctTxt : distractors[dIdx++]);
        }
        return { ...q, opts: newOpts, ans: ansSlot };
    });
}

function openMockTestModal() {
    sound.playClick();
    if (!appState.mockShuffled || appState.mockShuffled.length !== getCurrentMockSet().blanks.length) {
        prepareMockTestQuestions();
    }
    const modal = document.getElementById('modal-mocktest');
    if (modal) modal.classList.add('active');
    renderMockTestModal();
}

function closeMockTestModal(e) {
    if (e && e.target !== document.getElementById('modal-mocktest')) return;
    sound.playClick();
    const modal = document.getElementById('modal-mocktest');
    if (modal) modal.classList.remove('active');
}

function selectMockProblemSet(idx) {
    sound.playClick();
    appState.mockSetIdx = idx % MOCK_PROBLEM_SETS.length;
    appState.mockAnswers = {};
    appState.mockHintOpen = {};
    appState.mockGuideMode = 'off';
    prepareMockTestQuestions();
    renderMockTestModal();
    const body = document.getElementById('mocktest-body');
    const pLeft = document.getElementById('mock-pane-left');
    const pRight = document.getElementById('mock-pane-right');
    if (body) body.scrollTop = 0;
    if (pLeft) pLeft.scrollTop = 0;
    if (pRight) pRight.scrollTop = 0;
}

function nextMockProblemSet() {
    selectMockProblemSet((appState.mockSetIdx + 1) % MOCK_PROBLEM_SETS.length);
}

function resetMockTest() {
    sound.playClick();
    appState.mockAnswers = {};
    appState.mockHintOpen = {};
    appState.mockGuideMode = 'off';
    prepareMockTestQuestions();
    renderMockTestModal();
}

function toggleMockRescueGuide() {
    sound.playClick();
    appState.mockRescueOpen = !appState.mockRescueOpen;
    renderMockRescuePanel();
}

function setMockGuideMode(mode) {
    sound.playClick();
    appState.mockGuideMode = mode;
    renderMockTestGraph();
}

function toggleMockQuestionHint(qIdx) {
    sound.playClick();
    appState.mockHintOpen[qIdx] = !appState.mockHintOpen[qIdx];
    renderMockTestModal();
}

function renderMockRescuePanel() {
    const panel = document.getElementById('mock-rescue-panel');
    const btn = document.getElementById('btn-mock-rescue');
    const pset = getCurrentMockSet();
    if (btn) {
        btn.textContent = appState.mockRescueOpen
            ? '🧭 解き方ガイド＆2進数表を閉じる'
            : '🧭 解き方ガイド＆2進数早見表';
    }
    if (!panel) return;
    panel.style.display = appState.mockRescueOpen ? 'block' : 'none';
    if (!appState.mockRescueOpen) return;

    const binCells = Array.from({ length: pset.maxVal + 1 }, (_, n) => {
        const b = n.toString(2).padStart(pset.qBits, '0');
        return `<div class="rescue-bin-cell"><b>${n}</b> ➔ <span>${b}</span></div>`;
    }).join('');

    panel.innerHTML = `
        <div class="rescue-title">🧭 分からない人向け：3ステップ攻略ガイド（${pset.shortName}）</div>
        <div class="rescue-steps-grid">
            <div class="rescue-step-card">
                <strong>① 用語と段階数［ア・イ・ウ］</strong>
                ヨコ（時間）を切る＝<b>標本化</b><br>
                タテ（高さ）を整数化＝<b>量子化</b><br>
                段階数 ＝ <b>2<sup>Q</sup></b>（今回は 2<sup>${pset.qBits}</sup> = ${pset.maxVal + 1}段階）
            </div>
            <div class="rescue-step-card">
                <strong>② グラフ読取［エ・オ］</strong>
                読む間隔 ＝ <b>1 ÷ f 秒</b>！<br>
                ・${pset.fHigh}Hz：${pset.stepSec}秒ごと（1目盛りずつ）<br>
                ・${pset.fLow}Hz：${(pset.stepSec * 2).toFixed(pset.timeDecimals)}秒ごと（<b>1個飛ばし！</b>）<br>
                先頭${pset.leadBits}bit ÷ ${pset.qBits}bit ＝ <b>最初の${pset.sampleCount}点</b>を読む！
            </div>
            <div class="rescue-step-card">
                <strong>③ バイト計算の裏ワザ［カ・キ］</strong>
                1秒(bit) ＝ <b>Q × f × ch数</b><br>
                バイト換算は最後に <b>÷ 8</b>！<br>
                今回：<code>${pset.calcFormulaTip}</code>
            </div>
        </div>
        <div class="rescue-bin-title">🔢 ${pset.qBits}ビット 10進数 ⇔ 2進数 早見表（0〜${pset.maxVal}）</div>
        <div class="rescue-bin-grid">${binCells}</div>
    `;
}

function renderMockTestGraph() {
    const pset = getCurrentMockSet();
    const mode = appState.mockGuideMode;
    const pill = document.getElementById('mock-guide-pill');
    const cap = document.getElementById('mock-graph-caption');
    const legend = document.getElementById('mock-graph-legend');
    const btnHigh = document.getElementById('btn-gmode-high');
    const btnLow = document.getElementById('btn-gmode-low');

    if (cap) cap.textContent = pset.graphCaption;
    if (btnHigh) btnHigh.textContent = `🟢 ［エ］${pset.fHigh}Hzの点だけ`;
    if (btnLow) btnLow.textContent = `🔵 ［オ］${pset.fLow}Hz(1個飛ばし)`;

    document.querySelectorAll('#mock-guide-modes .mock-mode-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.gmode === mode);
    });

    if (pill) {
        const labels = {
            off: '補助線：OFF（本番）',
            high: `補助線：${pset.fHigh}Hz 読取点`,
            low: `補助線：${pset.fLow}Hz 1個飛ばし`,
            both: '補助線：2進数まで全表示'
        };
        pill.textContent = labels[mode] || labels.off;
        pill.className = mode === 'off' ? 'status-pill warn' : 'status-pill';
    }

    if (legend) {
        legend.innerHTML = `
            <span><i class="dot pink"></i>アナログ信号波形</span>
            <span><i class="dot lime"></i>${pset.legendHigh}</span>
            <span><i class="dot cyan"></i>${pset.legendLow}</span>
        `;
    }

    drawTextbookGridWave('canvas-mock-wave', pset.points, {
        maxVal: pset.maxVal,
        stepSec: pset.stepSec,
        bitWidth: pset.qBits,
        timeDecimals: pset.timeDecimals,
        highIndices: pset.highIndices,
        lowIndices: pset.lowIndices,
        skipIndices: mode === 'low' ? pset.skipIndices : [],
        showSkipLabel: mode === 'low',
        guideMode: mode
    });
}

function renderMockTestModal() {
    const pset = getCurrentMockSet();

    // 類題パターン切替タブを描画
    const setBar = document.getElementById('mock-set-bar');
    if (setBar) {
        setBar.innerHTML = MOCK_PROBLEM_SETS.map((s, idx) => `
            <button type="button" class="mock-set-btn ${idx === appState.mockSetIdx ? 'active' : ''}" onclick="selectMockProblemSet(${idx})">
                ${s.shortName}
                <small>${s.badge}</small>
            </button>
        `).join('');
    }

    // 本文を類題に合わせて描画
    const pTop = document.getElementById('mock-passage-top');
    const pBot = document.getElementById('mock-passage-bottom');
    const pTitle = document.getElementById('mock-passage-title');
    if (pTitle) pTitle.textContent = `📖 ${pset.shortName}：文章と図を読み、空欄［ア］〜［ケ］を右（スマホは下）から選べ。`;
    if (pTop) pTop.innerHTML = pset.passageTopHtml;
    if (pBot) pBot.innerHTML = pset.passageBottomHtml;

    renderMockRescuePanel();
    renderMockTestGraph();

    const list = document.getElementById('mock-questions-list');
    const progTxt = document.getElementById('mock-progress-txt');
    const banner = document.getElementById('mock-result-banner');
    if (!list) return;

    const total = appState.mockShuffled.length;
    const answeredCount = Object.keys(appState.mockAnswers).length;
    if (progTxt) progTxt.textContent = `${answeredCount} / ${total} 空欄解答`;

    // 本文中の空欄チップ（参照チップ含む）を更新
    appState.mockShuffled.forEach((q, idx) => {
        const chip = document.getElementById(`blank-chip-${idx}`);
        const chosen = appState.mockAnswers[idx];
        if (chip) {
            if (chosen === undefined) {
                chip.textContent = q.label;
                chip.className = 'blank-chip';
            } else {
                const ok = chosen === q.ans;
                chip.textContent = `${q.label}: ${q.opts[chosen]}`;
                chip.className = `blank-chip ${ok ? 'ok' : 'ng'}`;
            }
        }
        document.querySelectorAll(`.blank-chip-ref[data-ref="${idx}"]`).forEach(refEl => {
            if (chosen === undefined) {
                refEl.textContent = q.label;
                refEl.className = 'blank-chip-ref';
            } else {
                const ok = chosen === q.ans;
                refEl.textContent = q.opts[chosen];
                refEl.className = `blank-chip-ref ${ok ? 'ok' : 'ng'}`;
            }
        });
    });

    if (banner) {
        if (answeredCount === total) {
            const correctCount = appState.mockShuffled.filter((q, idx) => appState.mockAnswers[idx] === q.ans).length;
            banner.style.display = 'block';
            banner.innerHTML = `
                <div style="font-size:1.7rem;">🏆</div>
                <div style="font-weight:900; color:#FACC15; font-size:1.08rem;">
                    ${pset.shortName} 採点完了：${correctCount} / ${total} 問正解！
                </div>
                <div style="font-size:0.86rem; margin-top:4px;">
                    ${correctCount === total
                        ? '✨ 全空欄パーフェクト！下の「🎲 次の類似問題へチェンジ」で別の周波数・ビット数パターンも制覇しようニャ！'
                        : '間違えた空欄の解説や「🧭 解き方ガイド」を確認して、満点＆別類題にも挑戦しようニャ！'}
                </div>
            `;
        } else {
            banner.style.display = 'none';
        }
    }

    list.innerHTML = '';
    appState.mockShuffled.forEach((q, qIdx) => {
        const chosen = appState.mockAnswers[qIdx];
        const answered = chosen !== undefined;
        const hintOpen = Boolean(appState.mockHintOpen[qIdx]);
        const card = document.createElement('div');
        card.className = 'lego-exam-q mock-q-card';
        card.innerHTML = `
            <div class="mock-q-head-row">
                <div class="lego-exam-q-title">
                    <span class="mock-blank-tag">${q.label}</span> ${q.title}
                </div>
                <button type="button" class="btn-q-hint" onclick="toggleMockQuestionHint(${qIdx})">
                    ${hintOpen ? '💡 ヒントを隠す' : '💡 ヒントを見る'}
                </button>
            </div>
            ${hintOpen ? `<div class="mock-q-hint-box">🐱 <strong>ヒント：</strong>${q.hint}</div>` : ''}
            <div class="lego-exam-opts mock-opts-grid" data-mockq="${qIdx}"></div>
            <div class="lego-exam-exp" style="display:${answered ? 'block' : 'none'};">
                ${answered ? (chosen === q.ans ? '✅ <strong>正解ニャ！</strong> ' : '❌ <strong>不正解ニャ！</strong> ') + q.exp : ''}
                ${answered && chosen !== q.ans ? renderInlineKarteHtml(q, q.opts[chosen], pset) : ''}
            </div>
        `;
        const optsWrap = card.querySelector('.lego-exam-opts');
        q.opts.forEach((optTxt, oIdx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'lego-exam-opt';
            btn.textContent = `${oIdx + 1}. ${optTxt}`;
            if (answered) {
                btn.disabled = true;
                if (oIdx === q.ans) btn.classList.add('correct');
                else if (oIdx === chosen) btn.classList.add('wrong');
            } else {
                btn.addEventListener('click', () => {
                    appState.mockAnswers[qIdx] = oIdx;
                    const isOk = oIdx === q.ans;
                    if (isOk) {
                        sound.playSuccess();
                        recordDjHit(220, `空欄［${q.label}］JUST!!`, `${q.opts[oIdx]} 正解 +220`, 'cyan');
                    } else {
                        sound.playHarisen();
                        recordDjMiss(`空欄［${q.label}］MISS`, '解説を確認するニャ！');
                        const diag = diagnoseMockMistake(q, q.opts[oIdx], pset);
                        recordMistakeDiagnosis(diag);
                    }
                    checkMockCompletionAchievements();
                    renderMockTestModal();
                });
            }
            optsWrap.appendChild(btn);
        });
        list.appendChild(card);
    });
}

// ============================================================================
// 16. 全マシマシ新世代モジュール（①赤ペン ②病名カルテ ③カンペ ④メモ帳 ⑤60秒検定 ⑥免許証 ⑦上位バッジ ⑧着せ替え実績 ⑨声劣化 ⑩投影 ⑪スタンプ）
// ============================================================================
const PCM_PROFILE_KEY = 'joho1_pcm_dj_profile_v1';
const BASE_PASSCODE = '標本化と量子化と符号化で音はビットになるニャ';

let scratchpadCtrl = null;

const PCM_JOB_LADDER = [
    { minScore: 0,    title: '時給1,100円 深夜見習い' },
    { minScore: 1000, title: 'PCMバイトリーダー' },
    { minScore: 2500, title: '44.1kHz 副店長' },
    { minScore: 4500, title: 'プラチナ音質主任' },
    { minScore: 7000, title: '名誉コタツ取締役' }
];

const WARDROBE_ITEMS = [
    { id: 'none',    emoji: '',   name: '標準（すっぴん虚無猫）', needScore: 0 },
    { id: 'glasses', emoji: '🕶️', name: 'パリピサングラス',       needScore: 300 },
    { id: 'ribbon',  emoji: '🎀', name: 'ネオン推しリボン',       needScore: 800 },
    { id: 'scarf',   emoji: '🧣', name: 'コタツ愛用マフラー',     needScore: 1500 },
    { id: 'crown',   emoji: '👑', name: 'プラチナ黄金王冠',       needScore: 2500 },
    { id: 'sparkle', emoji: '✨', name: 'ハイレゾ伝説オーラ',     needScore: 4000 }
];

const SECRET_ACHIEVEMENTS = [
    { id: 'scratch_king',  icon: '💿', name: '伝説のパリピ猫',     cond: 'HUDのSCRATCHを5回回す' },
    { id: 'solo_genius',   icon: '🧠', name: '完全独力マスター',   cond: '共通テスト演習(ア〜ケ)をヒント0回で9/9満点' },
    { id: 'triple_crown',  icon: '👑', name: '類題トリプルクラウン', cond: '類題1・2・3すべてを9/9満点制覇' },
    { id: 'redpen_master', icon: '🖍️', name: '鬼の赤ペン先生',     cond: '勘違い答案・赤ペン添削 全3問突破' },
    { id: 'speed_master',  icon: '⚡', name: '音速のビット職人',   cond: '60秒スピード検定で10問以上正解' },
    { id: 'voice_doctor',  icon: '🎤', name: 'ガビガビ音響博士',   cond: '劣化ラボで1bitガビガビ音を体験' }
];

const pcmProfile = {
    equippedAcc: 'none',
    achievements: [],
    clearedMockSets: [],
    noMissMockClear: false,
    speedBest: 0,
    redPenSolved: [],
    scratchCount: 0,
    mistakes: {},
    epithet: ''
};

function loadPcmProfile() {
    try {
        const raw = window.localStorage.getItem(PCM_PROFILE_KEY);
        if (!raw) return;
        const data = JSON.parse(raw);
        if (data && typeof data === 'object') {
            Object.assign(pcmProfile, data);
            if (!Array.isArray(pcmProfile.achievements)) pcmProfile.achievements = [];
            if (!Array.isArray(pcmProfile.clearedMockSets)) pcmProfile.clearedMockSets = [];
            if (!Array.isArray(pcmProfile.redPenSolved)) pcmProfile.redPenSolved = [];
            if (!pcmProfile.mistakes || typeof pcmProfile.mistakes !== 'object') pcmProfile.mistakes = {};
        }
    } catch (_) {}
}

function savePcmProfile() {
    try {
        window.localStorage.setItem(PCM_PROFILE_KEY, JSON.stringify(pcmProfile));
    } catch (_) {}
}

function getJobTitle(score = appState.score) {
    let cur = PCM_JOB_LADDER[0].title;
    PCM_JOB_LADDER.forEach(j => { if (score >= j.minScore) cur = j.title; });
    return cur;
}

function getEquippedEmoji() {
    const found = WARDROBE_ITEMS.find(it => it.id === pcmProfile.equippedAcc);
    return found ? found.emoji : '';
}

function syncAvatarVisuals() {
    const accEl = document.getElementById('title-acc-badge');
    const jobPill = document.getElementById('title-job-pill');
    if (accEl) accEl.textContent = getEquippedEmoji();
    if (jobPill) jobPill.textContent = `💿 ${getJobTitle()} // IIDX EDITION`;
}

function unlockAchievement(achId) {
    if (pcmProfile.achievements.includes(achId)) return;
    const def = SECRET_ACHIEVEMENTS.find(a => a.id === achId);
    if (!def) return;
    pcmProfile.achievements.push(achId);
    savePcmProfile();
    sound.playFanfare();
    triggerDjCallout(`🏆 隠し実績解除！`, `${def.icon} ${def.name}`, 'gold');
}

function onTurntableScratchTrack() {
    pcmProfile.scratchCount = (pcmProfile.scratchCount || 0) + 1;
    savePcmProfile();
    if (pcmProfile.scratchCount >= 5) unlockAchievement('scratch_king');
    syncAvatarVisuals();
}

function closeModalById(id, e = null) {
    if (e && e.target !== document.getElementById(id)) return;
    sound.playClick();
    const el = document.getElementById(id);
    if (el) el.classList.remove('active');
}

function toggleScratchpad() {
    if (!scratchpadCtrl) {
        scratchpadCtrl = LegoUI.createScratchpad({ soundEngine: sound, showBitHelper: true });
    }
    scratchpadCtrl.toggle();
}

function openHubModal() {
    sound.playClick();
    renderKarteBox('hub-karte-preview');
    const el = document.getElementById('modal-hub');
    if (el) el.classList.add('active');
}

// ---------- ② 誤答パターン別『つまずき病名カルテ』 ----------
function diagnoseMockMistake(q, chosenText, pset) {
    const lbl = q.label;
    const txt = String(chosenText || '');
    if (lbl === 'ア' || lbl === 'イ') {
        return {
            id: 'term_swap',
            name: '標本化⇔量子化あべこべ症候群',
            tip: '「ヨコ(時間)を切る＝標本化」「タテ(高さ)を整数化＝量子化」と漢字の向きで覚えよう！'
        };
    }
    if (lbl === 'ウ') {
        return {
            id: 'power_flip',
            name: '底と指数ひっくり返り症候群',
            tip: `段階数は必ず「2のQ乗（2^${pset.qBits}）」！底(下)が2、指数(上)がビット数Qだニャ！`
        };
    }
    if (lbl === 'エ' || lbl === 'オ') {
        const otherAns = lbl === 'エ' ? pset.blanks[4].opts[0] : pset.blanks[3].opts[0];
        if (txt === otherAns) {
            return {
                id: 'skip_forget',
                name: '1個飛ばし忘れ症候群',
                tip: `周期は「1 ÷ f 秒」！周波数が半分になると読む時刻は【1個飛ばし】になるニャ！`
            };
        }
        return {
            id: 'bin_slip',
            name: '2進数うっかり変換ズレ症候群',
            tip: '「✏️ メモ」の 8|4|2|1 バーか「🧭 2進数早見表」で1点ずつ指差し確認しよう！'
        };
    }
    if (lbl === 'カ') {
        return {
            id: 'formula_op',
            name: '公式の演算うっかり症候群',
            tip: '1回Qビットを1秒にf回記録するので、データ量(bit)は必ず掛け算の「Q × f」だニャ！'
        };
    }
    if (lbl === 'キ') {
        const cleanNum = Number(txt.replace(/,/g, ''));
        const correctNum = Number(q.opts[q.ans].replace(/,/g, ''));
        if (cleanNum === correctNum / 2) {
            return {
                id: 'stereo_forget',
                name: 'ステレオ×2忘れ症候群',
                tip: 'ステレオは左右2チャンネルなので最後に「× 2」を忘れないよう赤丸チェックだニャ！'
            };
        }
        if (cleanNum === correctNum * 2) {
            return {
                id: 'mono_double',
                name: 'モノラルなのに×2しちゃう癖症候群',
                tip: '問題文が「モノラル(1ch)」か「ステレオ(2ch)」か毎回必ず下線を引くニャ！'
            };
        }
        if (cleanNum === correctNum * 8) {
            return {
                id: 'div8_forget',
                name: '÷8（ビット→バイト）すっ飛ばし症候群',
                tip: '1バイト＝8ビット！バイト数を聞かれたら最後に必ず「÷ 8」（または16bit=2B）をするニャ！'
            };
        }
        return {
            id: 'byte_calc',
            name: '音声データ量・単位迷子症候群',
            tip: '「f × (Q÷8) × ch数」の順に計算すると暗算ミスが一気にゼロになるニャ！'
        };
    }
    return {
        id: 'tradeoff_mix',
        name: '音質と容量の天秤ズレ症候群',
        tip: 'fやQを増やす＝原音に近づき高音質（誤差小）⇔ データ量が増加、のトレードオフをセットで覚えよう！'
    };
}

function recordMistakeDiagnosis(diag) {
    if (!diag || !diag.id) return;
    if (!pcmProfile.mistakes[diag.id]) {
        pcmProfile.mistakes[diag.id] = { ...diag, count: 0 };
    }
    pcmProfile.mistakes[diag.id].count++;
    savePcmProfile();
}

function renderInlineKarteHtml(q, chosenText, pset) {
    const diag = diagnoseMockMistake(q, chosenText, pset);
    return `<div class="inline-karte-alert">🩺 <strong>診断カルテ：【${diag.name}】</strong><br>💊 処方箋：${diag.tip}</div>`;
}

function renderKarteBox(containerId) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const list = Object.values(pcmProfile.mistakes || {}).sort((a, b) => b.count - a.count);
    if (!list.length) {
        el.innerHTML = `
            <div class="karte-box healthy">
                <div class="karte-head">🩺 つまずき診断カルテ：異常なし（パーフェクト健康体！）</div>
                <div style="font-size:0.8rem; color:#D1FAE5;">今のところ典型ミスは未発症だニャ！本番テストもこの調子で「÷8」と「1個飛ばし」だけ確認しようニャ！</div>
            </div>
        `;
        return;
    }
    el.innerHTML = `
        <div class="karte-box">
            <div class="karte-head">🩺 あなたのつまずき診断カルテ（テスト前にここだけ見直せ！）</div>
            ${list.slice(0, 3).map(m => `
                <div class="karte-item">
                    <strong>【${m.name}】（検知 ${m.count}回）</strong>
                    💊 処方箋：${m.tip}
                </div>
            `).join('')}
        </div>
    `;
}

function checkMockCompletionAchievements() {
    const total = appState.mockShuffled.length;
    const answered = Object.keys(appState.mockAnswers).length;
    if (answered < total) return;
    const correctCount = appState.mockShuffled.filter((q, i) => appState.mockAnswers[i] === q.ans).length;
    if (correctCount === total) {
        if (!pcmProfile.clearedMockSets.includes(appState.mockSetIdx)) {
            pcmProfile.clearedMockSets.push(appState.mockSetIdx);
        }
        const usedHints = Object.values(appState.mockHintOpen || {}).some(Boolean) || appState.mockRescueOpen || appState.mockGuideMode !== 'off';
        pcmProfile.noMissMockClear = true;
        savePcmProfile();
        if (!usedHints) unlockAchievement('solo_genius');
        if (pcmProfile.clearedMockSets.length >= 3) unlockAchievement('triple_crown');
    }
}

// ---------- ① 脱力キャラの『盛大な勘違い答案』赤ペン添削（全3問） ----------
const RED_PEN_CASES = [
    {
        id: 'rp1',
        tab: '答案1：DJネコビッツ',
        student: '🐱 DJネコビッツ（時給1,100円）の模試答案',
        intro: 'Q = 3ビットで量子化するときの段階数について書いた答案だニャ。<strong>盛大な勘違い箇所をタップして赤ペン添削</strong>せよ！',
        segments: [
            { text: '量子化とは波の高さ（縦軸）を整数段階に丸める操作であり、', isWrong: false },
            { text: 'Q = 3ビットの段階数は 3² = 9段階になるニャ！', isWrong: true },
            { text: '最後に各段階値を2進数に変換して符号化するニャ。', isWrong: false }
        ],
        tsukkomiPrompt: '🎯 ズバリそこが間違い！正しいツッコミを選んで論破せよ！',
        tsukkomiOpts: [
            '2³ = 8段階（0〜7）だよ！',
            '3 × 10 = 30段階（0〜29）だよ！',
            '10³ = 1000段階（0〜999）だよ！'
        ],
        tsukkomiAns: 0,
        diag: { id: 'power_flip', name: '底と指数ひっくり返り症候群', tip: '段階数は必ず「2^Q」！3bitなら 2³ = 8段階だよ！' },
        exp: '1ビットで2通り（0か1）なので、Qビットの段階数は必ず <strong>2<sup>Q</sup></strong>！3ビットなら <strong>2³ = 8段階（0〜7）</strong>です。'
    },
    {
        id: 'rp2',
        tab: '答案2：ボクバナナ',
        student: '🍌 ボクバナナ（脱力）のグラフ読取答案',
        intro: '0.1秒刻みの方眼グラフを f = 5 Hz で読み取る問題だニャ。<strong>ヤバい勘違い箇所をタップ</strong>してツッコむニャ！',
        segments: [
            { text: '標本化とは時間軸（横軸）を一定間隔で切る操作バナナ。', isWrong: false },
            { text: 'f = 5 Hz なので 0.1秒ごとに全点（0, 0.1, 0.2, 0.3秒）読むバナナ！', isWrong: true },
            { text: '読んだ整数値をそれぞれ3ビットの2進数に直して並べるバナナ。', isWrong: false }
        ],
        tsukkomiPrompt: '🎯 ナイス発見！f = 5 Hz の正しい周期をツッコもう！',
        tsukkomiOpts: [
            '0.2秒ごと（1個飛ばし）だよ！',
            '5秒ごとにゆっくり1点ずつ読むんだよ！',
            '0.05秒ごとに細かく2倍読むんだよ！'
        ],
        tsukkomiAns: 0,
        diag: { id: 'skip_forget', name: '1個飛ばし忘れ症候群', tip: 'f=5Hzの周期は 1÷5 = 0.2秒！0.1秒目盛りを1個飛ばしで読むよ！' },
        exp: '標本化周期 T ＝ <code>1 ÷ f</code> なので、f = 5 Hz なら <strong>1 ÷ 5 = 0.2秒ごと（0, 0.2, 0.4, 0.6秒の1個飛ばし）</strong>で読み取ります！'
    },
    {
        id: 'rp3',
        tab: '答案3：チルペンギン',
        student: '🐧 チルペンギン（無気力）のCD容量答案',
        intro: '音楽CD（44,100 Hz / 16 bit / ステレオ）1秒のバイト数を計算した答案だニャ。<strong>致命的なミス箇所をタップ</strong>！',
        segments: [
            { text: '音楽CDは左右2チャンネルのステレオ音声なので ×2 するペン。', isWrong: false },
            { text: 'よって 44,100 × 16 × 2 = 1,411,200 バイトが正解だペン！', isWrong: true },
            { text: 'Qやfを増やすと高音質になる代わりにデータ量が増えるペン。', isWrong: false }
        ],
        tsukkomiPrompt: '🎯 致命的ミス発見！正しいツッコミで救ってあげよう！',
        tsukkomiOpts: [
            '÷8して 176,400 バイトだよ！',
            '×8して 11,289,600 バイトだよ！',
            '÷2して 705,600 バイトだよ！'
        ],
        tsukkomiAns: 0,
        diag: { id: 'div8_forget', name: '÷8（ビット→バイト）すっ飛ばし症候群', tip: 'f × Q × ch はビット数！バイトにするには必ず ÷8 が必要だよ！' },
        exp: '<code>44,100 × 16 × 2 = 1,411,200</code> はまだ<strong>ビット数（bit）</strong>！バイト（B）にするには <code>÷ 8</code> して <strong>176,400 バイト</strong>になります！'
    }
];

const redPenState = {
    idx: 0,
    spotted: {},
    safeMiss: {},
    shuffledOpts: {},
    answered: {}
};

function openRedPenModal() {
    sound.playClick();
    RED_PEN_CASES.forEach((c, idx) => {
        if (!redPenState.shuffledOpts[idx]) {
            const correctTxt = c.tsukkomiOpts[c.tsukkomiAns];
            const dists = c.tsukkomiOpts.filter((_, i) => i !== c.tsukkomiAns);
            dists.sort(() => Math.random() - 0.5);
            const ansSlot = Math.floor(Math.random() * c.tsukkomiOpts.length);
            const opts = [];
            let di = 0;
            for (let s = 0; s < c.tsukkomiOpts.length; s++) {
                opts.push(s === ansSlot ? correctTxt : dists[di++]);
            }
            redPenState.shuffledOpts[idx] = { opts, ans: ansSlot };
        }
    });
    const el = document.getElementById('modal-redpen');
    if (el) el.classList.add('active');
    renderRedPenModal();
}

function selectRedPenCase(idx) {
    sound.playClick();
    redPenState.idx = idx;
    renderRedPenModal();
}

function clickRedPenSegment(caseIdx, segIdx) {
    const c = RED_PEN_CASES[caseIdx];
    const seg = c.segments[segIdx];
    if (seg.isWrong) {
        sound.playSuccess();
        redPenState.spotted[caseIdx] = true;
        recordDjHit(150, '赤ペン発見!!', 'ヤバい勘違いをロックオン +150', 'pink');
    } else {
        sound.playHarisen();
        redPenState.safeMiss[`${caseIdx}-${segIdx}`] = true;
        recordDjMiss('そこは正しいニャ！', '別の怪しいフレーズをタップ！');
    }
    renderRedPenModal();
}

function answerRedPenTsukkomi(caseIdx, optIdx) {
    const sh = redPenState.shuffledOpts[caseIdx];
    const c = RED_PEN_CASES[caseIdx];
    redPenState.answered[caseIdx] = optIdx;
    if (optIdx === sh.ans) {
        sound.playSuccess();
        recordDjHit(320, 'ズバッと論破!!', `${c.tab}を赤ペン完全添削 +320`, 'gold');
        if (!pcmProfile.redPenSolved.includes(c.id)) {
            pcmProfile.redPenSolved.push(c.id);
            savePcmProfile();
        }
        if (pcmProfile.redPenSolved.length >= RED_PEN_CASES.length) {
            unlockAchievement('redpen_master');
        }
    } else {
        sound.playHarisen();
        recordDjMiss('ツッコミ不発！', '解説を読んでやり直そうニャ！');
        recordMistakeDiagnosis(c.diag);
    }
    renderRedPenModal();
}

function renderRedPenModal() {
    const tabs = document.getElementById('redpen-tabs');
    const body = document.getElementById('redpen-body');
    if (!tabs || !body) return;
    const idx = redPenState.idx;
    const c = RED_PEN_CASES[idx];
    const sh = redPenState.shuffledOpts[idx];
    const isSpotted = Boolean(redPenState.spotted[idx]);
    const chosen = redPenState.answered[idx];
    const isAnswered = chosen !== undefined;

    tabs.innerHTML = RED_PEN_CASES.map((item, i) => `
        <button type="button" class="lego-tab-btn ${i === idx ? 'active' : ''}" onclick="selectRedPenCase(${i})">
            ${pcmProfile.redPenSolved.includes(item.id) ? '✅ ' : '🖍️ '}${item.tab}
        </button>
    `).join('');

    const segsHtml = c.segments.map((s, si) => {
        let cls = 'redpen-seg';
        if (isSpotted && s.isWrong) cls += ' spotted';
        else if (redPenState.safeMiss[`${idx}-${si}`]) cls += ' safe-miss';
        return `<button type="button" class="${cls}" onclick="clickRedPenSegment(${idx}, ${si})">${s.text}</button>`;
    }).join('');

    let step2Html = '';
    if (isSpotted) {
        step2Html = `
            <div class="redpen-tsukkomi-box">
                <div style="font-weight:900; color:#FACC15; margin-bottom:8px;">${c.tsukkomiPrompt}</div>
                <div class="lego-exam-opts">
                    ${sh.opts.map((txt, oi) => {
                        let cls = 'lego-exam-opt';
                        if (isAnswered) {
                            if (oi === sh.ans) cls += ' correct';
                            else if (oi === chosen) cls += ' wrong';
                        }
                        return `<button type="button" class="${cls}" ${isAnswered ? 'disabled' : ''} onclick="answerRedPenTsukkomi(${idx}, ${oi})">${oi + 1}. ${txt}</button>`;
                    }).join('')}
                </div>
                ${isAnswered ? `
                    <div class="lego-exam-exp" style="display:block;">
                        ${chosen === sh.ans ? '✅ <strong>完全論破ニャ！</strong> ' : '❌ <strong>おしいニャ！</strong> '}${c.exp}
                        ${idx + 1 < RED_PEN_CASES.length ? `<div style="margin-top:8px;"><button type="button" class="mini-btn cyan" onclick="selectRedPenCase(${idx + 1})">次の答案を添削する ▶</button></div>` : ''}
                    </div>
                ` : ''}
            </div>
        `;
    } else {
        step2Html = `<div style="font-size:0.84rem; color:#FACC15; text-align:center;">👆 上の答案用紙から<strong>「間違っている部分（黄色枠）」</strong>をタップして赤ペンを入れよう！</div>`;
    }

    body.innerHTML = `
        <div class="detective-brief">${c.intro}（制覇：<strong>${pcmProfile.redPenSolved.length} / ${RED_PEN_CASES.length}</strong>）</div>
        <div class="redpen-sheet">
            <div class="redpen-student-row">
                <span>${c.student}</span>
                <span>赤ペン採点モード</span>
            </div>
            <div class="redpen-sentence">${segsHtml}</div>
        </div>
        ${step2Html}
    `;
}

// ---------- ⑤ 60秒スピード検定（ノーヒント動的生成タイムアタック） ----------
const speedState = {
    running: false,
    timeLeft: 60,
    correct: 0,
    combo: 0,
    pts: 0,
    timerId: null,
    curQ: null,
    lastMsg: ''
};

function generateSpeedQuestion() {
    const type = Math.floor(Math.random() * 6);
    const pickShuffle = (opts, correctVal) => {
        const arr = [...opts];
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return { opts: arr, ans: arr.indexOf(correctVal) };
    };

    if (type === 0) {
        const q = [2, 3, 4, 5, 6][Math.floor(Math.random() * 5)];
        const ans = String(Math.pow(2, q));
        const pool = new Set([ans, String(q * 2), String(q * q), String(Math.pow(2, q - 1)), String(Math.pow(2, q + 1))]);
        const opts = Array.from(pool).slice(0, 4);
        const s = pickShuffle(opts, ans);
        return { tag: '段階数', text: `量子化ビット数 Q = ${q} ビットで表現できる段階数は？`, ...s };
    }
    if (type === 1) {
        const pairs = [
            { f: 2, t: '0.50秒' }, { f: 4, t: '0.25秒' }, { f: 5, t: '0.20秒' },
            { f: 10, t: '0.10秒' }, { f: 20, t: '0.05秒' }, { f: 50, t: '0.02秒' }
        ];
        const picked = pairs[Math.floor(Math.random() * pairs.length)];
        const others = pairs.filter(p => p.t !== picked.t).sort(() => Math.random() - 0.5).slice(0, 3).map(p => p.t);
        const s = pickShuffle([picked.t, ...others], picked.t);
        return { tag: '標本化周期', text: `標本化周波数 f = ${picked.f} Hz の標本化周期（1回の間隔）は？`, ...s };
    }
    if (type === 2) {
        const val = Math.floor(Math.random() * 14) + 1;
        const bin = val.toString(2).padStart(4, '0');
        const others = new Set([bin]);
        while (others.size < 4) {
            others.add((Math.floor(Math.random() * 15) + 1).toString(2).padStart(4, '0'));
        }
        const s = pickShuffle(Array.from(others), bin);
        return { tag: '4bit符号化', text: `段階値「${val}」を 4ビットの2進数で表すと？`, ...s };
    }
    if (type === 3) {
        const presets = [
            { desc: '10,000 Hz / 8 bit / モノラル(1ch) 1秒', ans: '10,000 B', dists: ['5,000 B', '20,000 B', '80,000 B'] },
            { desc: '20,000 Hz / 16 bit / モノラル(1ch) 1秒', ans: '40,000 B', dists: ['20,000 B', '80,000 B', '320,000 B'] },
            { desc: '10,000 Hz / 16 bit / ステレオ(2ch) 1秒', ans: '40,000 B', dists: ['20,000 B', '80,000 B', '160,000 B'] },
            { desc: '44,100 Hz / 16 bit / ステレオ(2ch) 1秒', ans: '176,400 B', dists: ['44,100 B', '88,200 B', '352,800 B'] },
            { desc: '48,000 Hz / 16 bit / ステレオ(2ch) 1秒', ans: '192,000 B', dists: ['48,000 B', '96,000 B', '384,000 B'] }
        ];
        const p = presets[Math.floor(Math.random() * presets.length)];
        const s = pickShuffle([p.ans, ...p.dists], p.ans);
        return { tag: 'バイト暗算', text: `${p.desc} のデータ量（バイト）は？`, ...s };
    }
    if (type === 4) {
        const src = [4, 8, 10, 15, 20][Math.floor(Math.random() * 5)];
        const ans = `${src * 2} kHzより大`;
        const opts = [ans, `${src} kHzより大`, `${src / 2} kHzより大`, `${src * 4} kHzより大`];
        const s = pickShuffle(opts, ans);
        return { tag: '標本化定理', text: `最高周波数 ${src} kHz の音を忠実に再現するための標本化周波数は？`, ...s };
    }
    const termQs = [
        { text: '時間軸（横軸）を一定間隔ごとに区切って高さを取り出す操作は？', ans: '標本化' },
        { text: '取り出した高さを最も近い整数の段階値に割り当てる操作は？', ans: '量子化' },
        { text: '整数の段階値を2進数（0と1の列）に置き換える操作は？', ans: '符号化' }
    ];
    const tq = termQs[Math.floor(Math.random() * termQs.length)];
    const s = pickShuffle(['標本化', '量子化', '符号化', '圧縮化'], tq.ans);
    return { tag: '基本用語', text: tq.text, ...s };
}

function openSpeedModal() {
    sound.playClick();
    stopSpeedTimer();
    speedState.running = false;
    const el = document.getElementById('modal-speed');
    if (el) el.classList.add('active');
    renderSpeedModal();
}

function closeSpeedModal() {
    stopSpeedTimer();
    speedState.running = false;
    closeModalById('modal-speed');
}

function stopSpeedTimer() {
    if (speedState.timerId) {
        clearInterval(speedState.timerId);
        speedState.timerId = null;
    }
}

function startSpeedQuiz() {
    sound.playClick();
    stopSpeedTimer();
    speedState.running = true;
    speedState.timeLeft = 60;
    speedState.correct = 0;
    speedState.combo = 0;
    speedState.pts = 0;
    speedState.lastMsg = '🔥 スタート！ノーヒントで何問解けるか挑戦ニャ！';
    speedState.curQ = generateSpeedQuestion();
    renderSpeedModal();
    speedState.timerId = setInterval(() => {
        speedState.timeLeft--;
        if (speedState.timeLeft <= 0) {
            speedState.timeLeft = 0;
            finishSpeedQuiz();
        } else {
            const tEl = document.getElementById('speed-time-val');
            if (tEl) tEl.textContent = `${speedState.timeLeft}s`;
        }
    }, 1000);
}

function answerSpeedOption(optIdx) {
    if (!speedState.running || !speedState.curQ) return;
    if (optIdx === speedState.curQ.ans) {
        sound.playSuccess();
        speedState.correct++;
        speedState.combo++;
        const mult = speedState.combo >= 8 ? 3 : (speedState.combo >= 4 ? 2 : 1);
        const gain = 100 * mult;
        speedState.pts += gain;
        appState.score = Math.min(999999, appState.score + gain);
        speedState.lastMsg = `✅ 正解！ +${gain}pt（${speedState.combo}連続コンボ ×${mult}）`;
        if (speedState.correct >= 10) unlockAchievement('speed_master');
    } else {
        sound.playHarisen();
        speedState.combo = 0;
        speedState.timeLeft = Math.max(1, speedState.timeLeft - 3);
        speedState.lastMsg = `❌ 不正解（正解：${speedState.curQ.opts[speedState.curQ.ans]}） -3秒ペナルティ！`;
    }
    speedState.curQ = generateSpeedQuestion();
    renderSpeedModal();
}

function finishSpeedQuiz() {
    stopSpeedTimer();
    speedState.running = false;
    sound.playFanfare();
    if (speedState.correct > pcmProfile.speedBest) {
        pcmProfile.speedBest = speedState.correct;
        savePcmProfile();
    }
    if (speedState.correct >= 10) unlockAchievement('speed_master');
    renderSpeedModal(true);
}

function renderSpeedModal(showResult = false) {
    const body = document.getElementById('speed-body');
    if (!body) return;
    if (!speedState.running && !showResult) {
        body.innerHTML = `
            <div style="text-align:center; padding:14px 8px;">
                <div style="font-size:2.4rem; margin-bottom:6px;">⚡</div>
                <h4 style="margin:0 0 8px; color:#FACC15; font-size:1.15rem;">60秒スピード検定（ノーヒント1問1答）</h4>
                <p style="font-size:0.88rem; color:#CBD5E1; line-height:1.65; margin-bottom:14px;">
                    段階数・周期・4bit符号化・バイト暗算・標本化定理が<strong>毎回別数値で無限シャッフル出題</strong>！<br>
                    10問以上正解すると上位あいことばバッジ<strong>「⚡」</strong>＆隠し実績<strong>「音速のビット職人」</strong>を解禁！<br>
                    <span style="color:#A3E635;">現在の自己ベスト：<strong>${pcmProfile.speedBest} 問正解</strong></span>
                </p>
                <button type="button" class="btn-start-dj" onclick="startSpeedQuiz()">⚡ 60秒アタック開始！</button>
            </div>
        `;
        return;
    }
    if (showResult) {
        const passed = speedState.correct >= 10;
        body.innerHTML = `
            <div class="lego-exam-banner">
                <div style="font-size:2.1rem;">${passed ? '🏆' : '⚡'}</div>
                <div style="font-size:1.18rem; font-weight:900; color:#FACC15;">
                    TIME UP!! 結果：${speedState.correct} 問正解（${speedState.pts} pt）
                </div>
                <div style="font-size:0.86rem; margin:6px 0 12px; color:#E2E8F0;">
                    ${passed
                        ? '🎉 10問突破！上位バッジ「⚡」＆隠し実績「音速のビット職人」達成だニャ！'
                        : 'あと少し！10問正解で「⚡」バッジが解禁されるニャ！もう1回挑戦！'}
                </div>
                <div style="font-size:0.82rem; color:#A3E635; margin-bottom:12px;">自己ベスト：${pcmProfile.speedBest} 問</div>
                <button type="button" class="btn-start-dj" onclick="startSpeedQuiz()">🔁 もう1回 60秒チャレンジ</button>
            </div>
        `;
        return;
    }

    const q = speedState.curQ;
    body.innerHTML = `
        <div class="speed-hud">
            <div class="speed-cell"><small>残り時間</small><strong id="speed-time-val" style="color:#FF2E93;">${speedState.timeLeft}s</strong></div>
            <div class="speed-cell"><small>正解数</small><strong style="color:#A3E635;">${speedState.correct} 問</strong></div>
            <div class="speed-cell"><small>コンボ</small><strong style="color:#FACC15;">${speedState.combo}</strong></div>
            <div class="speed-cell"><small>獲得PT</small><strong>${speedState.pts}</strong></div>
        </div>
        <div class="speed-q-card">
            <span class="speed-q-tag">${q.tag}</span>
            <div class="speed-q-txt">${q.text}</div>
            <div class="speed-opts">
                ${q.opts.map((opt, oi) => `<button type="button" class="speed-opt-btn" onclick="answerSpeedOption(${oi})">${opt}</button>`).join('')}
            </div>
        </div>
        <div style="text-align:center; font-size:0.84rem; font-weight:800; color:#00F0FF;">${speedState.lastMsg}</div>
    `;
}

// ---------- ⑧ 着せ替え＆バイト昇格＆隠し実績6種 ----------
function openWardrobeModal() {
    sound.playClick();
    const el = document.getElementById('modal-wardrobe');
    if (el) el.classList.add('active');
    renderWardrobeModal();
}

function equipWardrobeItem(itemId) {
    const item = WARDROBE_ITEMS.find(it => it.id === itemId);
    if (!item) return;
    if (appState.score < item.needScore) {
        sound.playHarisen();
        triggerDjCallout('SCORE不足ニャ！', `あと ${item.needScore - appState.score} pt で解放！`, 'pink');
        return;
    }
    sound.playSuccess();
    pcmProfile.equippedAcc = itemId;
    savePcmProfile();
    syncAvatarVisuals();
    renderWardrobeModal();
}

function renderWardrobeModal() {
    const body = document.getElementById('wardrobe-body');
    if (!body) return;
    const job = getJobTitle();
    const nextJob = PCM_JOB_LADDER.find(j => j.minScore > appState.score);
    const itemsHtml = WARDROBE_ITEMS.map(it => {
        const unlocked = appState.score >= it.needScore;
        const eq = pcmProfile.equippedAcc === it.id;
        return `
            <button type="button" class="wardrobe-item-btn ${eq ? 'equipped' : ''} ${unlocked ? '' : 'locked'}" onclick="equipWardrobeItem('${it.id}')">
                <div style="font-size:1.5rem;">${it.emoji || '🐱'}</div>
                <div>${it.name}</div>
                <small style="color:${eq ? '#A3E635' : (unlocked ? '#00F0FF' : '#94A3B8')};">
                    ${eq ? '✅ 装着中' : (unlocked ? 'クリックで装着' : `🔒 ${it.needScore}ptで解放`)}
                </small>
            </button>
        `;
    }).join('');

    const achHtml = SECRET_ACHIEVEMENTS.map(a => {
        const done = pcmProfile.achievements.includes(a.id);
        return `
            <div class="ach-card ${done ? 'unlocked' : ''}">
                <div style="font-weight:900; color:${done ? '#FACC15' : '#94A3B8'};">${done ? a.icon : '🔒'} ${a.name}</div>
                <div style="font-size:0.74rem; color:#CBD5E1; margin-top:2px;">条件：${a.cond}</div>
            </div>
        `;
    }).join('');

    body.innerHTML = `
        <div class="wardrobe-top">
            <div class="wardrobe-avatar-box">
                <img src="./dj_clear.jpg" alt="DJネコビッツ">
                <span class="wardrobe-acc-big">${getEquippedEmoji()}</span>
            </div>
            <div>
                <div style="font-size:0.76rem; color:#00F0FF; font-weight:800;">現在のバイト役職（スコア連動自動昇格）</div>
                <div style="font-size:1.18rem; font-weight:900; color:#FACC15; margin:2px 0 6px;">${job}</div>
                <div style="font-size:0.82rem; color:#CBD5E1;">
                    現在スコア：<strong class="mono text-lime">${appState.score} pt</strong>
                    ${nextJob ? ` ／ 次の昇格「${nextJob.title}」まであと <strong>${nextJob.minScore - appState.score} pt</strong>` : ' ／ 🏆 最高位到達！'}
                </div>
            </div>
        </div>
        <div style="font-weight:900; color:#00F0FF; font-size:0.88rem; margin-bottom:7px;">👗 DJネコビッツ 着せ替えアイテム（スコア到達で無料解放）</div>
        <div class="wardrobe-items-grid">${itemsHtml}</div>
        <div style="font-weight:900; color:#FACC15; font-size:0.88rem; margin-bottom:7px;">🏆 隠し実績コレクション（${pcmProfile.achievements.length} / ${SECRET_ACHIEVEMENTS.length} 達成）</div>
        <div class="ach-list-grid">${achHtml}</div>
    `;
}

// ---------- ⑨ 推しメロディ＆🎤 マイク声 リアルタイムPCM劣化ラボ ----------
let voiceLabRate = 44100;
let recordedVoiceSamples = null;
let recordedVoiceSr = 44100;

function setVoiceLabRate(sr) {
    sound.playClick();
    voiceLabRate = sr;
    document.querySelectorAll('.voice-sr-pill').forEach(btn => {
        btn.classList.toggle('active', Number(btn.dataset.vsr) === sr);
    });
    const st = document.getElementById('voice-lab-status');
    if (st) {
        st.textContent = `劣化設定：標本化 ${sr >= 1000 ? (sr / 1000) + 'kHz' : sr + 'Hz'} × 量子化 ${appState.st2Bits}bit！上の音ボタンを押して聴き比べようニャ！`;
    }
}

function playDegradedPcmBuffer(rawFloat32, srcSr) {
    sound.initCtx();
    if (!sound.ctx) return;
    const ctx = sound.ctx;
    const bits = appState.st2Bits;
    const levels = Math.pow(2, bits);
    const maxStep = levels - 1;
    const holdStep = Math.max(1, Math.round(srcSr / voiceLabRate));

    const buf = ctx.createBuffer(1, rawFloat32.length, srcSr);
    const out = buf.getChannelData(0);
    let held = 0;
    for (let i = 0; i < rawFloat32.length; i++) {
        if (i % holdStep === 0) {
            const norm = Math.max(0, Math.min(1, (rawFloat32[i] + 1) * 0.5));
            const q = Math.round(norm * maxStep) / maxStep;
            held = (q * 2 - 1) * 0.55;
        }
        out[i] = held;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start();

    if (bits === 1) unlockAchievement('voice_doctor');
}

function playMelodyDegraded(preset) {
    sound.initCtx();
    if (!sound.ctx) return;
    const sr = sound.ctx.sampleRate;
    const dur = 1.05;
    const len = Math.floor(sr * dur);
    const raw = new Float32Array(len);
    for (let i = 0; i < len; i++) {
        const t = i / sr;
        let freq = 440;
        let env = Math.sin(Math.PI * (t / dur));
        if (preset === 'happy') {
            freq = t < 0.35 ? 523.25 : (t < 0.7 ? 659.25 : 783.99);
            const loc = (t % 0.35) / 0.35;
            env = Math.sin(Math.PI * loc);
            raw[i] = (0.7 * Math.sin(2 * Math.PI * freq * t) + 0.25 * Math.sin(2 * Math.PI * freq * 2 * t)) * env;
        } else if (preset === 'nyan') {
            freq = 620 + 260 * Math.sin(Math.PI * (t / dur)) - 140 * t;
            raw[i] = (0.6 * Math.sin(2 * Math.PI * freq * t) + 0.3 * Math.sin(2 * Math.PI * freq * 2 * t)) * env;
        } else {
            const notes = [523.25, 659.25, 783.99, 1046.5];
            const idx = Math.min(3, Math.floor((t / dur) * 4));
            freq = notes[idx];
            raw[i] = (Math.sin(2 * Math.PI * freq * t) > 0 ? 0.5 : -0.5) * 0.75;
        }
    }
    playDegradedPcmBuffer(raw, sr);
    const st = document.getElementById('voice-lab-status');
    if (st) {
        st.textContent = `🤖 再生中！[${voiceLabRate / 1000}kHz × ${appState.st2Bits}bit(${Math.pow(2, appState.st2Bits)}段階)] — 1bitや2kHzにすると爆笑レベルでガビガビになるニャ！`;
    }
}

async function recordAndDegradeVoice() {
    const st = document.getElementById('voice-lab-status');
    const playBtn = document.getElementById('btn-mic-play');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (st) st.textContent = '⚠️ このブラウザではマイクが使えないため、左の「🎵 キラキラ3音／🐱 ネコ鳴き声」で劣化実験してね！';
        return;
    }
    try {
        sound.initCtx();
        if (st) st.textContent = '🔴 録音中（2秒間）…「あ〜！」や好きな言葉をマイクに向かって喋ってニャ！';
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const ctx = sound.ctx;
        const src = ctx.createMediaStreamSource(stream);
        const proc = ctx.createScriptProcessor(4096, 1, 1);
        const chunks = [];
        let totalLen = 0;
        const targetLen = Math.floor(ctx.sampleRate * 2.0);
        proc.onaudioprocess = (ev) => {
            const input = ev.inputBuffer.getChannelData(0);
            chunks.push(new Float32Array(input));
            totalLen += input.length;
            if (totalLen >= targetLen) {
                proc.disconnect();
                src.disconnect();
                stream.getTracks().forEach(tr => tr.stop());
                const merged = new Float32Array(totalLen);
                let off = 0;
                chunks.forEach(ch => { merged.set(ch, off); off += ch.length; });
                recordedVoiceSamples = merged;
                recordedVoiceSr = ctx.sampleRate;
                if (playBtn) playBtn.disabled = false;
                if (st) st.textContent = '✅ 2秒録音完了（端末内メモリのみ）！今の設定で劣化再生するニャ！';
                playDegradedPcmBuffer(recordedVoiceSamples, recordedVoiceSr);
            }
        };
        src.connect(proc);
        proc.connect(ctx.destination);
    } catch (_) {
        if (st) st.textContent = '🔒 マイク許可がないため録音スキップ。左の「🐱 ネコ鳴き声」「🎵 キラキラ3音」で劣化体験できるよ！';
    }
}

function playRecordedVoiceDegraded() {
    if (!recordedVoiceSamples) return;
    playDegradedPcmBuffer(recordedVoiceSamples, recordedVoiceSr);
    const st = document.getElementById('voice-lab-status');
    if (st) st.textContent = `🎤 自分の声を [${voiceLabRate / 1000}kHz × ${appState.st2Bits}bit] でガビガビ劣化再生中ニャ！`;
}

// ---------- ⑩ 先生用『📺 教室プロジェクター投影モード（みんなで1問ライブバトル）』 ----------
const PROJECTOR_QUESTIONS = [
    {
        badge: 'LIVE Q1 // 標本化 vs 量子化',
        q: '音のデジタル化で、一定の時間間隔（横軸）ごとに波の高さを取り出す操作はどっち？',
        choices: ['① 標本化（サンプリング）', '② 量子化', '③ 符号化', '④ 圧縮化'],
        ans: 0,
        exp: '時間軸（ヨコ）を区切るのが【標本化】、高さ（タテ）を整数に丸めるのが【量子化】！'
    },
    {
        badge: 'LIVE Q2 // 共通テスト最頻出の罠！',
        q: '量子化ビット数を Q = 3 ビットにすると、表現できる段階の数はいくつ？',
        choices: ['① 3 段階', '② 3² = 9 段階', '③ 2³ = 8 段階', '④ 10³ = 1000 段階'],
        ans: 2,
        exp: '1ビット増えるごとに2倍！必ず「2のQ乗」なので 2³ = 8段階（0〜7）！ 3² の罠に注意！'
    },
    {
        badge: 'LIVE Q3 // 1個飛ばしトラップ！',
        q: '0.1秒刻みのグラフを f = 5 Hz で読み取るとき、最初に読む4つの時刻は？',
        choices: ['① 0, 0.1, 0.2, 0.3 秒', '② 0, 0.2, 0.4, 0.6 秒', '③ 0, 0.5, 1.0, 1.5 秒', '④ 0, 5, 10, 15 秒'],
        ans: 1,
        exp: '周期 T = 1 ÷ 5 = 0.2秒ごと！0.1秒方眼では【1個飛ばし】で 0, 0.2, 0.4, 0.6秒 を読む！'
    },
    {
        badge: 'LIVE Q4 // 音楽CD 1秒のバイト数！',
        q: '音楽CD（44,100 Hz / 16 bit / ステレオ2ch）の 1秒間のデータ量は何バイト？',
        choices: ['① 44,100 バイト', '② 88,200 バイト', '③ 176,400 バイト', '④ 1,411,200 バイト'],
        ans: 2,
        exp: '44,100 × 16 × 2(ステレオ) ÷ 8 = 176,400 バイト！88,200はステレオ忘れ、1,411,200は÷8忘れ！'
    },
    {
        badge: 'LIVE Q5 // 共通テスト最凶の標本化定理！',
        q: '最高 20,000 Hz の音を忠実に記録するには、標本化周波数をどうする？',
        choices: ['① 20,000 Hz より大きく', '② 40,000 Hz より大きく', '③ 10,000 Hz より小さく', '④ 量子化ビット数を40,000に'],
        ans: 1,
        exp: '標本化定理「標本化周波数 ＞ 元の最高周波数 × 2」！だからCDは 40kHz超の 44.1kHz を採用！'
    }
];

const projState = { idx: 0, revealed: false, rolling: false };

function openProjectorModal() {
    sound.playClick();
    projState.revealed = false;
    projState.rolling = false;
    const el = document.getElementById('modal-projector');
    if (el) el.classList.add('active');
    renderProjectorModal();
}

function moveProjector(delta) {
    sound.playClick();
    projState.idx = (projState.idx + delta + PROJECTOR_QUESTIONS.length) % PROJECTOR_QUESTIONS.length;
    projState.revealed = false;
    projState.rolling = false;
    renderProjectorModal();
}

function startProjectorDrumroll() {
    if (projState.rolling) return;
    projState.rolling = true;
    sound.initCtx();
    let step = 0;
    const iv = setInterval(() => {
        sound.playTone(180 + step * 35, 0.06, 'triangle', 0.16);
        step++;
        if (step >= 10) {
            clearInterval(iv);
            projState.rolling = false;
            projState.revealed = true;
            sound.playFanfare();
            renderProjectorModal();
        }
    }, 110);
}

function renderProjectorModal() {
    const body = document.getElementById('projector-body');
    if (!body) return;
    const item = PROJECTOR_QUESTIONS[projState.idx];
    body.innerHTML = `
        <div class="proj-stage">
            <div class="proj-badge">${item.badge}（${projState.idx + 1} / ${PROJECTOR_QUESTIONS.length}）</div>
            <div class="proj-q-text">${item.q}</div>
            <div class="proj-choices-grid">
                ${item.choices.map((c, ci) => {
                    let cls = 'proj-choice';
                    if (projState.revealed) cls += (ci === item.ans ? ' reveal-ok' : ' reveal-dim');
                    return `<div class="${cls}">${c}</div>`;
                }).join('')}
            </div>
            ${projState.revealed ? `<div class="proj-answer-box">💡 <strong>正解：${item.choices[item.ans]}</strong><br>${item.exp}</div>` : ''}
            <div class="proj-controls">
                <button type="button" class="btn-dj-tool" onclick="moveProjector(-1)">◀ 前の問題</button>
                <button type="button" class="btn-start-dj" onclick="startProjectorDrumroll()">🥁 ドラムロール ➔ 正解発表！</button>
                <button type="button" class="btn-dj-tool" onclick="appState.st2Bits=1; playSoundSample('quantized')">🤖 1bit劣化音を教室で再生</button>
                <button type="button" class="btn-dj-tool" onclick="moveProjector(1)">次の問題 ▶</button>
            </div>
        </div>
    `;
}

// ---------- ③ 9:16スマホ用カンペ / ⑥ デジタル免許証 / ⑦ 上位バッジ / ⑪ スタンプ刻印 ----------
function computeEpithet() {
    if (pcmProfile.achievements.includes('triple_crown')) return '共通テスト3類題制覇・PCM絶対王者';
    if (pcmProfile.achievements.includes('speed_master')) return '音速の44.1kHzビット職人';
    if (pcmProfile.achievements.includes('redpen_master')) return '勘違いを一刀両断する赤ペンDJ';
    if (pcmProfile.achievements.includes('scratch_king')) return '伝説のパリピ虚無DJ猫';
    const pool = [
        '深夜の44.1kHz職人',
        '÷8を絶対に忘れない達人',
        'ガビガビ音の錬金術師',
        '1個飛ばしを見抜く波動マスター',
        'コタツを愛するPCMエンジニア'
    ];
    if (!pcmProfile.epithet) {
        pcmProfile.epithet = pool[Math.floor(Math.random() * pool.length)];
        savePcmProfile();
    }
    return pcmProfile.epithet;
}

function getEarnedPasscodeBadges() {
    const hasStar = pcmProfile.noMissMockClear || Object.keys(pcmProfile.mistakes || {}).length === 0;
    const hasCrown = pcmProfile.clearedMockSets.length >= 3;
    const hasBolt = pcmProfile.speedBest >= 10 || pcmProfile.achievements.includes('speed_master');
    const badges = [];
    if (hasStar) badges.push('★');
    if (hasCrown) badges.push('👑');
    if (hasBolt) badges.push('⚡');
    return {
        badges,
        badgeDefs: [
            { icon: '★', label: 'ノーミス／無傷', earned: hasStar },
            { icon: '👑', label: '全3類題制覇', earned: hasCrown },
            { icon: '⚡', label: '60秒検定10問突破', earned: hasBolt }
        ]
    };
}

function openCramCardFromAny() {
    const rank = appState.score >= 4000 ? 'SSS' : (appState.score >= 2000 ? 'AAA' : 'AA');
    const { badges } = getEarnedPasscodeBadges();
    const weaknesses = Object.values(pcmProfile.mistakes || {}).map(m => ({ name: m.name, tip: m.tip }));
    LegoUI.openCramCardModal({
        unitTitle: '音のデジタル化（PCM方式）',
        subtitle: '高校「情報I」第3章 テスト直前カンペ',
        mascotSrc: './dj_clear.jpg',
        mascotQuote: '「÷8」「2のQ乗」「1個飛ばし」の3点だけ確認すれば満点だニャ！',
        rank,
        passcode: badges.length ? `${BASE_PASSCODE} ${badges.join('')}` : BASE_PASSCODE,
        formulas: [
            { head: '① 3ステップの順番', body: '標本化（横軸・時間）➔ 量子化（縦軸・整数化）➔ 符号化（2進数）' },
            { head: '② 周期＆段階数', body: '周期 T = 1 ÷ f 秒（f半分＝1個飛ばし）／ 段階数 = 2のQ乗（3²の罠注意）' },
            { head: '③ 音声データ量（バイト）', body: 'f(Hz) × Q(bit) × ch数 × 秒数 ÷ 8（CD 1秒＝176,400 B）' },
            { head: '④ 標本化定理＆トレードオフ', body: '標本化周波数 ＞ 最高周波数 × 2 ／ Q・f増 ➔ 高音質だがデータ量増加' }
        ],
        weaknesses,
        soundEngine: sound
    });
}

function renderClearExtras() {
    const sEl = document.getElementById('clear-dj-score');
    const cEl = document.getElementById('clear-dj-combo');
    if (sEl) sEl.textContent = String(appState.score).padStart(6, '0');
    if (cEl) cEl.textContent = `${String(appState.maxCombo).padStart(2, '0')} HITS`;

    const rank = appState.score >= 4000 ? 'SSS' : (appState.score >= 2000 ? 'AAA' : 'AA');
    const epithet = computeEpithet();
    const jobTitle = getJobTitle();
    const { badges, badgeDefs } = getEarnedPasscodeBadges();
    const achLabels = pcmProfile.achievements
        .map(id => SECRET_ACHIEVEMENTS.find(a => a.id === id))
        .filter(Boolean)
        .map(a => `${a.icon} ${a.name}`);

    // ⑥ デジタル認定免許証＋③ 9:16カンペ画像ボタン
    LegoUI.renderLicenseCard('license-slot', {
        licenseTitle: '情報I 音のデジタル化マスター認定免許証',
        rank,
        mascotSrc: './dj_clear.jpg',
        accessoryEmoji: getEquippedEmoji(),
        epithet,
        jobTitle,
        score: appState.score,
        maxCombo: appState.maxCombo,
        achievements: achLabels,
        onOpenCram: openCramCardFromAny,
        soundEngine: sound
    });

    // ② つまずき診断カルテ
    renderKarteBox('karte-slot');

    // ⑦ 上位バッジ付きあいことば
    LegoUI.mountPasscodeBox('passcode-slot', BASE_PASSCODE, sound, { badges, badgeDefs, skipAutoStamp: true });

    // ⑪ 同一オリジン localStorage スタンプラリー自動刻印
    LegoUI.recordStamp('ch3-pcm-dj', {
        title: '音のデジタル化とPCM脱力DJブース',
        chapter: 3,
        charName: 'DJネコビッツ',
        bestScore: appState.score,
        rank,
        epithet,
        jobTitle,
        badges,
        achievements: achLabels,
        passcode: BASE_PASSCODE
    });
    const stampChip = document.getElementById('stamp-sync-chip');
    if (stampChip) {
        stampChip.textContent = `🏅 スタンプラリー自動刻印完了！（現在 ${LegoUI.getStampCount()} 個のアプリ制覇記録をブラウザに保存済み）`;
    }
    syncAvatarVisuals();
}

// 初期起動
window.addEventListener('DOMContentLoaded', () => {
    loadPcmProfile();
    sound.syncButtons();
    initCustomWaveDrawing();
    renderStage1();
    renderStage5();
    syncAvatarVisuals();
    updateDjHud('44.1 kHz', '16 bit', 'JUST PCM!! // READY TO MIX');
});
