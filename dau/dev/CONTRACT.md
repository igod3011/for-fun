# Để đâu rồi? – module contract

Product: a private web app (claude.ai artifact; mostly an iPhone in the Claude app, portrait ~390x844; also laptop). A hundred-drawer cabinet remembers where things are at home. Type "hộ chiếu ở ngăn kéo tủ giày" or photograph a drawer; later type "hộ chiếu" and the right drawer slides out with the thing in it. Also remembers who borrowed what.
js/kho.js owns the data: cho = places (each place is ONE drawer), do = things, each in one place.
LOOK (must differ from our other worlds: plain-wood house, clay, ink comic, felt, black-and-white cartoon, photoreal studio, pool, paper model set): an old Vietnamese APOTHECARY CABINET in SƠN MÀI lacquer: deep cinnabar red and glossy black lacquer with real depth (clear coat, soft reflections of a window), gold-leaf lines, eggshell inlay (vỏ trứng) crackle panels and mother-of-pearl (khảm xà cừ) glints with herbs and birds; round brass ring pulls; each drawer front carries a paper label in neat handwriting. Dim quiet shop, one warm lamp, dust in the light, a small brass scale and mortar on the counter. Jewel-like, intimate, premium. Things in drawers are small charming painted-lacquer/wood miniatures.
Plain classic scripts on `window.Dau`, global THREE (r160 UMD). No modules, network, eval, remote assets. Visible text Vietnamese with full diacritics.
Load order: vendor/three.min.js, js/kho.js, js/tu.js, js/sound.js, js/store.js, js/app.js. Fonts via fonts/fonts.css: "Patrick Hand" (labels), "Be Vietnam Pro" (the lead adds the files; repaint labels when document.fonts is ready).

## js/tu.js (Dau.Tu)
Dau.Tu.create(canvas,{quality:'auto'}) -> tu { THREE, scene, camera,
 build([{id, ten, n (number of things), muon (borrowed count)}]) one drawer per place, 0 to 120 places; always a full handsome cabinet: blank drawers fill the rest (at least 5 columns x 8 rows on a phone, more when needed; scroll/pan when it is taller than the view). Called again when places change; existing drawers keep their position, a new label is pasted on a blank drawer (animated),
 open(id,{things:[{id,ten,hinh,muon?:bool,sang?:bool}] up to 24, ms}) the camera leans in, the drawer slides out heavily and tilts a little towards us, its things stand or lie neatly inside, readable small name tags for up to 12 (then only the highlighted one); sang = the searched thing, lifted and glowing softly; borrowed things leave a paper slip in an empty dent,
 close({ms}), hint([ids]) several drawers stand out 3 cm with a lit ring (search results while typing), clear(),
 drop(id, {ten,hinh}) a new thing flies into that drawer, which opens a hand's breadth and shuts,
 fly(from,to,{hinh}) a thing moves from one drawer to another, shake() nothing found: the cabinet rattles softly, all rings swing,
 scan(on) while a photo is read: a lens of light wanders over the drawers,
 rect(id) -> screen rect of a drawer, scrollTo(id), on('tap',{loai:'ngan'|'do'|'trong'|'nen', id}) ('trong' = blank drawer), on('tick',(dt,t)),
 setInsets({top,right,bottom,left}), setHour(0..24) light outside, start, pause, resize, stats, setQuality, dispose }
hinh is one of: 'giayto','ho','khoa','thuoc','sac','tainghe','dienthoai','laptop','pin','denpin','tuavit','bua','keo','bangdinh','kim','sach','but','anh','tien','nhan','dongho','kinh','ao','giay','mu','tui','o','vali','bat','dao','ly','chai','hop','do choi'→'dochoi','bong','cay','may','day','binh','qua','meo','khac' (a wrapped parcel). Provide Dau.Tu.HINH with Vietnamese captions and Dau.Tu.doan(ten) -> hinh guessed from the Vietnamese name (accent-insensitive keywords; whole words; test it with 80 household names).
## js/sound.js (Dau.Sound) unlock(), setMuted(b), play(name) for: keo (drawer slides out), dong (shuts), khoen (ring tinkles), tha (thing laid in), giay (label), thay (found: a soft bronze-and-wood phrase), khong (nothing: dull rattle), xep (several rings), tick, pop; room(bool): a very quiet shop: clock, a caged bird now and then, distant street; duck(ms)
IMPORTANT: every spring stays stable with dt up to 0.1 s and after a 5 s pause (substeps or implicit); test with slow frames and deviceScaleFactor 3.
Rules: only touch your own files (your module + dev/<module>* + test/<module>*). Never commit, push, publish. No personal data, brands (public repository).
Test through Playwright (require('playwright') works anywhere; args ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); every command < 60 s; own subfolder in the scratchpad, quote every path variable, never use rm with a variable.
LOOK at your screenshots with Read, critique harshly, iterate. iPhone WKWebView: WebGL2, 60 fps, ≤ 90 draw calls, ≤ 180k triangles on high, half on low (instance the drawers, atlas the labels). Save only working states; the page reads files live.
Sister projects (../quay, ../nuoc, ../bia, ../com) may be read and borrowed from, never edited.
