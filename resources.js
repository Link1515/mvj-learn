'use strict';
(() => {
    const progress = $('progress-download'), guide = $('guide-download');
    let downloadSource = null;
    const set = (a, status, msg) => {
        a.dataset.state = status;
        document.querySelectorAll('[data-resource-status]').forEach(el => {
            if (el.dataset.resourceStatus === a.dataset.resource) {
                el.dataset.state = status;
                el.textContent = msg;
            }
        });
    };
    function syncProgressDownload() {
        if (loadedProgress === downloadSource)
            return;
        downloadSource = loadedProgress;
        if (progress.hasAttribute('href'))
            URL.revokeObjectURL(progress.href);
        progress.href = URL.createObjectURL(downloadSource.blob);
        progress.download = downloadSource.name;
        progress.removeAttribute('aria-disabled');
        $('progress-download-name').textContent = downloadSource.name;
        set(progress, 'ready', '目前載入 · Rev. ' + state.revision);
    }
    async function check(a) {
        if (location.protocol === 'file:') {
            set(a, 'unknown', '本機檔案模式，請確認檔案存在');
            return 'unknown';
        }
        try {
            const r = await fetch(a.href, { method: 'HEAD', cache: 'no-store' }), html = /text\/html/i.test(r.headers.get('content-type') || ''), s = r.ok && !html ? 'ready' : r.status === 404 || r.ok && html ? 'missing' : 'unknown';
            set(a, s, s === 'ready' ? '可下載' : s === 'missing' ? '尚未放入檔案' : '無法確認檔案狀態');
            return s;
        }
        catch {
            set(a, 'unknown', '無法確認檔案狀態');
            return 'unknown';
        }
    }
    document.addEventListener('mvj-data', syncProgressDownload);
    syncProgressDownload();
    document.addEventListener('mvj-resources-open', () => check(guide));
    guide.addEventListener('click', async (e) => {
        if (guide.dataset.state !== 'missing')
            return;
        e.preventDefault();
        const status = await check(guide);
        if (status === 'ready')
            guide.click();
        else if (status === 'missing')
            set(guide, 'missing', '請將檔案放入網站根目錄後再下載');
        else
            set(guide, 'unknown', '無法確認狀態，請檢查檔案位置後再試');
    });
})();
