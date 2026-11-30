// 在 Canvas 上绘制粒子背景，并管理粒子设置。
window.addEventListener('DOMContentLoaded', () => {
    // 找到 HTML 里的画布，再试着取得二维绘图环境。
    const canvas = document.getElementById('canvas');
    const ctx = canvas?.getContext('2d');
    // 缺少画布或浏览器无法提供绘图环境时，跳过粒子初始化。
    if (!canvas || !ctx) return;

    // 保存当前画布大小，窗口调整时会用旧尺寸重新定位粒子。
    let width = 0;
    let height = 0;
    // 记录预约的动画帧和上一帧的时间。
    let animationFrame = 0;
    let lastFrame = 0;
    // points 保存粒子的当前位置和速度，palette 保存绘图颜色。
    let points = [];
    let palette;
    // 记录鼠标坐标，null 表示当前没有用来交互的光标。
    const mouse = { x: null, y: null };
    // 读取系统是否偏好减少动态效果。
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    // 集中放置连线距离、鼠标半径、初始速度和滑块上限。
    const config = { maxDistance: 145, mouseRadius: 150, speed: 0.17, maxCount: 300, maxSpeed: 3 };
    // 给粒子设置使用独立的本地存储键。
    const storageKey = 'bohese-startmenu-particles';
    // 数量为 null 时按窗口面积估算，默认速度为一倍并关闭吸附。
    const settings = { count: null, speed: 1, attraction: false };
    // 在指定区间里生成一个随机小数。
    const random = (min, max) => Math.random() * (max - min) + min;
    // 把数值限制在最小和最大值之间。
    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

    // 读取上次的粒子数量、速度和吸附开关，并限制数值范围。
    function loadSettings() {
        try {
            // 从 localStorage 读出字符串，再还原成 JavaScript 数据。
            const saved = JSON.parse(localStorage.getItem(storageKey));
            // 接受整数粒子数，并限制粒子上限。
            settings.count = Number.isInteger(saved?.count) ? clamp(saved.count, 0, config.maxCount) : null;
            // 接受有限的速度数值，并限制速度上限。
            settings.speed = Number.isFinite(saved?.speed) ? clamp(saved.speed, 0, config.maxSpeed) : 1;
            // 只在明确保存了 true 时恢复吸附功能。
            settings.attraction = saved?.attraction === true;
        } catch {
            // The defaults also work when storage is unavailable.
        }
    }
    loadSettings();

    // 通过 id 找到粒子设置面板、滑块、读数和开关。
    const picker = document.getElementById('particlePicker');
    const toggle = document.getElementById('particleToggle');
    const panel = document.getElementById('particlePanel');
    const countInput = document.getElementById('particleCount');
    const countValue = document.getElementById('particleCountValue');
    const speedInput = document.getElementById('particleSpeed');
    const speedValue = document.getElementById('particleSpeedValue');
    const speedHint = document.getElementById('particleSpeedHint');
    const attractionInput = document.getElementById('particleAttraction');

    // 把粒子设置转换成 JSON 字符串，写回浏览器本地存储。
    function saveSettings() {
        try {
            localStorage.setItem(storageKey, JSON.stringify(settings));
        } catch {
            // Changes still apply for this visit.
        }
    }

    // 控制设置面板的开合，并让滑块读数和动画状态保持一致。
    function showPanel(open, returnFocus = false) {
        // hidden 控制面板是否显示，aria-expanded 同步按钮的展开状态。
        panel.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
        // 需要时把键盘焦点还给粒子按钮。
        if (returnFocus) toggle.focus();
    }

    // 用当前的粒子数据和设置同步滑块、读数及开关。
    function refreshControls() {
        // 粒子数量以实际已有的粒子数组长度为准。
        countInput.value = points.length;
        countValue.value = points.length;
        // 同时写入速度滑块的数值和人能读懂的倍率。
        speedInput.value = settings.speed;
        speedValue.value = settings.speed + '×';
        // 为辅助技术提供带单位的速度，并同步减少动态效果提示。
        speedInput.setAttribute('aria-valuetext', settings.speed + ' 倍');
        speedHint.hidden = !motionPreference.matches;
        attractionInput.checked = settings.attraction;
    }

    // 点击入口按钮时切换面板显示状态。
    toggle.addEventListener('click', () => showPanel(panel.hidden));
    // 识别发生在设置区外的点击或焦点变化。
    function closeOnOutside(event) {
        if (!panel.hidden && !picker.contains(event.target)) showPanel(false);
    }
    // 监听点击和焦点变化，让面板在离开时收起。
    document.addEventListener('click', closeOnOutside);
    document.addEventListener('focusin', closeOnOutside);
    // 按 Escape 收起，并把键盘焦点还给入口按钮。
    document.addEventListener('keydown', (event) => {
        if (!panel.hidden && event.key === 'Escape') showPanel(false, true);
    });
    // 拖动数量滑块时立即调整粒子数并重绘背景。
    countInput.addEventListener('input', () => {
        settings.count = countInput.valueAsNumber;
        updateCount(settings.count);
        refreshControls();
        restartDrawing();
    });
    // 拖动速度滑块时立即更新速度读数和动画。
    speedInput.addEventListener('input', () => {
        settings.speed = speedInput.valueAsNumber;
        refreshControls();
        restartDrawing();
    });
    // 滑块操作完成后才写入存储，以免每个小变化都保存一次。
    countInput.addEventListener('change', saveSettings);
    speedInput.addEventListener('change', saveSettings);
    // 吸附开关切换后更新设置，保存并重绘。
    attractionInput.addEventListener('change', () => {
        settings.attraction = attractionInput.checked;
        saveSettings();
        restartDrawing();
    });

    // 从当前主题的 CSS 变量读取粒子、连线和鼠标附近的颜色。
    function readPalette() {
        // 读取浏览器已经应用到 html 元素上的计算样式。
        const style = getComputedStyle(document.documentElement);
        // 分别读取三种 RGB 配色，每一项都有备用色。
        palette = {
            dot: style.getPropertyValue('--star-dot').trim() || '255, 255, 255',
            line: style.getPropertyValue('--star-line').trim() || '205, 220, 255',
            mouse: style.getPropertyValue('--star-mouse').trim() || '255, 190, 205'
        };
    }

    // 调整粒子数量，新增粒子时为它们随机分配初始位置和速度。
    function updateCount(count) {
        // 如果粒子过多，就截短数组。
        if (points.length > count) points.length = count;
        // 粒子不足时循环补足目标数量。
        while (points.length < count) {
            // 生成随机方向和速度，让新粒子运动更自然。
            const angle = random(0, Math.PI * 2);
            const speed = config.speed * random(0.55, 1.45);
            points.push({
                // 在画布范围内随机放置粒子，并分解成横向和纵向速度。
                x: random(0, width), y: random(0, height),
                vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed
            });
        }
    }

    // 窗口尺寸变化时调整画布和粒子位置，按设置决定粒子数量。
    function resize() {
        // 记下旧画布大小，然后用窗口尺寸与设备像素比设置高分屏画布。
        const oldWidth = width;
        const oldHeight = height;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        // 按设备像素比缩放坐标系，后续绘制继续使用逻辑像素。
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        // 画布大小变化后，按比例保持粒子在窗口中的相对位置。
        if (oldWidth && oldHeight) {
            points.forEach((point) => {
                point.x *= width / oldWidth;
                point.y *= height / oldHeight;
            });
        }
        // 用窗口面积估算默认粒子数，并将数量限制在合理范围。
        const autoCount = clamp(Math.floor((width * height) / 17000), 55, 115);
        // 有用户设置时优先使用它，否则采用窗口估算的数量。
        updateCount(settings.count ?? autoCount);
        // 更新控件上的读数，然后申请重绘。
        refreshControls();
        restartDrawing();
    }

    // 计算下一帧的粒子位置，并按设置处理鼠标吸附。
    function update(step) {
        points.forEach((point) => {
            // 把粒子速度乘上用户选择的倍速和帧时间比例。
            point.x += point.vx * settings.speed * step;
            point.y += point.vy * settings.speed * step;
            // 吸附已开启且光标有效时，计算粒子到光标的方向和距离。
            if (settings.attraction && mouse.x !== null) {
                const dx = mouse.x - point.x;
                const dy = mouse.y - point.y;
                const distance = Math.hypot(dx, dy);
                // 只在有效半径内吸附，距离过近时不施加吸附。
                if (distance > 10 && distance < config.mouseRadius) {
                    // 用距离和时间步长限制每次拖动距离。
                    const pull = Math.min(1.8 * step, (distance - 10) * 0.14 * step);
                    // 把吸附距离换成比例，分别应用到横向和纵向。
                    const ratio = pull * (1 - distance / config.mouseRadius) / distance;
                    point.x += dx * ratio;
                    point.y += dy * ratio;
                }
            }
            // 碰到横向边界时把位置夹回画布，并反转横向速度。
            if (point.x < 0 || point.x > width) {
                point.x = clamp(point.x, 0, width);
                point.vx *= -1;
            }
            // 碰到纵向边界时把位置夹回画布，并反转纵向速度。
            if (point.y < 0 || point.y > height) {
                point.y = clamp(point.y, 0, height);
                point.vy *= -1;
            }
        });
    }

    // 把粒子、相邻粒子的连线以及鼠标效果画到画布上。
    function draw() {
        // 清掉上一帧的图像，避免移动的粒子留下残影。
        ctx.clearRect(0, 0, width, height);
        // 给粒子圆点使用主题指定的颜色和 72% 不透明度。
        ctx.fillStyle = `rgba(${palette.dot}, 0.72)`;
        // 逐个绘制粒子圆点，arc() 的完整一圈形成圆形。
        points.forEach((point) => {
            ctx.beginPath();
            ctx.arc(point.x, point.y, 1.25, 0, Math.PI * 2);
            ctx.fill();
        });

        // 用最大连线距离作为网格边长，让查找只需要检查附近格子。
        const gridSize = config.maxDistance;
        const grid = new Map();
        // 按粒子的坐标计算它所在的网格编号。
        points.forEach((point, index) => {
            const key = `${Math.floor(point.x / gridSize)},${Math.floor(point.y / gridSize)}`;
            // 首次遇到一个格子时创建数组，然后记录粒子的索引。
            if (!grid.has(key)) grid.set(key, []);
            grid.get(key).push(index);
        });

        // 为每个粒子查找所在格和相邻格，计算需要绘制的连线。
        points.forEach((point, index) => {
            const cellX = Math.floor(point.x / gridSize);
            const cellY = Math.floor(point.y / gridSize);
            // 两层循环遍历周围最多九个网格。
            for (let x = cellX - 1; x <= cellX + 1; x += 1) {
                for (let y = cellY - 1; y <= cellY + 1; y += 1) {
                    // 空网格使用空数组，后续遍历会自然跳过。
                    const nearby = grid.get(`${x},${y}`) || [];
                    nearby.forEach((otherIndex) => {
                        // 只画索引更大的粒子，避免同一对粒子画两次线。
                        if (otherIndex <= index) return;
                        // 计算两个粒子的距离，超过连线范围就跳过。
                        const other = points[otherIndex];
                        const distance = Math.hypot(point.x - other.x, point.y - other.y);
                        if (distance >= config.maxDistance) return;
                        // 粒子越近，Alpha 越大，线条也越明显。
                        const alpha = 1 - distance / config.maxDistance;
                        ctx.strokeStyle = `rgba(${palette.line}, ${alpha * 0.34})`;
                        // 线宽随距离变化，并保留最小可见宽度。
                        ctx.lineWidth = Math.max(0.35, alpha * 0.7);
                        // 从当前粒子画一条线到相邻粒子。
                        ctx.beginPath();
                        ctx.moveTo(point.x, point.y);
                        ctx.lineTo(other.x, other.y);
                        ctx.stroke();
                    });
                }
            }

            // 光标有效且在半径内时，额外绘制粒子到光标的连线。
            if (mouse.x === null) return;
            const distanceToMouse = Math.hypot(point.x - mouse.x, point.y - mouse.y);
            if (distanceToMouse >= config.mouseRadius) return;
            // 根据到光标的距离计算连线的不透明度和粗细。
            const alpha = 1 - distanceToMouse / config.mouseRadius;
            ctx.strokeStyle = `rgba(${palette.mouse}, ${alpha * 0.55})`;
            ctx.lineWidth = Math.max(0.45, alpha);
            // 从粒子坐标画到鼠标坐标。
            ctx.beginPath();
            ctx.moveTo(point.x, point.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.stroke();
        });
    }

    // 用 requestAnimationFrame 逐帧更新，后台页面和减少动态效果时停止循环。
    function loop(timestamp) {
        // 进入这一帧后清掉预约编号，便于跟踪下一帧。
        animationFrame = 0;
        // 标签页隐藏、系统要求减少动态效果或没有粒子时暂停连续绘制。
        if (document.hidden || motionPreference.matches || points.length === 0) return;
        // 以约 60 帧每秒为基准调整移动步长，并限制偶发掉帧时的位移。
        const step = lastFrame ? Math.min(2, (timestamp - lastFrame) / (1000 / 60)) : 1;
        // 记下当前帧时间，再更新位置并绘制这一帧。
        lastFrame = timestamp;
        update(step);
        draw();
        // 请浏览器在下一次适合重绘时调用 loop()。
        animationFrame = window.requestAnimationFrame(loop);
    }

    // 取消排队的动画帧，并重置时间记录。
    function stopDrawing() {
        if (animationFrame) window.cancelAnimationFrame(animationFrame);
        animationFrame = 0;
        lastFrame = 0;
    }

    // 根据页面可见性和动态偏好，决定绘制静态一帧还是继续动画。
    function restartDrawing() {
        // 标签页隐藏时停止绘制。
        if (document.hidden) {
            stopDrawing();
            return;
        }
        // 面板操作后先重绘一帧，让静态模式也能更新画面。
        draw();
        // 减少动态效果开启或粒子数为零时停止动画循环。
        if (motionPreference.matches || points.length === 0) {
            stopDrawing();
        // 没有排队的动画帧时，才预约一帧，避免循环重复启动。
        } else if (!animationFrame) {
            animationFrame = window.requestAnimationFrame(loop);
        }
    }

    // 清除鼠标坐标，避免切回页面时继续追逐旧光标。
    function clearPointer() {
        mouse.x = null;
        mouse.y = null;
    }

    // 初始化背景，随后监听主题、窗口、鼠标和页面可见状态的变化。
    readPalette();
    resize();
    // 画布就绪后显示粒子设置入口。
    picker.hidden = false;
    // 收到 theme.js 发来的主题变化事件，就更新粒子配色。
    window.addEventListener('startmenu:themechange', () => {
        readPalette();
        restartDrawing();
    });
    // 收到备份恢复事件时，重新读取粒子参数并刷新画布与滑块。
    window.addEventListener('startmenu:settingsimported', () => {
        loadSettings();
        const autoCount = clamp(Math.floor((width * height) / 17000), 55, 115);
        updateCount(settings.count ?? autoCount);
        readPalette();
        refreshControls();
        restartDrawing();
    });
    // 系统动态效果偏好改变时，更新提示和动画状态。
    motionPreference.addEventListener('change', () => {
        refreshControls();
        restartDrawing();
    });
    // 窗口大小改变时重新计算画布。
    window.addEventListener('resize', resize, { passive: true });
    // 鼠标移动时记录坐标，隐藏状态、触摸或设置区内的移动会清空光标。
    window.addEventListener('pointermove', (event) => {
        if (document.hidden || !document.hasFocus() || event.pointerType === 'touch' ||
            (event.target instanceof Element && event.target.closest('.settings-dock'))) {
            clearPointer();
        } else {
            mouse.x = event.clientX;
            mouse.y = event.clientY;
        }
    }, { passive: true });
    // 鼠标离开窗口或窗口失焦时清空旧光标。
    window.addEventListener('mouseleave', clearPointer, { passive: true });
    window.addEventListener('blur', clearPointer);
    // 标签页显示状态变化时清空光标，再决定是否继续绘制。
    document.addEventListener('visibilitychange', () => {
        clearPointer();
        restartDrawing();
    });
    // 页面离开时清空旧光标并停止请求动画帧。
    window.addEventListener('pagehide', () => {
        clearPointer();
        stopDrawing();
    });
    // 从浏览器的往返缓存恢复页面时重新启动绘制。
    window.addEventListener('pageshow', (event) => {
        if (event.persisted) restartDrawing();
    });
});
