/* Shared vocabulary of the film desk. Browser (window.Ghim) and Node. */
(function (root) {
  const G = root.Ghim = root.Ghim || {};
  // kinds of things that can be pinned: id -> Vietnamese name and the fields it reads
  G.LOAI = {
    so:    { ten: 'Con số',        f: { so: '$6.3B', phu: 'stolen in one night', mau: 'do' } },                     // ransom-note cut-out number
    dem:   { ten: 'Bộ đếm',        f: { tu: 0, den: 40, truoc: '$', sau: 'B', phu: 'gone' } },                      // number that runs
    bao:   { ten: 'Mẩu báo',       f: { tieude: '', nguon: '', ngay: '', doan: '', boi: '', anh: null } },          // clipping; boi = phrase swiped with the yellow marker (must occur in tieude or doan)
    trich: { ten: 'Lời trích',     f: { loi: '', ai: '' } },
    anh:   { ten: 'Ảnh',           f: { anh: null, chu: '' } },                                                      // the user's own picture as a polaroid / photo print
    vat:   { ten: 'Đồ vật',        f: { vat: 'laptop', chu: '' } },                                                  // illustrated cut-out from G.VAT
    the:   { ten: 'Thẻ nhân vật',  f: { ten: '', vai: '', anh: null } },
    giay:  { ten: 'Giấy nhớ',      f: { chu: '', mau: 'vang' } },
    dau:   { ten: 'Dấu mực',       f: { chu: 'CONFIRMED', mau: 'xanh' } },                                           // slams down; xanh = confirmed, cam = claimed, xam = unknown, do = anything
    thoi:  { ten: 'Dòng thời gian', f: { moc: [{ luc: 'May 7', viec: '' }] } },                                      // 2-6 stops
    cot:   { ten: 'So sánh cột',   f: { cot: [{ ten: '', so: 0, nhan: '' }], donvi: '' } },                          // 2-6 bars of stacked paper / cash
    duong: { ten: 'Biểu đồ đường', f: { diem: [1, 2, 3], dau: '', cuoi: '', chu: '' } },
    tron:  { ten: 'Phần của bánh', f: { phan: [{ ten: '', so: 0 }] } },
    bando: { ten: 'Bản đồ',        f: { nuoc: ['US'], duong: [['KP', 'US']], chu: '' } },                            // ISO-2 countries highlighted, routes as red string
    dong:  { ten: 'Dòng tiền',     f: { nut: [{ id: 'a', ten: '' }], day: [['a', 'b', '$1B']] } },                   // nodes joined by string, coins run along
    bang:  { ten: 'Bảng kết luận', f: { co: [''], noi: [''], chua: [''], nhan: ['Confirmed', 'Claimed', 'Unknown'] } }
  };
  G.VAT = ['laptop', 'dienthoai', 'khoa', 'khoamo', 'chiakhoa', 'dongxu', 'tuitien', 'xaptien', 'nganhang', 'ketsat', 'toanha', 'maychu', 'hacker', 'matna', 'kinhlup', 'dongho', 'lich', 'phongbi', 'usb', 'bom', 'lua', 'bang', 'tenlua', 'maybay', 'taunoi', 'bua', 'cansan', 'kien', 'canhsat', 'congtay', 'nhamay', 'chip', 'robot', 'bieudo', 'laphieu', 'micro', 'camera', 'cocaphe', 'pizza', 'nguoi', 'damdong', 'dautay', 'canhbao', 'traidat'];
  G.MAY = { sat: 'Lại gần', truot: 'Trượt ngang', keo: 'Kéo ra', quet: 'Quét vòng', dung: 'Đứng yên' };
  G.MAU = { do: '#c8261d', xanh: '#1f7a4d', cam: '#d9771a', xam: '#5c5b57', vang: '#f3cf4a', den: '#1d1a17', duong: '#23507f', hong: '#e58aa0' };
  G.rng = function (seed) { let h = 1779033703; const s = String(seed); for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
  if (typeof module !== 'undefined') module.exports = G;
})(typeof window !== 'undefined' ? window : globalThis);
