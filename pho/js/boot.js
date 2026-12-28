/* Loads the page's scripts one after another and shows how much has arrived. */
{
  const files = ['vendor/three.min.js', 'js/types.js', 'js/house.js', 'js/life.js', 'js/street.js', 'js/brain.js', 'js/store.js', 'js/sound.js', 'js/demo.js', 'js/app.js'];
  const bar = document.getElementById('bar');
  let n = 0;
  const step = () => { n++; if (bar) bar.style.width = (100 * n / files.length) + '%'; };
  for (const f of files) {
    const s = document.createElement('script');
    s.src = f; s.async = false;
    s.onload = step;
    s.onerror = () => { step(); console.error('missing', f); };
    document.body.append(s);
  }
}
