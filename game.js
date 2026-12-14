'use strict';
// Cosmetic progression only. Never writes MVJ_STATE or grants points per observation.
const GAME_XP = [0, 10, 25, 50, 90, 140];
const GAME_MODES = [['text', '文字'], ['oral', '語音']];
const GAME_TITLES = ['旅のはじまり', '学びの旅人', 'ことばの探検家', '対話の冒険者', '旅の達人'];
const REGIONS = { R: ['起點之村', 'gate'], N: ['數字市集', 'coin'], F: ['美食街', 'bowl'], C: ['商店街', 'shop'], T: ['鐵道之城', 'train'], H: ['旅人宿屋', 'house'], B: ['預約廣場', 'book'], A: ['天空港', 'plane'], E: ['守護站', 'shield'], S: ['交流茶屋', 'chat'], X: ['旅途終章', 'flag'] };
const PIXELS = { gate: 'M1 2H15V5H1ZM3 6H13V8H3ZM4 5H6V15H4ZM10 5H12V15H10Z', coin: 'M5 1H11V3H14V13H11V15H5V13H2V3H5ZM7 4V12H9V4Z', bowl: 'M2 7H14V11H12V13H4V11H2ZM4 14H12V15H4ZM5 1H6V5H5ZM9 0H10V5H9Z', shop: 'M2 2H14V5H15V8H13V15H3V8H1V5H2ZM5 9V13H8V9ZM10 9V13H12V9Z', train: 'M3 1H13V3H14V12H12V14H10V12H6V14H4V12H2V3H3ZM4 4V8H12V4ZM4 9V11H6V9ZM10 9V11H12V9Z', house: 'M7 1H9V3H11V5H13V7H15V9H13V15H3V9H1V7H3V5H5V3H7ZM7 10V15H10V10Z', book: 'M1 2H7V4H9V2H15V13H9V15H7V13H1ZM3 5V10H6V5ZM10 5V10H13V5Z', plane: 'M7 1H9V6H12V8H15V10H9V13H12V15H4V13H7V10H1V8H4V6H7Z', shield: 'M2 1H14V10H12V13H10V15H6V13H4V10H2ZM7 4V7H4V9H7V12H9V9H12V7H9V4Z', chat: 'M1 2H15V12H7V14H5V16H3V12H1ZM4 6V8H6V6ZM7 6V8H9V6ZM10 6V8H12V6Z', flag: 'M2 1H4V15H2ZM5 2H14V4H12V6H14V8H5Z', star: 'M7 1H9V5H14V7H11V9H12V14H9V12H7V14H4V9H5V7H2V5H7Z', sword: 'M13 1H15V3H13V5H11V7H9V9H7V11H9V13H7V11H5V13H3V15H1V13H3V11H5V9H3V7H5V9H7V7H9V5H11V3H13Z', leaf: 'M9 1H15V7H13V10H10V12H6V14H2V12H4V7H6V4H9ZM7 10H9V8H11V6H13V4H11V6H9V8H7Z', sound: 'M1 6H4V4H6V2H8V14H6V12H4V10H1ZM10 5H12V11H10ZM13 2H15V14H13Z' };
const px = (kind, cls = '') => `<svg class="${cls}" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${PIXELS[kind] || PIXELS.star}"/></svg>`;
const reviewBadgeTargets = [1, 5, 10];
const firstUnassistedSuccess = o => isItem(o) && o.first_score === 2 && o.hint_level === 0;
const adventureLevel = xp => 1 + Math.floor(xp / 100);
function longReviewEntries(s) {
    return arr(s?.review_queue).filter(r => Number.isFinite(r.interval_days) && r.interval_days >= 7 &&
        ['due', 'scheduled'].includes(r.status) && Object.hasOwn(s.chunks, r.target_id));
}
function gameProgress(s) {
    const entries = [];
    for (const id of Object.keys(CURRICULUM)) {
        const t = s?.task_states?.[id];
        for (const [mode, zh] of GAME_MODES) {
            const current = t?.[mode + '_level'], history = t?.['highest_' + mode + '_level'];
            const highest = Math.max(Number.isInteger(current) ? current : -1, Number.isInteger(history) ? history : -1);
            if (highest >= 0 && highest <= 5)
                entries.push({ id, mode, zh, current, highest, xp: GAME_XP[highest] });
        }
    }
    const xp = entries.reduce((sum, x) => sum + x.xp, 0), lv = adventureLevel(xp);
    return { entries, xp, lv, step: xp % 100, title: GAME_TITLES[Math.min(4, Math.floor((lv - 1) / 3))] };
}
function gameBadges(s, g) {
    const obs = arr(s?.observations), best = n => g.entries.filter(e => e.highest >= n).length;
    const count = (pred) => obs.filter(pred).length;
    const longReviews = new Set(longReviewEntries(s).map(r => r.target_id)).size;
    return [
        ['first', 'はじめの一歩', '第一步', 'leaf', 'common', count(o => isItem(o) && scored(o) || isTask(o) && complete(o)), 1, '完成一筆有效評估'],
        ['understand', 'わかった！', '理解之光', 'star', 'common', best(2), 1, '任一文字／語音 Can-do 歷史達 L2 以上'],
        ['express', '伝えたい', '表達之劍', 'sword', 'rare', best(3), 1, '任一文字／語音 Can-do 歷史達 L3 以上'],
        ['independent', 'ひとりでできる', '獨立冒險者', 'flag', 'epic', best(4), 1, '任一文字／語音 Can-do 歷史達 L4 以上'],
        ['transfer', '新しい世界', '陌生世界', 'plane', 'legendary', best(5), 1, '任一文字／語音 Can-do 歷史達 L5'],
        ['repair', 'もう一度', '修復守護者', 'shield', 'rare', count(o => o.repair_opportunity === true && o.repair_success === true), 1, '一次有效的溝通修復（依家教紀錄）'],
        ['retain', '忘れない', '記憶之石', 'coin', 'epic', count(o => firstUnassistedSuccess(o) && Number.isFinite(o.retention_delay_days) && o.retention_delay_days > 0 && o.retention_contaminated === false), 1, '一次未污染的延遲首次無提示成功'],
        ['voice', '声の一歩', '聲音之門', 'sound', 'rare', count(o => firstUnassistedSuccess(o) && o.mode === 'VOICE' && o.dimension === 'oral_recall' && o.speech_observed === true), 1, '一次經確認的真實口語無提示提取成功'],
        ...reviewBadgeTargets.map((target, i) => [
            'review-' + target, '復習の旅', '複習旅人 ' + ['I', 'II', 'III'][i],
            'book', ['common', 'rare', 'epic'][i], longReviews, target,
            `${target} 個不同語塊排入 7 天以上複習間隔`
        ])
    ].map(([id, jp, name, icon, rarity, n, target, condition]) => ({ id, jp, name, icon, rarity, n, target, condition, earned: n >= target }));
}
const rarityLabel = { common: 'COMMON', rare: 'RARE', epic: 'EPIC', legendary: 'LEGENDARY' };
function gameMedal(b) {
    return `<span class="game-medal ${b.rarity}" aria-hidden="true"><span>${px(b.icon)}</span></span>`;
}
function renderGame() {
    const g = gameProgress(state), badges = gameBadges(state, g), earned = badges.filter(b => b.earned);
    renderAdventureHud(g, badges, earned);
    renderAdventureResults(g, earned);
    renderQuestBoard();
    renderWorldMap(g);
    renderGameCollection(badges, earned);
}

const adventureSnapshots = new Map();
const observationAnchor = o => JSON.stringify([o.observation_id, o.session_id, o.date, o.item_signature]);

function compareAdventure(g, earned) {
    const key = 'hibi-adventure-v1:' + location.pathname + ':' + loadedProgress.kind;
    let previous = adventureSnapshots.get(key);
    if (!previous) {
        try {
            previous = JSON.parse(localStorage.getItem(key));
        }
        catch {
            // The latest session remains available when browser storage is disabled.
        }
    }
    const obs = observations(), last = obs.at(-1);
    const continued = previous?.anchor && obs.some(o => observationAnchor(o) === previous.anchor);
    if (continued && previous.revision > state.revision)
        return null;

    const current = {
        revision: state.revision,
        anchor: last && observationAnchor(last),
        xp: g.xp,
        skills: Object.fromEntries(g.entries.map(e => [e.id + ':' + e.mode, e.xp])),
        badges: earned.map(b => b.id)
    };
    adventureSnapshots.set(key, current);
    try {
        localStorage.setItem(key, JSON.stringify(current));
    }
    catch {
        // Keep the in-memory snapshot for re-reads in this tab.
    }
    return continued && previous.revision < current.revision && Number.isInteger(previous.xp) &&
        record(previous.skills) && Array.isArray(previous.badges) ? previous : null;
}

function renderAdventureResults(g, earned) {
    const panel = $('adventure-results');
    if (!state) {
        panel.hidden = true;
        return;
    }
    const before = compareAdventure(g, earned);
    const obs = observations(), last = obs.at(-1);
    const date = obs.map(o => o.date).filter(validDate).sort().at(-1);
    const recent = date ? obs.filter(o => o.date === date) :
        last?.session_id ? obs.filter(o => o.session_id === last.session_id) : [];
    const right = recent.filter(firstUnassistedSuccess).length;
    const items = recent.filter(o => isItem(o) && scored(o)).length;
    const solo = recent.filter(o => isTask(o) && independent(o)).length;
    const assisted = recent.filter(o => isTask(o) && o.outcome === 'assisted').length;
    const recentIds = new Set(recent.map(o => o.observation_id));
    const longReviews = new Set(longReviewEntries(state)
        .filter(r => recentIds.has(r.last_observation_id)).map(r => r.target_id)).size;
    const results = [
        items ? `${right} / ${items} 題首次無提示答對` : '',
        solo ? `獨立完成 ${solo} 項情境任務` : '',
        assisted ? `在提示下完成 ${assisted} 項情境任務` : '',
        longReviews ? `複習的語塊中，有 ${longReviews} 個排入 7 天以上複習間隔` : ''
    ].filter(Boolean);
    const xp = before ? g.xp - before.xp : 0;
    const levelUp = before && g.lv > adventureLevel(before.xp);
    const unlocked = before ? earned.filter(b => !before.badges.includes(b.id)) : [];
    const improved = before ? g.entries.filter(e => e.xp > (before.skills[e.id + ':' + e.mode] ?? 0)) : [];

    panel.hidden = false;
    panel.innerHTML = `<div class="adventure-results-heading"><div><h2 id="adventure-results-title">冒險結算</h2><small>${E(date || '最近一場練習')}</small></div>
        ${date ? `<button class="textbtn" data-history-date="${E(date)}">查看作答 ↗</button>` : ''}</div>
        ${results.length ? `<ul class="adventure-results-list">${results.map(result => `<li>${E(result)}</li>`).join('')}</ul>` :
        '<p class="adventure-results-empty">目前沒有可結算的單題或完整情境任務。</p>'}
        ${xp || levelUp || unlocked.length || improved.length ? `<div class="adventure-rewards${levelUp || unlocked.length ? ' adventure-rewards-unlocked' : ''}">
            <small>自 Rev. ${E(before.revision)} 起</small>
            ${levelUp ? `<strong>升級！ Lv. ${adventureLevel(before.xp)} → Lv. ${g.lv}</strong>` : ''}
            ${xp ? `<strong>${xp > 0 ? '+' : '−'}${Math.abs(xp)} XP</strong>` : ''}
            ${improved.length ? `<span>${improved.map(e => E(taskName(e.id) + '・' + e.zh + ' L' + e.highest)).join('、')}</span>` : ''}
            ${unlocked.length ? `<span>解鎖徽章 ${unlocked.map(b => E(b.name)).join('、')}</span>` : ''}
        </div>` : ''}`;
}
function renderAdventureHud(g, badges, earned) {
    $('adventure-status').innerHTML = `<div class="adventure-hud"><div class="avatar-pixel" aria-hidden="true"><svg viewBox="0 0 24 24" shape-rendering="crispEdges"><path fill="#0e1725" d="M7 1H17V3H20V10H18V13H20V15H22V22H2V15H4V13H6V10H4V3H7Z"/><path fill="#c39465" d="M7 3H17V5H20V8H4V5H7Z"/><path fill="#f1c995" d="M7 8H17V13H15V15H9V13H7Z"/><path fill="#24334a" d="M8 9H10V11H8ZM14 9H16V11H14Z"/><path fill="#7dbd95" d="M5 15H9V17H15V15H19V21H5Z"/><path fill="#e9c17b" d="M11 15H13V21H11Z"/><path fill="#57768a" d="M5 21H10V23H5ZM14 21H19V23H14Z"/></svg></div><div class="hud-copy"><span class="kicker">ADVENTURER / 冒險者</span><h2>${state ? 'Lv.' + g.lv + ' · ' + g.title : '冒險準備中'}</h2><div class="xp-label"><span>探索經驗 XP</span><b>${state ? g.step + ' / 100' : '—'}</b></div><div class="xp-track" role="progressbar" aria-label="冒險經驗值" aria-valuemin="0" aria-valuemax="100" ${state ? 'aria-valuenow="' + g.step + '"' : ''}><i style="width:${g.step}%"></i></div><small>${state ? '累積 ' + g.xp + ' XP · 僅代表遊戲探索進度' : '載入進度後，依實際 Can-do 證據累積'}</small></div><div class="hud-collection"><span class="kicker">COLLECTION</span><strong>${state ? earned.length + ' / ' + badges.length : '—'}</strong><span>冒險徽章</span><button class="textbtn" data-page="achievements">查看收藏 →</button></div></div>`;
}
function renderQuestBoard() {
    const date = getToday(), known = state?.calendar?.date_confidence === 'known', todayDone = known && arr(state?.totals?.active_dates).includes(date), due = state ? dueReviews() : [], ip = state?.in_progress, n = state?.next_action;
    const quests = [['book', '今日冒險', !state ? '待載入' : todayDone ? '已有學習紀錄' : known ? '尚無今日紀錄' : '日期未確認', todayDone, '取得 AI 學習資料', 'resources'], ['sword', '複習委託', !state ? '待載入' : due.length ? due.length + ' 項待複習' : '無已知到期項目', false, '查看排程', 'review'], ['flag', '主線任務', !state ? '待載入' : ip ? taskName(ip.task_id) : n ? taskName(n.task_id) : '等待家教安排', false, '查看下一步', 'next']];
    $('quest-board').innerHTML = `<div class="quest-list">${quests.map(([ic, title, desc, done, action, key]) => `<div class="quest-line"><span class="quest-icon ${done ? 'done' : ''}">${px(done ? 'star' : ic)}</span><div><strong>${title}</strong><small>${E(desc)}</small></div><button class="quest-action" data-game-action="${key}" ${!state && key !== 'resources' ? 'disabled' : ''}>${action} →</button></div>`).join('')}</div>`;
}
function renderWorldMap(g) {
    const nextTask = (state?.in_progress || state?.next_action)?.task_id;
    const nodes = Object.entries(REGIONS).map(([key, [name, ic]]) => {
        const ids = Object.keys(CURRICULUM).filter(id => id[0] === key);
        const entries = g.entries.filter(e => ids.includes(e.id));
        const seen = new Set(entries.map(e => e.id)).size;
        const solo = new Set(entries.filter(e => e.current >= 4).map(e => e.id)).size;
        const next = ids.includes(nextTask);
        return `<button class="world-node${seen ? ' explored' : ''}${next ? ' region-next' : ''}" data-region="${key}" ${state ? '' : 'disabled'}>
            <span class="region-art">${px(ic)}</span>
            <strong>${E(name)}</strong><small>${E(GROUPS[key])}</small>
            <span class="region-status">${state ? `已評估 ${seen}/${ids.length} 項` : '待載入'}</span>
            ${seen ? `<small>可獨立完成 ${solo}/${ids.length} 項</small>` : ''}
            ${next ? `<span class="region-rank">下一站 · ${E(nextTask)}</span>` : ''}
        </button>`;
    });
    $('world-map').innerHTML = `<div class="world-grid">${nodes.join('')}</div>
        <p class="hint">可自由探索各區。可獨立完成的任務依目前文字或語音達 L4 以上計算。</p>`;
}

function renderGameCollection(badges, earned) {
    const next = badges.find(b => b.id.startsWith('review-') && !b.earned) || badges.find(b => !b.earned);
    $('game-badges').innerHTML = `<div class="collection-summary"><div><h2>${state ? earned.length + ' / ' + badges.length : '—'} 枚冒險徽章</h2></div>
        <div>${!state ? '<small>載入進度後查看收藏</small>' : next ?
        `<small>下一個收藏</small><strong>${E(next.name)}</strong>${next.target > 1 ? `<small>還差 ${next.target - next.n} 個語塊</small>` : ''}` :
        '<strong>收藏已齊全</strong>'}</div></div>
        <div class="game-badge-grid">${badges.map(b => `<article class="game-badge ${b.earned ? 'earned' : 'locked'} ${b.rarity}">${gameMedal(b)}
            <span class="rarity">${rarityLabel[b.rarity]}</span><h3>${E(b.name)}</h3><small lang="ja">${E(b.jp)}</small><p>${E(b.condition)}</p>
            ${state && b.id.startsWith('review-') ? `<div class="badge-progress">
                <progress value="${Math.min(b.n, b.target)}" max="${b.target}" aria-label="${E(b.name)}進度"></progress>
                <small>${Math.min(b.n, b.target)} / ${b.target} 個語塊</small></div>` : ''}
            <span class="badge-status">${!state ? '待載入' : b.earned ? '✓ 已解鎖' : '◇ 尚未解鎖'}</span>
        </article>`).join('')}</div>
        <p class="hint">收藏依目前載入的練習證據與複習排程計算。排程調整後，複習徽章會重新計算。</p>
        <details class="game-rules"><summary>冒險經驗計算規則</summary><p>每個指南內 Can-do 任務的文字與語音，分別取已記錄的目前／歷史最高等級。L0＝0、L1＝10、L2＝25、L3＝50、L4＝90、L5＝140 XP；只取最高一檔，不逐筆或逐級重複領取。每 100 XP 提升一個冒險等級。資料更正後會重新計算。</p></details>`;
}
document.addEventListener('click', e => {
    const a = e.target.closest('[data-game-action],[data-region]');
    if (!a || a.disabled)
        return;
    switch (a.dataset.gameAction) {
        case 'resources':
            openResources();
            break;
        case 'review':
            showDetail('review', a);
            break;
        case 'next':
            $('next-recommend').scrollIntoView({ block: 'center', behavior: 'auto' });
            $('next-recommend').focus({ preventScroll: true });
            break;
    }
    if (a.dataset.region) {
        const row = document.querySelector(`[data-skill-region="${a.dataset.region}"]`);
        if (row) {
            row.scrollIntoView({ block: 'center', behavior: 'auto' });
            row.querySelector('button')?.focus({ preventScroll: true });
        }
    }
});
