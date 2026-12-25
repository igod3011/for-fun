# Case 3, logic criticism (SPOILERS). Most serious first. The designer decides.
Read so far: model.js (17:26), cards.js (17:32), g3_loikhai_nhap.js (17:32). The handover, world.js, solver and showdown did not exist yet.
Scripts: S/g3_logic_copy/hydro.py (floating), splits.js (gaps between photos, drift).
Verdict on the trick: IT WORKS and is fair. The time of death is independent of the culprit (bell heard by all six + silence at 23:00). Keep the plot. The points below are repairs in numbers or one sentence, none moves the timeline.

## STATUS (checked against cards.js, model.js, draft statements, handover of 17:39)
Resolved and rechecked: 1 (hydro.py with the new numbers: 2,1 cm dry at her end, still 1,2 cm at the worst corner with 10 % rain), 2 (ngan6 closes it; anhkeodo alone does not, so ngan6 must stay a key card), 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13.
Pictures: see S/g3_tranh_loi.md.
Open: 15 to 28 (batch 2, written after the designer's change round), 29 to 35 (batch 3), 36 to 40 (batch 4), 41 (batch 5), 43 (batch 6), 44 to 48 (batch 7). Done: 41, 42. 15 to 35 have been accepted by the designer.
The showdown writer's points D1 to D6 in S/g3_doichat_hoi.md are right; D1 and D3 are HIGH, please take them.

## BATCH 1

**1. FATAL, cheap. The stage goes under at the end where she steps on it.** (model.js size, card khucgo, card hoagiam, card sankho)
The model lets the load sink the stage evenly (0,6 cm). But she steps down at one END. A 4 m raft tilts: 50 kg at 1,8 m from the middle leaves 0,4 cm of dry deck under her foot, and the corner is 0,1 cm UNDER water if she stands 30 cm off the centre line. A step down of half a metre is not gentle, so muddy water runs over the end of the deck. If the rain adds 8 % to the weight of the wood it is under anyway. Then the two ends of the path are muddy and her soles leave red spots, and the case rests on exactly these two being clean.
Fix (keeps 4,00 x 2,00 x 0,22 and 330 kg, so almost no text changes): deck 0.06, beamH 0.16, density 480. Gives 685 litres, 329 kg, 356 kg spare, 4,5 cm of dry deck when empty, 2,1 cm at her end, 1,6 cm at the worst corner, still 1,2 cm there with 10 % rain in the wood. It lifts off at 0,176 m = about 17:56, so 18:00 stays true and the swap (done 17:50, depth 0,13) stays possible.
Texts to change: khucgo: "Khúc gỗ nặng 1,9 kg", "685 lít gỗ, nặng 330 kg", "đè thêm 355 kg nữa", "mỗi sợi dây bị kéo căng gần 90 kg", and instead of "Một người đứng lên thì bục lún chưa tới 1 cm" (false at the end of the deck) "Một người đứng ở mép thì bục chúi xuống chừng 2,5 cm. Mặt bục vẫn khô." The solver should test the END, not the middle.

**2. FATAL, one sentence. The photos do not exclude anybody: the job can be cut into pieces.** (cards anhkeodo, lamthu; claim in anhkeodo.y; s7)
"Không ai vắng quá chín phút, đổi bốn sợi mất mười hai phút." But one rope takes 3 minutes, and the yard is one minute away. In each gap of 8 to 9 minutes chú Đấu (or Huy) can change TWO ropes: 1 + 6 + 1 = 8. Two gaps are enough, and from 17:08 to 17:33 cô Quyên is not in the yard yet, so nobody would see him (3 gaps, 6 ropes possible). Chú Đấu knows the knot, tied the stage and hid a rope, so every player will try this.
Draft dau4 says "không ai bỏ đi được", but he speaks for himself. Fix: make the hoisting continuous and let other people prove it. anhkeodo: "Tấm nào cũng có một món đồ đang lơ lửng trên dây" and Ngân (ngan5 or a line of her own): "Kéo liền tay, không nghỉ. Ở dưới ngưng một phút là em kêu liền. Mà em không phải kêu lần nào." Then the claim is "không ai bỏ đi được quá một phút", and lamthu gets the row "5 phút: từ tầng trệt chạy ra, đổi một sợi, chạy vô". The solver must use swapOne + 2 walks, not 12 minutes.

**3. HIGH. The bougainvillea and the lantern wire stand in the way of the raft.** (canhhoa "Giàn hoa giấy ở ngoài sân, dưới tầng trệt"; banve; daydenlong)
The deck rises to 2,18 m and a person walks on it with the head at about 3,8 m. A "giàn" at ground-floor height over the yard would stop the raft, or lie under water and drop no petals on the deck. The same goes for a wire "từ hiên này sang hiên kia": hung lower than 1,9 m above the balcony floor, it crosses her path.
Fix, one fact for text and pictures: "Cây hoa giấy trồng ở góc sân, leo theo vách tường lên tới ngang mái hiên." The wire is about 1,80 m above the balcony floor (4,50 m above the yard): from the deck at 22:11 it is 2,35 m up and the lantern hangs at hand height (she grabs it, as the handover says). From the yard at 17:50 nobody can reach it, so give her "cây sào có móc" (one word in viecchieu or dau4), and the twelfth lantern stays because the hook does not reach the middle of the yard.

**4. HIGH. Chapter 1 already points at one person.** (phongbi + draft quyen2)
The empty envelope has the postmark Đà Nẵng. In the same chapter cô Quyên says "công ty sửa nhà cổ ngoài Đà Nẵng". Nobody else is tied to that town. So the letter writer is known at once, and the letters say "tôi sẽ tới gặp ông".
Fix: the handover already has Ngân's husband working in Đà Nẵng: let ngan1 say it (“chồng em ngoài Đà Nẵng”), and let ông Định live there since 2002 (dinh1, lylich).

**5. HIGH. Chapter 2 gives the missing stage away.** (card bucgo, last line "Chị Hạ lấy bút, vẽ thêm cái bục vào bản vẽ")
At the very moment the player learns the stage is the bridge, chị Hạ points out that the plan left it out, and the plan is signed. That is the pay-off of chapter 4 (vettay, quyen4). Fix: delete the line. The four jars and two benches on the plan are enough for a sharp eye.

**6. HIGH. Dust on the stairs that three people used the same day.** (napthang "Bụi trên đó còn nguyên, không có dấu chân")
Ông Định (14:00), Huy (15:28) and bà Hường (16:50) went up and down these stairs. The dust cannot be whole. Fix: "Mấy bậc thang trên cùng không bị ngập. Trên đó không có một dấu bùn nào." This also fits Ngân at 5:00: to push the lid she stands on a step about 1,2 m up, inside the muddy part.

**7. HIGH. The victim must have seen the raft.** (trangcuoi, 22 giờ: "Nước còn cách sàn hiên sáu tấc")
To write this he looked down from his balcony at 22:00. The stage was then 57 cm below, right in front of his gate, 2 m wide, white wood. A man who had it tied down since 2007 would note that it had come loose. Fix: "Tạnh mưa rồi. Nước còn lên." The level is already on the chalk marks. (Remove the fact `level` too.)

**8. HIGH. She could have swum across with a dry towel.** (sankho covers only the room)
Water stood 55 cm below the balcony. A swimmer climbs out, dries on the balcony and walks in clean; that saves Huy as a suspect and breaks the elimination. Fix, half a sentence in sankho: "Sàn hiên và lan can bên đó cũng vậy: ngoài dấu của hai người, không có vệt bùn nào."

**9. MEDIUM. Chú Đấu's rope takes longer than he has.** (model at.dau 05:14; dau3 "Sáng nay đi lấy thang")
In one minute he fetches the ladder AND undoes two knots under 18 cm of black water, with Ngân and Huy beside him from 5:15. Fix: do it at 5:35 to 5:45, after the body is found: first grey light, Huy stays with his father, Ngân is crying in the house, anh Tín comes at 6:00 and interrupts him, which also explains why only ONE rope is gone. dau3: "Lúc chờ anh Tín tới, tui xuống sân…"

**10. MEDIUM. The rope is cut in front of two people.** (model at.quyen 17:31 T "lấy thùng đèn, cắt 12 m dây")
Huy and chú Đấu are in the same room at that minute. Fix: she cut it the evening before (11/11) or at 15:00 on her way in, and dau4 says when he last saw the full roll: "Sáng hôm qua còn nguyên".

**11. MEDIUM. Why did Huy and chú Đấu not see her at the ropes from 17:34 to 17:50?** The yard door is in the room where they work. Fix, one sentence in dau4 and on the plan: the hoisting hole is by the street door and the stairs hide the yard.

**12. MEDIUM. Two rusty bolts on a silent night.** (chotcua, huong4) The rain stopped at 21:30, bà Hường sits next to the balcony door and hears a bronze fish fall, but not the rusty gate at 22:10. Fix, a free clue in huong4: "Có nghe cái két một tiếng, tui tưởng cậu Huy xô cái tủ ở dưới."

**13. MEDIUM. The leak hits the desk, yet the dust on it is whole.** (banviet; model 21:30; ngan5 "mái dột trúng bàn") Water on the desk would smear the dust that shows the two clean shapes. Fix: "dột sát bên bàn".

**14. LOW. khamnghiem and s1:** fine. **s7** says "dây căng cứng" at 18:00; with fix 1 the pull at 18:00 is already about 50 kg on each rope, full (89 kg) at 18:05. Good enough.

## BATCH 2 (handover of 17:34 read)

**15. HIGH. Three people look at the plan at 23:46 and nobody notices the desk.** (anh2346, ngan5)
Ngân, bà Hường and chú Đấu know that room for decades ("Ba kê bàn bên cửa sổ mấy chục năm rồi"). They bend over the plan for twenty minutes and it shows the desk in the wrong corner. This is the decisive clue, so the player will ask. Fix in chapter 4, not before: a line for Ngân after q8 or in f7: “Đêm qua em có thấy cái bàn trong góc. Mà ba vừa nói với em là kéo bàn, nên em không thấy lạ. Em tưởng cô ấy hỏi ba rồi.” Bà Hường and chú Đấu: “Tui đâu biết coi bản vẽ.” It turns the hole into a second witness.

**16. HIGH. Ngân has a telephone and does not use it.** (dienthoai "Sau đó không có cuộc nào nữa", ngan1)
23:00 no bell, 23:05 no answer from the balcony. She had rung him at 21:48. Any daughter rings again. Fix that also strengthens the time of death: dienthoai: “Sau đó có hai cuộc gọi nhỡ, lúc 23 giờ 06 và 23 giờ 08, đều của chị Ngân.” ngan1: “Em gọi hai cuộc, ba không bắt máy. Ba hay để điện thoại trong túi áo khoác, ngủ là không nghe.” (Add 23:06, 23:08 to marks; she is on the balcony until 23:10, so nothing moves.)

**17. HIGH. The chalk marks disprove dau1 in chapter 1 and nobody planned it.** (vachphan, dau1, model at.dau)
Chú Đấu drew the marks himself, 22:30, 23:00 and 24:00 among them. dau1 says he fell asleep after the radio. dau1 has no break at all in the table of section 6. Use it: break dau1 with vachphan or nhangden, he admits he was awake and marked the water, but not why (new text, no new card needed: a `near`/`hold` reply is enough).
The same with the plan: quyen1 and dinh1 say in chapter 1 that at 23:40 everybody came to look, and the photo shows Đấu and Hường standing there. dau1 and huong1 must contain it: “23 giờ 40 cô Quyên đem bản vẽ ra, tui dậy coi một chút rồi ngủ lại.” In model.js "dọn nhang nến, rồi ngủ" at 23:10 should be "dọn nhang nến"; they sleep after 00:06.

**18. HIGH. One splash heard, two things fell.** (huong4, f12, denlong)
The lantern falls at 22:11, the fish at 22:25, both within hearing of the same two people. Bà Hường reports one splash. In f12 the culprit's best answer is: “Tiếng tõm là cái đèn lồng rớt.” (Ngân only knows that the lantern was gone by 23:05.) Fix in huong4: “Khoảng 22 giờ 10 có cái bủm nhẹ, tui không để ý. Tới 22 giờ 25 mới nghe cái tõm nặng, như ai liệng cục đá.” Two sounds, once over and once back, that is a better clue than one. (Put 22:11 in marks if you print the minute.)

**19. HIGH. f12 does not close the better excuse.** She says “Lúc tôi về ông còn sống”. The cleverer one is “Lúc tôi qua ông đã chết rồi, tôi sợ quá nên im”. It explains the clean floor, the plan, the lies. The proof exists and does not need the splash: until 22:05 all six sit together, from 22:05 bà Hường guards the way, Huy goes down at 22:08, crossing and coming back takes 5 minutes. So nobody was there before her, and until 23:00 nobody after her. Fix: let chị Hạ say both halves in the win text of f12, or let the culprit try both. Accept bantin, trangcuoi, s1 next to huong4 and concadong.

**20. HIGH. f2, f3, f4 refuse good evidence.** This was the worst complaint about case 2 (false "không khớp").
f2 (the stage floated): bucgo is THE proof (clean deck) and it is not accepted. Add bucgo, hoagiam, ngan3, huong3, khucgo. f3 (somebody changed the ropes): add daybuc, dau3, dau4. f4 (nobody else had time): add dau4, lamthu, s7. f1: add canhhoa, chotcua. f9: accept huong5 only if the text explains it, otherwise give it its own reply. f12: see 19.

**21. MEDIUM. “Ai nhìn cũng học được” is true, so chain D stands on one leg.** (f6, dau3) The boat with the knot hangs in the shop for everybody. Then chú Đấu, who sees it daily, could tie it too. Fix, one sentence in dau3: “Mười ba năm nay tui coi cái nút trên chiếc ghe, thắt thử hoài mà không ra.” It kills her excuse in f6 and clears chú Đấu of the knots.

**22. MEDIUM. The trunk is a second mistake in the plan and nobody uses it.** (banve “Rương nằm trên nắp cầu thang”, sodo “Rương ở chân giường”, dungnhin “không thấy nắp cầu thang”)
He moved it at 16:55, only bà Hường heard it. Ngân pushed the lid at 5:00, so bà Hường had not told anybody. In f9 the culprit can say “I saw him pull the desk to the back and guessed the rest”. The trunk ends that. Fix: huong2 plus “Tui chưa kể với ai, sợ cô Ngân lo”, and chị Hạ names the trunk in the win text of f9 (add banve, huong2 to the accepted cards). One wrong object is luck, two are not.

**23. MEDIUM. Chú Đấu must have known that the stage was loose.** (dau1, dau3, huong3) He tied it, he told us that it floated in 2007, and he sat for an hour next to bà Hường, who heard it knocking. Fix in dau3: “Đêm đó nghe lộc cộc là tui biết cái bục sút dây rồi. Nước sâu quá, xuống đâu được. Tui sợ ông chủ la nên nín luôn.” That is also why he looks at the ropes at dawn (see 9).

**24. MEDIUM. Why a secret bridge, when she could knock on his door for ten days?** On 10/11 she was even in his room with a tape measure. “Ở chỗ ông không bỏ đi được” is thin and makes the murder look planned. Fix for the confession, with one findable trace: she did try. On 10/11 she asked him about 1996 and he called Ngân and sent her out; Ngân always stood in between. Trace: Ngân in bathu: “Hễ ai hỏi chuyện năm 1996 là ba kêu em tiễn khách.” On a flood night nobody can come in and nobody can send her out.

**25. MEDIUM. Work in the dark.** The power fails at 17:32, sunset is about 17:13, dark by 17:35, rain. From 17:34 to 18:00 she changes ropes and unhooks lanterns, so she needs a lamp, and a lamp is seen. Fix in dau4: “Cổ đeo cái đèn pin trên đầu, tui thấy đèn lúc cao lúc thấp.” It also answers 11: they saw a light, not what she did.

**26. LOW.** Bà Hường left her seat at 22:15 to knock at phòng 3 and says so only in chapter 4. One word: “Cô hỏi tới phòng 3 tui mới nhớ.”
**27. LOW.** How she knew the green book mattered: let him open it in front of her (“Đủ mười bốn thùng, không mất cái nào”). Then he himself admits the lie about the theft, and she takes the book for a reason.
**28. LOW.** aouot is found in chapter 2 in phòng 4, capda in chapter 3 in the same room behind the wardrobe: say why it was not found the first time (search warrant at 11:00, already in the handover; one word in the scene).

Checked and found sound: water table against every text; 60 cm at 22:00; ropes 3 m minus knots are long enough at the peak (1,96 of 2,50 m); the yard door (2,10 m) is under water from 22:00 to 23:00, so Huy cannot see the yard; Huy's 22:06 to 22:08 and 22:50 to 23:02 leave no 5 minutes; Ngân and Định cannot pass; the boat; the fish and the lantern under the right edge with a shift of 40 cm; moon (26th of the 9th lunar month); ages 31, 18, 54, 13 years; 14 boxes; 12 hooks, 11 lanterns; 50 - 12 = 38 m; candles; walking times. Not too close to case 1 or 2 (case 1 shares the year 1996 and a stormy night, nothing in the method).

## BATCH 3 (17:41, after the changes of the designer)

**29. HIGH. Fingerprints.** (sohang, chotcua, concadong) The first thing a player shouts. The culprit carried the green book in her bare hand and put it into the bag. In 2009 a town police station takes prints. Fix, two sentences: concadong “Ngâm nước lũ cả đêm, không còn dấu tay nào.” sohang “Giấy phải gửi về tỉnh mới lấy được dấu tay, một tuần mới có kết quả.” chotcua: rust keeps no prints. In the epilogue one half sentence may say what the laboratory found.

**30. MEDIUM. The twelfth lantern.** ngan3 still says “cao quá nên không ai gỡ”. With a hooked pole eleven came down from the same wire, and at 22:11 a person standing on the deck knocks it down with her head or shoulder. Fix: “còn một cái đèn bị kẹt móc, cô Quyên gỡ hoài không ra”, or without the name: “còn một cái đèn bị kẹt móc, gỡ không ra”. It must hang lower than the others or she must grab it; say in the confession: “Tôi đưa tay vịn sợi dây thì cái đèn rớt xuống bục. Tôi lấy chân gạt xuống nước.” (That also explains why nobody heard it: point 18 is solved if bà Hường is asked and says “Có tiếng gì nhẹ nhẹ trước đó, tui không chắc”.)

**31. MEDIUM. Why did she carry the weapon away at all?** Leaving the fish on the desk is simpler. Only one reason is human: she walked out with it. For the confession: “Tôi ra tới giữa bục mới thấy tay mình còn cầm con cá.” The same line explains why it fell just there.

**32. MEDIUM. s8 (point D3 of the showdown writer).** At 21:40 the deck was 0,69 m below the balcony (I recomputed: 21:30 0.76 m, 21:40 0.69 m, 21:54 0.60 m). So “giữa 22 giờ 05 và 23 giờ 40” is not proven by the desk. Use “sau khi ông kéo bàn, tức là trong đêm đó”.

**33. MEDIUM. Between 17:08 and 17:12** nobody is accounted for by the hoisting. It is harmless (one rope costs 5 minutes, the photo shows an empty yard), but s7 and the reply of q7 should not say “ai cũng kéo đồ từ 17 giờ 08”. Keep 17:12.

**34. LOW. “Két” names the minute only loosely, good.** Do not let anyone print 22:10 for it, bà Hường did not look at the clock then.

**35. LOW. Chú Đấu waits from 5:35 to 6:00 for one rope.** Say “trời hửng sáng tui mới xuống”, then the time is used up by itself.

## BATCH 4 (17:44, world.js of 17:41)

**36. HIGH. q8 has two right answers.** (world.js q8 wrongs.ruong; banve, sodo, anh1420, dungnhin) On the plan the chest is “trên nắp cầu thang”, in her notebook of 10/11 and in the photo of 14:20 “ở chân giường”, and from the balcony the hatch cannot be seen. So the chest fits the question exactly as well as the desk. The reply says “ai cũng có thể nghe bà kể lúc ăn cơm”: not proven, and refuted by Ngân, who pushes the lid at 5:00 and does not know why it will not move.
Fix: reply “Cái rương cũng đúng là lạ. Nhưng bà Hường có nghe ông kéo rương lúc 16 giờ 55, nên người ta còn cãi được. Hãy tìm món mà bên nhà trước không ai hay biết.” Then use the chest in the win text of f9 (point 22): bà Hường: “Tui có nghe ổng kéo rương. Mà tui đâu có kể với ai.”

**37. HIGH. How do they get to the back house in chapter 1?** (scene phongong intro “leo thang lên hiên nhà sau”; scene san shut “cần chụp ảnh xong mới cho ai bước xuống”; world places it at about 7:00) The only way to that ladder is through the yard, past the clean stage. The yard is closed until 8:30. Fix, one sentence in the intro: “Anh Tín căng dây quanh giữa sân, chỉ chừa một lối ván sát vách tường. Bạn và chị Hạ đi trên ván, rồi leo thang lên hiên nhà sau.” shut: “Giữa sân còn căng dây. Anh Tín chụp ảnh xong mới cho vào.”

**38. MEDIUM. q8 done: “sau 22 giờ 05 và trước 23 giờ 40”** is the jump of point 32/D3. → “sau khi ông kéo bàn, và trước 23 giờ 40”.

**39. MEDIUM. q6, reply lay: “phải đi ngang mặt hai người”** gives huong4 away to a player who has only the book. → “Muốn ra hiên thì phải đi ngang gian giữa. Hãy tìm xem đêm đó ở gian giữa có ai.”

**40. LOW. Phòng kho:** closed in chapters 1 and 2 because chị Ngân looks for the KEY, but the intro and f5 need a room that stood open. → “Đồ mới kéo lên chất kín lối vào. Chị Ngân đang dọn.”

Checked and fine: q1 to q5, q7, q9, q10, the six rows of the board (5 minutes against each stated place), every “need” group can be met with cards found before it, the accusation (time 22:05 to 22:25, two proofs).

## BATCH 5 (17:55 change round read)
15 to 27, 29 to 35, D1 to D6: taken over in the drafts and cards, each reread, good. (Final check when loikhai.js and doichat.js exist.)

**41. HIGH, and a present for the plot. Nobody heard nine minutes of talk.** (scene hien intro: “gần tới mức nghe được tiếng nói chuyện”; huong4) From 22:12 to 22:21 two people talk in ông Thạnh's room. Bà Hường and chú Đấu sit on the other side of one door, on a silent night, and hear a bolt, a small splash and a cough from below. They must have heard a voice. Fix, one sentence in huong4: “Có một lúc tui nghe tiếng ổng nói gì bên đó, nhỏ nhỏ. Tui tưởng ổng gọi điện cho cô Ngân.” The telephone (dienthoai) shows no call after 21:54, so he was speaking to somebody in the room. That refutes the best excuse of f12 (“lúc tôi bước vào thì bác đã chết”) with evidence instead of elimination: accept huong4 + dienthoai there, and dienthoai becomes a card that counts. No minute is needed (“lúc cậu Huy còn ở dưới nước”).

## BATCH 6 (17:47: loikhai.js of 17:44, giai.js)

**42. HIGH until synchronised. loikhai.js was written from the first draft.** It misses what the designer changed at 17:45 and 17:55. Exact list: ngan1 (two missed calls 23:06 and 23:08; husband in Đà Nẵng) · dinh1 (lives in Đà Nẵng) · huong4 (the “két” while Huy is below; the lighter sound before the heavy “tõm”) · dau3 (says he undid the rope when he fetched the ladder and “cô Ngân kêu”; now: heard the knocking and knew, went down at first light, anh Tín came; plus “thắt thử hoài mà không ra”) · dau4 (head lamp, light high and low; roll bought on the 10th, never cut; asked about the iron rings) · ngan5 (“dột trúng bàn” → “dột sát bên bàn”) · huong5 (the chest, told nobody) · ngan6 is missing altogether, and q7, f4 and the accusation refer to it.
Good and to be kept: huy3 “Cửa ra sân ngập kín rồi”, ngan3 “kẹt móc nên gỡ không ra”, huong6 (does not name the knot too early), dau1 and huong1 with the plan.

**43. MEDIUM. What the solver does not notice.** I copied it and planted 30 mistakes (S/g3_logic_copy/mut.js, muts.json). It caught 21 (all physics, all routes, every alibi, all printed times and measures, dead ends). It missed these, please add a line for each:
 a. the accusation: `ok` may name another person, another time (22:30 to 22:55) and it stays green. Compare who, cach, gio, vat with model.js, and q1…q10 with the truth;
 b. the ledger: four boxes in trip 4 (sum 15) passes. Sum the printed “Chuyến n: … thùng” against 14;
 c. ages and years: birth 1982 or “ba mươi bốn tuổi” passes. 2009 - 1978 = 31, 18 in 1996;
 d. money: 300 million in the bag against 200 on the paper passes;
 e. hooks minus lanterns in the box must be exactly 1; six photo times must be printed on the card;
 f. section 8 “names the culprit too early” looks at places and people, not at the texts of the questions (`done`, `miss`, `wrongs`), nor at the board and the hints.

## BATCH 7 (17:50: loikhai.js and people.js of 17:48)
42 is done: every sentence of the list is in loikhai.js, reread. 41 done. The replies are very good, they argue back instead of saying “no contradiction”.

**44. HIGH, still open from 15.** Nobody asks Ngân in chapter 4 why she did not notice the desk on the plan. Needs a topic for her, needs ['ch4','s8']: “Đêm qua chị có thấy cái bàn trên bản vẽ không?” → “Dạ có, em thấy cái bàn nằm trong góc. Mà ba vừa nói với em là kéo bàn, nên em không thấy lạ. Em cứ tưởng cô ấy qua hỏi ba rồi mới vẽ.”

**45. MEDIUM. dau1 with vachphan** (point 17, accepted 17:55) has no reply: the player shows chú Đấu his own marks of 22 giờ 30, 23 giờ and 24 giờ against “nghe radio xong là tui ngủ” and gets one of the general answers. → people.js, dau, near.dau1.vachphan: “Thì… tui ngủ một chút, dậy vạch một cái, rồi ngủ tiếp.” Chú đếm lại mấy cái vạch. “Ông chủ dặn vạch mà, đâu dám bỏ.” The same for nhangden is there.

**46. MEDIUM. bathu against ông Định.** Ngân: “Hễ ai hỏi chuyện năm 1996 là ba kêu em tiễn khách.” But ông Định asks about 1996 every day (ngan.t4) and sat with him for 40 minutes that afternoon. → “Trừ bác Định, hễ ai hỏi chuyện năm 1996 là ba kêu em tiễn khách.” It even says something: he let in only the man who praises him.

**47. MEDIUM. Ngân in trangcuoi:** “23 giờ không nghe chuông là em biết có chuyện” and then she looks at a plan and sleeps till 5. → “là em thấy lo”. And in ngan1 one reason why nobody went over: “Nước sâu hơn hai mét, có muốn qua cũng không được.”

**48. LOW. 10/11 in the confession:** if ông Thạnh called Ngân to take her out, Ngân knew about it and kept it from the police for a day (and quyen.t3 tells it differently in front of her). Simpler: he only said “chuyện cũ rồi”, stood up and held the door open. Then nobody else knows.
