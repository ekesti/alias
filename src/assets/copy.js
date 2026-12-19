document.addEventListener('click', (event) => {
  const btn =
    event.target instanceof Element
      ? event.target.closest('[data-copy]')
      : null
  if (!btn) return
  const text = btn.getAttribute('data-copy')
  if (!text || !navigator.clipboard) return
  void navigator.clipboard.writeText(text).then(() => {
    const prev = btn.textContent
    btn.textContent = 'Copied'
    btn.setAttribute('data-copied', 'true')
    setTimeout(() => {
      btn.textContent = prev
      btn.removeAttribute('data-copied')
    }, 1200)
  })
})
