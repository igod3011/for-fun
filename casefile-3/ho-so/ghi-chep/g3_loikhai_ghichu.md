# Notes from the testimony writer of case 3 (loikhai.js, people.js, goiy.js)

## For the engineer (small additions, all optional: an engine that ignores them still works)
1. people.js, per person, `near: { <statement id>: { <card id>: 'reply' } }`: same meaning as `breaks[].near`, for statements
   that have no break of their own (or for replies that must also work after the break). Look here when `breaks[].near` has nothing.
   Order for "Đối chất": break → breaks[].near → person.near → holds → no link.
2. people.js, per person, `them: [{ needs, t }]`: extra lines under `bio`, shown once `needs` holds (all that hold, in order).
   This is how a profile grows. `needs` uses the same words as everywhere (`!id` included).
3. The generic answer for a pair without any link must be THE SAME for every statement. In case 2 a statement that has a break
   answers "Câu khai ấy nghe chưa ổn, nhưng đầu mối này chưa đủ": trying any card tells the player which statements are lies.
   Suggested, for all: '<no-line>' + 'Bạn đặt hai thứ cạnh nhau, chưa thấy chỗ nào vướng.'
4. After a statement was broken, its `breaks[].near` cards must not fall through to "không dính gì tới câu ấy".
   Use 'Chuyện này hai bên đã nói rồi.' for `with` and `near` cards alike.
5. The nudge after showing a break card is spoken by chị Hạ: “Đưa không vậy thì người ta lảng đi. Đặt nó cạnh đúng câu họ đã khai ấy.”

## For the designer: small facts I added (say so if one is wrong)
(filled in below)
