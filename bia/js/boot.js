/* Loads the scripts in order and shows how much has arrived. */
{
  const files = ['vendor/three.min.js', 'js/base.js', 'js/mat.js', 'js/do-a.js', 'js/do-b.js', 'js/studio.js', 'js/words.js', 'js/brain.js', 'js/store.js', 'js/app.js'], bar = document.getElementById('bar'); let n = 0;
  for (const f of files) { const s = document.createElement('script'); s.src = f; s.async = false; s.onload = s.onerror = e => { bar.style.width = 100 * ++n / files.length + '%'; if (e.type === 'error') console.error('missing', f); }; document.body.append(s); }
}
