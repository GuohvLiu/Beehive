// 首帧前定主题，避免暗色用户看到白屏闪烁。放在 head 里同步加载，不能改成 defer
;(function () {
  try {
    var stored = localStorage.getItem('beehive:theme')
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    var theme = stored === 'dark' || stored === 'light' ? stored : prefersDark ? 'dark' : 'light'
    document.documentElement.dataset.theme = theme
    document.documentElement.classList.toggle('dark', theme === 'dark')
  } catch {
    document.documentElement.dataset.theme = 'light'
  }
})()
