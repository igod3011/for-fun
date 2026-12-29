/* Loads the page's scripts one after another and shows how much has arrived. */
{
  const files = ['vendor/three.min.js', 'js/route.js', 'js/world.js', 'js/biomes-north.js', 'js/biomes-south.js', 'js/cabin.js', 'js/station.js', 'js/sound.js', 'js/store.js', 'js/app.js'];
  const bar = document.getElementById('bar'); let n = 0;
  for (const f of files) { const s = document.createElement('script'); s.src = f; s.async = false; s.onload = s.onerror = e => { bar.style.width = 100 * ++n / files.length + '%'; if (e.type === 'error') console.error('missing', f); }; document.body.append(s); }
}
