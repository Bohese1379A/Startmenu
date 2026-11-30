// 管理起始页的时钟问候、搜索增强、待办升级、轻量番茄钟、自定义入口与数据备份。
class StartMenuApp {
    constructor() {
        // 统一管理本地存储键名，便于备份导出与恢复。
        this.keys = {
            todos: 'bohese-startmenu-todos',
            legacyTodos: 'todos',
            shortcuts: 'bohese-startmenu-shortcuts',
            searchEngine: 'bohese-startmenu-search-engine',
            searchNewTab: 'bohese-startmenu-search-newtab',
            todoExpanded: 'bohese-startmenu-todo-expanded',
            todoSort: 'bohese-startmenu-todo-sort',
            clockSeconds: 'bohese-startmenu-clock-seconds',
            theme: 'bohese-startmenu-theme',
            monetSeed: 'bohese-startmenu-monet-seed',
            particles: 'bohese-startmenu-particles'
        };

        // 搜索引擎映射。
        this.searchEngines = {
            google: { name: 'Google', url: 'https://www.google.com/search?q=' },
            bing: { name: 'Bing', url: 'https://www.bing.com/search?q=' },
            yandex: { name: 'Yandex', url: 'https://yandex.com/search/?text=' },
            baidu: { name: '百度', url: 'https://www.baidu.com/s?wd=' }
        };

        // 搜索快捷前缀指令（输入“前缀 关键词”直接跳转对应站点搜索）。
        this.searchShortcuts = {
            g: { name: 'Google', url: 'https://www.google.com/search?q=' },
            bi: { name: 'Bing', url: 'https://www.bing.com/search?q=' },
            bing: { name: 'Bing', url: 'https://www.bing.com/search?q=' },
            bd: { name: '百度', url: 'https://www.baidu.com/s?wd=' },
            y: { name: 'Yandex', url: 'https://yandex.com/search/?text=' },
            b: { name: 'B 站', url: 'https://search.bilibili.com/all?keyword=' },
            gh: { name: 'GitHub', url: 'https://github.com/search?q=' },
            z: { name: '知乎', url: 'https://www.zhihu.com/search?type=content&q=' }
        };

        // 首次访问时的默认常用入口预设。
        this.defaultShortcuts = [
            { id: 'preset-bilibili', name: 'bilibili', url: 'https://www.bilibili.com', icon: 'B', color: '#fb7299' },
            { id: 'preset-zhihu', name: '知乎', url: 'https://www.zhihu.com', icon: '知', color: '#0084ff' },
            { id: 'preset-weibo', name: '微博', url: 'https://weibo.com', icon: '微', color: '#e6162d' },
            { id: 'preset-netease', name: '网易云', url: 'orpheus://daily', icon: '音', color: '#c20c0c' },
            {
                id: 'preset-mdn',
                name: '网页编辑教学',
                url: 'https://developer.mozilla.org/zh-CN/docs/Learn_web_development/Core/Structuring_content/Creating_links',
                icon: 'M',
                color: '#4f46e5'
            }
        ];

        // 番茄钟各模式时长（秒）。
        this.pomoDurations = {
            focus: 25 * 60,
            short: 5 * 60,
            long: 15 * 60
        };
        this.pomoMode = 'focus';
        this.pomoRemaining = this.pomoDurations.focus;
        this.pomoRunning = false;
        this.pomoEndTime = 0;
        this.pomoTimerId = 0;
        this.baseDocumentTitle = document.title;

        // 待办、入口与偏好状态。
        this.todos = [];
        this.shortcuts = [];
        this.currentFilter = 'all';
        this.sortMode = 'default';
        this.showClockSeconds = false;
        this.editingTodoId = null;
        this.draggedShortcutId = null;
        this.defaultHintHtml = '';

        this.cacheElements();
        this.defaultHintHtml = this.elements.searchHint.innerHTML;
        this.loadPreferences();
        this.loadTodos();
        this.loadShortcuts();
        this.bindEvents();
        this.startClockAndAutoRefresh();
        this.renderTodos();
        this.renderShortcuts();
        this.updatePomoUI();
        // 数据备份面板就绪后显示入口按钮。
        this.elements.backupPicker.hidden = false;
    }

    // 集中缓存页面 DOM 引用。
    cacheElements() {
        this.elements = {
            // 时钟、问候与搜索控件。
            liveClockBtn: document.getElementById('liveClockBtn'),
            liveClock: document.getElementById('liveClock'),
            clockMain: document.getElementById('clockMain'),
            clockSeconds: document.getElementById('clockSeconds'),
            heroDate: document.getElementById('heroDate'),
            searchTitle: document.getElementById('searchTitle'),
            searchHint: document.getElementById('searchHint'),
            searchNewTab: document.getElementById('searchNewTab'),
            searchForm: document.getElementById('searchForm'),
            searchEngine: document.getElementById('searchEngine'),
            searchInput: document.getElementById('searchInput'),
            // 待办头部、番茄钟与折叠控件。
            todoSummaryBadge: document.getElementById('todoSummaryBadge'),
            currentDate: document.getElementById('currentDate'),
            toggleTodoBtn: document.getElementById('toggleTodoBtn'),
            todoContent: document.getElementById('todoContent'),
            pomoToggleBtn: document.getElementById('pomoToggleBtn'),
            pomoChipTime: document.getElementById('pomoChipTime'),
            pomoPanel: document.getElementById('pomoPanel'),
            pomoTimeDisplay: document.getElementById('pomoTimeDisplay'),
            pomoStartBtn: document.getElementById('pomoStartBtn'),
            pomoResetBtn: document.getElementById('pomoResetBtn'),
            // 待办表单、筛选排序与列表。
            todoForm: document.getElementById('todoForm'),
            todoInput: document.getElementById('todoInput'),
            prioritySelect: document.getElementById('prioritySelect'),
            todoDueInput: document.getElementById('todoDueInput'),
            clearDueBtn: document.getElementById('clearDueBtn'),
            sortTodoBtn: document.getElementById('sortTodoBtn'),
            todoList: document.getElementById('todoList'),
            emptyState: document.getElementById('emptyState'),
            emptySubtitle: document.getElementById('emptySubtitle'),
            statsText: document.getElementById('statsText'),
            clearCompletedBtn: document.getElementById('clearCompletedBtn'),
            // 常用入口与管理弹窗。
            shortcutList: document.getElementById('shortcutList'),
            manageShortcutsBtn: document.getElementById('manageShortcutsBtn'),
            shortcutDialog: document.getElementById('shortcutDialog'),
            closeShortcutDialog: document.getElementById('closeShortcutDialog'),
            shortcutForm: document.getElementById('shortcutForm'),
            shortcutEditId: document.getElementById('shortcutEditId'),
            shortcutName: document.getElementById('shortcutName'),
            shortcutIcon: document.getElementById('shortcutIcon'),
            shortcutUrl: document.getElementById('shortcutUrl'),
            shortcutColor: document.getElementById('shortcutColor'),
            shortcutColorPresets: document.getElementById('shortcutColorPresets'),
            shortcutSubmitBtn: document.getElementById('shortcutSubmitBtn'),
            shortcutCancelEditBtn: document.getElementById('shortcutCancelEditBtn'),
            resetShortcutsBtn: document.getElementById('resetShortcutsBtn'),
            shortcutManageList: document.getElementById('shortcutManageList'),
            // 底部数据备份面板。
            backupPicker: document.getElementById('backupPicker'),
            backupToggle: document.getElementById('backupToggle'),
            backupPanel: document.getElementById('backupPanel'),
            exportBackupBtn: document.getElementById('exportBackupBtn'),
            importBackupBtn: document.getElementById('importBackupBtn'),
            importBackupFile: document.getElementById('importBackupFile'),
            backupStatus: document.getElementById('backupStatus')
        };
    }

    // 绑定搜索、待办、番茄钟、快捷入口和备份的所有交互事件。
    bindEvents() {
        // 点击顶部大时钟切换是否显示秒数。
        this.elements.liveClockBtn.addEventListener('click', () => {
            this.showClockSeconds = !this.showClockSeconds;
            this.elements.clockSeconds.hidden = !this.showClockSeconds;
            this.safeSetStorage(this.keys.clockSeconds, String(this.showClockSeconds));
            this.updateClockAndDate();
        });

        // 搜索表单提交、实时指令提示、引擎记忆与打开方式切换。
        this.elements.searchForm.addEventListener('submit', (event) => {
            event.preventDefault();
            this.search();
        });
        this.elements.searchInput.addEventListener('input', () => this.updateSearchHint());
        this.elements.searchEngine.addEventListener('change', () => {
            this.safeSetStorage(this.keys.searchEngine, this.elements.searchEngine.value);
            this.updateSearchHint();
        });
        this.elements.searchNewTab.addEventListener('change', () => {
            this.safeSetStorage(this.keys.searchNewTab, String(this.elements.searchNewTab.checked));
        });

        // 待办添加、截止时间快捷按钮、筛选、排序、清空、面板折叠和行内操作。
        this.elements.todoForm.addEventListener('submit', (event) => {
            event.preventDefault();
            this.addTodo();
        });
        this.elements.todoDueInput.addEventListener('input', () => this.syncClearDueButton());
        this.elements.todoDueInput.addEventListener('change', () => this.syncClearDueButton());
        this.elements.clearDueBtn.addEventListener('click', () => {
            this.elements.todoDueInput.value = '';
            this.syncClearDueButton();
        });
        document.querySelectorAll('[data-due-preset]').forEach((button) => {
            button.addEventListener('click', () => this.applyDuePreset(button.dataset.duePreset));
        });
        document.querySelectorAll('.filter-btn').forEach((button) => {
            button.addEventListener('click', () => this.setFilter(button.dataset.filter));
        });
        this.elements.sortTodoBtn.addEventListener('click', () => this.toggleSortMode());
        this.elements.clearCompletedBtn.addEventListener('click', () => this.clearCompleted());
        this.elements.toggleTodoBtn.addEventListener('click', () => this.toggleTodoPanel());
        this.elements.todoList.addEventListener('click', (event) => this.handleTodoClick(event));
        this.elements.todoList.addEventListener('dblclick', (event) => this.handleTodoDblClick(event));

        // 轻量番茄钟事件。
        this.elements.pomoToggleBtn.addEventListener('click', () => this.togglePomoPanel());
        document.querySelectorAll('[data-pomo-mode]').forEach((button) => {
            button.addEventListener('click', () => this.setPomoMode(button.dataset.pomoMode));
        });
        this.elements.pomoStartBtn.addEventListener('click', () => this.togglePomoRunning());
        this.elements.pomoResetBtn.addEventListener('click', () => this.resetPomo());

        // 常用入口管理弹窗事件。
        this.elements.manageShortcutsBtn.addEventListener('click', () => this.openShortcutDialog());
        this.elements.closeShortcutDialog.addEventListener('click', () => this.closeShortcutDialog());
        this.elements.shortcutDialog.addEventListener('click', (event) => {
            // 点击原生 dialog 遮罩外部区域时关闭弹窗。
            if (event.target === this.elements.shortcutDialog) this.closeShortcutDialog();
        });
        this.elements.shortcutForm.addEventListener('submit', (event) => {
            event.preventDefault();
            this.saveShortcutFromForm();
        });
        this.elements.shortcutCancelEditBtn.addEventListener('click', () => this.resetShortcutForm());
        this.elements.shortcutColorPresets.addEventListener('click', (event) => {
            const swatch = event.target.closest('[data-color]');
            if (swatch) this.elements.shortcutColor.value = swatch.dataset.color;
        });
        this.elements.resetShortcutsBtn.addEventListener('click', () => this.resetShortcutsToDefault());
        this.elements.shortcutManageList.addEventListener('click', (event) => this.handleShortcutManageClick(event));
        this.bindShortcutDragEvents();

        // 底部数据备份面板事件。
        this.elements.backupToggle.addEventListener('click', () => {
            this.setBackupPanelOpen(this.elements.backupPanel.hidden);
        });
        this.elements.exportBackupBtn.addEventListener('click', () => this.exportBackup());
        this.elements.importBackupBtn.addEventListener('click', () => this.elements.importBackupFile.click());
        this.elements.importBackupFile.addEventListener('change', () => this.importBackupFromFile());
        document.addEventListener('click', (event) => {
            if (!this.elements.backupPanel.hidden && !this.elements.backupPicker.contains(event.target)) {
                this.setBackupPanelOpen(false);
            }
        });
        document.addEventListener('focusin', (event) => {
            if (!this.elements.backupPanel.hidden && !this.elements.backupPicker.contains(event.target)) {
                this.setBackupPanelOpen(false);
            }
        });

        // 全局快捷键：按 / 聚焦搜索框，按 Esc 关闭备份面板。
        document.addEventListener('keydown', (event) => {
            if (!this.elements.backupPanel.hidden && event.key === 'Escape') {
                this.setBackupPanelOpen(false, true);
                return;
            }
            if (this.elements.shortcutDialog.open) return;
            const tagName = document.activeElement?.tagName;
            const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(tagName) ||
                document.activeElement?.isContentEditable;
            if (event.key === '/' && !isTyping) {
                event.preventDefault();
                this.elements.searchInput.focus();
            }
        });
    }

    // ==================== 时钟、动态问候与定时刷新 ====================

    startClockAndAutoRefresh() {
        this.updateClockAndDate();
        // 每秒更新时钟，每 30 秒静默刷新任务相对时间与跨零点日期。
        window.setInterval(() => this.updateClockAndDate(), 1000);
        window.setInterval(() => this.refreshRelativeTimes(), 30000);
    }

    updateClockAndDate() {
        const now = new Date();
        // 大号主时钟显示时:分，秒数独立节点以便点击随时开关。
        const pad = (value) => String(value).padStart(2, '0');
        const mainText = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
        const secText = `:${pad(now.getSeconds())}`;
        if (this.elements.clockMain.textContent !== mainText) {
            this.elements.clockMain.textContent = mainText;
        }
        if (this.elements.clockSeconds.textContent !== secText) {
            this.elements.clockSeconds.textContent = secText;
        }
        this.elements.liveClock.dateTime = now.toISOString();

        // 根据当前小时数切换问候语，避免频繁写入相同 DOM 文本。
        const hour = now.getHours();
        let greeting = '今天，想从哪里开始？';
        if (hour >= 5 && hour < 9) greeting = '早安，开启高效的一天';
        else if (hour >= 9 && hour < 12) greeting = '上午好，想从哪里开始？';
        else if (hour >= 12 && hour < 14) greeting = '午安，记得适当小憩';
        else if (hour >= 14 && hour < 18) greeting = '下午好，保持专注节奏';
        else if (hour >= 18 && hour < 23) greeting = '晚上好，今天有哪些收获？';
        else greeting = '夜深了，早点休息哦';
        if (this.elements.searchTitle.textContent !== greeting) {
            this.elements.searchTitle.textContent = greeting;
        }

        // 顶部简洁日期与待办区完整日期同步更新。
        const shortDateText = new Intl.DateTimeFormat('zh-CN', {
            month: 'long', day: 'numeric', weekday: 'long'
        }).format(now);
        if (this.elements.heroDate.textContent !== shortDateText) {
            this.elements.heroDate.textContent = shortDateText;
        }

        const dateText = new Intl.DateTimeFormat('zh-CN', {
            year: 'numeric', month: 'long', day: 'numeric', weekday: 'long'
        }).format(now);
        if (this.elements.currentDate.textContent !== dateText) {
            this.elements.currentDate.textContent = dateText;
        }
    }

    // 只更新相对时间与截止状态文字，不重建 DOM，避免打断正在编辑的任务。
    refreshRelativeTimes() {
        this.elements.todoList.querySelectorAll('time.todo-time').forEach((timeEl) => {
            if (timeEl.dateTime) timeEl.textContent = this.formatTime(timeEl.dateTime);
        });
        this.elements.todoList.querySelectorAll('.todo-due[data-due-at]').forEach((dueEl) => {
            const completed = dueEl.closest('.todo-item')?.classList.contains('completed') || false;
            const info = this.formatDueInfo(dueEl.dataset.dueAt, completed);
            if (!info) return;
            dueEl.textContent = info.label;
            dueEl.className = `todo-due due-${info.status}`;
        });
    }

    // ==================== 偏好读写 ====================

    safeGetStorage(key) {
        try {
            return localStorage.getItem(key);
        } catch {
            return null;
        }
    }

    safeSetStorage(key, value) {
        try {
            localStorage.setItem(key, value);
        } catch (error) {
            console.warn('无法写入本地存储：', error);
        }
    }

    loadPreferences() {
        // 恢复上次选择的搜索引擎。
        const savedEngine = this.safeGetStorage(this.keys.searchEngine);
        if (savedEngine && this.searchEngines[savedEngine]) {
            this.elements.searchEngine.value = savedEngine;
        }

        // 恢复是否在新标签页打开搜索结果（默认开启）。
        const savedNewTab = this.safeGetStorage(this.keys.searchNewTab);
        this.elements.searchNewTab.checked = savedNewTab !== 'false';

        // 恢复待办排序模式。
        const savedSort = this.safeGetStorage(this.keys.todoSort);
        this.sortMode = savedSort === 'priority' ? 'priority' : 'default';
        this.syncSortButton();

        // 恢复待办面板展开状态。
        const savedExpanded = this.safeGetStorage(this.keys.todoExpanded);
        this.setTodoPanelExpanded(savedExpanded === 'true', false);

        // 恢复大时钟是否显示秒数（默认简洁仅显示时:分）。
        this.showClockSeconds = this.safeGetStorage(this.keys.clockSeconds) === 'true';
        this.elements.clockSeconds.hidden = !this.showClockSeconds;
    }

    // ==================== 搜索增强（记忆引擎 / 快捷指令 / 网址直达） ====================

    // 检测输入是否为直接可访问的网址，屏蔽危险协议。
    parseDirectUrl(raw) {
        if (!raw || /\s/.test(raw)) return null;
        if (/^(javascript|data|vbscript):/i.test(raw)) return null;

        let candidate = null;
        if (/^https?:\/\/\S+/i.test(raw)) {
            candidate = raw;
        } else if (/^(localhost(:\d+)?|(\d{1,3}\.){3}\d{1,3}(:\d+)?)(\/\S*)?$/i.test(raw)) {
            candidate = `http://${raw}`;
        } else if (/^([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?(\/\S*)?$/i.test(raw)) {
            candidate = `https://${raw}`;
        }

        if (!candidate) return null;
        try {
            const parsed = new URL(candidate);
            return parsed.href;
        } catch {
            return null;
        }
    }

    // 解析搜索指令，返回最终动作（网址直达 / 前缀搜索 / 默认引擎搜索）。
    resolveSearchAction(raw) {
        const trimmed = raw.trim();
        if (!trimmed) return null;

        // 1. 优先识别“前缀 + 空格 + 关键词”快捷指令。
        const prefixMatch = trimmed.match(/^([a-z]+)\s+(.+)$/i);
        if (prefixMatch) {
            const shortcut = this.searchShortcuts[prefixMatch[1].toLowerCase()];
            if (shortcut) {
                const keyword = prefixMatch[2].trim();
                return {
                    type: 'shortcut',
                    label: shortcut.name,
                    url: `${shortcut.url}${encodeURIComponent(keyword)}`
                };
            }
        }

        // 2. 识别直达网址。
        const directUrl = this.parseDirectUrl(trimmed);
        if (directUrl) {
            return { type: 'url', label: directUrl, url: directUrl };
        }

        // 3. 回退到当前选中的搜索引擎。
        const engineKey = this.elements.searchEngine.value;
        const engine = this.searchEngines[engineKey] || this.searchEngines.bing;
        return {
            type: 'engine',
            label: engine.name,
            url: `${engine.url}${encodeURIComponent(trimmed)}`
        };
    }

    // 输入时实时在搜索提示栏反馈当前识别的指令或直达网址。
    updateSearchHint() {
        const raw = this.elements.searchInput.value.trim();
        if (!raw) {
            this.elements.searchHint.innerHTML = this.defaultHintHtml;
            this.elements.searchHint.classList.remove('is-active');
            return;
        }
        const action = this.resolveSearchAction(raw);
        if (action?.type === 'url') {
            this.elements.searchHint.textContent = `按回车直达网址：${action.label}`;
            this.elements.searchHint.classList.add('is-active');
        } else if (action?.type === 'shortcut') {
            this.elements.searchHint.textContent = `快捷指令生效 · 将使用 ${action.label} 搜索`;
            this.elements.searchHint.classList.add('is-active');
        } else {
            this.elements.searchHint.innerHTML = this.defaultHintHtml;
            this.elements.searchHint.classList.remove('is-active');
        }
    }

    search() {
        const raw = this.elements.searchInput.value.trim();
        if (!raw) {
            this.showNotification('请先输入搜索内容或网址', 'warning');
            this.elements.searchInput.focus();
            return;
        }
        const action = this.resolveSearchAction(raw);
        if (!action) return;

        if (this.elements.searchNewTab.checked) {
            const link = document.createElement('a');
            link.href = action.url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.click();
        } else {
            window.location.href = action.url;
        }
        this.elements.searchInput.value = '';
        this.updateSearchHint();
    }

    // ==================== 待办管理（折叠记忆 / 编辑 / 排序 / 撤销） ====================

    setTodoPanelExpanded(expanded, save = true) {
        this.elements.todoContent.classList.toggle('collapsed', !expanded);
        this.elements.todoContent.inert = !expanded;
        this.elements.toggleTodoBtn.classList.toggle('collapsed', !expanded);
        this.elements.toggleTodoBtn.setAttribute('aria-expanded', String(expanded));
        this.elements.toggleTodoBtn.querySelector('.toggle-text').textContent = expanded ? '折叠' : '展开';
        if (save) this.safeSetStorage(this.keys.todoExpanded, String(expanded));
    }

    toggleTodoPanel() {
        const nextExpanded = this.elements.todoContent.classList.contains('collapsed');
        this.setTodoPanelExpanded(nextExpanded, true);
    }

    toggleSortMode() {
        this.sortMode = this.sortMode === 'priority' ? 'default' : 'priority';
        this.safeSetStorage(this.keys.todoSort, this.sortMode);
        this.syncSortButton();
        this.renderTodos();
        this.showNotification(
            this.sortMode === 'priority' ? '已切换为按未完成与优先级排序' : '已恢复默认添加顺序',
            'info'
        );
    }

    syncSortButton() {
        const isPriority = this.sortMode === 'priority';
        this.elements.sortTodoBtn.classList.toggle('active', isPriority);
        this.elements.sortTodoBtn.setAttribute('aria-pressed', String(isPriority));
        this.elements.sortTodoBtn.textContent = isPriority ? '按优先级排序中' : '按优先级排序';
    }

    // 根据本地 Date 生成 datetime-local 使用的 YYYY-MM-DDTHH:mm 字符串。
    toLocalDateTimeInput(date) {
        const pad = (value) => String(value).padStart(2, '0');
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
    }

    // 校验并规范化截止时间字段（统一保存为本地 YYYY-MM-DDTHH:mm 或 null）。
    normalizeDueAt(value) {
        if (typeof value !== 'string') return null;
        const trimmed = value.trim();
        if (!trimmed) return null;
        if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
            const parsed = new Date(trimmed);
            return Number.isNaN(parsed.getTime()) ? null : trimmed;
        }
        const parsed = new Date(trimmed);
        return Number.isNaN(parsed.getTime()) ? null : this.toLocalDateTimeInput(parsed);
    }

    syncClearDueButton() {
        this.elements.clearDueBtn.hidden = !this.elements.todoDueInput.value;
    }

    // 一键填充“今晚 23:59”或“明晚 23:59”截止时间。
    applyDuePreset(preset) {
        const target = new Date();
        if (preset === 'tomorrow') target.setDate(target.getDate() + 1);
        target.setHours(23, 59, 0, 0);
        this.elements.todoDueInput.value = this.toLocalDateTimeInput(target);
        this.syncClearDueButton();
    }

    // 格式化截止时间标签与紧急状态（已逾期 / 24h 内临期 / 常规 / 已完成）。
    formatDueInfo(dueAt, completed = false) {
        const normalized = this.normalizeDueAt(dueAt);
        if (!normalized) return null;
        const dueDate = new Date(normalized);
        if (Number.isNaN(dueDate.getTime())) return null;

        const now = new Date();
        const diffMs = dueDate.getTime() - now.getTime();
        const sameDay = (a, b) => a.getFullYear() === b.getFullYear() &&
            a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
        const tomorrow = new Date(now);
        tomorrow.setDate(now.getDate() + 1);

        const pad = (value) => String(value).padStart(2, '0');
        const hm = `${pad(dueDate.getHours())}:${pad(dueDate.getMinutes())}`;
        let datePart = '';
        if (sameDay(dueDate, now)) datePart = `今天 ${hm}`;
        else if (sameDay(dueDate, tomorrow)) datePart = `明天 ${hm}`;
        else {
            const md = `${dueDate.getMonth() + 1}月${dueDate.getDate()}日 ${hm}`;
            datePart = dueDate.getFullYear() === now.getFullYear() ? md : `${dueDate.getFullYear()}年${md}`;
        }

        if (completed) return { label: `截止 ${datePart}`, status: 'done' };
        if (diffMs < 0) return { label: `已逾期 · ${datePart}`, status: 'overdue' };
        if (diffMs <= 24 * 3600 * 1000) return { label: `临期 · ${datePart}`, status: 'soon' };
        return { label: `截止 ${datePart}`, status: 'normal' };
    }

    addTodo() {
        const text = this.elements.todoInput.value.trim();
        if (!text) {
            this.showNotification('请先输入任务内容', 'warning');
            this.elements.todoInput.focus();
            return;
        }

        const dueAt = this.normalizeDueAt(this.elements.todoDueInput.value);
        this.todos.unshift({
            id: this.createId(),
            text,
            completed: false,
            priority: this.elements.prioritySelect.value,
            dueAt,
            createdAt: new Date().toISOString()
        });
        this.saveTodos();
        this.renderTodos();
        this.elements.todoInput.value = '';
        this.elements.todoDueInput.value = '';
        this.syncClearDueButton();
        this.elements.todoInput.focus();
        this.showNotification('任务已添加', 'success');
    }

    createId() {
        if (window.crypto?.randomUUID) return window.crypto.randomUUID();
        return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    }

    handleTodoClick(event) {
        const actionButton = event.target.closest('[data-action]');
        if (!actionButton) return;
        const { action, id } = actionButton.dataset;
        if (action === 'toggle') this.toggleTodo(id);
        if (action === 'priority') this.cycleTodoPriority(id);
        if (action === 'edit') this.startEditTodo(id);
        if (action === 'delete') this.deleteTodo(id);
    }

    handleTodoDblClick(event) {
        const textSpan = event.target.closest('.todo-text');
        if (!textSpan || !textSpan.dataset.id) return;
        this.startEditTodo(textSpan.dataset.id);
    }

    toggleTodo(id) {
        const todo = this.todos.find((item) => item.id === id);
        if (!todo) return;
        todo.completed = !todo.completed;
        this.saveTodos();
        this.renderTodos();
        if (todo.completed) this.showNotification('任务已完成', 'success');
    }

    // 点击优先级标签在低 -> 中 -> 高之间循环切换。
    cycleTodoPriority(id) {
        const todo = this.todos.find((item) => item.id === id);
        if (!todo) return;
        const order = ['low', 'medium', 'high'];
        const nextIndex = (order.indexOf(todo.priority) + 1) % order.length;
        todo.priority = order[nextIndex];
        this.saveTodos();
        this.renderTodos();
        this.showNotification(`优先级已设为「${this.getPriorityText(todo.priority)}」`, 'info');
    }

    // 进入行内编辑状态，支持回车保存与 Esc 取消。
    startEditTodo(id) {
        const todo = this.todos.find((item) => item.id === id);
        if (!todo) return;
        this.editingTodoId = id;
        this.renderTodos();
        const input = this.elements.todoList.querySelector('.todo-edit-input');
        if (input) {
            input.focus();
            input.select();
        }
    }

    commitEditTodo(id, newValue, newDueValue) {
        if (this.editingTodoId !== id) return;
        this.editingTodoId = null;
        const trimmed = newValue.trim().slice(0, 200);
        const nextDue = this.normalizeDueAt(newDueValue);
        const todo = this.todos.find((item) => item.id === id);
        if (todo && trimmed && (trimmed !== todo.text || nextDue !== (todo.dueAt || null))) {
            todo.text = trimmed;
            todo.dueAt = nextDue;
            this.saveTodos();
            this.showNotification('任务已更新', 'success');
        }
        this.renderTodos();
    }

    cancelEditTodo() {
        if (!this.editingTodoId) return;
        this.editingTodoId = null;
        this.renderTodos();
    }

    // 删除任务并提供撤销按钮，避免误删。
    deleteTodo(id) {
        if (!this.todos.some((item) => item.id === id)) return;
        const snapshot = this.todos.map((item) => ({ ...item }));
        this.todos = this.todos.filter((item) => item.id !== id);
        if (this.editingTodoId === id) this.editingTodoId = null;
        this.saveTodos();
        this.renderTodos();
        this.showNotification('任务已删除', 'info', {
            actionLabel: '撤销',
            duration: 5000,
            onAction: () => {
                this.todos = snapshot;
                this.saveTodos();
                this.renderTodos();
                this.showNotification('已恢复删除的任务', 'success');
            }
        });
    }

    setFilter(filter) {
        this.currentFilter = filter;
        document.querySelectorAll('.filter-btn').forEach((button) => {
            button.classList.toggle('active', button.dataset.filter === filter);
        });
        this.renderTodos();
    }

    getVisibleTodos() {
        let list = this.todos;
        if (this.currentFilter === 'active') list = list.filter((todo) => !todo.completed);
        else if (this.currentFilter === 'completed') list = list.filter((todo) => todo.completed);

        if (this.sortMode === 'priority') {
            const weight = { high: 3, medium: 2, low: 1 };
            const dueTime = (todo) => {
                if (!todo.dueAt) return Number.POSITIVE_INFINITY;
                const ts = new Date(todo.dueAt).getTime();
                return Number.isNaN(ts) ? Number.POSITIVE_INFINITY : ts;
            };
            return [...list].sort((a, b) => {
                if (a.completed !== b.completed) return a.completed ? 1 : -1;
                const prioDiff = (weight[b.priority] || 2) - (weight[a.priority] || 2);
                if (prioDiff !== 0) return prioDiff;
                return dueTime(a) - dueTime(b);
            });
        }
        return list;
    }

    // 清空已完成任务改为非阻塞操作 + 5 秒撤销按钮。
    clearCompleted() {
        const completedCount = this.todos.filter((todo) => todo.completed).length;
        if (!completedCount) return;
        const snapshot = this.todos.map((item) => ({ ...item }));
        this.todos = this.todos.filter((item) => !todo.completed);
        this.saveTodos();
        this.renderTodos();
        this.showNotification(`已清空 ${completedCount} 个已完成任务`, 'info', {
            actionLabel: '撤销',
            duration: 5000,
            onAction: () => {
                this.todos = snapshot;
                this.saveTodos();
                this.renderTodos();
                this.showNotification('已恢复已完成任务', 'success');
            }
        });
    }

    getPriorityText(priority) {
        return { high: '高', medium: '中', low: '低' }[priority] || '中';
    }

    formatTime(isoString) {
        const date = new Date(isoString);
        if (Number.isNaN(date.getTime())) return '时间未知';
        const diff = Math.max(0, Date.now() - date.getTime());
        if (diff < 60000) return '刚才';
        if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
        if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
        return new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric' }).format(date);
    }

    renderTodos() {
        const visibleTodos = this.getVisibleTodos();
        this.elements.todoList.replaceChildren(...visibleTodos.map((todo) => this.createTodoElement(todo)));
        this.elements.todoList.hidden = visibleTodos.length === 0;
        this.elements.emptyState.hidden = visibleTodos.length !== 0;

        if (this.currentFilter === 'completed') {
            this.elements.emptySubtitle.textContent = '还没有已完成的任务';
        } else if (this.currentFilter === 'active') {
            this.elements.emptySubtitle.textContent = '太棒了！所有任务都已完成！';
        } else {
            this.elements.emptySubtitle.textContent = '添加第一个任务吧！';
        }
        this.updateStats();
    }

    createTodoElement(todo) {
        const item = document.createElement('li');
        item.className = `todo-item${todo.completed ? ' completed' : ''}`;

        const checkbox = document.createElement('button');
        checkbox.type = 'button';
        checkbox.className = `todo-checkbox${todo.completed ? ' checked' : ''}`;
        checkbox.dataset.action = 'toggle';
        checkbox.dataset.id = todo.id;
        checkbox.setAttribute('aria-label', todo.completed ? '标记为未完成' : '标记为完成');
        checkbox.setAttribute('aria-pressed', String(todo.completed));
        checkbox.textContent = todo.completed ? '✓' : '';

        // 优先级标签改为可点击按钮，方便快速切换优先级。
        const priority = document.createElement('button');
        priority.type = 'button';
        priority.className = `priority-badge priority-${todo.priority}`;
        priority.dataset.action = 'priority';
        priority.dataset.id = todo.id;
        priority.title = '点击切换优先级';
        priority.setAttribute('aria-label', `优先级：${this.getPriorityText(todo.priority)}，点击切换`);
        priority.textContent = this.getPriorityText(todo.priority);

        const content = document.createElement('div');
        content.className = 'todo-item-content';

        if (this.editingTodoId === todo.id) {
            const editPanel = document.createElement('div');
            editPanel.className = 'todo-edit-panel';

            const editInput = document.createElement('input');
            editInput.type = 'text';
            editInput.className = 'todo-edit-input';
            editInput.value = todo.text;
            editInput.maxLength = 200;
            editInput.setAttribute('aria-label', '编辑任务内容');

            const editMetaRow = document.createElement('div');
            editMetaRow.className = 'todo-edit-meta';

            const dueEdit = document.createElement('input');
            dueEdit.type = 'datetime-local';
            dueEdit.className = 'due-input todo-edit-due';
            dueEdit.value = todo.dueAt || '';
            dueEdit.setAttribute('aria-label', '编辑截止时间');

            const clearEditDueBtn = document.createElement('button');
            clearEditDueBtn.type = 'button';
            clearEditDueBtn.className = 'todo-edit-btn';
            clearEditDueBtn.textContent = '清除时间';
            clearEditDueBtn.hidden = !dueEdit.value;
            dueEdit.addEventListener('input', () => { clearEditDueBtn.hidden = !dueEdit.value; });
            clearEditDueBtn.addEventListener('click', () => {
                dueEdit.value = '';
                clearEditDueBtn.hidden = true;
            });

            const saveBtn = document.createElement('button');
            saveBtn.type = 'button';
            saveBtn.className = 'todo-edit-btn todo-edit-save';
            saveBtn.textContent = '保存';
            saveBtn.addEventListener('click', () => this.commitEditTodo(todo.id, editInput.value, dueEdit.value));

            const cancelBtn = document.createElement('button');
            cancelBtn.type = 'button';
            cancelBtn.className = 'todo-edit-btn';
            cancelBtn.textContent = '取消';
            cancelBtn.addEventListener('click', () => this.cancelEditTodo());

            const handleEditKey = (event) => {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    this.commitEditTodo(todo.id, editInput.value, dueEdit.value);
                } else if (event.key === 'Escape') {
                    event.preventDefault();
                    this.cancelEditTodo();
                }
            };
            editInput.addEventListener('keydown', handleEditKey);
            dueEdit.addEventListener('keydown', handleEditKey);

            editMetaRow.append(dueEdit, clearEditDueBtn, saveBtn, cancelBtn);
            editPanel.append(editInput, editMetaRow);
            content.append(editPanel);
        } else {
            const text = document.createElement('span');
            text.className = 'todo-text';
            text.dataset.id = todo.id;
            text.title = '双击编辑任务与截止时间';
            text.textContent = todo.text;
            content.append(text);

            const metaLine = document.createElement('div');
            metaLine.className = 'todo-meta-line';

            const time = document.createElement('time');
            time.className = 'todo-time';
            time.dateTime = todo.createdAt;
            time.textContent = this.formatTime(todo.createdAt);
            metaLine.append(time);

            const dueInfo = this.formatDueInfo(todo.dueAt, todo.completed);
            if (dueInfo) {
                const dueTag = document.createElement('span');
                dueTag.className = `todo-due due-${dueInfo.status}`;
                dueTag.dataset.dueAt = todo.dueAt;
                dueTag.textContent = dueInfo.label;
                metaLine.append(dueTag);
            }
            content.append(metaLine);
        }

        const actions = document.createElement('div');
        actions.className = 'todo-row-actions';

        const editButton = document.createElement('button');
        editButton.type = 'button';
        editButton.className = 'row-action-btn edit-btn';
        editButton.dataset.action = 'edit';
        editButton.dataset.id = todo.id;
        editButton.title = '编辑任务';
        editButton.setAttribute('aria-label', `编辑任务：${todo.text}`);
        editButton.textContent = '✎';

        const deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.className = 'row-action-btn delete-btn';
        deleteButton.dataset.action = 'delete';
        deleteButton.dataset.id = todo.id;
        deleteButton.title = '删除任务';
        deleteButton.setAttribute('aria-label', `删除任务：${todo.text}`);
        deleteButton.textContent = '×';

        actions.append(editButton, deleteButton);
        item.append(checkbox, priority, content, actions);
        return item;
    }

    updateStats() {
        const total = this.todos.length;
        const completed = this.todos.filter((todo) => todo.completed).length;
        const active = total - completed;
        this.elements.statsText.textContent = total
            ? `共 ${total} 个任务 · ${active} 个未完成 · ${completed} 个已完成`
            : '还没有任务';
        this.elements.clearCompletedBtn.hidden = completed === 0;

        // 同步标题旁的未完成摘要徽章，面板折叠时同样清晰可见。
        const badge = this.elements.todoSummaryBadge;
        if (total === 0) {
            badge.hidden = true;
        } else if (active > 0) {
            badge.hidden = false;
            badge.textContent = `${active} 项待办`;
            badge.classList.remove('is-done');
        } else {
            badge.hidden = false;
            badge.textContent = '全部完成';
            badge.classList.add('is-done');
        }
    }

    saveTodos() {
        this.safeSetStorage(this.keys.todos, JSON.stringify(this.todos));
    }

    loadTodos() {
        try {
            const saved = this.safeGetStorage(this.keys.todos) ?? this.safeGetStorage(this.keys.legacyTodos);
            const parsed = saved ? JSON.parse(saved) : [];
            this.todos = Array.isArray(parsed) ? parsed.map((todo) => this.normalizeTodo(todo)).filter(Boolean) : [];
        } catch (error) {
            console.warn('无法读取待办：', error);
            this.todos = [];
        }
    }

    normalizeTodo(todo) {
        if (!todo || typeof todo !== 'object' || typeof todo.text !== 'string') return null;
        const text = todo.text.trim().slice(0, 200);
        if (!text) return null;
        return {
            id: String(todo.id || this.createId()),
            text,
            completed: Boolean(todo.completed),
            priority: ['low', 'medium', 'high'].includes(todo.priority) ? todo.priority : 'medium',
            dueAt: this.normalizeDueAt(todo.dueAt),
            createdAt: typeof todo.createdAt === 'string' ? todo.createdAt : new Date().toISOString()
        };
    }

    // ==================== 轻量番茄钟 ====================

    togglePomoPanel() {
        const nextOpen = this.elements.pomoPanel.hidden;
        this.elements.pomoPanel.hidden = !nextOpen;
        this.elements.pomoToggleBtn.setAttribute('aria-expanded', String(nextOpen));
    }

    setPomoMode(mode) {
        if (!this.pomoDurations[mode]) return;
        this.stopPomoTimer();
        this.pomoMode = mode;
        this.pomoRemaining = this.pomoDurations[mode];
        document.querySelectorAll('[data-pomo-mode]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.pomoMode === mode);
        });
        this.updatePomoUI();
    }

    togglePomoRunning() {
        if (this.pomoRunning) {
            this.stopPomoTimer();
        } else {
            if (this.pomoRemaining <= 0) this.pomoRemaining = this.pomoDurations[this.pomoMode];
            this.pomoRunning = true;
            this.pomoEndTime = Date.now() + this.pomoRemaining * 1000;
            this.pomoTimerId = window.setInterval(() => this.tickPomo(), 500);
        }
        this.updatePomoUI();
    }

    stopPomoTimer() {
        if (this.pomoTimerId) {
            window.clearInterval(this.pomoTimerId);
            this.pomoTimerId = 0;
        }
        if (this.pomoRunning) {
            this.pomoRemaining = Math.max(0, Math.ceil((this.pomoEndTime - Date.now()) / 1000));
            this.pomoRunning = false;
        }
        document.title = this.baseDocumentTitle;
    }

    resetPomo() {
        this.stopPomoTimer();
        this.pomoRemaining = this.pomoDurations[this.pomoMode];
        this.updatePomoUI();
    }

    tickPomo() {
        const left = Math.max(0, Math.ceil((this.pomoEndTime - Date.now()) / 1000));
        this.pomoRemaining = left;
        if (left <= 0) {
            this.stopPomoTimer();
            this.playSoftChime();
            const isFocus = this.pomoMode === 'focus';
            this.showNotification(
                isFocus ? '本轮专注完成！休息 5 分钟吧' : '休息结束，准备开始下一轮专注',
                'success',
                { duration: 5000 }
            );
            this.setPomoMode(isFocus ? 'short' : 'focus');
            return;
        }
        this.updatePomoUI();
    }

    formatSeconds(totalSeconds) {
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }

    updatePomoUI() {
        const formatted = this.formatSeconds(this.pomoRemaining);
        this.elements.pomoChipTime.textContent = formatted;
        this.elements.pomoTimeDisplay.textContent = formatted;
        this.elements.pomoToggleBtn.classList.toggle('is-running', this.pomoRunning);
        this.elements.pomoStartBtn.textContent = this.pomoRunning
            ? '暂停'
            : (this.pomoMode === 'focus' ? '开始专注' : '开始休息');
        document.title = this.pomoRunning ? `${formatted} · ${this.baseDocumentTitle}` : this.baseDocumentTitle;
    }

    // 使用 Web Audio API 合成柔和的结束提示音，不依赖外部音频文件。
    playSoftChime() {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            const now = ctx.currentTime;
            [523.25, 659.25].forEach((freq, index) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now + index * 0.16);
                gain.gain.setValueAtTime(0.001, now + index * 0.16);
                gain.gain.exponentialRampToValueAtTime(0.12, now + index * 0.16 + 0.03);
                gain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.16 + 0.45);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + index * 0.16);
                osc.stop(now + index * 0.16 + 0.5);
            });
            window.setTimeout(() => ctx.close().catch(() => {}), 1200);
        } catch {
            // 静音或浏览器限制自动播放时静默跳过。
        }
    }

    // ==================== 常用入口可视化管理 ====================

    sanitizeShortcutUrl(raw) {
        const trimmed = String(raw || '').trim();
        if (!trimmed || /\s/.test(trimmed)) return null;
        if (/^(javascript|data|vbscript):/i.test(trimmed)) return null;
        // 支持标准 HTTP(S) 和自定义桌面协议（如 orpheus://）。
        if (/^[a-z][a-z0-9+.-]*:\/\/\S+/i.test(trimmed)) return trimmed;
        if (/^([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?(\/\S*)?$/i.test(trimmed) ||
            /^localhost(:\d+)?(\/\S*)?$/i.test(trimmed)) {
            return `https://${trimmed}`;
        }
        return null;
    }

    normalizeShortcut(item) {
        if (!item || typeof item !== 'object') return null;
        const name = typeof item.name === 'string' ? item.name.trim().slice(0, 24) : '';
        const url = this.sanitizeShortcutUrl(item.url);
        if (!name || !url) return null;
        const iconRaw = typeof item.icon === 'string' ? item.icon.trim() : '';
        // 图标留空时自动取名称首字符（使用 Array.from 兼容 Emoji 代理对）。
        const icon = Array.from(iconRaw || name).slice(0, 2).join('');
        const color = typeof item.color === 'string' && /^#[\da-f]{6}$/i.test(item.color)
            ? item.color.toLowerCase()
            : '#4f46e5';
        return {
            id: String(item.id || this.createId()),
            name,
            url,
            icon,
            color
        };
    }

    loadShortcuts() {
        try {
            const saved = this.safeGetStorage(this.keys.shortcuts);
            if (!saved) {
                this.shortcuts = this.defaultShortcuts.map((item) => ({ ...item }));
                return;
            }
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
                this.shortcuts = parsed.map((item) => this.normalizeShortcut(item)).filter(Boolean);
            } else {
                this.shortcuts = this.defaultShortcuts.map((item) => ({ ...item }));
            }
        } catch {
            this.shortcuts = this.defaultShortcuts.map((item) => ({ ...item }));
        }
    }

    saveShortcuts() {
        this.safeSetStorage(this.keys.shortcuts, JSON.stringify(this.shortcuts));
    }

    // 根据按钮底色生成略深的文字色，用于白色小圆底内的图标字。
    darkenHex(hex, factor = 0.78) {
        const parts = hex.slice(1).match(/../g).map((part) => Math.round(parseInt(part, 16) * factor));
        return '#' + parts.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
    }

    renderShortcuts() {
        const nodes = this.shortcuts.map((shortcut) => {
            const link = document.createElement('a');
            link.href = shortcut.url;
            link.className = 'footer-link';
            link.style.setProperty('--link-bg', shortcut.color);
            link.style.setProperty('--link-icon-ink', this.darkenHex(shortcut.color, 0.76));
            // 网页链接在新标签页打开，自定义协议（如 orpheus://）直接唤起客户端。
            if (/^https?:\/\//i.test(shortcut.url)) {
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
            }

            const iconSpan = document.createElement('span');
            iconSpan.className = 'footer-icon';
            iconSpan.setAttribute('aria-hidden', 'true');
            iconSpan.textContent = shortcut.icon;

            const nameSpan = document.createElement('span');
            nameSpan.textContent = shortcut.name;

            link.append(iconSpan, nameSpan);
            return link;
        });

        this.elements.shortcutList.replaceChildren(...nodes);
        if (this.elements.shortcutDialog.open) this.renderShortcutManageList();
    }

    openShortcutDialog() {
        this.resetShortcutForm();
        this.renderShortcutManageList();
        this.elements.shortcutDialog.showModal();
        this.elements.shortcutName.focus();
    }

    closeShortcutDialog() {
        this.elements.shortcutDialog.close();
        this.resetShortcutForm();
    }

    resetShortcutForm() {
        this.elements.shortcutEditId.value = '';
        this.elements.shortcutForm.reset();
        this.elements.shortcutColor.value = '#4f46e5';
        this.elements.shortcutSubmitBtn.textContent = '添加入口';
        this.elements.shortcutCancelEditBtn.hidden = true;
    }

    saveShortcutFromForm() {
        const name = this.elements.shortcutName.value.trim().slice(0, 24);
        const url = this.sanitizeShortcutUrl(this.elements.shortcutUrl.value);
        if (!name) {
            this.showNotification('请填写入口名称', 'warning');
            this.elements.shortcutName.focus();
            return;
        }
        if (!url) {
            this.showNotification('请输入有效网址（例如 github.com 或 https://...）', 'warning');
            this.elements.shortcutUrl.focus();
            return;
        }
        const iconRaw = this.elements.shortcutIcon.value.trim();
        const icon = Array.from(iconRaw || name).slice(0, 2).join('');
        const color = this.elements.shortcutColor.value || '#4f46e5';
        const editId = this.elements.shortcutEditId.value;

        if (editId) {
            const target = this.shortcuts.find((item) => item.id === editId);
            if (target) {
                target.name = name;
                target.url = url;
                target.icon = icon;
                target.color = color;
            }
            this.showNotification(`已更新「${name}」`, 'success');
        } else {
            this.shortcuts.push({ id: this.createId(), name, url, icon, color });
            this.showNotification(`已添加「${name}」`, 'success');
        }

        this.saveShortcuts();
        this.renderShortcuts();
        this.resetShortcutForm();
    }

    renderShortcutManageList() {
        if (this.shortcuts.length === 0) {
            const empty = document.createElement('li');
            empty.className = 'shortcut-manage-empty';
            empty.textContent = '暂无常用入口，可在上方表单添加。';
            this.elements.shortcutManageList.replaceChildren(empty);
            return;
        }

        const items = this.shortcuts.map((shortcut, index) => {
            const li = document.createElement('li');
            li.className = 'shortcut-manage-item';
            li.draggable = true;
            li.dataset.id = shortcut.id;

            const handle = document.createElement('span');
            handle.className = 'drag-handle';
            handle.setAttribute('aria-hidden', 'true');
            handle.title = '拖动调整顺序';
            handle.textContent = '⋮⋮';

            const badge = document.createElement('span');
            badge.className = 'shortcut-preview-dot';
            badge.style.background = shortcut.color;
            badge.textContent = shortcut.icon;

            const info = document.createElement('div');
            info.className = 'shortcut-manage-info';
            const title = document.createElement('strong');
            title.textContent = shortcut.name;
            const urlText = document.createElement('small');
            urlText.textContent = shortcut.url;
            info.append(title, urlText);

            const controls = document.createElement('div');
            controls.className = 'shortcut-manage-controls';

            const upBtn = document.createElement('button');
            upBtn.type = 'button';
            upBtn.className = 'mini-icon-btn';
            upBtn.dataset.shortcutAction = 'up';
            upBtn.dataset.id = shortcut.id;
            upBtn.disabled = index === 0;
            upBtn.setAttribute('aria-label', `上移 ${shortcut.name}`);
            upBtn.textContent = '↑';

            const downBtn = document.createElement('button');
            downBtn.type = 'button';
            downBtn.className = 'mini-icon-btn';
            downBtn.dataset.shortcutAction = 'down';
            downBtn.dataset.id = shortcut.id;
            downBtn.disabled = index === this.shortcuts.length - 1;
            downBtn.setAttribute('aria-label', `下移 ${shortcut.name}`);
            downBtn.textContent = '↓';

            const editBtn = document.createElement('button');
            editBtn.type = 'button';
            editBtn.className = 'mini-icon-btn';
            editBtn.dataset.shortcutAction = 'edit';
            editBtn.dataset.id = shortcut.id;
            editBtn.setAttribute('aria-label', `编辑 ${shortcut.name}`);
            editBtn.textContent = '✎';

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'mini-icon-btn mini-danger-btn';
            delBtn.dataset.shortcutAction = 'delete';
            delBtn.dataset.id = shortcut.id;
            delBtn.setAttribute('aria-label', `删除 ${shortcut.name}`);
            delBtn.textContent = '×';

            controls.append(upBtn, downBtn, editBtn, delBtn);
            li.append(handle, badge, info, controls);
            return li;
        });

        this.elements.shortcutManageList.replaceChildren(...items);
    }

    handleShortcutManageClick(event) {
        const btn = event.target.closest('[data-shortcut-action]');
        if (!btn) return;
        const { shortcutAction, id } = btn.dataset;
        const index = this.shortcuts.findIndex((item) => item.id === id);
        if (index === -1) return;

        if (shortcutAction === 'up' && index > 0) {
            [this.shortcuts[index - 1], this.shortcuts[index]] = [this.shortcuts[index], this.shortcuts[index - 1]];
            this.saveShortcuts();
            this.renderShortcuts();
        } else if (shortcutAction === 'down' && index < this.shortcuts.length - 1) {
            [this.shortcuts[index + 1], this.shortcuts[index]] = [this.shortcuts[index], this.shortcuts[index + 1]];
            this.saveShortcuts();
            this.renderShortcuts();
        } else if (shortcutAction === 'edit') {
            const target = this.shortcuts[index];
            this.elements.shortcutEditId.value = target.id;
            this.elements.shortcutName.value = target.name;
            this.elements.shortcutUrl.value = target.url;
            this.elements.shortcutIcon.value = target.icon;
            this.elements.shortcutColor.value = target.color;
            this.elements.shortcutSubmitBtn.textContent = '保存修改';
            this.elements.shortcutCancelEditBtn.hidden = false;
            this.elements.shortcutName.focus();
        } else if (shortcutAction === 'delete') {
            const removed = this.shortcuts[index];
            const snapshot = this.shortcuts.map((item) => ({ ...item }));
            this.shortcuts.splice(index, 1);
            if (this.elements.shortcutEditId.value === id) this.resetShortcutForm();
            this.saveShortcuts();
            this.renderShortcuts();
            this.showNotification(`已删除入口「${removed.name}」`, 'info', {
                actionLabel: '撤销',
                duration: 5000,
                onAction: () => {
                    this.shortcuts = snapshot;
                    this.saveShortcuts();
                    this.renderShortcuts();
                    this.showNotification('已恢复常用入口', 'success');
                }
            });
        }
    }

    bindShortcutDragEvents() {
        const list = this.elements.shortcutManageList;
        list.addEventListener('dragstart', (event) => {
            const item = event.target.closest('.shortcut-manage-item');
            if (!item) return;
            this.draggedShortcutId = item.dataset.id;
            item.classList.add('is-dragging');
            event.dataTransfer.effectAllowed = 'move';
        });
        list.addEventListener('dragend', () => {
            this.draggedShortcutId = null;
            list.querySelectorAll('.shortcut-manage-item').forEach((el) => {
                el.classList.remove('is-dragging', 'is-drag-over');
            });
        });
        list.addEventListener('dragover', (event) => {
            const target = event.target.closest('.shortcut-manage-item');
            if (!target || !this.draggedShortcutId || target.dataset.id === this.draggedShortcutId) return;
            event.preventDefault();
            list.querySelectorAll('.is-drag-over').forEach((el) => el.classList.remove('is-drag-over'));
            target.classList.add('is-drag-over');
        });
        list.addEventListener('drop', (event) => {
            const target = event.target.closest('.shortcut-manage-item');
            if (!target || !this.draggedShortcutId || target.dataset.id === this.draggedShortcutId) return;
            event.preventDefault();
            const fromIndex = this.shortcuts.findIndex((item) => item.id === this.draggedShortcutId);
            const toIndex = this.shortcuts.findIndex((item) => item.id === target.dataset.id);
            if (fromIndex === -1 || toIndex === -1) return;
            const [moved] = this.shortcuts.splice(fromIndex, 1);
            this.shortcuts.splice(toIndex, 0, moved);
            this.saveShortcuts();
            this.renderShortcuts();
        });
    }

    resetShortcutsToDefault() {
        const snapshot = this.shortcuts.map((item) => ({ ...item }));
        this.shortcuts = this.defaultShortcuts.map((item) => ({ ...item }));
        this.saveShortcuts();
        this.renderShortcuts();
        this.resetShortcutForm();
        this.showNotification('已恢复默认常用入口', 'info', {
            actionLabel: '撤销',
            duration: 5000,
            onAction: () => {
                this.shortcuts = snapshot;
                this.saveShortcuts();
                this.renderShortcuts();
                this.showNotification('已恢复之前的常用入口', 'success');
            }
        });
    }

    // ==================== 数据备份与恢复（导入 / 导出 JSON） ====================

    setBackupPanelOpen(open, returnFocus = false) {
        this.elements.backupPanel.hidden = !open;
        this.elements.backupToggle.setAttribute('aria-expanded', String(open));
        if (!open) this.setBackupStatus('');
        if (returnFocus) this.elements.backupToggle.focus();
    }

    setBackupStatus(message) {
        this.elements.backupStatus.hidden = !message;
        this.elements.backupStatus.textContent = message;
    }

    exportBackup() {
        let particles = null;
        try {
            const rawParticles = this.safeGetStorage(this.keys.particles);
            if (rawParticles) particles = JSON.parse(rawParticles);
        } catch {
            particles = null;
        }

        const payload = {
            app: 'Bohese-StartMenu',
            version: 1,
            exportedAt: new Date().toISOString(),
            data: {
                todos: this.todos,
                shortcuts: this.shortcuts,
                theme: this.safeGetStorage(this.keys.theme) || document.documentElement.dataset.theme || 'violet',
                monetSeed: this.safeGetStorage(this.keys.monetSeed),
                particles,
                preferences: {
                    searchEngine: this.elements.searchEngine.value,
                    searchNewTab: this.elements.searchNewTab.checked,
                    todoExpanded: !this.elements.todoContent.classList.contains('collapsed'),
                    todoSort: this.sortMode,
                    clockSeconds: this.showClockSeconds
                }
            }
        };

        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const objectUrl = URL.createObjectURL(blob);
        const dateTag = new Date().toISOString().slice(0, 10);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = `startmenu-backup-${dateTag}.json`;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

        this.setBackupStatus(`已导出备份（${this.todos.length} 条待办 · ${this.shortcuts.length} 个入口）`);
        this.showNotification('配置备份已导出', 'success');
    }

    async importBackupFromFile() {
        const file = this.elements.importBackupFile.files[0];
        this.elements.importBackupFile.value = '';
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
            this.setBackupStatus('备份文件过大（请不超过 2 MB）。');
            return;
        }

        try {
            const parsed = JSON.parse(await file.text());
            const data = parsed?.data && typeof parsed.data === 'object' ? parsed.data : parsed;
            if (!data || typeof data !== 'object') throw new Error('格式无效');

            let importedParts = 0;

            if (Array.isArray(data.todos)) {
                this.todos = data.todos.map((item) => this.normalizeTodo(item)).filter(Boolean);
                this.saveTodos();
                importedParts += 1;
            }

            if (Array.isArray(data.shortcuts)) {
                this.shortcuts = data.shortcuts.map((item) => this.normalizeShortcut(item)).filter(Boolean);
                this.saveShortcuts();
                importedParts += 1;
            }

            if (typeof data.monetSeed === 'string' && /^#[\da-f]{6}$/i.test(data.monetSeed)) {
                this.safeSetStorage(this.keys.monetSeed, data.monetSeed.toLowerCase());
                importedParts += 1;
            }

            if (typeof data.theme === 'string' && ['light', 'dark', 'blue', 'violet', 'monet'].includes(data.theme)) {
                this.safeSetStorage(this.keys.theme, data.theme);
                importedParts += 1;
            }

            if (data.particles && typeof data.particles === 'object') {
                this.safeSetStorage(this.keys.particles, JSON.stringify(data.particles));
                importedParts += 1;
            }

            if (data.preferences && typeof data.preferences === 'object') {
                const prefs = data.preferences;
                if (typeof prefs.searchEngine === 'string' && this.searchEngines[prefs.searchEngine]) {
                    this.safeSetStorage(this.keys.searchEngine, prefs.searchEngine);
                }
                if (typeof prefs.searchNewTab === 'boolean') {
                    this.safeSetStorage(this.keys.searchNewTab, String(prefs.searchNewTab));
                }
                if (typeof prefs.todoExpanded === 'boolean') {
                    this.safeSetStorage(this.keys.todoExpanded, String(prefs.todoExpanded));
                }
                if (prefs.todoSort === 'priority' || prefs.todoSort === 'default') {
                    this.safeSetStorage(this.keys.todoSort, prefs.todoSort);
                }
                if (typeof prefs.clockSeconds === 'boolean') {
                    this.safeSetStorage(this.keys.clockSeconds, String(prefs.clockSeconds));
                }
                importedParts += 1;
            }

            if (importedParts === 0) throw new Error('未包含可识别的备份字段');

            // 即刻同步页面上的待办、入口、偏好，并通知主题与粒子脚本热重载。
            this.loadPreferences();
            this.renderTodos();
            this.renderShortcuts();
            window.dispatchEvent(new Event('startmenu:settingsimported'));

            this.setBackupStatus('备份恢复成功，所有设置已生效。');
            this.showNotification('配置与待办已从备份恢复', 'success');
        } catch {
            this.setBackupStatus('无法识别该备份文件，请选择由 StartMenu 导出的 JSON。');
            this.showNotification('导入备份失败', 'warning');
        }
    }

    // ==================== 堆叠通知（支持撤销按钮） ====================

    getNotificationStack() {
        let stack = document.getElementById('notificationStack');
        if (!stack) {
            stack = document.createElement('div');
            stack.id = 'notificationStack';
            stack.className = 'notification-stack';
            document.body.append(stack);
        }
        return stack;
    }

    showNotification(message, type = 'info', options = {}) {
        const { actionLabel = '', onAction = null, duration = 2800 } = options;
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.setAttribute('role', 'status');

        const textSpan = document.createElement('span');
        textSpan.textContent = message;
        notification.append(textSpan);

        let closed = false;
        const dismiss = () => {
            if (closed) return;
            closed = true;
            notification.classList.add('is-leaving');
            window.setTimeout(() => notification.remove(), 220);
        };

        if (actionLabel && typeof onAction === 'function') {
            const actionBtn = document.createElement('button');
            actionBtn.type = 'button';
            actionBtn.className = 'notification-action';
            actionBtn.textContent = actionLabel;
            actionBtn.addEventListener('click', () => {
                dismiss();
                onAction();
            });
            notification.append(actionBtn);
        }

        this.getNotificationStack().append(notification);
        window.setTimeout(dismiss, duration);
    }
}

// 创建实例，开始读取数据、绑定事件并更新页面。
window.app = new StartMenuApp();
