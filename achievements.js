'use strict';

const BADGE_GROUPS = {
    foundation: '旅程起步與複習',
    tasks: '情境任務',
    regions: '區域探索',
    evidence: '學習突破'
};

// One award per Can-do task, using the stable IDs from guide §4.
const TASK_BADGE_NAMES = {
    R01: ['もう一度お願いします', '再說一次'], R02: ['これをください', '我選這個'],
    R03: ['ゆっくりお願いします', '請慢慢說'], R04: ['書いてもらえますか', '換個方式說'],
    N01: ['いくつですか', '數量心中有數'], N02: ['いくらですか', '價格聽清楚'],
    N03: ['何時ですか', '掌握時間'],
    F01: ['店内で', '店內還是外帶'], F02: ['ご注文はお決まりですか', '今天吃這道'],
    F03: ['じゃあ、こちらを', '售完也有下一道'], F04: ['入っていますか', '先確認成分'],
    C01: ['袋はいりません', '超商三連問'], C02: ['カードでお願いします', '順利結帳'],
    C03: ['別のサイズはありますか', '找到合適尺寸'],
    T01: ['駅はどこですか', '找到車站'], T02: ['この電車で行けますか', '搭對列車'],
    T03: ['何番線ですか', '月台與時刻'], T04: ['どうやって行きますか', '問路有方向'],
    H01: ['予約しています', '報上預約姓名'], H02: ['荷物を預けられますか', '退房後的行李'],
    B01: ['予約できますか', '預約有著落'], A01: ['空港で', '機場第一站'],
    E01: ['財布をなくしました', '遺失物求助演練'], E02: ['助けてください', '緊急求助演練'],
    S01: ['はじめまして', '初次見面'], S02: ['おすすめは何ですか', '把話聊下去'],
    X01: ['買い物と食事', '逛街吃飯一把抓'], X02: ['電車とホテル', '轉乘與入住'],
    X03: ['旅の一日', '一日旅行演練']
};

function gameBadges(s, g) {
    const obs = arr(s?.observations);
    const levels = new Map();
    for (const { id, mode, highest } of g.entries) {
        const task = levels.get(id) || {};
        task[mode] = highest;
        levels.set(id, task);
    }
    const atLevel = (id, target) => Math.max(levels.get(id)?.text ?? -1, levels.get(id)?.oral ?? -1) >= target;
    const best = target => g.entries.filter(e => e.highest >= target).length;
    const count = pred => obs.filter(pred).length;
    const longReviews = new Set(longReviewEntries(s).map(r => r.target_id)).size;
    const repaired = o => o.repair_opportunity === true && o.repair_success === true;
    const retained = o => firstUnassistedSuccess(o) && Number.isFinite(o.retention_delay_days) &&
        o.retention_delay_days > 0 && o.retention_contaminated === false;
    const spoken = o => o.mode === 'VOICE' && o.speech_observed === true;
    const voiceRecall = o => firstUnassistedSuccess(o) && spoken(o) && o.dimension === 'oral_recall';
    const heard = o => firstUnassistedSuccess(o) && ['VOICE', 'AUDIO'].includes(o.mode) &&
        o.audio_presented === true && o.transcript_visible === false;
    const listening = o => heard(o) && o.dimension === 'audio_comprehension';
    const textSuccess = o => firstUnassistedSuccess(o) && ['TEXT', 'SILENT'].includes(o.mode);
    const soloTask = o => isTask(o) && independent(o);
    const soloTaskIds = new Set(obs.filter(soloTask).map(o => o.task_id));
    const transferTask = o => soloTask(o) && o.novelty === 'transfer';
    const distinctTasks = pred => new Set(obs.filter(o => Object.hasOwn(CURRICULUM, o.task_id) && pred(o)).map(o => o.task_id)).size;

    const groups = {
        foundation: [
            ['first', 'はじめの一歩', '第一步', 'leaf', 'common', count(o => isItem(o) && scored(o) || isTask(o) && complete(o)), 1, '完成一筆有效評估'],
            ['understand', 'わかった！', '理解之光', 'star', 'common', best(2), 1, '任一文字／語音 Can-do 歷史達 L2 以上'],
            ['express', '伝えたい', '表達之劍', 'sword', 'rare', best(3), 1, '任一文字／語音 Can-do 歷史達 L3 以上'],
            ['independent', 'ひとりでできる', '獨立冒險者', 'flag', 'epic', best(4), 1, '任一文字／語音 Can-do 歷史達 L4 以上'],
            ['transfer', '新しい世界', '陌生世界', 'plane', 'legendary', best(5), 1, '任一文字／語音 Can-do 歷史達 L5'],
            ['repair', 'もう一度', '修復守護者', 'shield', 'rare', count(repaired), 1, '一次有效的溝通修復（依家教紀錄）'],
            ['retain', '忘れない', '記憶之石', 'coin', 'epic', count(retained), 1, '延遲後首次無提示答對一次，且測驗前未回看答案'],
            ['voice', '声の一歩', '聲音之門', 'sound', 'rare', count(voiceRecall), 1, '一次經確認的真實口語無提示提取成功'],
            ...[1, 5, 10].map((target, i) => [
                'review-' + target, '復習の旅', '複習旅人 ' + ['I', 'II', 'III'][i],
                'book', ['common', 'rare', 'epic'][i], longReviews, target,
                `${target} 個不同語塊排入 7 天以上複習間隔`, '個語塊'
            ])
        ],
        tasks: Object.entries(CURRICULUM).map(([id, task]) => [
            'task-' + id, ...TASK_BADGE_NAMES[id], REGIONS[id[0]][1], 'rare', Number(soloTaskIds.has(id)), 1,
            `${id} ${task}，無提示完成一次多輪任務`
        ]),
        regions: Object.entries(REGIONS).map(([region, [name, icon]]) => {
            const ids = Object.keys(CURRICULUM).filter(id => id.startsWith(region));
            return [
                'region-' + region, '未知の場面へ', name + '通行證', icon, 'legendary',
                ids.filter(id => atLevel(id, 5)).length, ids.length,
                `${GROUPS[region]}的全部 ${ids.length} 項任務各以文字或語音達 L5`, '項任務'
            ];
        }),
        evidence: [
            ['audio-recognition', '音を聞き分ける', '辨音入門', 'sound', 'common', count(o => heard(o) && o.dimension === 'audio_recognition'), 1, '不看逐字稿，首次無提示辨識真實音訊答對一次'],
            ['audio-comprehension', '聞いてわかる', '閉上字幕也聽懂', 'sound', 'rare', count(listening), 1, '不看逐字稿，真實聽力理解題首次無提示答對一次'],
            ['audio-three-tasks', '耳で旅する', '用耳朵走三站', 'sound', 'epic', distinctTasks(listening), 3, '在 3 項不同任務中，各有一次真實聽力理解題不看逐字稿、首次無提示答對', '項任務'],
            ['voice-three-tasks', '声で旅する', '用日語說遍三站', 'sound', 'epic', distinctTasks(voiceRecall), 3, '在 3 項不同任務中，各有一次經確認的真實口語提取首次無提示成功', '項任務'],
            ['text-recall', '自分のことばで', '自己寫出來', 'book', 'common', count(o => textSuccess(o) && o.dimension === 'text_recall'), 1, '在文字或無聲模式，首次無提示寫出答案一次'],
            ['reading', '読んでわかる', '讀出線索', 'book', 'common', count(o => textSuccess(o) && o.dimension === 'reading'), 1, '在文字或無聲模式，閱讀題首次無提示答對一次'],
            ['situational-judgment', '場面に合わせる', '看情境選回應', 'star', 'common', count(o => firstUnassistedSuccess(o) && o.dimension === 'situational_judgment'), 1, '情境判斷題首次無提示答對一次'],
            ['variant-task', '言い方が変わっても', '換個問法也能接', 'chat', 'rare', count(o => soloTask(o) && o.novelty === 'variant'), 1, '無提示完成一次變體多輪任務'],
            ['transfer-task', '初めての場面で', '第一次遇到也能應對', 'plane', 'epic', count(transferTask), 1, '無提示完成一次陌生情境多輪任務'],
            ['transfer-repair', '行き違いを乗り越える', '陌生情境也能救場', 'shield', 'legendary', count(o => transferTask(o) && repaired(o)), 1, '無提示完成一次陌生情境多輪任務，並在同一筆紀錄中成功修復溝通'],
            ['voice-task', '声でやりとり', '開口完成對話', 'chat', 'epic', count(o => soloTask(o) && spoken(o)), 1, '以經確認的真實語音，無提示完成一次多輪任務'],
            ['dual-mode-task', '書いても話しても', '能寫也能說', 'sword', 'epic', [...levels.values()].filter(t => t.text >= 4 && t.oral >= 4).length, 1, '同一 Can-do 任務的文字與語音都曾達 L4 以上'],
            ...[[3, '三日後の記憶', 'rare'], [7, '一週間後の記憶', 'rare'], [14, '二週間後の記憶', 'epic'], [30, '三十日後の記憶', 'legendary']].map(([days, jp, rarity]) => [
                'retention-' + days, jp, `${days} 天後還記得`, 'coin', rarity,
                count(o => retained(o) && o.retention_delay_days >= days), 1,
                `相隔至少 ${days} 天，未回看答案的測驗首次無提示答對一次`
            ])
        ]
    };
    return Object.entries(groups).flatMap(([group, badges]) =>
        badges.map(([id, jp, name, icon, rarity, n, target, condition, unit]) =>
            ({ id, group, jp, name, icon, rarity, n, target, condition, unit, earned: n >= target })));
}
