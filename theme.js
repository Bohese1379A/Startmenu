// 管理主题切换、壁纸取色和配色记忆。
// 把主题逻辑包进一个立即执行的函数，避免变量泄露到全局作用域。
(() => {
    // documentElement 是页面最外层的 html 元素。
    const root = document.documentElement;
    // 主题名称和取色结果分别使用自己的本地存储键。
    const storageKey = 'bohese-startmenu-theme';
    const seedKey = 'bohese-startmenu-monet-seed';
    // 在没有有效保存值时使用柔和紫主题。
    const defaultTheme = 'violet';
    // 列出页面支持的主题名称，载入时用来校验。
    const themes = ['light', 'dark', 'blue', 'violet', 'monet'];
    // 只接受带井号的六位十六进制颜色，忽略字母大小写。
    const validSeed = (value) => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);
    // 去掉井号，把两个字符一组的颜色拆成十进制 R、G、B。
    const rgbOf = (hex) => hex.slice(1).match(/../g).map((part) => parseInt(part, 16));
    // 把三个数字颜色分量转回六位十六进制颜色。
    const toHex = (channels) => '#' + channels.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('');
    // 在两个颜色之间按比例混合，各自权重合计为 1。
    const mix = (color, base, weight) => color.map((channel, index) => Math.round(channel * weight + base[index] * (1 - weight)));
    // seed 保存当前用于生成莫奈主题的基础色。
    let seed = null;

    // 把取到的颜色写入 CSS 变量，作为莫奈主题的配色基础。
    function setSeed(color) {
        // 统一用小写保存十六进制颜色。
        seed = color.toLowerCase();
        // 把基础色写到 html 上，样式表可以通过 var() 读取。
        root.style.setProperty('--monet-seed', seed);
        // 把基础色和蓝灰色混合，得到供画布使用的粒子 RGB 分量。
        root.style.setProperty('--monet-star', mix(rgbOf(seed), [68, 84, 107], 0.48).join(', '));
    }

    // 脚本放在页面头部，在渲染主体之前恢复上次使用的配色。
    try {
        // 先恢复上次保存的基础色，再恢复使用的主题。
        const savedSeed = localStorage.getItem(seedKey);
        if (validSeed(savedSeed)) setSeed(savedSeed);
        const saved = localStorage.getItem(storageKey);
        // 主题名必须存在，恢复莫奈主题还需要已经取到的颜色。
        root.dataset.theme = themes.includes(saved) && (saved !== 'monet' || seed) ? saved : defaultTheme;
    // 浏览器存储读不了时继续用默认配色。
    } catch {
        root.dataset.theme = defaultTheme;
    }

    // 缩小壁纸并读取像素，从经常出现的颜色里挑选一个代表色。
    async function extractWallpaperColor(file) {
        // 检查文件大小，超过上限就交给调用方处理错误。
        if (file.size > 25 * 1024 * 1024) throw new Error('图片不能超过 25 MB');
        // 解码缩小后的图片，用较少的像素完成取色。
        const image = await createImageBitmap(file, { resizeWidth: 72, resizeHeight: 72 });
        try {
            // 创建用于读取像素的临时画布。
            const canvas = document.createElement('canvas');
            // 让画布尺寸与缩小后的图片一致。
            canvas.width = image.width;
            canvas.height = image.height;
            // 获取画布的二维绘图环境，然后把图像画上去。
            const context = canvas.getContext('2d');
            context.drawImage(image, 0, 0);
            // getImageData() 返回逐像素排列的 RGBA 数据。
            const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
            // 用 Map 统计和累加相近的颜色。
            const bins = new Map();
            // 每个像素有四个分量，所以循环每次前进四个位置。
            for (let i = 0; i < data.length; i += 4) {
                // 第四个分量是 Alpha，跳过不透明度太低的像素。
                if (data[i + 3] < 160) continue;
                // 取出这一像素的红、绿、蓝。
                const [r, g, b] = data.subarray(i, i + 3);
                // 最大和最小分量的差可以用来衡量这块颜色的鲜明程度。
                const max = Math.max(r, g, b);
                const min = Math.min(r, g, b);
                // Frequent colors win, with a modest boost for colors that visibly tint the theme.
                const weight = 0.45 + (max - min) / 255 * 1.3 + (1 - Math.abs((max + min) / 255 - 1)) * 0.3;
                // 取每个通道的高位，把相近颜色放入同一组。
                const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
                // 首次遇到这一组颜色时，准备计数和 RGB 累计值。
                const bin = bins.get(key) || { weight: 0, count: 0, sum: [0, 0, 0] };
                // 累计色组的评分和像素数量，并记录各通道之和。
                bin.weight += weight;
                bin.count += 1;
                bin.sum[0] += r;
                bin.sum[1] += g;
                bin.sum[2] += b;
                // 把更新后的统计写回这组颜色。
                bins.set(key, bin);
            }
            // 遍历所有分组，挑出累计分数最高的一组。
            const dominant = [...bins.values()].reduce((best, bin) => !best || bin.weight > best.weight ? bin : best, null);
            // 所有像素都被跳过时，给出取色失败的原因。
            if (!dominant) throw new Error('没有找到可用的颜色');
            // 取胜出色组的平均 RGB，并转成十六进制颜色字符串。
            return toHex(dominant.sum.map((total) => total / dominant.count));
        // 无论成功还是出错，都释放解码后的图片资源。
        } finally {
            image.close();
        }
    }

    // 等 HTML 解析完成后，再绑定主题面板里的控件。
    document.addEventListener('DOMContentLoaded', () => {
        // 找到设置区的入口按钮和对应面板。
        const picker = document.getElementById('themePicker');
        const toggle = document.getElementById('themeToggle');
        const panel = document.getElementById('themePanel');
        // 把可切换的预设主题收集成数组。
        const options = Array.from(panel.querySelectorAll('[data-theme-choice]'));
        // 找到可以更新的浏览器界面主题色。
        const themeColor = document.querySelector('meta[name="theme-color"]');
        // 定位莫奈面板及手选颜色、屏幕吸色和壁纸上传控件。
        const monetToggle = document.getElementById('monetToggle');
        const monetControls = document.getElementById('monetControls');
        const sampleDesktop = document.getElementById('sampleDesktop');
        const selectWallpaper = document.getElementById('selectWallpaper');
        const wallpaperFile = document.getElementById('wallpaperFile');
        const monetColor = document.getElementById('monetColor');
        // 定位显示取色结果和重新应用上次取色的控件。
        const monetStatus = document.getElementById('monetStatus');
        const useMonet = document.getElementById('useMonet');
        // 标记壁纸取色是否正在进行，防止重复处理。
        let extracting = false;

        // 改变 html 上的 data-theme，让 CSS 和粒子背景跟着更新。
        function applyTheme(theme, save = false) {
            // dataset.theme 对应 html 上的 data-theme 属性。
            root.dataset.theme = theme;
            // 逐个更新按钮的选中状态，让辅助技术也能读到。
            options.forEach((option) => {
                option.setAttribute('aria-pressed', String(option.dataset.themeChoice === theme));
            });
            // 为浏览器界面写入新主题色，莫奈主题按基础色计算。
            if (themeColor) {
                themeColor.content = theme === 'monet' && seed
                    ? toHex(mix(rgbOf(seed), [243, 246, 251], 0.21))
                    : getComputedStyle(root).getPropertyValue('--bg-deep').trim();
            }
            // 发送自定义主题变化事件，让粒子脚本重新读取颜色。
            window.dispatchEvent(new Event('startmenu:themechange'));
            // 当前主题使用其他配色且已经取过色时，显示重新应用按钮。
            useMonet.hidden = !seed || theme === 'monet';
            // 只有需要记住这次选择时才写入存储。
            if (!save) return;
            try {
                // 莫奈模式保存基础色，所有主题都会保存主题名。
                if (theme === 'monet') localStorage.setItem(seedKey, seed);
                localStorage.setItem(storageKey, theme);
            } catch {
                // The chosen theme still applies if storage is unavailable.
            }
        }

        // 根据消息是否为空决定取色提示的内容和可见状态。
        function setStatus(message) {
            monetStatus.hidden = !message;
            monetStatus.textContent = message;
        }

        // 应用手选或采集得到的配色。
        function useSeed(color) {
            // 校验颜色格式，成功后再同步色块、主题和提示。
            if (!validSeed(color)) return;
            setSeed(color);
            monetColor.value = seed;
            applyTheme('monet', true);
            setStatus(`已应用配色 · ${seed.toUpperCase()}`);
        }

        // 设置莫奈内部面板的开合与辅助技术状态。
        function setMonetOpen(open) {
            monetControls.hidden = !open;
            monetToggle.setAttribute('aria-expanded', String(open));
            // 展开时将控件滚动到就近可见的位置。
            if (open) monetControls.scrollIntoView({ block: 'nearest' });
        }

        // 控制整个主题面板的显隐，关闭后允许把焦点还给按钮。
        function setOpen(open, returnFocus = false) {
            panel.hidden = !open;
            toggle.setAttribute('aria-expanded', String(open));
            // 关闭主面板时也一并关闭莫奈区域和清除提示。
            if (!open) {
                setMonetOpen(false);
                setStatus('');
            }
            if (returnFocus) toggle.focus();
        }

        // 点击按钮可切换主题，也可用手选、屏幕吸色或壁纸生成配色。
        toggle.addEventListener('click', () => setOpen(panel.hidden));
        // 点击预设主题就应用选项，并把焦点还给入口按钮。
        options.forEach((option) => option.addEventListener('click', () => {
            applyTheme(option.dataset.themeChoice, true);
            setOpen(false, true);
        }));
        // 绑定莫奈子面板的展开按钮，再用已有的基础色初始化输入框。
        monetToggle.addEventListener('click', () => setMonetOpen(monetControls.hidden));
        if (seed) monetColor.value = seed;
        // 用户完成手动选色时应用新颜色。
        monetColor.addEventListener('change', () => useSeed(monetColor.value));
        // 重新使用保存的基础色，再把焦点放回莫奈入口。
        useMonet.addEventListener('click', () => {
            if (seed) useSeed(seed);
            monetToggle.focus();
        });
        // 只有浏览器提供 EyeDropper API 时才显示屏幕吸色。
        sampleDesktop.hidden = typeof window.EyeDropper !== 'function';
        sampleDesktop.addEventListener('click', async () => {
            // 等待用户在屏幕上选择一个颜色，然后应用它。
            try {
                const { sRGBHex } = await new window.EyeDropper().open();
                useSeed(sRGBHex);
            } catch (error) {
                // 用户主动取消时不显示失败提示。
                if (error.name !== 'AbortError') setStatus('无法使用屏幕吸色，请选择壁纸或手选颜色。');
            }
        });
        // 用可见按钮打开隐藏的图片选择框。
        selectWallpaper.addEventListener('click', () => wallpaperFile.click());
        wallpaperFile.addEventListener('change', async () => {
            // 读取选中的第一张图片，清空输入框以便再次选同一张。
            const file = wallpaperFile.files[0];
            wallpaperFile.value = '';
            // 没有选图或正在取色时跳过这次处理。
            if (!file || extracting) return;
            // 开始取色时暂时禁用选择按钮，避免并发读图。
            extracting = true;
            selectWallpaper.disabled = true;
            try {
                // 在解码前检查文件大小，超限时在面板里提示。
                if (file.size > 25 * 1024 * 1024) {
                    setStatus('请选择 25 MB 以内的壁纸。');
                    return;
                }
                // 等取色完成后应用代表色。
                useSeed(await extractWallpaperColor(file));
            // 无法解码或取色时给出可读的错误提示。
            } catch {
                setStatus('无法读取这张图片，请换一张 JPG、PNG 或 WebP 壁纸。');
            // 结束后解除取色标记，并恢复按钮可用状态。
            } finally {
                extracting = false;
                selectWallpaper.disabled = false;
            }
        });
        // 点击或聚焦到面板外部时关闭设置。
        document.addEventListener('click', (event) => {
            if (!panel.hidden && !picker.contains(event.target)) setOpen(false);
        });
        document.addEventListener('focusin', (event) => {
            if (!panel.hidden && !picker.contains(event.target)) setOpen(false);
        });
        // 按 Escape 关闭面板，并把焦点还给入口按钮。
        document.addEventListener('keydown', (event) => {
            if (!panel.hidden && event.key === 'Escape') setOpen(false, true);
        });

        // 收到配置备份恢复事件时，重新读取本地保存的莫奈颜色与主题并实时生效。
        window.addEventListener('startmenu:settingsimported', () => {
            try {
                const savedSeed = localStorage.getItem(seedKey);
                if (validSeed(savedSeed)) {
                    setSeed(savedSeed);
                    monetColor.value = seed;
                }
                const savedTheme = localStorage.getItem(storageKey);
                const nextTheme = themes.includes(savedTheme) && (savedTheme !== 'monet' || seed)
                    ? savedTheme
                    : defaultTheme;
                applyTheme(nextTheme);
            } catch {
                // 存储不可用时保持现状。
            }
        });

        // 用先前恢复的主题同步控件，完成后显示设置入口。
        applyTheme(root.dataset.theme);
        picker.hidden = false;
    }, { once: true });
})();
