/* Shared vocabulary of Tổ trưởng phá án. Browser (window.An) and Node. */
(function (root) {
  const A = root.An = root.An || {};
  // the people of the block: id -> [name used in clues, pronoun at the start of a sentence, who they are]
  A.NGUOI = {
    tam: ['bà Tám', 'Bà', 'bán xôi đầu ngõ, chuyện gì cũng biết trước'], hai: ['ông Hai', 'Ông', 'về hưu, nuôi chim, đo huyết áp ngày ba lần'], lan: ['cô Lan', 'Cô', 'giáo viên, chấm bài tới khuya'], hung: ['anh Hùng', 'Anh', 'tập tạ trong nhà, sàn rung cả khu'], my: ['chị My', 'Chị', 'bán hàng online, livestream từ chín giờ tối'], ti: ['cu Tí', 'Nó', 'lớp bốn, chân không lúc nào yên'],
    phuc: ['chú Phúc', 'Chú', 'thợ điện nước, túi lúc nào cũng có kìm'], nga: ['cô Nga', 'Cô', 'mê karaoke, hát đúng một bài'], khoa: ['anh Khoa', 'Anh', 'lập trình viên, ngủ ngày thức đêm'], dung: ['chị Dung', 'Chị', 'y tá trực đêm, đi lại rất nhẹ'], binh: ['bác Bình', 'Bác', 'cựu tổ trưởng, vẫn giữ chùm chìa khoá'], su: ['bé Su', 'Nó', 'năm tuổi, ôm gấu bông đi khắp hành lang']
  };
  // things that can stand in a room and be seen or heard: id -> [in a clue "phòng có ...", what is seen in the room]
  A.VAT = { meo: ['con mèo mun', 'mèo đen nằm trên tủ lạnh'], quat: ['cây quất', 'cây quất cao hơn người'], tivi: ['cái tivi đang bật', 'tivi lồi, ánh xanh nhấp nháy'], chim: ['lồng chim', 'lồng chim treo cửa sổ'], loa: ['dàn karaoke', 'loa kéo đèn chớp'], quatmay: ['cái quạt kêu cọt kẹt', 'quạt con cóc rung bần bật'], be: ['bể cá', 'bể cá sáng đèn'], nong: ['ấm nước đang reo', 'ấm nước xì hơi trên bếp'], den: ['bóng đèn chập chờn', 'bóng tuýp nháy'], xedap: ['chiếc xe đạp cũ', 'xe đạp dựng tường'] };
  A.ngayVN = t => { const d = new Date(t === undefined ? Date.now() : t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  A.rng = function (seed) { let h = 1779033703; const s = String(seed); for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
  if (typeof module !== 'undefined') module.exports = A;
})(typeof window !== 'undefined' ? window : globalThis);
