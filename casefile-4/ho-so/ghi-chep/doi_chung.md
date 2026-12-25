# Shared rules for everyone working on case 3 and case 4 (read fully once)

Repo /home/user/for-fun, branch claude/mql5-market-product-5p7wht. N is your case number (3 or 4); folder casefile-N/.
Scratch S = /tmp/claude-0/s/559729571855/scratchpad

## Who owns what (nobody edits another person's file; send corrections through the files in S)
- Designer: casefile-N/ho-so/src/model.js, the clue cards (src/cards.js), questions and alibi board (src/world.js), the solver, thiet-ke.md, tranh.md, and the handover S/gN_cot_truyen.md. The designer has the last word on facts.
- Testimony writer: casefile-N/ho-so/src/loikhai.js, src/people.js, src/goiy.js (hint ladder, wrong-accusation replies).
- Showdown writer: casefile-N/ho-so/src/doichat.js (showdown, confession, epilogue, opening and chapter bridges).
- Logic critic: S/gN_logic.md only.
- Artist: casefile-N/images/, casefile-N/ho-so/tranh-nhat-ky.md.
- Engineer: index.html, css/, js/, ho-so/build.js, check.js, play.js, edge.js, hop-dong.md.
Content format: the same as casefile-2/ho-so/src/ (read cards.js, people.js, world.js, loikhai.js, doichat.js there), unless casefile-3/ho-so/hop-dong.md exists and says otherwise; that contract is used by both cases.

## The handover file
S/gN_cot_truyen.md is written by the designer as soon as the plot is fixed: truth, minute timeline, cast with looks, voice and secret, places, list of clue ids with the fact each one carries, evidence chains, outline of the showdown. If it is not there yet, wait in the foreground:
`for i in $(seq 1 38); do [ -s FILE ] && break; sleep 15; done; ls -l FILE` with timeout 600000, at most 8 times, then finish and say so. When the designer changes something, it is added under "Thay đổi" at the end of that file: reread that part before each milestone and before you finish.

## Git
Shared working tree with many agents. Never touch casefile/ or casefile-2/ (read only), never stash, reset, rebase, checkout or switch branch, never force-push. Commit only your own paths: `git add <paths> && git commit -m "..." -- <paths>`. index.lock or a rejected push: wait a few seconds, `git fetch origin claude/mql5-market-product-5p7wht && git merge --no-edit FETCH_HEAD`, push again. No spoilers in commit messages or file names. End commit messages with:
Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_017ipYgsse66iQtEcUGmM4Qq

## Vietnamese
Written directly in natural Vietnamese, never translated from English. Short sentences. Every line understood on one reading. No vague "thứ/cái đó/điều này", no unclear "nó", no unexplained trade words, no riddles, one word for one object everywhere. Everyone has their own way of talking. The player is "bạn". Times, distances and counts are copied exactly from the model.

## Mistakes not to repeat
S/blind_review_game2.md is a blind tester's review of case 2. Read section 1 and the high findings. The main ones: replies that say "no contradiction" when there is one; replies mentioning things not found yet; wrong-answer replies that give the answer away; a witness who must have heard something; counts that do not add up; the culprit answering curtly.

## Progress page (the user watches it)
At real milestones only (3 to 5 in total). ToolSearch "select:mcp__claude-artifacts__db_write,mcp__claude-artifacts__db_get", slug 08cfd2c7-a805-4304-9eed-db1a7e64f7a7. Merge into your own document agents/<your key>: {"state":"lam","doing":"<plain Vietnamese under 60 characters>","at":<output of `date +%s%3N`>}; while waiting for the handover use state "cho"; state "xong" at the end. An existing document needs ifVersion (db_get gives the version). The player reads it: no names, places, objects, setting or method. Write to no other document. If it fails twice, skip it.

## Other limits
Do not spawn agents. Only the artist may call the image API. Final reply: short and SPOILER-FREE.

## Logic standard (the user's most important demand, repeated by them on 24/12)
"Everything must be logical, must have a beginning and an end, must be airtight." It is binding for critics and play testers of cases 2, 3 and 4:
1. **Minute by minute.** Rebuild every person's day from the findable cards alone. Two places at once, a walk that takes too long, an action without time for it: a finding.
2. **Cause and trace.** Every act leaves the trace it should, and every trace has a cause. Ask of each clue: who or what made it, when, why is it still there, why did nobody see it sooner?
3. **Motive for every act.** Why did the culprit do it this way and not a simpler way? Why did each innocent person lie, and why do they stop lying? "Because the plot needs it" is a finding.
4. **Other culprits, other methods.** Try seriously to convict each other person and to explain the case with a simpler method. If the cards do not exclude it, it is a finding.
5. **Threads.** List every question, object, secret and promise the story opens, and where each is closed. An open end is a finding, and so is an ending that explains something never seen.
6. **Numbers.** Times, distances, weights, ages, years, money, counts: recalculate, compare across all texts and pictures.
7. **Reactions.** Would a sensible person really answer or behave like this here? Would the police not have checked it at once?
8. **Proof.** Each showdown step follows from its evidence without a jump; a clever culprit has no better answer; the culprit's identity and motive are proven before the accusation.
Grades: FATAL (another solution, impossible act, contradiction in the proof), HIGH (a careful player stumbles), MEDIUM, LOW. No case goes live with an open FATAL or HIGH. After a fix, check again that it is really gone and that it broke nothing else.
